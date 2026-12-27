from __future__ import annotations

import json
from pathlib import Path


def write_doc(
    path: Path,
    node_id: str,
    edges: str = "edges: []",
    doc_type: str | None = None,
    *,
    include_micrograph: bool = True,
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    doc_type = doc_type or node_id.split(":", 1)[0]
    lines = [
        "---",
        f"doc_type: {doc_type}",
        "domain: test",
        f'node_id: "{node_id}"',
        "tags: [test, routing]",
        edges,
        "---",
    ]
    if doc_type == "feature" and include_micrograph:
        graph = dict(
            node_id=node_id, domain="test", implements=[], tested_by=[],
            entrypoints=[], registration_files=[], reference_files=[],
            code_files=[], test_files=[],
        )
        lines.extend(["```graph", json.dumps(graph, separators=(",", ":")), "```"])
    lines.append(f"# {node_id}")
    path.write_text("\n".join(lines), encoding="utf-8")


def append_micrograph(path: Path, graph_json: str) -> None:
    with path.open("a", encoding="utf-8") as document:
        document.write(f"\n```graph\n{graph_json}\n```\n")
