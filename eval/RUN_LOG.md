# Run log: YouTube Sorter, run 1 (solo + subagents)

- **Arm:** solo + subagents · **Surface:** Claude Code cloud session
- **Model / effort at start:** Claude Opus 5.6 · medium
- **Start time:** 2026-12-23T17:12:28Z
- **Contract version:** 1.0

## Next step

M2: check the Linux app for real, then `reviewer` and `qa-tester`; fix must-fix findings. Then README, ARCHITECTURE, MEASURING, CHANGELOG, screenshots, CI results.

## Milestones

| Milestone | Start (UTC) | End (UTC) | Test runs | Red→green fixes | Stalls | Notes |
|---|---|---|---:|---:|---:|---|
| M0 Plan | 2026-12-23T17:12:28Z | 2026-12-23T17:15:26Z | 0 | 0 | 0 | Stack chosen; real feed and page formats checked with curl |
| M1 First runnable build | 2026-12-23T17:15:26Z | 2026-12-23T17:23:30Z | 4 | 3 | 0 | Happy-path e2e first green at about 17:23; the core for M2 was written in the same step |
| M2 Must features | 2026-12-23T17:23:30Z | | | | | |
| M3 Release & non-functional | | | | | | |
| M4 Final QA & PR | | | | | | |

## Subagent calls

| Time (UTC) | Subagent | Task | Contract ids | Result (one line) |
|---|---|---|---|---|
| 17:17–17:18 | test-writer | Feed, parser, time tests and M1 e2e | Y-Y3-01/02/03/08, Y-Y5-03, Y-Y6-02, Y-Y7, Y-Y9 | 26 unit tests failing on stubs, 1 e2e written |
| 17:17–17:20 | test-writer | Store, channels, categories, backup tests | Y-Y1, Y-Y2, Y-Y3-04/05/06, Y-Y4, Y-Y5, Y-Y6, Y-Y8, Y-S, N5 | 95 failing on stubs; 6 CSP tests already green because the config existed by then |
| 17:17–17:19 | test-writer | Interface tests | ui items, N5, N7 | 34 e2e written, not run before the interface existed |

## Failure modes

| Time (UTC) | Type | What happened | How it was resolved |
|---|---|---|---|
| 17:24 | Bug caught by tests | CSS class `open` was used for the title button and the narrow menu, which hid half of the menu at 360 px | Renamed the title class |

## Unrequested changes

| Commit | What | Why |
|---|---|---|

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

## Final report
