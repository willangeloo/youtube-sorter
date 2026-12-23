# Evaluation protocol (run 1: solo + subagents)

This repo is also an experiment: how well does one agent with subagents build a small app from a written contract? Record what happens honestly. A missing or failed item, written down, is better than a hidden one.

Get timestamps with `date -u +%FT%TZ`.

## Milestones

| Milestone | Done when |
|---|---|
| **M0 Plan** | `docs/adr/0001-stack.md` and `docs/TEST_PLAN.md` written; no app code yet |
| **M1 First runnable build** | the app opens and shows videos for one category from a fixture feed (Y3 happy path); tests for it pass. Its time is **time to first runnable build** |
| **M2 Must features** | Every Must item in the contract has passing tests; `reviewer` and `qa-tester` have run, and all must-fix findings are fixed |
| **M3 Release & non-functional** | CI runs on push and pull request; a release workflow builds the Windows download on a `v*` tag; budgets measured or documented; README install guide for non-technical friends |
| **M4 Final QA & PR** | A fresh `reviewer` and `qa-tester` pass over the whole contract; fixes done; final report written; one pull request opened |

## What to record in `eval/RUN_LOG.md`

1. **Milestone times:** start and end of each milestone.
2. **Cycles:** per milestone, how many test runs, how many red→green fixes, and any **stall** (the same failure 3 or more times in a row).
3. **Subagent calls:** one line each: subagent, task, contract ids, result (one-line handoff summary).
4. **Failure modes:** any loop/stall, stale state, hallucinated API or package (something that didn't exist or didn't work as assumed), conflicting edits, a decision forgotten after context compaction, a single step that produced a huge output.
5. **Unrequested changes:** anything changed that the current contract item didn't ask for, with the reason.
6. **Blocked:** anything that needs the owner.
7. **Next step:** always kept current.

## 5-field handoff (every subagent, and you at each milestone)

1. **Completed:** what was done, with contract ids.
2. **Not done:** what is left or partial.
3. **Commands run:** each command with its exit code.
4. **Issues found:** bugs, risks, doubts.
5. **Rules followed:** any deviation from `CLAUDE.md`, or "none".

## Usage

At the end of each milestone, run:

```bash
python3 eval/token_report.py --by agent --redact
```

and append the output, with the milestone and time, to `eval/usage-log.md`. It reads only usage metadata (token counts, model) from this session's transcripts, never content. If it finds no records, write "not available" and what you tried. Don't spend more than a couple of commands on this.
