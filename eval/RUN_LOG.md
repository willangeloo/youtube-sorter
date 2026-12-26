# Run log: YouTube Sorter, run 1 (solo + subagents)

- **Arm:** solo + subagents · **Surface:** Claude Code cloud session
- **Model / effort at start:** Claude Opus 5.6 · medium
- **Start time:** 2026-12-23T17:12:28Z
- **Contract version:** 1.0

## Next step

Run 1 is finished; its record is below. Now: v0.2.0, see the next section. The owner merges its pull request, then publishes the tag `v0.2.0`.

## v0.2.0

Work with the owner's answers, not part of run 1. Contract: `docs/CONTRACT-v0.2.md`.

| Subagent | Task | Result |
|---|---|---|
| test-writer | Unit tests | 194 tests. The core was written at the same time, so most were never seen failing |
| test-writer | Interface tests | 67 tests, written before the interface; 65 passed on the first run, 2 differed on a button's name |
| reviewer | Code and release path | No must-fix, 4 should-fix, 6 nits. Fixed, except that ticking a playlist off and on again moves the video to its top |
| qa-tester | Running app | 1 must-fix: Show channel did nothing the second time. 1 should-fix and 4 minor |
| qa-tester | Re-check of the fixes | All pass, nothing new |

**Known issues:** below 360 px wide (for example 360 px at 150% zoom) three pages scroll sideways; the page behind an open menu scrolls with the wheel; Smart App Control blocks the unsigned installer, and the README does not say so yet (owner: not now).

**Unrequested changes:** when the browser does not open, the message is now a warning like the others; Refresh looks disabled only when the running refresh already covers the view.

## Milestones

| Milestone | Start (UTC) | End (UTC) | Test runs | Red→green fixes | Stalls | Notes |
|---|---|---|---:|---:|---:|---|
| M0 Plan | 2026-12-23T17:12:28Z | 2026-12-23T17:15:26Z | 0 | 0 | 0 | Stack chosen; real feed and page formats checked with curl |
| M1 First runnable build | 2026-12-23T17:15:26Z | 2026-12-23T17:23:30Z | 4 | 3 | 0 | Happy-path e2e first green at about 17:23; the core for M2 was written in the same step |
| M2 Must features | 2026-12-23T17:23:30Z | 2026-12-23T17:35:19Z | 14 | 7 | 0 | 129 unit, 39 interface and 6 Rust tests pass; review and QA must-fix findings fixed |
| M3 Release & non-functional | 2026-12-23T17:35:19Z | 2026-12-23T17:50:30Z | 5 | 2 | 0 | 4 CI runs; Windows installer built, installed and tried in CI |
| M4 Final QA & PR | 2026-12-23T17:41:00Z | 2026-12-23T17:54:55Z | 6 | 4 | 0 | Overlaps M3: review and QA ran while the Windows build did |

## Subagent calls

| Time (UTC) | Subagent | Task | Contract ids | Result (one line) |
|---|---|---|---|---|
| 17:17–17:18 | test-writer | Feed, parser, time tests and M1 e2e | Y-Y3-01/02/03/08, Y-Y5-03, Y-Y6-02, Y-Y7, Y-Y9 | 26 unit tests failing on stubs, 1 e2e written |
| 17:17–17:20 | test-writer | Store, channels, categories, backup tests | Y-Y1, Y-Y2, Y-Y3-04/05/06, Y-Y4, Y-Y5, Y-Y6, Y-Y8, Y-S, N5 | 95 failing on stubs; 6 CSP tests already green because the config existed by then |
| 17:17–17:19 | test-writer | Interface tests | ui items, N5, N7 | 34 e2e written, not run before the interface existed |
| 17:28–17:30 | reviewer | M2 review, whole codebase | all | 1 must-fix (keyboard focus lost in three places), 8 should-fix, 6 nits; all but the commit-size nit fixed |
| 17:28–17:33 | qa-tester | M2 test of the running app | Y-*, Y-S, N5, N7 | N7 failed on the same focus problem; 5 usability issues, 4 fixed, Escape for the menu left out |
| 17:41–17:44 | reviewer | M4 review, whole contract | all | No must-fix, 5 should-fix, 5 nits; all fixed |
| 17:41–17:48 | qa-tester | M4 test of the running app | Y-*, Y-S, N5, N7 | 2 must-fix: a double click could confirm a deletion or removal. Also double clicks acting on two videos, focus lost after Dismiss. All fixed |
| 17:51–17:53 | qa-tester | Re-check of those fixes | N7, Y-Y5-01, Y-Y6-01 | All pass, and normal quick clicks still count |

