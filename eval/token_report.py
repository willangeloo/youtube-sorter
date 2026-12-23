#!/usr/bin/env python3
"""token_report.py - token and cost report from Claude Code session transcripts.

Privacy: reads ONLY usage metadata (model, token counts, ids, timestamps,
session titles) from the JSONL transcripts Claude Code writes under
~/.claude/projects/. It never reads, stores or prints message content.

Examples
  python bench/token_report.py                          # all projects, by session
  python bench/token_report.py --by project --redact    # safe to paste/commit
  python bench/token_report.py --project pomodoro --runs bench/runs.csv --by arm
  python bench/token_report.py --profile                # calibration stats for cost_model.py
  python bench/token_report.py --csv out.csv            # one row per (session, agent)

Requires Python 3.9+, standard library only.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import statistics
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_PRICING = HERE / "pricing.json"
DEFAULT_ROOT = Path.home() / ".claude" / "projects"
TOKEN_FIELDS = ("input", "cw5m", "cw1h", "cr", "output", "thinking")


# ---------------------------------------------------------------- pricing
def load_pricing(path: Path) -> dict:
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)["models"]


def rates_for(pricing: dict, model: str, prompt_tokens: int) -> dict | None:
    rates = pricing.get(model)
    if rates is None:  # tolerate dated or suffixed ids, longest prefix wins
        matches = [k for k in pricing if model.startswith(k)]
        rates = pricing[max(matches, key=len)] if matches else None
    if rates and "long_context" in rates and prompt_tokens > rates["long_context"]["threshold"]:
        return rates["long_context"]
    return rates


def cost_of(rec: dict, pricing: dict) -> float | None:
    prompt = rec["input"] + rec["cw5m"] + rec["cw1h"] + rec["cr"]
    r = rates_for(pricing, rec["model"], prompt)
    if r is None:
        return None
    return (rec["input"] * r["input"] + rec["cw5m"] * r["cache_write_5m"]
            + rec["cw1h"] * r["cache_write_1h"] + rec["cr"] * r["cache_read"]
            + rec["output"] * r["output"]) / 1_000_000


# ---------------------------------------------------------------- parsing
def iter_transcripts(root: Path, project_filter: str | None):
    """Yield (path, project, session_id, agent_id). Subagent transcripts live in
    <project>/<session>/subagents/agent-*.jsonl and are attributed to <session>."""
    for path in sorted(root.rglob("*.jsonl")):
        rel = path.relative_to(root)
        project = rel.parts[0]
        if project_filter and project_filter.lower() not in project.lower():
            continue
        if len(rel.parts) >= 4 and rel.parts[-2] == "subagents":
            yield path, project, rel.parts[-3], path.stem
        else:
            yield path, project, path.stem, "main"


def parse_transcript(path: Path) -> tuple[dict, dict]:
    """Return ({message_id: usage record}, meta). One API response is written as
    several lines (one per content block) that repeat the same usage, so records
    are de-duplicated by message id, keeping the line with the largest output."""
    msgs: dict = {}
    meta = {"title": None, "first": None, "last": None}
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            try:
                d = json.loads(line)
            except json.JSONDecodeError:
                continue
            kind = d.get("type")
            if kind == "custom-title" and d.get("customTitle"):
                meta["title"] = d["customTitle"]
            ts = d.get("timestamp")
            if ts:
                meta["first"] = meta["first"] or ts
                meta["last"] = ts
            if kind != "assistant":
                continue
            m = d.get("message") or {}
            u = m.get("usage")
            model = m.get("model") or "unknown"
            if not u or model == "<synthetic>":
                continue
            mid = m.get("id") or d.get("requestId") or d.get("uuid")
            out = u.get("output_tokens") or 0
            if mid in msgs and out < msgs[mid]["output"]:
                continue
            cc = u.get("cache_creation") or {}
            w5, w1 = cc.get("ephemeral_5m_input_tokens"), cc.get("ephemeral_1h_input_tokens")
            if w5 is None and w1 is None:  # older transcripts: assume 5-minute writes
                w5, w1 = u.get("cache_creation_input_tokens") or 0, 0
            msgs[mid] = {
                "model": model,
                "input": u.get("input_tokens") or 0,
                "cw5m": w5 or 0,
                "cw1h": w1 or 0,
                "cr": u.get("cache_read_input_tokens") or 0,
                "output": out,
                "thinking": (u.get("output_tokens_details") or {}).get("thinking_tokens") or 0,
            }
    return msgs, meta


# ---------------------------------------------------------------- model
def empty_row() -> dict:
    row = {f: 0 for f in TOKEN_FIELDS}
    row.update(requests=0, cost=0.0, unpriced=0, models=set(), ctx=[], outs=[])
    return row


def add(row: dict, rec: dict, pricing: dict) -> None:
    for f in TOKEN_FIELDS:
        row[f] += rec[f]
    row["requests"] += 1
    row["models"].add(rec["model"])
    row["ctx"].append(rec["input"] + rec["cw5m"] + rec["cw1h"] + rec["cr"])
    row["outs"].append(rec["output"])
    c = cost_of(rec, pricing)
    if c is None:
        row["unpriced"] += 1
    else:
        row["cost"] += c


def total_tokens(row: dict) -> int:
    return row["input"] + row["cw5m"] + row["cw1h"] + row["cr"] + row["output"]


def fresh_tokens(row: dict) -> int:
    """Tokens processed at full price (everything except cache reads)."""
    return row["input"] + row["cw5m"] + row["cw1h"] + row["output"]


def redact(name: str) -> str:
    return "p-" + hashlib.sha256(name.encode()).hexdigest()[:8]


def load_runs(path: Path | None) -> dict:
    """runs.csv (written by scripts/agent.sh): session_id,arm,role,task,started_at."""
    if not path:
        return {}
    with open(path, newline="", encoding="utf-8") as fh:
        return {r["session_id"]: r for r in csv.DictReader(fh)}


def fmt(n: float) -> str:
    if n >= 1_000_000:
        return f"{n / 1_000_000:.2f}M"
    if n >= 1_000:
        return f"{n / 1_000:.1f}k"
    return f"{n:.0f}"


# ---------------------------------------------------------------- main
def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", type=Path, default=DEFAULT_ROOT, help="transcripts root (default ~/.claude/projects)")
    ap.add_argument("--project", help="substring filter on the project folder name")
    ap.add_argument("--since", help="ISO date; skip sessions whose last activity is earlier")
    ap.add_argument("--pricing", type=Path, default=DEFAULT_PRICING)
    ap.add_argument("--runs", type=Path, help="runs.csv mapping session_id -> arm/role/task")
    ap.add_argument("--by", default="session", choices=["session", "agent", "project", "model", "arm", "role", "task"])
    ap.add_argument("--redact", action="store_true", help="hash project names and drop titles (for sharing)")
    ap.add_argument("--csv", type=Path, help="write one row per (session, agent) to this CSV")
    ap.add_argument("--profile", action="store_true", help="print calibration stats for cost_model.py")
    ap.add_argument("--top", type=int, default=25)
    args = ap.parse_args()

    if not args.root.exists():
        print(f"No transcripts at {args.root}", file=sys.stderr)
        return 1
    pricing = load_pricing(args.pricing)
    runs = load_runs(args.runs)

    units = []  # one per (session, agent)
    for path, project, session, agent in iter_transcripts(args.root, args.project):
        msgs, meta = parse_transcript(path)
        if not msgs:
            continue
        if args.since and meta["last"] and meta["last"][:10] < args.since:
            continue
        row = empty_row()
        for rec in msgs.values():
            add(row, rec, pricing)
        run = runs.get(session, {})
        row.update(project=redact(project) if args.redact else project, session=session, agent=agent,
                   title=None if args.redact else meta["title"], first=meta["first"], last=meta["last"],
                   arm=run.get("arm", "-"), role=run.get("role", "-"), task=run.get("task", "-"))
        units.append(row)

    if not units:
        print("No usage records found for this filter.")
        return 0

    if args.csv:
        cols = ["project", "session", "agent", "arm", "role", "task", "title", "first", "last", "requests",
                *TOKEN_FIELDS, "total_tokens", "fresh_tokens", "cost_usd", "unpriced_requests", "models"]
        with open(args.csv, "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(cols)
            for u in units:
                w.writerow([u["project"], u["session"], u["agent"], u["arm"], u["role"], u["task"], u["title"],
                            u["first"], u["last"], u["requests"], *[u[f] for f in TOKEN_FIELDS],
                            total_tokens(u), fresh_tokens(u), round(u["cost"], 4), u["unpriced"],
                            ";".join(sorted(u["models"]))])
        print(f"wrote {args.csv}")

    # group
    groups: dict = defaultdict(lambda: {"row": empty_row(), "sub": empty_row(), "n": set(), "label": ""})
    for u in units:
        if args.by == "session":
            key = u["session"]
            label = f"{u['project'][:28]} / {(u['title'] or u['session'][:8])[:30]}"
        elif args.by == "agent":
            key = (u["session"], u["agent"])
            label = f"{u['session'][:8]} / {u['agent']}"
        elif args.by == "model":
            key = ";".join(sorted(u["models"]))
            label = key
        else:
            key = u[args.by]
            label = str(key)
        g = groups[key]
        g["label"] = label
        g["n"].add(u["session"])
        for tgt in ([g["row"], g["sub"]] if u["agent"] != "main" else [g["row"]]):
            for f in TOKEN_FIELDS:
                tgt[f] += u[f]
            tgt["requests"] += u["requests"]
            tgt["cost"] += u["cost"]
            tgt["unpriced"] += u["unpriced"]
            tgt["models"] |= u["models"]
            tgt["ctx"] += u["ctx"]
            tgt["outs"] += u["outs"]

    ordered = sorted(groups.values(), key=lambda g: g["row"]["cost"], reverse=True)
    print(f"\n## Token report by {args.by} (API-equivalent list prices)\n")
    print("| group | sessions | requests | total tokens | cache-read % | output | subagent share | est. cost USD |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|")
    for g in ordered[: args.top]:
        r, s = g["row"], g["sub"]
        tt = total_tokens(r)
        crp = 100 * r["cr"] / tt if tt else 0
        sub = 100 * total_tokens(s) / tt if tt else 0
        flag = "*" if r["unpriced"] else ""
        print(f"| {g['label']} | {len(g['n'])} | {r['requests']} | {fmt(tt)} | {crp:.0f}% | {fmt(r['output'])} | {sub:.0f}% | {r['cost']:.2f}{flag} |")
    all_cost = sum(g["row"]["cost"] for g in groups.values())
    all_tok = sum(total_tokens(g["row"]) for g in groups.values())
    print(f"\nTotal: {fmt(all_tok)} tokens, ~${all_cost:.2f} at list price across {len(units)} transcripts.")
    if any(g["row"]["unpriced"] for g in groups.values()):
        print("* some requests used a model missing from pricing.json (cost excludes them).")

    if args.profile:
        mains = [u for u in units if u["agent"] == "main" and u["requests"] >= 5]
        subs = [u for u in units if u["agent"] != "main"]
        print("\n## Calibration profile (sessions with >= 5 requests)\n")

        def stats(label, rows):
            if not rows:
                print(f"- {label}: none")
                return
            req = [u["requests"] for u in rows]
            ctx = [c for u in rows for c in u["ctx"]]
            out = [o for u in rows for o in u["outs"]]
            first_ctx = [u["ctx"][0] for u in rows if u["ctx"]]
            cost = [u["cost"] for u in rows]
            growth = [(u["ctx"][-1] - u["ctx"][0]) / max(1, u["requests"] - 1) for u in rows if len(u["ctx"]) > 1]
            cr_share = sum(u["cr"] for u in rows) / max(1, sum(total_tokens(u) for u in rows))
            print(f"- {label}: n={len(rows)} | requests/session median {statistics.median(req):.0f} (p75 {sorted(req)[int(0.75 * (len(req) - 1))]}) "
                  f"| start context median {fmt(statistics.median(first_ctx))} | context growth/request median {fmt(statistics.median(growth)) if growth else '-'} "
                  f"| context/request median {fmt(statistics.median(ctx))} | output/request median {fmt(statistics.median(out))} "
                  f"| cache-read share {100 * cr_share:.0f}% | cost/session median ${statistics.median(cost):.2f}")

        stats("main sessions", mains)
        stats("subagent runs", subs)
        with_sub = {u["session"] for u in subs}
        a = [u["cost"] + sum(s["cost"] for s in subs if s["session"] == u["session"]) for u in mains if u["session"] in with_sub]
        b = [u["cost"] for u in mains if u["session"] not in with_sub]
        if a and b:
            print(f"- sessions using subagents: median ${statistics.median(a):.2f} (n={len(a)}) vs without: ${statistics.median(b):.2f} (n={len(b)}) - observational, not controlled")
    return 0


if __name__ == "__main__":
    sys.exit(main())
