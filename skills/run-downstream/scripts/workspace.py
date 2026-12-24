#!/usr/bin/env python3
"""Validate downstream destinations before starting or resuming a run."""
import argparse
import json
from pathlib import Path
import sys


def is_business_memory_dir(path):
    return (
        (path / ".digest.md").is_file()
        and (path / "00-project-status" / "overview.md").is_file()
    )


def validate_destination(path, business_root=None):
    resolved = path.resolve()
    for candidate in (path.absolute(), resolved):
        for root in (candidate, *candidate.parents):
            if root == business_root or is_business_memory_dir(root):
                raise ValueError(
                    f"Destination '{path}' is inside business-memory '{root}'. "
                    f"Use '{root.parent}' as the workspace and authorize a separate software directory "
                    f"alongside '{root.name}'."
                )
    return resolved


def find_enclosed_business_memory(project_resolved, business_root=None):
    if (
        business_root is not None
        and business_root != project_resolved
        and business_root.is_relative_to(project_resolved)
    ):
        return business_root
    if project_resolved.is_dir():
        for child in sorted(project_resolved.iterdir()):
            try:
                is_dir = child.is_dir()
            except OSError:
                continue
            if is_dir and is_business_memory_dir(child):
                return child
    return None


def validate_project_path(path, business_root=None, allow_workspace_root_as_project=False):
    resolved = validate_destination(path, business_root)
    nested_memory = find_enclosed_business_memory(resolved, business_root)
    if nested_memory is not None:
        if nested_memory.parent != resolved:
            raise ValueError(
                f"Project path '{path}' encloses business-memory '{nested_memory}', which is not a direct child. "
                f"Use '{nested_memory.parent}' as the workspace and authorize a sibling software directory "
                f"alongside '{nested_memory.name}'."
            )
        if not allow_workspace_root_as_project:
            raise ValueError(
                f"Project path '{path}' is the workspace parent containing business-memory '{nested_memory}'. "
                f"Create or authorize a sibling software directory alongside '{nested_memory.name}' "
                f"(for example, '{resolved / 'app'}'), or pass --allow-workspace-root-as-project only "
                f"for an existing single-root repository explicitly confirmed by the operator."
            )
    return resolved


def validate_workspace(
    state_root,
    project_paths,
    business_root=None,
    allow_workspace_root_as_project=False,
):
    memory = business_root.resolve() if business_root is not None else None
    state = validate_destination(state_root, memory)
    validate_destination(state / "docs" / "product", memory)
    projects = [
        validate_project_path(path, memory, allow_workspace_root_as_project)
        for path in project_paths
    ]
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
    parser.add_argument(
        "--allow-workspace-root-as-project",
        action="store_true",
        help="Allow a workspace root containing a direct-child business-memory as a project path (existing single-root repo only).",
    )
    args = parser.parse_args()
    try:
        print(
            json.dumps(
                validate_workspace(
                    args.state_root,
                    args.project_path,
                    args.business_root,
                    args.allow_workspace_root_as_project,
                )
            )
        )
        return 0
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"workspace: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
