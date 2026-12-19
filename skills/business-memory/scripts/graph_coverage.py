"""Validate reachability of operational Business Memory records in persisted graphs."""
import json
from pathlib import Path

from document_lifecycle import operational
from memory_graph import INITIATIVE_INDEX, compile_domain, safe, valid_index


def validate_coverage(root, projects=()):
    root = Path(root).resolve()
    records, expected = compile_domain(root)
    findings = []
    persisted = {}
    for rel, graph in expected.items():
        path = safe(root, rel)
        if not path.is_file():
            findings.append({'code': 'MISSING_GRAPH', 'path': rel})
            continue
        try:
            data = json.loads(path.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            findings.append({'code': 'INVALID_GRAPH', 'path': rel})
            continue
        try:
            valid = valid_index(data, graph['level'], graph.get('scope'))
        except (KeyError, TypeError, ValueError):
            valid = False
        if not valid:
            findings.append({'code': 'INVALID_GRAPH_SCHEMA', 'path': rel})
            continue
        persisted[rel] = data
        if data != graph:
            findings.append({'code': 'STALE_GRAPH', 'path': rel})

    initiative = persisted.get(INITIATIVE_INDEX, {})
    initiative_docs = set(initiative.get('documents', {}))
    macro = persisted.get('.graph.json', {})
    macro_ids = {n['id'] for n in macro.get('nodes', [])}
    scope_routes = {row['id']: row['graph'] for row in macro.get('scopes', [])}
    scope_members = {
        scope: {node['ref'] for node in persisted[path]['nodes']}
        for scope, path in scope_routes.items() if path in persisted
    }
    for record_id, record in records.items():
        if record['type'] in {'change', 'project', 'status'}:
            continue
        if not operational(record):
            continue
        macro_route = record_id in macro_ids
        scopes = set(record['scopes']) | record.get('routing', {}).keys()
        reachable_scopes = scopes & scope_members.keys()
        scope_route = any(
            record_id in scope_members[scope]
            for scope in reachable_scopes
        )
        if not macro_route and not scope_route:
            findings.append({'code': 'UNREACHABLE_DOCUMENT', 'id': record_id, 'path': record['path']})
        if record['scopes'] and not reachable_scopes and not macro_route:
            findings.append({'code': 'MISSING_MACRO_SCOPE_ROUTE', 'id': record_id})
        if record['path'].startswith('01-business/strategy/') or record['path'].startswith('01-business/glossary/'):
            if not macro_route:
                findings.append({'code': 'MISSING_MACRO_ROUTE', 'id': record_id})
    for rel, graph in persisted.items():
        if rel == '.graph.json':
            indexed = {n['id'] for n in graph.get('nodes', [])}
        elif rel == INITIATIVE_INDEX:
            indexed = set(graph.get('documents', {}))
        else:
            indexed = {n['ref'] for n in graph.get('nodes', [])}
        indexed.update(endpoint for edge in graph.get('edges', ())
                       for endpoint in (edge['source'], edge['target']))
        for record_id in sorted(indexed):
            if record_id in records and not operational(records[record_id]):
                findings.append({'code': 'OBSOLETE_OPERATIONAL_ENTRY', 'id': record_id, 'path': rel})

    federation = []
    for project_id, docs_root in projects:
        docs_root = Path(docs_root).resolve()
        project = records.get(project_id)
        if not project or project['type'] != 'project':
            findings.append({'code': 'UNKNOWN_PROJECT', 'project': project_id})
            continue
        graph_path = docs_root / '.graph.json'
        try:
            project_graph = json.loads(graph_path.read_text(encoding='utf-8'))
        except OSError:
            findings.append({'code': 'UNAVAILABLE_NANO_GRAPH', 'project': project_id, 'path': str(graph_path)})
            continue
        except ValueError:
            project_graph = None
        nodes = project_graph.get('nodes') if isinstance(project_graph, dict) else None
        if not isinstance(nodes, list) or any(
            not isinstance(node, dict) or not isinstance(node.get('business_refs', []), list)
            or any(not isinstance(ref, str) for ref in node.get('business_refs', []))
            for node in nodes
        ):
            findings.append({'code': 'INVALID_NANO_GRAPH', 'project': project_id})
            continue
        actual = {ref for node in nodes for ref in node.get('business_refs', [])}
        candidate_changes = {
            cid: change for cid, change in records.items()
            if change['type'] == 'change' and not change['archived'] and project_id in change.get('projects', [])
        }
        allowed = set()
        for cid, change in candidate_changes.items():
            allowed.add(cid)
            allowed.update(edge['target'] for edge in change.get('edges', ())
                           if operational(records[edge['target']])
                           and records[edge['target']]['type'] not in {'change', 'project', 'status'})
        archived_changes = {
            cid: change for cid, change in records.items()
            if change['type'] == 'change' and change['archived'] and project_id in change.get('projects', [])
        }
        historical = set()
        unresolved = set()
        for node in nodes:
            refs = set(node.get('business_refs', []))
            origins = refs & archived_changes.keys()
            provenance = set(origins)
            for cid in origins:
                provenance.update(edge['target'] for edge in archived_changes[cid].get('edges', ())
                                  if records[edge['target']]['type'] not in {'change', 'project', 'status'})
            historical.update(refs & provenance)
            unresolved.update(refs - allowed - provenance)
        for ref in sorted(unresolved):
            findings.append({'code': 'UNROUTED_NANO_REFERENCE', 'project': project_id, 'id': ref})
        for ref in sorted(actual):
            if ref not in records:
                findings.append({'code': 'BROKEN_NANO_REFERENCE', 'project': project_id, 'id': ref})
            elif ref in unresolved and not operational(records[ref]):
                findings.append({'code': 'OBSOLETE_NANO_REFERENCE', 'project': project_id, 'id': ref})
        federation.append({
            'project': project_id,
            'nano_nodes': len(project_graph.get('nodes', [])),
            'nano_bytes': graph_path.stat().st_size,
            'candidate_business_refs': len(allowed),
            'mapped_business_refs': len(actual),
            'historical_business_refs': sorted(historical),
        })

    result = {
        'status': 'PASS' if not findings else 'FAIL',
        'eligible_documents': sum(1 for r in records.values() if r['type'] not in {'change', 'project', 'status'} and operational(r)),
        'macro_nodes': len(macro_ids),
        'scope_graphs': sum(rel.startswith('02-processes/') for rel in persisted),
        'initiative_links': len(initiative_docs),
        'graph_bytes': sum(safe(root, rel).stat().st_size for rel in persisted),
        'federation': federation,
        'findings': findings,
    }
    return result
