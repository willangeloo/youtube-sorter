# Rules for the agent building YouTube Sorter

This repository is built by one AI coding agent working **alone, with subagents** (evaluation run 1, arm "solo + subagents"). **The owner will not answer questions about the app.** Everything you need is in this repo.

## Read first

1. `docs/BRIEF.md`: what to build and why, constraints, non-goals, decisions already made.
2. `docs/CONTRACT.md`: the acceptance contract, written before any code. The work is judged against it.
3. `eval/README.md`: what to record while you work.

Order of authority: CONTRACT > BRIEF > this file > your own judgment. If two disagree, follow the higher one and log it in `docs/DECISIONS.md`.

## Autonomy

- **Never ask the owner a question and never wait for an answer.** When something is unclear, choose the simplest option that satisfies the contract, record it in `docs/DECISIONS.md` (what, options considered, why, how to change it later), and continue.
- Stop only for something that truly needs the owner: a payment, a credential, a legal agreement, or an action outside this repository. Write it under "Blocked" in `eval/RUN_LOG.md`, finish everything else, and say so in your final report.
- Before any stopping point, update "Next step" in `eval/RUN_LOG.md`, commit and push, so that the message "continue" is enough to resume.

## Milestones (in order)

M0 Plan → M1 First runnable build → M2 Must features → M3 Release & non-functional → M4 Final QA & pull request. Definitions are in `eval/README.md`.

- **M0, before any app code:** choose the stack and write `docs/adr/0001-stack.md` (at least two options compared against the contract's non-functional budgets, the choice, and its consequences), and `docs/TEST_PLAN.md`, mapping every contract id to the test or check that proves it.
- **M1** comes as early as possible: the app opens and shows videos for one category from a fixture feed (Y3 happy path).

## How to work

- **Tests first.** For each contract item, write the failing test before the code (use the `test-writer` subagent). Tests use synthetic fixtures stored in the repo and never need the internet.
- Small steps. Commit with conventional messages (`feat:`, `fix:`, `test:`, `docs:`, `ci:`, `chore:`) that name the contract ids, and push at least after every milestone.
- **Never leave the branch broken.** Every push builds and passes its tests. At a stopping point, commit only what passes.
- Work on the session branch. Open one pull request at the end of M4. The owner merges it.

## Subagents

Use subagents where they save context or give an independent view. This repo defines four in `.claude/agents/`:

- `explorer`: read-only codebase search.
- `test-writer`: failing tests from contract items, before implementation.
- `reviewer`: fresh-context, read-only review of a diff against the contract.
- `qa-tester`: fresh-context testing of the running app in headless Chrome against the contract; never edits code.

Rules:
- **No self-grading.** Code you wrote is checked by `reviewer` and `qa-tester`, at least at M2 and M4. Fix every must-fix finding, then re-check.
- Give each subagent only what it needs: contract ids, files in scope, the question.
- Every subagent ends with the 5-field handoff (`eval/README.md`). Put a one-line summary of each handoff in the run log.
- Never run two subagents that edit the same files at the same time. Run parallel subagents only for read-only work or separate files.
- You may add a subagent in `.claude/agents/` if a job needs one; log it with the reason.

## Scope discipline

- Build what the contract asks. No extra features, no rewrites of working code, no "while I'm here" refactors.
- A change the current contract item didn't ask for (a bug you found, a refactor you needed) goes in its own commit and under "Unrequested changes" in the run log, with the reason. **Undocumented changes count against the run.**
- No tests beyond the test plan, except ones guarding a bug you found (log them).

## Dependencies and facts

- Few, well-maintained, permissively licensed dependencies (MIT, Apache-2.0, BSD, ISC), pinned with a lockfile. No dependency for something a few lines of code can do.
- **Don't guess APIs, versions or tool options.** When unsure, check current documentation (web search/fetch, or the package's own README or docs in the registry) and note in the run log what you checked.
- This environment's network reaches package registries and GitHub only. If a host you need is blocked, log it and find another way; never work around the sandbox.
- The session runs on Linux; Windows builds are produced by GitHub Actions (contract N1).

## Public repository

- This repository is public. Never commit secrets, keys, tokens, personal data, real user data, or anything about the owner. Use synthetic data in tests, fixtures and screenshots.
- No telemetry, analytics, ads or accounts in the app.

## Final report

In the pull request description and at the end of `eval/RUN_LOG.md`:
- contract coverage table: id → pass / partial / fail → evidence (test name or check);
- non-functional budgets: measured value or "owner to measure", and how;
- unrequested changes, blocked items, known issues;
- the usage summary from `eval/token_report.py` (or "not available" and why).
