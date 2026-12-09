#!/usr/bin/env python3
"""Summarise k6 --summary-export files from the perf workflow as a markdown table.

Usage: perf-summary.py <results dir>
Reads contention-*.json (booking race) and availability.json (search load) if present.
Exits non-zero if a contention run broke correctness: a 5xx, or created != 10 per run.
"""
import json
import pathlib
import sys

SLOTS_PER_RUN = 10


def ms(v):
    return f"{v:.0f} ms"


def trend(metrics, *names):
    for name in names:
        if name in metrics:
            return metrics[name]
    return {}


def main(results: pathlib.Path) -> int:
    lines = ["### Performance (k6, GitHub runner)", ""]
    ok = True

    runs = sorted(results.glob("contention-*.json"))
    if not runs:
        print("No contention results found: k6 did not write its summary (see the k6 step log).")
        return 1
    if runs:
        lines += [
            "**Booking contention**: 50 VUs, 500 attempts racing for 10 room/date slots.",
            "",
            "| Run | Requests | p50 | p90 | p95 | p99 | Created | 409s | Failed checks |",
            "|---|---|---|---|---|---|---|---|---|",
        ]
        p95s = []
        for run in runs:
            m = json.loads(run.read_text())["metrics"]
            d = trend(m, "http_req_duration{name:create}", "http_req_duration")
            created = m.get("bookings_created", {}).get("count", 0)
            conflicts = m.get("bookings_conflict", {}).get("count", 0)
            failed = m.get("checks", {}).get("fails", 0)
            p95s.append(d.get("p(95)", 0))
            lines.append(
                f"| {run.stem.split('-')[-1]} | {created + conflicts + failed} | {ms(d.get('med', 0))} "
                f"| {ms(d.get('p(90)', 0))} | {ms(d.get('p(95)', 0))} | {ms(d.get('p(99)', 0))} "
                f"| {created} | {conflicts} | {failed} |"
            )
            if failed or created != SLOTS_PER_RUN:
                ok = False
        p95s.sort()
        lines += ["", f"Median p95 over {len(p95s)} runs: **{ms(p95s[len(p95s) // 2])}**", ""]

    avail = results / "availability.json"
    if avail.exists():
        m = json.loads(avail.read_text())["metrics"]
        d = trend(m, "http_req_duration{name:availability}", "http_req_duration")
        reqs = m.get("http_reqs", {})
        errors = m.get("http_req_failed", {}).get("value", 0)
        lines += [
            "**Availability search**: ramp to 50 VUs.",
            "",
            "| Requests | req/s | p50 | p95 | p99 | Errors |",
            "|---|---|---|---|---|---|",
            f"| {reqs.get('count', 0)} | {reqs.get('rate', 0):.0f} | {ms(d.get('med', 0))} | {ms(d.get('p(95)', 0))} "
            f"| {ms(d.get('p(99)', 0))} | {errors * 100:.2f}% |",
            "",
        ]

    if not ok:
        lines.append("**Correctness failed**: a run had a 5xx or did not create exactly 10 bookings.")
    print("\n".join(lines))
    return 0 if ok else 1


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(pathlib.Path(sys.argv[1])))
