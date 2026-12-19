#!/usr/bin/env python3
"""
generate_docs_graph.py
----------------------
Extrai o grafo de relacionamentos dos arquivos Markdown em `docs/`
e gera/atualiza o arquivo `docs/.graph.json` de forma compacta e token-optimized.
"""

import os
import re
import json
import sys
import argparse
from pathlib import Path

from document_graph import graph_block

ROUTING_FIELDS = (
    "entrypoints",
    "registration_files",
    "reference_files",
    "code_files",
    "test_files",
)
MICROGRAPH_FIELDS = ("node_id", "domain", "implements", "tested_by", *ROUTING_FIELDS)
PROJECT_RELATIONS = {"depends_on", "provides_to"}
DOCUMENT_RELATIONS = {"implements", "depends_on", "tested_by", "references", "child_of"}


def validate_feature_micrograph(data, node_id: str, file_path: Path, base_dir: Path):
    for field in MICROGRAPH_FIELDS:
        if field not in data:
            raise ValueError(f"Missing micrograph field '{field}' in {file_path}")

    if data["node_id"] != node_id:
        raise ValueError(
            f"Micrograph node_id '{data['node_id']}' does not match '{node_id}' in {file_path}"
        )

    for field in ("implements", "tested_by", *ROUTING_FIELDS):
        if not isinstance(data[field], list):
            raise ValueError(f"Micrograph field '{field}' must be an array in {file_path}")

    seen_paths = set()
    project_root = base_dir.resolve()
    routes = []
    for field in ROUTING_FIELDS:
        for route in data[field]:
            if not isinstance(route, str) or not route:
                raise ValueError(f"Invalid routing path in '{field}' in {file_path}")
            if route in seen_paths:
                raise ValueError(f"Duplicate routing path '{route}' in {file_path}")
            seen_paths.add(route)
            routes.append(route)

    for route in routes:
        target = (project_root / route).resolve()
        if not target.is_relative_to(project_root) or not target.is_file():
            raise ValueError(f"Unresolved routing path '{route}' in {file_path}")

