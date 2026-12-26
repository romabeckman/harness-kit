"""Change deletion integration tests."""
import hashlib
import json
from pathlib import Path
import pytest

from helpers.business_memory import MemoryGraphTestCase
from helpers.paths import load_skill_module

lifecycle = load_skill_module("business-memory", "change_lifecycle")


@pytest.fixture
def memory():
    fixture = MemoryGraphTestCase()
    fixture.setUp()
    try:
        yield fixture
    finally:
        fixture.doCleanups()


@pytest.mark.parametrize("archived", [False, True])
def test_delete_only_owned_status_files(memory, archived):
    change = memory.change(state="delivered")
    root = memory.root
    if archived:
        destination = change.parent / "archived" / change.name
        destination.parent.mkdir()
        change = change.rename(destination)
    package = root / "00-project-status/pbb/refund/package/PBB.md"
    package.parent.mkdir(parents=True)
    package.write_text("# Package\n", encoding="utf-8")
    arch = root / "00-project-status/architecture/refund/ARCHITECTURE.md"
    arch.parent.mkdir(parents=True)
    arch.write_text("# Architecture — refund\n\n- Status: draft\n", encoding="utf-8")
    test_plan = root / "00-project-status/testing/refund/TEST-PLAN.md"
    test_plan.parent.mkdir(parents=True)
    test_plan.write_text("# Test Plan — refund\n\n- Status: draft\n", encoding="utf-8")
    payload = json.dumps(dict(owner="change:refund", revision=1, previous=None,
                              delta={})).encode()
    partition = root / "00-project-status/initiatives/refund" / (
        hashlib.sha256(payload).hexdigest() + ".json")
    partition.parent.mkdir(parents=True)
    partition.write_bytes(payload)
    lifecycle.graph.reconcile(root, write=True)

    def outside_status():
        return {p.relative_to(root): p.read_bytes() for p in root.rglob("*")
                if p.is_file() and p.relative_to(root).parts[0] != "00-project-status"}

    original = outside_status()
    preview = lifecycle.execute(root, "change:refund", "plan-delete", None)
    assert lifecycle.execute(root, "change:refund", "delete", "wrong")["status"] == "RETRY"
    result = lifecycle.execute(root, "change:refund", "delete", preview["fingerprint"])
    assert result["status"] == "COMPLETED"
    assert not any(path.exists() for path in (change, package, arch, test_plan, partition))
    assert outside_status() == original
    assert "02-processes/payment/.graph.json" in result["stale_external_indexes"]
    assert lifecycle.execute(root, "change:refund", "delete", None)["reason"] == "absent"


def test_delete_restores_when_index_publication_fails(memory, monkeypatch):
    change = memory.change()
    root = memory.root
    lifecycle.graph.reconcile(root, write=True)
    before = change.read_bytes()
    index = root / lifecycle.INDEX
    index_before = index.read_bytes()
    preview = lifecycle.execute(root, "change:refund", "plan-delete", None)
    write = lifecycle.graph.atomic_write

    def reject_index(path, *args, **kwargs):
        if path == index:
            raise OSError("failed index publication")
        return write(path, *args, **kwargs)

    monkeypatch.setattr(lifecycle.graph, "atomic_write", reject_index)
    with pytest.raises(OSError, match="failed index publication"):
        lifecycle.execute(root, "change:refund", "delete", preview["fingerprint"])
    assert change.read_bytes() == before
    assert index.read_bytes() == index_before
    assert not list((root / "00-project-status").glob(".delete-*"))


def test_external_dependency_blocks_deletion(memory):
    change = memory.change()
    dependency = memory.root / "01-business/capabilities/payment.md"
    with dependency.open("a", encoding="utf-8") as stream:
        stream.write("\nSee [refund](../../00-project-status/changes/refund.md).\n")
    with pytest.raises(ValueError, match="Surviving reference"):
        lifecycle.execute(memory.root, "change:refund", "plan-delete", None)
    assert change.is_file()


def test_shared_roadmap_entry_blocks_deletion(memory):
    change = memory.change()
    overview = memory.root / "00-project-status/overview.md"
    with overview.open("a", encoding="utf-8") as stream:
        stream.write("\n- [Refund](changes/refund.md) and shared delivery context.\n")
    with pytest.raises(ValueError, match="Surviving reference"):
        lifecycle.execute(memory.root, "change:refund", "plan-delete", None)
    assert change.is_file()


@pytest.mark.parametrize("unexpected_path", [False, True])
def test_recovery_preserves_diverged_or_unrelated_paths(memory, unexpected_path):
    change = memory.change()
    root = memory.root
    journal = root / "00-project-status/.delete-refund"
    journal.mkdir()
    before = lifecycle.image(root, change)
    change.replace(journal / "0")
    change.write_bytes(b"File recreated after interruption")
    target = "00-project-status/projects/unrelated.md" if unexpected_path else change.relative_to(root).as_posix()
    (journal / "manifest.json").write_text(json.dumps({
        "version": 1, "owner": "change:refund",
        "entries": [{"path": target, "before": before, "after": None}],
    }), encoding="utf-8")
    with pytest.raises(ValueError, match="Invalid recovery destination|Destination changed"):
        lifecycle.execute(root, "change:refund", "recover", None)
    assert change.read_bytes() == b"File recreated after interruption"
    assert (journal / "0").is_file()
    with pytest.raises(ValueError, match="Recover interrupted"):
        lifecycle.graph.build(root)
