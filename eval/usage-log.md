# Usage log: YouTube Sorter, run 1

Output of `python3 eval/token_report.py --by agent --redact` at the end of each milestone (metadata only).

## M0 · 2026-12-23T17:15:26Z

## Token report by agent (API-equivalent list prices)

| group | sessions | requests | total tokens | cache-read % | output | subagent share | est. cost USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1b9d6cef / main | 1 | 5 | 585.0k | 68% | 17.3k | 0% | 2.32 |

Total: 585.0k tokens, ~$2.32 at list price across 1 transcripts.

## M1 · 2026-12-23T17:26:11Z

## Token report by agent (API-equivalent list prices)

| group | sessions | requests | total tokens | cache-read % | output | subagent share | est. cost USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1b9d6cef / main | 1 | 20 | 3.62M | 90% | 86.8k | 0% | 6.49 |
| 1b9d6cef / agent-a7af83fdda946cc5b | 1 | 7 | 326.5k | 75% | 23.5k | 100% | 0.43 |
| 1b9d6cef / agent-ad23ee63ce86442d0 | 1 | 6 | 224.8k | 63% | 23.2k | 100% | 0.41 |
| 1b9d6cef / agent-a104482314d4a295e | 1 | 4 | 142.9k | 56% | 9.7k | 100% | 0.25 |

Total: 4.32M tokens, ~$7.57 at list price across 4 transcripts.