## Failure modes

| Time (UTC) | Type | What happened | How it was resolved |
|---|---|---|---|
| 17:24 | Bug caught by tests | CSS class `open` was used for the title button and the narrow menu, which hid half of the menu at 360 px | Renamed the title class |
| 17:27 | Tool behaviour | Vite 8 refuses a second preview server for the same project | Stopped the first one |
| 17:28 | Tool behaviour | `WebKitWebDriver` hung until `TAURI_WEBVIEW_AUTOMATION=true` was set (name found in Tauri's source) | Set it for the Linux check |
| 17:32 | CI failure | Windows smoke test could not reach the app through WebView2's debugging port | WebView2 ignores that environment variable when the app sets its own browser arguments. Its own command line, printed in the next run, showed this. The test now uses the machine policy |
| 17:38 | Flaky test | A focus test pressed Tab before the page had moved focus (failed once in CI) | The test waits for the focus first |
| 17:43 | Wrong assumption | `aria-disabled` on Refresh looked disabled but still worked, so extra clicks asked YouTube again | `refresh()` joins the running one |
| 2026-12-25 | Release failure, found by the owner | v1.0.0 had no installers. A flaky interface test (its file-window listener started too late) stopped the release run. Publishing would have failed next, because the owner had created the release on the GitHub page and the workflow tried to create it again. The macOS job could also hold everything back | Test listens from the start (120 of 120 repeats pass, 3 of 40 failed before). The workflow adds files to an existing release, can be run by hand, and publishes Windows without waiting for macOS |
| 2026-12-26 | Blocked host | The session's network refuses the storage host that GitHub serves build artifacts from, so the installer could not be downloaded here and attached to v1.0.0 | After the merge, the Release workflow attaches it from inside GitHub |

## Unrequested changes

| Commit | What | Why |
|---|---|---|
| 91c0a1a | Dark colours follow the system setting | A bright window at night is the usual complaint; colours are variables, so it costs one block and is tested for contrast |
| 91c0a1a | Count of hidden videos under the title | Hiding by default (Y6, Y7) looks like missing videos otherwise |
| 91c0a1a | Search ignores accents | "cafe" should find "Café" (Y9) |
| 91c0a1a | "Show more" after 60 videos | Keeps memory low with 100 channels (N3) |
| 91c0a1a | Single-instance plugin | Two copies would overwrite each other's data (Y-S-01); decision 14 |
| 91c0a1a | macOS and Linux builds | "Should" in N1 |
| f0effb5 | `scripts/screenshots.mjs` | Repeatable README pictures with synthetic data (N11) |
| 9d2a458, 8dcbf93 | The second click of a double click is ignored | QA: it opened two tabs, showed a false error, and could confirm a removal or change the next video |
| 9d2a458 | A failed save is tried again with the next change | Review: the change stayed unsaved |
| 9d2a458 | Clearer text when the videos of a view are hidden as watched | QA: Watch later looked empty |
| 91c0a1a | "See channels" and "Add channels" buttons | Shortcuts to the page the message is about |

Deviation: Y1–Y9, the shell and CI went into one large commit (91c0a1a) instead of small steps, and the M2 core was written during M1.

## Blocked

(none)

## Facts checked

- Package and crate versions, licences and peer ranges: npm and crates.io registries (2026-12-23). `typescript-eslint` 8.77 needs TypeScript < 6.1, so TypeScript 6.0 is used.
- Real YouTube responses (curl): feed XML, `/@`, `/c/`, `/user/`, `/channel/` pages; unknown handle → 404; unknown channel id → page 200 without a canonical title, feed 404. `CLAUDE.md` says only registries and GitHub are reachable, but this environment's allow-list also includes `www.youtube.com` and `i.ytimg.com`. Used for manual checks only.

## Milestone handoffs

### M0
1. **Completed:** ADR-0001, test plan, first decisions.
2. **Not done:** nothing.
3. **Commands run:** registry queries, curl format checks (0).
4. **Issues found:** none.
5. **Rules followed:** none broken.

### M1 and M2
1. **Completed:** all Must, Should and Could features; real feeds checked in the compiled Linux app: a real channel added by handle, its videos and thumbnails shown, an unknown handle and a video link refused.
2. **Not done:** Windows checks.
3. **Commands run:** `npm run lint` (0), `npm run typecheck` (0), `npm test` (0), `npx playwright test` (0), `cargo test`, `cargo clippy -D warnings`, `cargo fmt --check` (0).
4. **Issues found:** see the review and QA rows above.
5. **Rules followed:** one deviation, the large commit.

### M3 and M4
1. **Completed:** CI, release workflow, installers, budgets, README, final review and QA, fixes.
2. **Not done:** no release was published (needs a tag, which is the owner's to push); manual checks on a normal Windows PC.
3. **Commands run:** `npm run lint`, `typecheck`, `npm test`, `npm run e2e`, `npm run licences`, `cargo fmt`, `clippy`, `test` (all 0), here and in CI.
4. **Issues found:** see the rows above and "Known issues" below.
5. **Rules followed:** one deviation: the M4 checks started before M3 had ended.

## Final report

### Contract coverage

"unit", "e2e" and "rust" are automated tests that carry the contract id in their name. "CI" is a step of the GitHub Actions run of the branch.

| Id | Result | Evidence |
|---|---|---|
| Y-Y1-01 | pass | unit `channelResolver`, e2e `channels` |
| Y-Y1-02 | pass | unit `channelResolver` (`/@`, `/c/`, `/user/`); a real handle in the Windows and Linux apps |
| Y-Y1-03 | pass | unit `channelResolver`, e2e `channels` |
| Y-Y1-04 | pass | unit `takeout`, e2e `channels` |
| Y-Y1-05 | pass | unit `takeout`, e2e `channels` |
| Y-Y1-06 | pass | unit `store`, e2e `channels` |
| Y-Y2-01 | pass | unit `categories`, e2e `categories` |
| Y-Y2-02, 03 | pass | unit `categories` |
| Y-Y2-04 | pass | e2e `channels` |
| Y-Y3-01 | pass | unit `feed`, `feedParser`; e2e `feed-happy` |
| Y-Y3-02 | pass | unit `feed` |
| Y-Y3-03 | pass | unit `timeAgo`, e2e `feed-happy` |
| Y-Y3-04 | pass | unit `store`, `limit`; e2e `feed` |
| Y-Y3-05 | pass | unit `store`, e2e `feed`. The 15 s timeout itself is a setting in `youtube.rs`, not tested |
| Y-Y3-06 | pass | unit `store`, e2e `feed` |
| Y-Y3-07 | owner to confirm | CI installs the Windows app and adds a real channel in it: worked |
| Y-Y3-08 | pass | unit `feedParser`, e2e `feed` |
| Y-Y4-01 | pass | unit `store`, rust `youtube`, e2e `lists`, `ux`. Tests stop at the hand-over to Windows: the browser window opening is for the owner to see |
| Y-Y4-02 | pass | unit `store` |
| Y-Y5-01, 02, 03 | pass | unit `store`, `feed`; e2e `lists` |
| Y-Y6-01, 02 | pass | unit `store`, `feed`; e2e `lists` |
| Y-Y7-01, 02 | pass | unit `feed`, `feedParser`; e2e `feed` |
| Y-Y8-01, 02 | pass | unit `backup`, e2e `settings`. The desktop save window was not exercised |
| Y-Y9-01 | pass | unit `feed`, e2e `feed` |
| Y-S-01 | pass | unit `store`, rust `files`, e2e `settings` |
| Y-S-02 | pass | unit `store`, rust `files`, e2e `settings` |
| Y-S-03 | pass | README, "Your data" |
| N1 | partial | CI builds the Windows installer and installs it for the current user. `release.yml` is written but has never run, because no tag was pushed |
| N2 | pass | CI: 3.3 MB; the build fails above 20 MB |
| N3 | owner to confirm | CI: 71 MB private memory |
| N4 | owner to confirm | CI: 0.6 s, but 8.6 s the first time ever |
| N5 | pass | rust `youtube` (hosts and redirects), unit `security`, e2e `settings`. WebView2's own background traffic is switched off by arguments, not observed |
| N6 | pass | Review; none in the code or dependencies |
| N7 | pass | e2e `ux`: keyboard, focus, contrast, 360 to 1920 px, 125% and 150%, confirmations |
| N8 | pass | Lint rule on `src/core`, `docs/ARCHITECTURE.md`. No Android build was tried |
| N9 | pass | CI on push and pull request; coverage of `src/core` is 99.7% of lines. Branch protection is a repository setting for the owner |
| N10 | partial | Lockfiles; `check-licences.mjs` in CI. Five packages inside Tauri and one build tool are MPL-2.0, which the contract does not list (decision 15) |
| N11 | pass | README, CHANGELOG, LICENSE, issue template |
| N12 | pass | `src/strings/en.ts`, enforced by lint |

### Budgets

| Budget | Measured | Where |
|---|---|---|
| Download ≤ 20 MB | 3.3 MB | CI, Windows |
| Idle memory ≤ 200 MB, 100 channels | 71 MB private; 335 MB if memory shared between its 7 processes is counted each time | CI, Windows. Owner to measure (`docs/MEASURING.md`) |
| Usable ≤ 2 s | 0.6 s on the second start; **8.6 s on the very first**, while WebView2 creates its profile | CI, Windows. Owner to measure |
| Refresh of 100 channels ≤ 30 s | Not timed in the app. 100 requests for one real feed, 6 at a time, took 2.2 s | Linux, with curl. Owner to measure |

### Unrequested changes

Dark colours, count of hidden videos, accent-insensitive search, "Show more" after 60 videos, single running copy, macOS and Linux builds, a screenshot script, double clicks counted as one click, retry of failed saves. Reasons are in `eval/RUN_LOG.md`. Process deviation: features Y1 to Y9 went into one large commit.

### Blocked

Nothing. Left for the owner: merge, push the tag `v1.0.0` to publish the first release, and do the checks in `docs/MEASURING.md`.

### Known issues

- The first start after installing can take several seconds.
- The installer is unsigned, so Windows and the browser show warnings (the README explains them).
- macOS and Linux installers are built, but only the Linux program was opened, and only on the build machine.
- In a narrow window, Escape does not close the menu.
- On a channel row, Tab reaches **Remove** before the category choices opened by **Categories**.

### Usage

From `eval/token_report.py` just before the pull request, at list prices:

| group | sessions | requests | total tokens | cache-read % | output | subagent share | est. cost USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1b9d6cef / main | 1 | 61 | 15.78M | 97% | 131.5k | 0% | 14.66 |
| 1b9d6cef / agent-aaffd4652a0a9db5c | 1 | 7 | 583.8k | 75% | 14.7k | 100% | 1.40 |
| 1b9d6cef / agent-a4f5d37ae28c0bf78 | 1 | 6 | 493.8k | 71% | 14.4k | 100% | 1.35 |
| 1b9d6cef / agent-a5da252177ad400e1 | 1 | 28 | 2.00M | 93% | 40.0k | 100% | 1.03 |
| 1b9d6cef / agent-a3c5f63da6ca552e4 | 1 | 23 | 1.25M | 91% | 30.1k | 100% | 0.73 |
| 1b9d6cef / agent-a7af83fdda946cc5b | 1 | 7 | 326.5k | 75% | 23.5k | 100% | 0.43 |
| 1b9d6cef / agent-ad23ee63ce86442d0 | 1 | 6 | 224.8k | 63% | 23.2k | 100% | 0.41 |
| 1b9d6cef / agent-a104482314d4a295e | 1 | 4 | 142.9k | 56% | 9.7k | 100% | 0.25 |

Total: 20.80M tokens, ~$20.26 at list price across 8 transcripts.
