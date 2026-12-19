#!/usr/bin/env python3
"""Validate downstream destinations before starting or resuming a run."""
import argparse
import json
from pathlib import Path
import sys


def validate_destination(path, business_root=None):
    resolved = path.resolve()
    for candidate in (path.absolute(), resolved):
        for root in (candidate, *candidate.parents):
            if root == business_root or (
                (root / ".digest.md").is_file()
                and (root / "00-project-status" / "overview.md").is_file()
            ):
                raise ValueError(
                    f"Destination '{path}' is inside business-memory '{root}'. "
                    f"Use '{root.parent}' as the workspace and authorize a separate software directory "
                    f"alongside '{root.name}'."
                )
    return resolved


def validate_workspace(state_root, project_paths, business_root=None):
    memory = business_root.resolve() if business_root is not None else None
    state = validate_destination(state_root, memory)
    validate_destination(state / "docs" / "product", memory)
    projects = [validate_destination(path, memory) for path in project_paths]
    return {"stateRoot": str(state), "projectPaths": [str(path) for path in projects]}


def nonempty_path(value):
    if not value.strip():
        raise argparse.ArgumentTypeError("expected a nonempty path")
    return Path(value)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state-root", type=nonempty_path, required=True)
    parser.add_argument("--project-path", type=nonempty_path, action="append", required=True)
    parser.add_argument("--business-root", type=nonempty_path)
    args = parser.parse_args()
    try:
        print(json.dumps(validate_workspace(args.state_root, args.project_path, args.business_root)))
        return 0
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"workspace: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
