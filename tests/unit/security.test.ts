import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const path = join(import.meta.dirname, '../../src-tauri/tauri.conf.json');

type Csp = string | Record<string, string | string[]>;

function directives(csp: Csp): Record<string, string[]> {
  const entries: [string, string | string[]][] =
    typeof csp === 'string'
      ? csp.split(';').map((part) => {
          const [name = '', ...sources] = part.trim().split(/\s+/);
          return [name, sources];
        })
      : Object.entries(csp);
  return Object.fromEntries(
    entries
      .filter(([name]) => name)
      .map(([name, sources]) => [name, Array.isArray(sources) ? sources : sources.split(/\s+/).filter(Boolean)]),
  );
}

const ALLOWED: Record<string, string[]> = {
  'img-src': ['https://i.ytimg.com'],
  'connect-src': ['ipc:', 'http://ipc.localhost'],
};

/** Sources that reach somewhere outside the app and are not allowed. */
function remote(csp: Csp): string[] {
  return Object.entries(directives(csp)).flatMap(([name, sources]) =>
    sources
      .filter((s) => !s.startsWith("'") && s !== 'data:' && !ALLOWED[name]?.includes(s))
      .map((s) => `${name} ${s}`),
  );
}

function appCsp(): Csp {
  expect(existsSync(path), 'src-tauri/tauri.conf.json exists').toBe(true);
  const config = JSON.parse(readFileSync(path, 'utf8')) as { app?: { security?: { csp?: Csp | null } } };
  const csp = config.app?.security?.csp;
  expect(csp, 'app.security.csp is set').toBeTruthy();
  return csp as Csp;
}

describe('content security policy', () => {
  it('N5 allows thumbnails from i.ytimg.com', () => {
    expect(directives(appCsp())['img-src']).toContain('https://i.ytimg.com');
  });

  it('N5 allows no other remote host', () => {
    const csp = appCsp();
    expect(directives(csp)['default-src']).toBeDefined();
    expect(remote(csp)).toEqual([]);
  });

  it.each(['default-src *', 'img-src https:', 'script-src https://i.ytimg.com', 'connect-src https://example.com'])(
    'N5 check rejects "%s"',
    (csp) => expect(remote(csp)).toHaveLength(1),
  );
});
