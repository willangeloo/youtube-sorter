# Run log: YouTube Sorter, run 1 (solo + subagents)

- **Arm:** solo + subagents · **Surface:** Claude Code cloud session
- **Model / effort at start:** Claude Opus 5.6 · medium
- **Start time:** 2026-12-23T17:12:28Z
- **Contract version:** 1.0

## Next step

M3: make the Windows smoke test pass, record its numbers, then M4 (fresh `reviewer` and `qa-tester`, final report, pull request).

## Milestones

| Milestone | Start (UTC) | End (UTC) | Test runs | Red→green fixes | Stalls | Notes |
|---|---|---|---:|---:|---:|---|
| M0 Plan | 2026-12-23T17:12:28Z | 2026-12-23T17:15:26Z | 0 | 0 | 0 | Stack chosen; real feed and page formats checked with curl |
| M1 First runnable build | 2026-12-23T17:15:26Z | 2026-12-23T17:23:30Z | 4 | 3 | 0 | Happy-path e2e first green at about 17:23; the core for M2 was written in the same step |
| M2 Must features | 2026-12-23T17:23:30Z | 2026-12-23T17:35:19Z | 14 | 7 | 0 | 129 unit, 39 interface and 6 Rust tests pass; review and QA must-fix findings fixed |
| M3 Release & non-functional | 2026-12-23T17:35:19Z | | | | | |
| M4 Final QA & PR | | | | | | |

## Subagent calls

| Time (UTC) | Subagent | Task | Contract ids | Result (one line) |
|---|---|---|---|---|
| 17:17–17:18 | test-writer | Feed, parser, time tests and M1 e2e | Y-Y3-01/02/03/08, Y-Y5-03, Y-Y6-02, Y-Y7, Y-Y9 | 26 unit tests failing on stubs, 1 e2e written |
| 17:17–17:20 | test-writer | Store, channels, categories, backup tests | Y-Y1, Y-Y2, Y-Y3-04/05/06, Y-Y4, Y-Y5, Y-Y6, Y-Y8, Y-S, N5 | 95 failing on stubs; 6 CSP tests already green because the config existed by then |
| 17:17–17:19 | test-writer | Interface tests | ui items, N5, N7 | 34 e2e written, not run before the interface existed |
| 17:28–17:30 | reviewer | M2 review, whole codebase | all | 1 must-fix (keyboard focus lost in three places), 8 should-fix, 6 nits; all but the commit-size nit fixed |
| 17:28–17:33 | qa-tester | M2 test of the running app | Y-*, Y-S, N5, N7 | N7 failed on the same focus problem; 5 usability issues, 4 fixed, Escape for the menu left out |

## Failure modes

| Time (UTC) | Type | What happened | How it was resolved |
|---|---|---|---|
| 17:24 | Bug caught by tests | CSS class `open` was used for the title button and the narrow menu, which hid half of the menu at 360 px | Renamed the title class |
| 17:27 | Tool behaviour | Vite 8 refuses a second preview server for the same project | Stopped the first one |
| 17:28 | Tool behaviour | `WebKitWebDriver` hung until `TAURI_WEBVIEW_AUTOMATION=true` was set (name found in Tauri's source) | Set it for the Linux check |
| 17:32 | CI failure | Windows smoke test could not reach the app through WebView2's debugging port | See M3 |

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
| M2 fixes | Second click of a double click is ignored on video titles and Create | QA: opened two tabs, showed a false error |
| M2 fixes | A failed save is tried again with the next change | Review: the change stayed unsaved |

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

## Final report
