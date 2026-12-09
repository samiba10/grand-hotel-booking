#!/usr/bin/env python3
"""Coverage summary for CI.

Reads the JaCoCo CSV reports (one per backend module, plus the aggregate) and the Vitest
json-summary, then writes:
  - <out>/summary.md          markdown table (job summary + PR comment)
  - <out>/backend.json        shields.io endpoint badge (aggregate line coverage)
  - <out>/frontend.json       shields.io endpoint badge (frontend line coverage)

Usage: coverage-summary.py <repo root> <out dir>
"""
import csv
import json
import pathlib
import sys

MARKER = "<!-- coverage-summary -->"
MODULES = [
    ("common-lib", "libs/common-lib"),
    ("auth-service", "services/auth-service"),
    ("fx-service", "services/fx-service"),
    ("pricing-service", "services/pricing-service"),
    ("booking-service", "services/booking-service"),
    ("gateway-service", "services/gateway-service"),
]


def jacoco(csv_path: pathlib.Path):
    """Return (covered, total) lines and branches summed over a JaCoCo CSV."""
    lc = lm = bc = bm = 0
    with csv_path.open(newline="") as f:
        for row in csv.DictReader(f):
            lc += int(row["LINE_COVERED"])
            lm += int(row["LINE_MISSED"])
            bc += int(row["BRANCH_COVERED"])
            bm += int(row["BRANCH_MISSED"])
    return (lc, lc + lm), (bc, bc + bm)


def pct(covered: int, total: int) -> float:
    return 100.0 * covered / total if total else 0.0


def cell(pair) -> str:
    covered, total = pair
    return f"{pct(covered, total):.1f}% ({covered}/{total})"


def colour(p: float) -> str:
    return "brightgreen" if p >= 90 else "green" if p >= 80 else "yellow" if p >= 60 else "orange" if p >= 40 else "red"


def badge(label: str, p: float) -> dict:
    return {"schemaVersion": 1, "label": label, "message": f"{p:.0f}%", "color": colour(p)}


def main(root: pathlib.Path, out: pathlib.Path) -> int:
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for name, path in MODULES:
        report = root / path / "target/site/jacoco/jacoco.csv"
        if report.exists():
            lines, branches = jacoco(report)
            rows.append(f"| {name} | {cell(lines)} | {cell(branches)} |")
        else:
            rows.append(f"| {name} | no report | no report |")

    agg = root / "coverage-report/target/site/jacoco-aggregate/jacoco.csv"
    backend_pct = None
    if agg.exists():
        lines, branches = jacoco(agg)
        backend_pct = pct(*lines)
        rows.append(f"| **backend, all tests** | **{cell(lines)}** | **{cell(branches)}** |")

    fe = root / "frontend/coverage/coverage-summary.json"
    frontend_pct = None
    if fe.exists():
        total = json.loads(fe.read_text())["total"]
        frontend_pct = total["lines"]["pct"]
        rows.append(
            f"| **frontend** | **{cell((total['lines']['covered'], total['lines']['total']))}** "
            f"| **{cell((total['branches']['covered'], total['branches']['total']))}** |"
        )

    md = "\n".join(
        [
            MARKER,
            "### Coverage",
            "",
            "| Module | Lines | Branches |",
            "|---|---|---|",
            *rows,
            "",
            "Per-module rows count each module's own tests. \"backend, all tests\" is the JaCoCo aggregate,"
            " which also credits common-lib for the services' integration tests.",
            "Floors are enforced by `jacoco:check` (per module) and Vitest thresholds; see docs/testing.md.",
            "",
        ]
    )
    (out / "summary.md").write_text(md)
    if backend_pct is not None:
        (out / "backend.json").write_text(json.dumps(badge("backend coverage", backend_pct)))
    if frontend_pct is not None:
        (out / "frontend.json").write_text(json.dumps(badge("frontend coverage", frontend_pct)))
    print(md)
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    sys.exit(main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])))
