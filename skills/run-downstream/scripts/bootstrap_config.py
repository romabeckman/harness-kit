#!/usr/bin/env python3
"""Read and update the orchestrator's BOOTSTRAP-CONFIG.json."""
import argparse
import json
from pathlib import Path
import sys

from product import feature_record, init, write
from workspace import validate_workspace

CONFIG = "BOOTSTRAP-CONFIG.json"
PHASES = ("BOOTSTRAP", "PHASE_A", "PHASE_B", "PHASE_C", "PHASE_D", "PHASE_E", "DEPLOY", "HALTED")


def read_object(path):
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict):
        raise ValueError(f"{path}: expected a JSON object")
    return data


def object_field(config, name):
    value = config.setdefault(name, {})
    if not isinstance(value, dict):
        raise ValueError(f"{name} must be a JSON object")
    return value


def nonnegative(raw):
    value = int(raw)
    if value < 0:
        raise argparse.ArgumentTypeError("expected a nonnegative integer")
    return value


def threshold(raw):
    value = float(raw)
    if not 0 <= value <= 1:
        raise argparse.ArgumentTypeError("expected a score between 0 and 1")
    return value


def update(product, config, args):
    fields = {
        "projectPaths": args.project_path,
        "scoreThresholdTL": args.score_tl,
        "scoreThresholdAdv": args.score_adv,
        "currentPhase": args.phase,
    }
    changed = {name: value for name, value in fields.items() if value is not None}
    if args.active is not None:
        feature_record(product, args.active)
        changed["activeFeatureId"] = args.active
    if args.clear_active:
        changed["activeFeatureId"] = None
    config.update(changed)
    if args.max_reworks is not None or args.user_provided is not None:
        criteria = object_field(config, "completionCriteria")
        if args.max_reworks is not None:
            criteria["maxReworks"] = args.max_reworks
        if args.user_provided is not None:
            criteria["userProvided"] = args.user_provided == "true"
    if args.completed_cycles is not None:
        object_field(config, "cycleCounter")["completedCycles"] = args.completed_cycles
    if args.steering_file is not None:
        rules = read_object(args.steering_file)
        for phase, entries in rules.items():
            if not isinstance(entries, list) or any(not isinstance(entry, str) for entry in entries):
                raise ValueError(f"Steering rules for {phase!r} must be an array of strings")
        object_field(config, "steeringRules").update(rules)
    if not changed and all(
        value is None
        for value in (args.max_reworks, args.user_provided, args.completed_cycles, args.steering_file)
    ):
        raise ValueError("Specify at least one field to update")
    write(product / CONFIG, json.dumps(config, ensure_ascii=False, allow_nan=False, indent=2) + "\n")
    return config


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, default=Path.cwd(), help="project root")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("init", help="copy the default config if it is missing")
    sub.add_parser("show", help="read the saved config, including fields used for resume")
    setter = sub.add_parser("set", help="update the specified configuration fields")
    setter.add_argument("--project-path", action="append", help="repeat for every project in the replacement list")
    setter.add_argument("--score-tl", type=threshold)
    setter.add_argument("--score-adv", type=threshold)
    setter.add_argument("--max-reworks", type=nonnegative)
    setter.add_argument("--user-provided", choices=("true", "false"))
    setter.add_argument("--completed-cycles", type=nonnegative)
    setter.add_argument("--steering-file", type=Path, help="JSON object with an array of strings per phase")
    setter.add_argument("--phase", choices=PHASES)
    active = setter.add_mutually_exclusive_group()
    active.add_argument("--active", metavar="FEATURE_ID")
    active.add_argument("--clear-active", action="store_true")
    args = parser.parse_args()
    try:
        project_paths = getattr(args, "project_path", None) or []
        if any(not path.strip() for path in project_paths):
            raise ValueError("Project paths must be nonempty")
        state = validate_workspace(args.project, [args.project / path for path in project_paths])
        product = Path(state["stateRoot"]) / "docs" / "product"
        if args.command == "init":
            result = init(product, (CONFIG,))
        else:
            result = read_object(product / CONFIG)
            if args.command == "set":
                result = update(product, result, args)
        print(json.dumps(result, indent=2))
        return 0
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"bootstrap_config: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
