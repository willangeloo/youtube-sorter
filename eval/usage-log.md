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

## M2 · 2026-12-23T17:35:19Z

## Token report by agent (API-equivalent list prices)

| group | sessions | requests | total tokens | cache-read % | output | subagent share | est. cost USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1b9d6cef / main | 1 | 35 | 7.60M | 94% | 111.4k | 0% | 9.63 |
| 1b9d6cef / agent-a4f5d37ae28c0bf78 | 1 | 6 | 493.8k | 71% | 14.4k | 100% | 1.35 |
| 1b9d6cef / agent-a3c5f63da6ca552e4 | 1 | 23 | 1.25M | 91% | 30.1k | 100% | 0.73 |
| 1b9d6cef / agent-a7af83fdda946cc5b | 1 | 7 | 326.5k | 75% | 23.5k | 100% | 0.43 |
| 1b9d6cef / agent-ad23ee63ce86442d0 | 1 | 6 | 224.8k | 63% | 23.2k | 100% | 0.41 |
| 1b9d6cef / agent-a104482314d4a295e | 1 | 4 | 142.9k | 56% | 9.7k | 100% | 0.25 |

Total: 10.04M tokens, ~$12.80 at list price across 6 transcripts.

## M3 and M4 · 2026-12-23T17:54:55Z

The two overlapped, so one report covers both. It is cumulative, like the others.

## Token report by agent (API-equivalent list prices)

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

## v0.2.0 · 2026-12-26T14:04:51Z

Cumulative again: it includes everything after run 1 too (the release fix, questions, the handoff and the evaluation report), not only v0.2.0.


## Token report by agent (API-equivalent list prices)

| group | sessions | requests | total tokens | cache-read % | output | subagent share | est. cost USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1b9d6cef / main | 1 | 143 | 36.67M | 95% | 245.7k | 0% | 40.67 |
| 1b9d6cef / agent-aaffd4652a0a9db5c | 1 | 7 | 583.8k | 75% | 14.7k | 100% | 1.40 |
| 1b9d6cef / agent-a4f5d37ae28c0bf78 | 1 | 6 | 493.8k | 71% | 14.4k | 100% | 1.35 |
| 1b9d6cef / agent-a5da252177ad400e1 | 1 | 28 | 2.00M | 93% | 40.0k | 100% | 1.03 |
| 1b9d6cef / agent-a306dc53f203f8ade | 1 | 5 | 297.8k | 63% | 11.1k | 100% | 0.99 |
| 1b9d6cef / agent-ae8834c2ee644a442 | 1 | 19 | 1.43M | 90% | 27.5k | 100% | 0.82 |
| 1b9d6cef / agent-a3c5f63da6ca552e4 | 1 | 23 | 1.25M | 91% | 30.1k | 100% | 0.73 |
| 1b9d6cef / agent-aaa53d1036f168860 | 1 | 6 | 322.0k | 67% | 27.5k | 100% | 0.51 |
| 1b9d6cef / agent-a71fbc0068916f8db | 1 | 8 | 464.0k | 78% | 21.0k | 100% | 0.48 |
| 1b9d6cef / agent-a7af83fdda946cc5b | 1 | 7 | 326.5k | 75% | 23.5k | 100% | 0.43 |
| 1b9d6cef / agent-ad23ee63ce86442d0 | 1 | 6 | 224.8k | 63% | 23.2k | 100% | 0.41 |
| 1b9d6cef / agent-a104482314d4a295e | 1 | 4 | 142.9k | 56% | 9.7k | 100% | 0.25 |

Total: 44.20M tokens, ~$49.07 at list price across 12 transcripts.
