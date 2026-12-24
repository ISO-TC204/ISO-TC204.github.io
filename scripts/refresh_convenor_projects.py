#!/usr/bin/env python3
"""Refresh convenor project status from ISO Open Data.

Reads the maintained WG/project/limit-date file and writes a site catalog
with the current ISO reference, title, target deliverable, and stage.

ISO Open Data: https://www.iso.org/open-data.html
Dataset: iso_deliverables_metadata (ODC-By v1.0)
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import re
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSIGNMENTS = ROOT / "docs/convenors/data/projects.json"
PLENARIES = ROOT / "docs/convenors/data/plenaries.json"
OUTPUT = ROOT / "docs/convenors/data/project-status.json"
ISO_CSV = (
    "https://isopublicstorageprod.blob.core.windows.net/opendata/"
    "_latest/iso_deliverables_metadata/csv/iso_deliverables_metadata.csv"
)
ISO_SOURCE = "https://www.iso.org/open-data.html"
USER_AGENT = "TC204-convenor-project-refresh/1.0 (https://isotc204.org/)"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--if-due",
        action="store_true",
        help="Refresh only on the Saturday before the next plenary, or later that week if the snapshot is still missing.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Refresh even when --if-due would skip.",
    )
    return parser.parse_args()


def load_json(path: Path) -> dict:
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def parse_iso_date(value: str) -> date | None:
    text = str(value or "").strip()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        return date.fromisoformat(text)
    return None


def next_plenary(today: date, plenaries: dict) -> tuple[str, date] | None:
    upcoming = []
    for number, entry in (plenaries or {}).items():
        plenary_date = parse_iso_date((entry or {}).get("date"))
        if plenary_date and plenary_date >= today:
            upcoming.append((plenary_date, str(number)))
    if not upcoming:
        return None
    plenary_date, number = min(upcoming)
    return number, plenary_date


def saturday_before(plenary_date: date) -> date:
    days_since_saturday = (plenary_date.weekday() - 5) % 7
    if days_since_saturday == 0:
        days_since_saturday = 7
    return plenary_date - timedelta(days=days_since_saturday)


def snapshot_covers_plenary(output: Path, plenary_number: str, saturday: date) -> bool:
    if not output.exists():
        return False
    try:
        data = load_json(output)
    except (OSError, json.JSONDecodeError):
        return False
    generated = str(data.get("generated") or "")[:10]
    generated_date = parse_iso_date(generated)
    return (
        str(data.get("plenary") or "") == str(plenary_number)
        and generated_date is not None
        and generated_date >= saturday
    )


def refresh_due(today: date) -> tuple[bool, str, str | None]:
    plenaries = load_json(PLENARIES).get("plenaries") or {}
    nxt = next_plenary(today, plenaries)
    if not nxt:
        return False, "No upcoming plenary with a full date is recorded.", None
    number, plenary_date = nxt
    saturday = saturday_before(plenary_date)
    if today < saturday:
        return (
            False,
            f"Next refresh is {saturday.isoformat()} for plenary {number} on {plenary_date.isoformat()}.",
            number,
        )
    if today >= plenary_date:
        return False, f"Plenary {number} date {plenary_date.isoformat()} has arrived.", number
    if snapshot_covers_plenary(OUTPUT, number, saturday):
        return (
            False,
            f"Project status is already refreshed for plenary {number}.",
            number,
        )
    return (
        True,
        f"Refreshing project status for plenary {number} ({plenary_date.isoformat()}).",
        number,
    )


def download_iso_csv() -> list[dict]:
    request = urllib.request.Request(ISO_CSV, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=180) as response:
        text = response.read().decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(text)))


def stage_int(row: dict) -> int:
    try:
        return int(row.get("currentStage") or -1)
    except ValueError:
        return -1


def format_stage(value: int) -> str:
    if value < 0:
        return ""
    return f"{value // 100:02d}.{value % 100:02d}"


def format_target(row: dict) -> str:
    deliverable = (row.get("deliverableType") or "").strip() or "IS"
    edition = str(row.get("edition") or "").strip()
    supplement = (row.get("supplementType") or "").strip().lower()
    if supplement == "amd":
        return "Amd"
    if edition:
        return f"{deliverable} ed{edition}"
    return deliverable


def project_parts(project: str) -> tuple[str, bool]:
    text = str(project or "").strip()
    amendment = bool(re.search(r"amd", text, re.I))
    match = re.search(r"(\d{3,5}(?:-\d+)*)", text)
    return (match.group(1) if match else text, amendment)


def reference_matches(reference: str, number: str, amendment: bool) -> bool:
    ref = reference or ""
    has_amd = bool(re.search(r"amd", ref, re.I))
    if amendment != has_amd:
        return False
    return bool(re.search(rf"(?<!\d){re.escape(number)}(?!\d)", ref.replace(" ", "")))


def candidate_rank(row: dict) -> tuple:
    stage = stage_int(row)
    active = 0 <= stage < 6060 and stage % 100 != 98
    published = stage >= 6060
    try:
        edition = int(row.get("edition") or 0)
    except ValueError:
        edition = 0
    try:
        ident = int(row.get("id") or 0)
    except ValueError:
        ident = 0
    return (1 if active else 0, 1 if published else 0, edition, stage, ident)


def match_project(rows: list[dict], project: str) -> dict | None:
    number, amendment = project_parts(project)
    candidates = [
        row
        for row in rows
        if row.get("ownerCommittee") == "ISO/TC 204"
        and reference_matches(row.get("reference") or "", number, amendment)
    ]
    if not candidates:
        return None
    return max(candidates, key=candidate_rank)


def build_catalog(assignments: dict, rows: list[dict], plenary: str | None) -> dict:
    projects = []
    unmatched = []
    for item in assignments.get("projects") or []:
        project = str(item.get("project") or "").strip()
        match = match_project(rows, project)
        row = {
            "wg": item.get("wg") or "",
            "project": project,
            "limitDate": item.get("limitDate") or "",
            "reference": "",
            "title": "",
            "target": "",
            "stage": "",
            "isoId": None,
        }
        if match:
            row.update(
                {
                    "reference": match.get("reference") or project,
                    "title": match.get("title.en") or "",
                    "target": format_target(match),
                    "stage": format_stage(stage_int(match)),
                    "isoId": int(match["id"]) if str(match.get("id") or "").isdigit() else None,
                }
            )
        else:
            unmatched.append(project)
        projects.append(row)
    return {
        "_comment": (
            "Generated catalog for the convenor report builder. "
            "Do not edit by hand; update projects.json and rerun scripts/refresh_convenor_projects.py."
        ),
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "plenary": plenary or "",
        "source": ISO_SOURCE,
        "dataset": "iso_deliverables_metadata",
        "license": "ODC-By v1.0",
        "attribution": (
            "This work is based on the iso_deliverables_metadata dataset from ISO Open Data, "
            "licensed under ODC Attribution License (ODC-By) v1.0."
        ),
        "unmatched": unmatched,
        "projects": projects,
    }


def main() -> int:
    args = parse_args()
    today = datetime.now(timezone.utc).date()
    plenary = None
    if args.if_due and not args.force:
        due, message, plenary = refresh_due(today)
        print(message)
        if not due:
            return 0
    else:
        nxt = next_plenary(today, load_json(PLENARIES).get("plenaries") or {})
        plenary = nxt[0] if nxt else None

    assignments = load_json(ASSIGNMENTS)
    print("Downloading ISO Open Data deliverables metadata...")
    rows = download_iso_csv()
    catalog = build_catalog(assignments, rows, plenary)
    OUTPUT.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)} ({len(catalog['projects'])} projects).")
    if catalog["unmatched"]:
        print("Unmatched projects:", ", ".join(catalog["unmatched"]))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
