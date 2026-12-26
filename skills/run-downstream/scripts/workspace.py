#!/usr/bin/env python3
"""Validate downstream destinations before starting or resuming a run."""
import argparse
import json
from pathlib import Path
import sys


SKIP_DESCENT_DIRS = {
    ".git", "node_modules", ".venv", "venv", "__pycache__",
    ".pytest_cache", ".mypy_cache", ".tox",
}


def is_business_memory_dir(path):
    return (
        (path / ".digest.md").is_file()
        and (path / "00-project-status" / "overview.md").is_file()
    )


def is_reparse_or_symlink(path):
    if path.is_symlink():
        return True
    is_junction = getattr(path, "is_junction", None)
    return bool(is_junction and is_junction())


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


def scan_subdirectories_for_aliases(root_resolved, business_root=None, *, allowed_child=None):
    if not root_resolved.is_dir():
        return
    stack = [root_resolved]
    seen = {root_resolved}
    while stack:
        current = stack.pop()
        try:
            entries = sorted(current.iterdir())
        except OSError:
            continue
        for entry in entries:
            if allowed_child is not None and entry == allowed_child:
                continue
            try:
                is_link = is_reparse_or_symlink(entry)
                is_dir = entry.is_dir()
            except OSError:
                continue
            if not is_dir and not is_link:
                continue
            resolved_entry = entry.resolve()
            redirected = is_link or not resolved_entry.is_relative_to(root_resolved)
            if redirected:
                validate_destination(entry, business_root)
                continue
            if is_dir:
                if is_business_memory_dir(resolved_entry):
                    raise ValueError(
                        f"Project path '{root_resolved}' encloses business-memory '{resolved_entry}', "
                        f"which is not a direct child. Use '{resolved_entry.parent}' as the workspace "
                        f"and authorize a sibling software directory alongside '{resolved_entry.name}'."
                    )
                if entry.name in SKIP_DESCENT_DIRS:
                    continue
                if resolved_entry not in seen:
                    seen.add(resolved_entry)
                    stack.append(resolved_entry)


def validate_project_path(
    path,
    business_root=None,
    allow_workspace_root_as_project=False,
    *,
    scan_subdirs=True,
):
    resolved = validate_destination(path, business_root)
    nested_memory = find_enclosed_business_memory(resolved, business_root)
    allowed_child = None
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
        allowed_child = nested_memory
    if scan_subdirs:
        scan_subdirectories_for_aliases(resolved, business_root, allowed_child=allowed_child)
    return resolved


def validate_write_target(target_path, allowed_roots, business_root=None):
    resolved = validate_destination(target_path, business_root)
    absolute = target_path.absolute()
    for parent in absolute.parents:
        if any(parent.is_relative_to(root) for root in allowed_roots):
            validate_destination(parent, business_root)
    if not any(resolved.is_relative_to(root) for root in allowed_roots):
        raise ValueError(
            f"Write target '{target_path}' resolves to '{resolved}', outside authorized roots."
        )
    return resolved


def validate_workspace(
    state_root,
    project_paths,
    business_root=None,
    allow_workspace_root_as_project=False,
    target_paths=None,
):
    memory = business_root.resolve() if business_root is not None else None
    state = validate_destination(state_root, memory)
    scan_subdirs = not bool(target_paths)
    for sub in ("docs", "docs/product", "docs/specs", "docs/adr"):
        validate_destination(state / sub, memory)
    if scan_subdirs and (state / "docs").is_dir():
        scan_subdirectories_for_aliases((state / "docs").resolve(), memory)
    projects = [
        validate_project_path(
            path,
            memory,
            allow_workspace_root_as_project,
            scan_subdirs=scan_subdirs,
        )
        for path in project_paths
    ]
    result = {"stateRoot": str(state), "projectPaths": [str(path) for path in projects]}
    if target_paths:
        allowed_roots = [state, *projects]
        targets = [
            validate_write_target(path, allowed_roots, memory)
            for path in target_paths
        ]
        result["targetPaths"] = [str(path) for path in targets]
    return result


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
    parser.add_argument(
        "--target-path",
        type=nonempty_path,
        action="append",
        help="Write destination path to validate against business-memory and authorized roots (repeatable; runs O(depth) target validation without full directory rescan).",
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
                    args.target_path,
                )
            )
        )
        return 0
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"workspace: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