def parse_markdown_file(file_path: Path, base_dir: Path):
    rel_path = file_path.relative_to(base_dir).as_posix()
    content = file_path.read_text(encoding="utf-8")
    
    frontmatter = {}
    fm_match = re.match(r"^---\s*\n(.*?)\n---\s*\n", content, re.DOTALL)
    if fm_match:
        fm_text = fm_match.group(1)
        try:
            import yaml
        except ImportError as error:
            raise ValueError("PyYAML is required; install it with 'python -m pip install PyYAML'") from error
        try:
            frontmatter = yaml.safe_load(fm_text)
        except yaml.YAMLError as error:
            raise ValueError(f"Invalid YAML frontmatter in {file_path}: {error}") from error
        if frontmatter is None:
            frontmatter = {}
        if not isinstance(frontmatter, dict):
            raise ValueError(f"YAML frontmatter must be an object in {file_path}")

    # Extrair título principal (# Title)
    title = file_path.stem.replace("_", " ").replace("-", " ").title()
    title_match = re.search(r"^#\s+(.+)$", content, re.MULTILINE)
    if title_match:
        title = title_match.group(1).strip()
    elif "title" in frontmatter:
        title = frontmatter["title"]

    doc_type = frontmatter.get("doc_type")
    if file_path.relative_to(base_dir).parts[1:2] == ("business",):
        doc_type = "business"
    elif "feature/" in rel_path:
        doc_type = "feature"
    elif not doc_type:
        if "adr/" in rel_path:
            doc_type = "adr"
        elif "specs/" in rel_path:
            doc_type = "spec"
        else:
            doc_type = "doc"

    node_id = frontmatter.get("node_id")
    if not node_id:
        slug = file_path.stem.lower().replace("_", "-")
        node_id = f"{doc_type}:{slug}"

    tags = frontmatter.get("tags", [])
    if not isinstance(tags, list):
        tags = []

    node = {
        "id": node_id,
        "type": doc_type,
        "title": title,
        "path": rel_path,
        "tags": tags
    }

    if "business_refs" in frontmatter:
        refs = frontmatter["business_refs"]
        if (not isinstance(refs, list)
                or not all(isinstance(ref, str) and re.fullmatch(
                    r"[a-z0-9][a-z0-9._-]*(?::[a-z0-9][a-z0-9._-]*)+", ref) for ref in refs)
                or len(set(refs)) != len(refs)):
            raise ValueError(f"Invalid business_refs in {file_path}")
        node["business_refs"] = sorted(refs)

    edges = []
    # 1. Processar edges do YAML frontmatter
    fm_edges = frontmatter.get("edges", [])

    if not isinstance(fm_edges, list):
        raise ValueError(f"Frontmatter 'edges' must be an array in {file_path}")
    for edge in fm_edges:
        if not isinstance(edge, dict):
            raise ValueError(f"Invalid frontmatter edge in {file_path}")
        target = edge.get("target")
        if not isinstance(target, str) or not target.strip():
            raise ValueError(f"Invalid edge target in {file_path}")
        relation = edge.get("relation")
        if not isinstance(relation, str) or relation not in DOCUMENT_RELATIONS:
            raise ValueError(f"Invalid edge relation {relation!r} in {file_path}")
        edges.append({"source": node_id, "target": target, "relation": relation})

    if doc_type == "feature":
        must_read = []
        optional_docs = []
        seen_routing_targets = {}

        for edge in fm_edges:
            target = edge["target"]

            has_read = "read" in edge
            has_when = "when" in edge
            read_val = edge.get("read")
            when_val = edge.get("when")

            if has_read and read_val not in ("must", "optional"):
                raise ValueError(
                    f"Invalid read value '{read_val}' for target '{target}' in {file_path}. Must be 'must' or 'optional'."
                )

            if has_read and target in seen_routing_targets:
                if seen_routing_targets[target] != read_val:
                    raise ValueError(
                        f"Target '{target}' cannot be classified as both must and optional in {file_path}"
                    )
                raise ValueError(
                    f"Duplicate routing target '{target}' in {file_path}"
                )

            if read_val == "must":
                if has_when:
                    raise ValueError(
                        f"Target '{target}' with 'read: must' cannot include 'when' in {file_path}"
                    )
                seen_routing_targets[target] = "must"
                must_read.append(target)

            elif read_val == "optional":
                if not has_when or when_val is None or not isinstance(when_val, str) or not when_val.strip():
                    raise ValueError(
                        f"Missing required 'when' for optional read target '{target}' in {file_path}"
                    )
                when_clean = when_val.strip()
                if len(when_clean) > 300:
                    raise ValueError(
                        f"'when' exceeds 300 characters ({len(when_clean)} chars) for optional target '{target}' in {file_path}"
                    )
                seen_routing_targets[target] = "optional"
                optional_docs.append({
                    "target": target,
                    "description": when_clean
                })
            elif has_when:
                raise ValueError(
                    f"Target '{target}' in {file_path} specifies 'when' without 'read: optional'"
                )

        node["related_docs"] = {
            "must_read": must_read,
            "optional": optional_docs
        }
    # Read the same fenced graph used by the ontology validator.
    try:
        gb_data = graph_block(content)
    except ValueError as error:
        raise ValueError(f"Invalid micrograph in {file_path}: {error}") from error
    if doc_type == "business" and gb_data is not None:
        raise ValueError(f"Business documents cannot contain a micrograph: {file_path}")
    if doc_type == "feature":
        if gb_data is None:
            raise ValueError(f"Missing required feature micrograph in {file_path}")
        validate_feature_micrograph(gb_data, node_id, file_path, base_dir)
    if gb_data is not None:
        for relation in ("implements", "depends_on", "tested_by"):
            targets = gb_data.get(relation, [])
            if not isinstance(targets, list):
                targets = [targets]
            for target in targets:
                if target:
                    edges.append({"source": node_id, "target": target, "relation": relation})

    return node, edges

