// Installs the Windows build for the current user, opens it with 100 synthetic channels and reports
// start time and memory (contract N1, N3, N4, Y-Y3-07). Run by .github/workflows/build.yml.
// Usage: node scripts/smoke-windows.mjs <installer.exe>
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const [installer] = process.argv.slice(2);
const { LOCALAPPDATA, APPDATA, GITHUB_STEP_SUMMARY } = process.env;
if (!installer || !LOCALAPPDATA || !APPDATA) throw new Error('Windows only; pass the installer');
const report = (line) => {
  console.log(line);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `${line}\n\n`);
};

// 1. Install silently, without elevation.
execFileSync(installer, ['/S'], { stdio: 'inherit' });
const app = join(LOCALAPPDATA, 'YouTube Sorter', 'youtube-sorter.exe');
if (!existsSync(app)) throw new Error(`not installed at ${app}`);
report(`Installed for the current user at \`%LOCALAPPDATA%\\YouTube Sorter\``);

// 2. 100 synthetic channels with 15 videos each, in the files of 1.0.0, so this also checks that they still open.
const pad = (n, length) => String(n).padStart(length, '0');
const channels = Array.from({ length: 100 }, (_, i) => ({ id: `UC${pad(i, 22)}`, title: `Synthetic channel ${i}`, categoryIds: [] }));
const feeds = Object.fromEntries(
  channels.map((c, i) => [
    c.id,
    {
      failed: null,
      videos: Array.from({ length: 15 }, (_, j) => ({
        id: pad(i * 15 + j, 11),
        channelId: c.id,
        title: `Synthetic video ${j} of channel ${i}`,
        published: new Date(Date.now() - (i * 15 + j) * 3_600_000).toISOString(),
        isShort: false,
      })),
    },
  ]),
);
const folder = join(APPDATA, 'io.github.youtube-sorter');
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, 'cache.json'), JSON.stringify({ formatVersion: 1, lastUpdated: new Date().toISOString(), feeds }));
writeFileSync(
  join(folder, 'data.json'),
  JSON.stringify({
    formatVersion: 1, channels, categories: [], watchLater: [], watched: [],
    settings: { showShorts: false, markWatchedOnOpen: false, showWatchedIn: [] },
  }),
);

// 3. Start it with WebView2's debugging port, and wait for the cached feed. The app sets its own
// browser arguments, which win over the environment variable, so use the machine policy instead.
execFileSync('reg', [
  'add', 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments',
  '/v', 'youtube-sorter.exe', '/t', 'REG_SZ', '/d', '--remote-debugging-port=9222', '/f',
]);
async function launch() {
  const start = Date.now();
  const child = spawn(app);
  child.on('exit', (code) => console.log(`app process ended: ${code}`));
  for (;;) {
    if (Date.now() - start > 40_000) {
      console.log(execFileSync('powershell', ['-NoProfile', '-Command', `
        Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'youtube-sorter|msedgewebview2' } | ForEach-Object { '{0} {1} {2}' -f $_.ProcessId, $_.ParentProcessId, $_.CommandLine }
        Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -ge 9000 | Format-Table LocalAddress, LocalPort, OwningProcess
        Get-WinEvent -FilterHashtable @{ LogName = 'Application'; Level = 2 } -MaxEvents 3 -ErrorAction SilentlyContinue | Format-List TimeCreated, Message
      `], { encoding: 'utf8' }));
      throw new Error('the app did not show its feed in 40 s');
    }
    try {
      const browser = await chromium.connectOverCDP('http://127.0.0.1:9222', { timeout: 5000 });
      const page = browser.contexts()[0]?.pages()[0];
      if (page) {
        await page.getByRole('list', { name: 'Videos' }).getByRole('listitem').first().waitFor({ timeout: 30_000 });
        return { child, browser, page, ms: Date.now() - start };
      }
      await browser.close();
    } catch (error) {
      if (!/ECONNREFUSED/.test(String(error))) console.log(String(error).split('\n')[0]);
    }
    await sleep(50);
  }
}

const first = await launch();
await first.browser.close();
first.child.kill();
await sleep(3000);
const { child, page, ms } = await launch();
report(`Cached feed of 100 channels visible after ${first.ms} ms (first start) and ${ms} ms (second start), debugger connection included`);

// 4. Idle memory of the app and its WebView2 processes.
await sleep(20_000);
const memory = execFileSync('powershell', ['-NoProfile', '-Command', `
  $all = Get-CimInstance Win32_Process; $ids = @(${child.pid})
  do { $n = $ids.Count; $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId }).ProcessId | Select-Object -Unique) } while ($ids.Count -gt $n)
  $perf = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $ids -contains $_.IDProcess }
  '{0:N0} MB private working set (what Task Manager shows), {1:N0} MB working set with shared pages, {2} processes' -f (($perf | Measure-Object WorkingSetPrivate -Sum).Sum / 1MB), (($perf | Measure-Object WorkingSet -Sum).Sum / 1MB), $perf.Count
`], { encoding: 'utf8' });
report(`Idle memory with 100 channels: ${memory.trim()}`);

// 5. Real network, reported only: YouTube may refuse a build server.
try {
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByLabel('Channel URL').fill('https://www.youtube.com/@YouTube');
  await page.getByRole('button', { name: 'Add channel' }).click();
  const answer = page.locator('p[role=status]');
  await answer.filter({ hasText: /\w/ }).waitFor({ timeout: 40_000 });
  report(`Adding a real channel in the installed app: "${await answer.textContent()}"`);
} catch (error) {
  report(`Adding a real channel in the installed app: no answer (${String(error).split('\n')[0]})`);
}
child.kill();
process.exit(0);
