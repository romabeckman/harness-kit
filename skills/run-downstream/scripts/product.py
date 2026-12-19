#!/usr/bin/env python3
"""Manage the orchestrator's Markdown product documents."""
import argparse
import datetime
import json
import os
from pathlib import Path
import re
import sys
import tempfile

from workspace import validate_workspace

MODELS = Path(__file__).resolve().parent.parent / "models"
BACKLOG = "BACKLOG.md"
TASKS = "DEVELOPMENT-STATE.md"
DECISIONS = "DECISIONS.md"
FEATURE_HEADERS = ["ID", "Title", "Domain", "Agent", "Priority", "Dependencies", "Reworks", "Score (TL)", "Score (Adv)", "Status"]
TASK_HEADERS = ["Feature ID", "Task ID", "Project", "Description", "Domain", "Current Phase", "Status"]
DECISION_HEADERS = ["Timestamp", "Feature", "Decision", "Scores", "Rationale"]
STATUSES = {"NOT_STARTED", "IN_PROGRESS", "COMPLETED", "BLOCKED", "FAILED"}


def write(path, content):
    """Replace a single file atomically; no cross-file transaction is implied."""
    fd, temp = tempfile.mkstemp(dir=path.parent, prefix=".product-", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as stream:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def cells(line):
    line = line.strip()
    if not (line.startswith("|") and line.endswith("|")):
        return None
    return [part.strip() for part in re.split(r"(?<!\\)\|", line[1:-1])]


def plain(value):
    return value.strip().strip("`*").strip()


def table(path, headers):
    with path.open(encoding="utf-8", newline="") as stream:
        text = stream.read()
    lines = text.splitlines(keepends=True)
    matches = [
        i for i, line in enumerate(lines)
        if cells(line.removeprefix("\ufeff") if i == 0 else line) == headers
    ]
    if len(matches) != 1:
        raise ValueError(f"{path}: expected exactly one matching table")
    start = matches[0]
    if start + 1 >= len(lines):
        raise ValueError(f"{path}: missing table separator")
    sep = cells(lines[start + 1])
    if not sep or len(sep) != len(headers) or any(not re.fullmatch(r":?-{3,}:?", c) for c in sep):
        raise ValueError(f"{path}: invalid table separator")
    rows = []
    for index in range(start + 2, len(lines)):
        row = cells(lines[index])
        if row is None:
            if lines[index].lstrip().startswith("|"):
                raise ValueError(f"{path}: invalid table row at line {index + 1}")
            break
        if len(row) != len(headers):
            raise ValueError(f"{path}: invalid table row at line {index + 1}")
        rows.append((index, dict(zip(headers, row))))
    return lines, rows, start + 2 + len(rows)


def safe(value):
    if "\n" in value or "\r" in value:
        raise ValueError("table values cannot contain newlines")
    return value.replace("|", r"\|")


def init(product, names):
    templates = {name: (MODELS / name).read_bytes() for name in names}
    product.mkdir(parents=True, exist_ok=True)
    created, existing = [], []
    for name, template in templates.items():
        path = product / name
        try:
            with path.open("xb") as stream:
                stream.write(template)
            created.append(name)
        except FileExistsError:
            existing.append(name)
    return {"created": created, "preserved": existing}


def inspect(product):
    _, features, _ = table(product / BACKLOG, FEATURE_HEADERS)
    _, tasks, _ = table(product / TASKS, TASK_HEADERS)
    _, decisions, _ = table(product / DECISIONS, DECISION_HEADERS)
    errors = []
    ids = [plain(row["ID"]) for _, row in features]
    if any(not item for item in ids) or len(set(ids)) != len(ids):
        errors.append("Feature IDs must be nonempty and unique")
    keys = [(plain(r["Feature ID"]), plain(r["Project"]), plain(r["Task ID"])) for _, r in tasks]
    if any(not all(key) for key in keys) or len(set(keys)) != len(keys):
        errors.append("Task keys must be nonempty and unique")
    for _, row in features + tasks:
        if plain(row["Status"]) not in STATUSES:
            errors.append(f"Invalid status: {row['Status']}")
    for key in keys:
        if key[0] not in ids:
            errors.append(f"Task references unknown feature: {key[0]}")
    return {
        "features": [{k: plain(v) for k, v in row.items()} for _, row in features],
        "tasks": [row for _, row in tasks],
        "decisions": [row for _, row in decisions],
        "taskCount": len(tasks),
        "errors": errors,
    }


def feature_record(product, feature_id):
    _, rows, _ = table(product / BACKLOG, FEATURE_HEADERS)
    matches = [row for _, row in rows if plain(row["ID"]) == feature_id]
    if len(matches) != 1:
        raise ValueError(f"Expected one backlog row for {feature_id!r}, found {len(matches)}")
    return matches[0]


def render(headers, row):
    return "| " + " | ".join(row[h] for h in headers) + " |"


def append_rows(path, headers, lines, end, rows):
    if not rows:
        return
    previous = lines[end - 1]
    ending = "\r\n" if previous.endswith("\r\n") else "\n"
    if not previous.endswith(("\n", "\r")):
        lines[end - 1] += ending
    lines[end:end] = [render(headers, row) + ending for row in rows]
    write(path, "".join(lines))


def import_rows(path, headers, key_fields, incoming):
    lines, rows, end = table(path, headers)

    def key(row):
        return tuple(plain(row[field]) for field in key_fields)

    existing = {key(row) for _, row in rows}
    if len(existing) != len(rows):
        raise ValueError(f"{path}: duplicate existing keys")
    seen, additions = set(), []
    for row in incoming:
        if set(row) != set(headers):
            raise ValueError(f"{path}: expected fields: {', '.join(headers)}")
        if plain(row["Status"]) not in STATUSES:
            raise ValueError(f"{path}: invalid status: {row['Status']}")
        row = {field: safe(value) for field, value in row.items()}
        identity = key(row)
        if not all(identity) or identity in seen:
            raise ValueError(f"{path}: empty or duplicate input key: {identity}")
        seen.add(identity)
        if identity not in existing:
            additions.append(row)
    append_rows(path, headers, lines, end, additions)
    return {"added": len(additions), "preserved": len(incoming) - len(additions)}


def read_records(path):
    records = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(records, list) or not records:
        raise ValueError("Input must be a nonempty JSON array of records")
    if any(not isinstance(row, dict) or any(not isinstance(v, str) or not v.strip() for v in row.values()) for row in records):
        raise ValueError("Records must contain nonempty string values")
    return records


def update_rows(path, headers, fixed, identity, selected, changes):
    lines, rows, _ = table(path, headers)
    matched = {}
    for index, row in rows:
        if any(plain(row[field]) != value for field, value in fixed.items()):
            continue
        key = tuple(plain(row[field]) for field in identity)
        if selected is not None and key not in selected:
            continue
        if key in matched:
            raise ValueError(f"{path}: ambiguous key {key or fixed}")
        matched[key] = (index, row)
    if not matched or (selected is not None and matched.keys() != selected):
        raise ValueError(f"{path}: missing requested rows")
    for index, row in matched.values():
        row.update({field: safe(value) for field, value in changes.items()})
        ending = "\r\n" if lines[index].endswith("\r\n") else "\n" if lines[index].endswith("\n") else ""
        lines[index] = render(headers, row) + ending
    write(path, "".join(lines))
    return {"updated": len(matched)}


def changes_for(**fields):
    changes = {field: str(value) for field, value in fields.items() if value is not None}
    if not changes:
        raise ValueError("Specify at least one field to update")
    return changes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, default=Path.cwd(), help="project root (default: current directory)")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("init", help="copy missing Markdown templates")
    sub.add_parser("status", help="show Markdown records and structural issues as JSON")
    for command in ("import-features", "import-tasks"):
        importer = sub.add_parser(command, help="add missing rows from a JSON file")
        importer.add_argument("--file", type=Path, required=True)
    feature = sub.add_parser("feature", help="update selected feature fields")
    feature.add_argument("id")
    feature.add_argument("--status", choices=sorted(STATUSES))
    feature.add_argument("--reworks", type=int)
    feature.add_argument("--score-tl")
    feature.add_argument("--score-adv")
    task = sub.add_parser("task", help="update one task identified by its complete key")
    task.add_argument("feature_id")
    task.add_argument("task_project")
    task.add_argument("task_id")
    tasks = sub.add_parser("tasks", help="update multiple tasks in one write")
    tasks.add_argument("feature_id")
    selection = tasks.add_mutually_exclusive_group(required=True)
    selection.add_argument("--all", action="store_true")
    selection.add_argument("--key", nargs=2, action="append", metavar=("PROJECT", "TASK_ID"))
    for command in (task, tasks):
        command.add_argument("--status", choices=sorted(STATUSES))
        command.add_argument("--phase")
    decision = sub.add_parser("decision", help="append a decision to the audit table")
    decision.add_argument("--feature", required=True)
    decision.add_argument("--decision", required=True)
    decision.add_argument("--scores", default="-")
    decision.add_argument("--rationale", required=True)
    decision.add_argument("--once", action="store_true", help="skip a matching decision already recorded")
    args = parser.parse_args()
    try:
        state = validate_workspace(args.project, [])
        product = Path(state["stateRoot"]) / "docs" / "product"
        if args.command == "init":
            result = init(product, (BACKLOG, TASKS, DECISIONS))
        elif args.command == "status":
            result = inspect(product)
        elif args.command == "import-features":
            defaults = {"Dependencies": "None", "Reworks": "0", "Score (TL)": "-", "Score (Adv)": "-", "Status": "NOT_STARTED"}
            records = [{**defaults, **row} for row in read_records(args.file)]
            result = import_rows(product / BACKLOG, FEATURE_HEADERS, ("ID",), records)
        elif args.command == "import-tasks":
            defaults = {"Current Phase": "-", "Status": "NOT_STARTED"}
            records = [{**defaults, **row} for row in read_records(args.file)]
            for row in records:
                feature = feature_record(product, plain(row.get("Feature ID", "")))
                if plain(row.get("Domain", "")) != plain(feature["Domain"]):
                    raise ValueError("Task domain must match its backlog feature")
            result = import_rows(product / TASKS, TASK_HEADERS, ("Feature ID", "Project", "Task ID"), records)
        elif args.command == "feature":
            if args.reworks is not None and args.reworks < 0:
                raise ValueError("reworks must be non-negative")
            changes = changes_for(**{"Status": args.status, "Reworks": args.reworks,
                                     "Score (TL)": args.score_tl, "Score (Adv)": args.score_adv})
            result = update_rows(product / BACKLOG, FEATURE_HEADERS, {"ID": args.id}, (), None, changes)
        elif args.command in ("task", "tasks"):
            if args.command == "task":
                selected = {(args.task_project, args.task_id)}
            else:
                selected = None if args.all else {tuple(key) for key in args.key}
            changes = changes_for(**{"Status": args.status, "Current Phase": args.phase})
            result = update_rows(product / TASKS, TASK_HEADERS, {"Feature ID": args.feature_id},
                                 ("Project", "Task ID"), selected, changes)
        else:
            path = product / DECISIONS
            lines, existing_rows, end = table(path, DECISION_HEADERS)
            values = [datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), args.feature, args.decision, args.scores, args.rationale]
            row = dict(zip(DECISION_HEADERS, map(safe, values)))
            if args.once and any(
                all(existing[field] == row[field] for field in DECISION_HEADERS[1:])
                for _, existing in existing_rows
            ):
                result = {"recorded": False}
            else:
                append_rows(path, DECISION_HEADERS, lines, end, [row])
                result = {"recorded": True}
        print(json.dumps(result, indent=2))
        return 1 if result.get("errors") else 0
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"product: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