def build_docs_graph(docs_dir: Path):
    nodes = []
    edges = []
    node_ids = set()
    node_paths = {}

    for allowed_dir in (docs_dir / "adr", docs_dir / "feature", docs_dir / "business"):
        if not allowed_dir.exists():
            continue
        for root, _, files in os.walk(allowed_dir):
            for file in files:
                if not file.endswith(".md") or file.startswith("."):
                    continue

                file_path = Path(root) / file
                node, file_edges = parse_markdown_file(file_path, docs_dir.parent)

                if node["id"] in node_ids:
                    raise ValueError(
                        f"Duplicate node_id '{node['id']}' in {node_paths[node['id']]} and {node['path']}"
                    )
                nodes.append(node)
                node_ids.add(node["id"])
                node_paths[node["id"]] = node["path"]
                edges.extend(file_edges)

    unique_edges = []
    seen_edges = set()
    for edge in edges:
        edge_key = (edge["source"], edge["target"], edge["relation"])
        if edge_key not in seen_edges:
            seen_edges.add(edge_key)
            unique_edges.append(edge)

    # Validate routing targets for feature nodes
    for node in sorted(nodes, key=lambda n: n["id"]):
        if "related_docs" in node:
            for target in sorted(node["related_docs"].get("must_read", [])):
                if target not in node_ids:
                    raise ValueError(
                        f"Unresolved routing target '{target}' in '{node['id']}'"
                    )
            for item in sorted(node["related_docs"].get("optional", []), key=lambda x: x["target"]):
                if item["target"] not in node_ids:
                    raise ValueError(
                        f"Unresolved routing target '{item['target']}' in '{node['id']}'"
                    )

    unresolved = sorted(
        (edge for edge in unique_edges if edge["target"] not in node_ids),
        key=lambda edge: (edge["source"], edge["relation"], edge["target"]),
    )
    if unresolved:
        edge = unresolved[0]
        raise ValueError(
            f"Unresolved edge target '{edge['target']}' from '{edge['source']}' ({edge['relation']})"
        )

    nodes.sort(key=lambda node: node["id"])
    unique_edges.sort(key=lambda edge: (edge["source"], edge["relation"], edge["target"]))

    return {
        "nodes": nodes,
        "edges": unique_edges
    }


def load_related_projects(graph_path: Path):
    if not graph_path.exists():
        return []

    existing_graph = json.loads(graph_path.read_text(encoding="utf-8"))
    if not isinstance(existing_graph, dict):
        raise ValueError(f"Invalid graph object in {graph_path}")

    related_projects = existing_graph.get("related_projects", [])
    if not isinstance(related_projects, list):
        raise ValueError(f"related_projects must be an array in {graph_path}")

    seen = set()
    normalized = []
    for entry in related_projects:
        if not isinstance(entry, dict) or set(entry) != {"key", "relation"}:
            raise ValueError(f"Invalid related project entry in {graph_path}")
        key = entry["key"]
        relation = entry["relation"]
        if not isinstance(key, str) or not key.strip() or not isinstance(relation, str) or relation not in PROJECT_RELATIONS:
            raise ValueError(f"Invalid related project key or relation in {graph_path}")
        normalized_key = key.strip()
        pair = (normalized_key, relation)
        if pair in seen:
            raise ValueError(f"Duplicate related project entry in {graph_path}: {pair}")
        seen.add(pair)
        normalized.append({"key": normalized_key, "relation": relation})

    return sorted(normalized, key=lambda entry: (entry["key"], entry["relation"]))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("docs_dir", nargs="?", type=Path, default=Path("docs"))
    parser.add_argument("--check", action="store_true", help="compare the persisted Nano Graph with all managed documents without writing")
    args = parser.parse_args()
    docs_path = args.docs_dir
    if not docs_path.exists():
        print(f"Erro: Diretório '{docs_path}' não encontrado.", file=sys.stderr)
        return 1

    output_file = docs_path / ".graph.json"
    graph_data = build_docs_graph(docs_path)
    graph_data["related_projects"] = load_related_projects(output_file)

    if args.check:
        try:
            persisted = json.loads(output_file.read_text(encoding="utf-8"))
        except (OSError, ValueError) as error:
            print(json.dumps({"status": "FAIL", "code": "INVALID_OR_MISSING_NANO_GRAPH", "detail": str(error)}, ensure_ascii=False))
            return 1
        expected = json.dumps(graph_data, separators=(',', ':'), ensure_ascii=False)
        actual = json.dumps(persisted, separators=(',', ':'), ensure_ascii=False)
        report = {
            "status": "PASS" if actual == expected else "FAIL",
            "documents": len(graph_data["nodes"]),
            "edges": len(graph_data["edges"]),
            "graph_bytes": output_file.stat().st_size,
            "expected_bytes": len(expected.encode("utf-8")),
            "missing_or_stale": actual != expected,
        }
        print(json.dumps(report, ensure_ascii=False, separators=(',', ':')))
        return 0 if report["status"] == "PASS" else 1

    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(graph_data, f, separators=(',', ':'), ensure_ascii=False)

    print(f"Graph generated at {output_file} ({len(graph_data['nodes'])} nodes, {len(graph_data['edges'])} edges)")
    return 0

if __name__ == "__main__":
    sys.exit(main())
