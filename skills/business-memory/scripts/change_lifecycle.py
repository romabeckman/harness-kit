"""Delete one explicitly authorized change inside the status area."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import stat

import initiative_memory
import memory_graph as graph


STATUS = "00-project-status"
INDEX = f"{STATUS}/.graph.json"


def checked(root, relative):
    path = root / relative
    for component in (path, *path.parents):
        if component == root:
            break
        try:
            info = component.lstat()
        except FileNotFoundError:
            continue
        graph.require(not stat.S_ISLNK(info.st_mode) and not (
            getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
        ), f"Redirected path: {component}")
    graph.require(path.resolve().is_relative_to(root), f"Escaping path: {relative}")
    return path


def inventory(root, relative, result):
    path = checked(root, relative)
    if path.is_dir():
        result[relative] = None
        for child in sorted(path.iterdir()):
            inventory(root, child.relative_to(root).as_posix(), result)
    else:
        graph.require(path.is_file(), f"Unexpected file: {relative}")
        result[relative] = hashlib.sha256(path.read_bytes()).hexdigest()


def plan(root, change):
    kind, _, name = change.partition(":")
    graph.require(kind == "change" and graph.slug(name), "Expected change:<id>")
    for area in ("changes", "initiatives", "pbb", "architecture", "testing"):
        checked(root, f"{STATUS}/{area}")
    records, _ = graph.compile_domain(root)
    record = records.get(change)
    owned = {}
    for area in ("initiatives", "pbb", "architecture", "testing"):
        path = f"{STATUS}/{area}/{name}"
        if checked(root, path).exists():
            inventory(root, path, owned)
    if not record:
        graph.require(not owned, "Unowned initiative files require review")
        return [], {}, [], "absent"
    inventory(root, record["path"], owned)
    backlog = f"{STATUS}/pbb/{name}"
    if backlog in owned:
        for package in checked(root, backlog).iterdir():
            graph.require(graph.slug(package.name) and package.is_dir()
                          and (package / "PBB.md").is_file(), f"Unknown package: {package}")
    initiative_memory.history(root, change, record.get("initiative_head"),
                              record.get("upstream", {}).get("checkpoint_revision", 0),
                              record.get("initiative_revision"))
    chain = f"{STATUS}/initiatives/{name}/"
    for path, digest in owned.items():
        if not path.startswith(chain):
            continue
        graph.require(digest is not None and Path(path).parent.as_posix() == chain.rstrip("/")
                      and Path(path).name == f"{digest}.json", f"Unknown partition: {path}")
        graph.require(json.loads((root / path).read_bytes())["owner"] == change,
                      f"Foreign partition: {path}")

    changes, preserved, consulted = {}, [], {}
    pattern = re.compile(
        rf"(?<![\w:-]){re.escape(change)}(?![\w-])|"
        rf"(?:changes/(?:archived/)?{re.escape(name)}\.md|(?:pbb|initiatives|architecture|testing)/{re.escape(name)}/)"
    )
    for area in graph.AREAS:
        for path in sorted((root / area).rglob("*.md")):
            relative = path.relative_to(root).as_posix()
            if relative in owned:
                continue
            data = checked(root, relative).read_bytes()
            consulted[relative] = hashlib.sha256(data).hexdigest()
            lines = data.decode("utf-8").splitlines(keepends=True)
            matches = [line for line in lines if pattern.search(line) or any(
                (path.parent / target).resolve().is_relative_to(root / owned_path)
                for target in re.findall(r'\]\(([^\s:#)]+)', line)
                for owned_path in owned
            )]
            if relative.startswith(f"03-product/design/prototypes/{name}/"):
                preserved.append(relative)
            elif matches:
                graph.require(relative in {f"{STATUS}/overview.md", f"{STATUS}/roadmap.md"}
                              and all(exclusive_link(line, (root / relative).parent,
                                                     root / record["path"]) for line in matches),
                              f"Surviving reference requires review: {relative}")
                changes[relative] = "".join(line for line in lines if line not in matches).encode("utf-8")
    roots = [record["path"]] + [f"{STATUS}/{area}/{name}" for area in ("initiatives", "pbb", "architecture", "testing")
                                if f"{STATUS}/{area}/{name}" in owned]
    token = hashlib.sha256(json.dumps([owned, consulted], sort_keys=True).encode()).hexdigest()
    return roots, changes, preserved, token


def exclusive_link(line, parent, change_path):
    match = re.fullmatch(r"[-*] \[[^\[\]]+\]\(([^\s:#)]+)\)", line.strip())
    return bool(match and (parent / match[1]).resolve() == change_path)


def image(root, path):
    if not path.exists():
        return None
    files = {}
    inventory(root, path.relative_to(root).as_posix(), files)
    entries = {Path(name).relative_to(path.relative_to(root)).as_posix(): digest
               for name, digest in files.items()}
    return hashlib.sha256(json.dumps(entries, sort_keys=True).encode()).hexdigest()


def file_image(data):
    return hashlib.sha256(json.dumps({".": hashlib.sha256(data).hexdigest()}).encode()).hexdigest()


def recover(root, journal, change):
    manifest_path = checked(root, (journal / "manifest.json").relative_to(root).as_posix())
    manifest = json.loads(manifest_path.read_bytes())
    graph.require(isinstance(manifest, dict) and set(manifest) == {"version", "owner", "entries"}
                  and manifest["version"] == 1 and manifest["owner"] == change
                  and isinstance(manifest["entries"], list), "Invalid recovery manifest")
    name = change[7:]
    owners = {f"{STATUS}/changes/{name}.md", f"{STATUS}/changes/archived/{name}.md"}
    owned = owners | {f"{STATUS}/initiatives/{name}", f"{STATUS}/pbb/{name}",
                      f"{STATUS}/architecture/{name}", f"{STATUS}/testing/{name}"}
    editable = {INDEX, f"{STATUS}/overview.md", f"{STATUS}/roadmap.md"}
    seen, actions = set(), []
    marker = checked(root, (journal / "committed").relative_to(root).as_posix())
    committed = marker.exists()
    graph.require(not committed or marker.read_bytes() == b"committed\n", "Invalid commit marker")
    for number, entry in enumerate(manifest["entries"]):
        graph.require(isinstance(entry, dict) and set(entry) == {"path", "before", "after"},
                      "Invalid recovery entry")
        relative = entry["path"]
        graph.require(isinstance(relative, str) and relative in owned | editable and relative not in seen,
                      "Invalid recovery destination")
        seen.add(relative)
        before, after = entry["before"], entry["after"]
        graph.require(all(value is None or isinstance(value, str) and re.fullmatch(r"[a-f0-9]{64}", value)
                          for value in (before, after))
                      and (relative == INDEX or before is not None)
                      and (relative in editable or after is None),
                      "Invalid recovery image")
        path = checked(root, relative)
        backup = checked(root, (journal / str(number)).relative_to(root).as_posix())
        saved, live = image(root, backup), image(root, path)
        graph.require(saved is None or saved == before, f"Invalid backup: {relative}")
        graph.require(saved is None or backup.is_dir() == (relative in owned - owners),
                      f"Unexpected backup type: {relative}")
        if not committed:
            expected = (None, after) if saved is not None or before is None else (before,)
            graph.require(live in expected, f"Destination changed during recovery: {relative}")
        actions.append((path, backup, saved, live))
    graph.require(len(seen & owners) == 1 and INDEX in seen, "Missing recovery targets")
    allowed = {"manifest.json", "committed"} | {str(i) for i in range(len(actions))}
    graph.require(all(child.name in allowed for child in journal.iterdir()), "Unexpected recovery file")
    for path, backup, saved, live in reversed(actions):
        checked(root, path.relative_to(root).as_posix())
        checked(root, backup.relative_to(root).as_posix())
        if committed and saved is not None:
            graph.require(image(root, backup) == saved, f"Backup changed: {backup}")
            if backup.is_dir():
                shutil.rmtree(backup)
            else:
                backup.unlink()
        elif not committed and saved is not None:
            graph.require(image(root, path) == live, f"Destination changed: {path}")
            backup.replace(path)
        elif not committed and live is not None and not backup.exists():
            # An originally absent output may have been published before interruption.
            relative = path.relative_to(root).as_posix()
            if any(entry["path"] == relative and entry["before"] is None for entry in manifest["entries"]):
                graph.require(image(root, path) == live, f"Destination changed: {path}")
                path.unlink()
    marker.unlink(missing_ok=True)
    manifest_path.unlink()
    journal.rmdir()


def execute(root, change, operation, expect):
    graph.require(change.startswith("change:") and graph.slug(change[7:]), "Expected change:<id>")
    journal = checked(root, f"{STATUS}/.delete-{change[7:]}")
    if operation == "recover":
        with graph.publication_lock(root):
            checked(root, journal.relative_to(root).as_posix())
            recover(root, journal, change)
        return {"status": "COMPLETED", "change_id": change}
    if operation == "plan-delete":
        graph.require(not any(journal.parent.glob(".delete-*")), "Recover interrupted deletion first")
        paths, edits, preserved, token = plan(root, change)
        indexes = graph.build(root) if paths else {}
        affected_indexes = [relative for relative, data in indexes.items()
                            if relative != INDEX and json.dumps(change) in graph.encoded(data)]
        return dict(status="COMPLETED", change_id=change, removal_paths=paths,
                    update_paths=list(edits) + ([INDEX] if paths else []),
                    affected_external_indexes=affected_indexes,
                    preserved_references=preserved, fingerprint=token)
    with graph.publication_lock(root):
        graph.require(not any(journal.parent.glob(".delete-*")), "Recover interrupted deletion first")
        paths, edits, preserved, token = plan(root, change)
        if token == "absent":
            return dict(status="COMPLETED", change_id=change, reason="absent")
        if expect != token:
            return dict(status="RETRY", change_id=change, reason="Deletion plan changed")
        targets = paths + list(edits) + [INDEX]
        entries = [{"path": path, "before": image(root, checked(root, path)),
                    "after": file_image(edits[path]) if path in edits else None} for path in targets]
        manifest = {"version": 1, "owner": change, "entries": entries}
        journal.mkdir()
        manifest_path = journal / "manifest.json"
        try:
            graph.atomic_write(manifest_path, json.dumps(manifest).encode(), lambda: None)
        except (OSError, ValueError, KeyboardInterrupt):
            journal.rmdir()
            raise
        try:
            for number, entry in enumerate(entries):
                path = checked(root, entry["path"])
                graph.require(image(root, path) == entry["before"], f"Deletion source changed: {path}")
                if entry["before"] is not None:
                    path.replace(journal / str(number))
            for relative, data in edits.items():
                path = checked(root, relative)
                graph.atomic_write(path, data, lambda: graph.require(
                    image(root, path) is None, f"Destination created during deletion: {path}"))
            records, indexes = graph.compile_domain(root, deletion_journal=journal)
            graph.require(change not in records, "Change still present")
            data = graph.encoded(indexes[INDEX]).encode()
            entries[-1]["after"] = file_image(data)
            graph.atomic_write(manifest_path, json.dumps(manifest).encode(), lambda: None)
            path = checked(root, INDEX)
            graph.atomic_write(path, data, lambda: graph.require(
                image(root, path) is None, f"Destination created during deletion: {path}"))
            _, stale, obsolete = graph.inspect_indexes(root, indexes)
            graph.atomic_write(journal / "committed", b"committed\n", lambda: None)
        except (OSError, ValueError, KeyboardInterrupt):
            recover(root, journal, change)
            raise
        result = dict(status="COMPLETED", change_id=change, removed_paths=paths,
                      updated_paths=list(edits) + [INDEX], preserved_references=preserved,
                      stale_external_indexes=sorted(set(stale) | set(obsolete)))
        try:
            recover(root, journal, change)
        except (OSError, ValueError) as error:
            result["cleanup_pending"] = str(error)
        return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=("plan-delete", "delete", "recover"))
    parser.add_argument("root", type=Path)
    parser.add_argument("change")
    parser.add_argument("--expect")
    args = parser.parse_args()
    try:
        result = execute(args.root.resolve(), args.change, args.operation, args.expect)
    except (OSError, ValueError, KeyError) as error:
        result = dict(status="BLOCKED", change_id=args.change, reason=str(error))
    print(json.dumps(result))
    return 0 if result["status"] == "COMPLETED" else 2


if __name__ == "__main__":
    raise SystemExit(main())
