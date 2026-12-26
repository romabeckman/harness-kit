"""Validate reachability of operational Business Memory records in persisted graphs."""
import json
from pathlib import Path
import re
import tomllib

from document_lifecycle import operational
from memory_graph import INITIATIVE_INDEX, compile_domain, safe, valid_index


REVIEW_STATUS_LINE = re.compile(
    r'^\s*(?:-\s*)?(?:\*\*)?review_status(?::\*\*|\*\*:|:)\s*`?(pending_review|reviewed|changes_requested)`?\s*$',
    re.IGNORECASE,
)
ATTACHMENT_STATUS_LINE = re.compile(
    r'^\s*(?:-\s*)?(?:\*\*)?Status(?::\*\*|\*\*:|:)\s*`?([a-z_]+)`?\s*$',
    re.IGNORECASE,
)


def _attachment_status(path):
    try:
        lines = path.read_text(encoding='utf-8').splitlines()
    except OSError:
        return None
    for line in lines:
        match = ATTACHMENT_STATUS_LINE.match(line)
        if match:
            return match.group(1).lower()
    return None


def _local_mapped_projects(root):
    candidates = ((root.parent, True), (root, False))
    for owner, require_business_match in candidates:
        cache = owner / '.local-memory.toml'
        if not cache.is_file() or cache.is_symlink():
            continue
        try:
            data = tomllib.loads(cache.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            continue
        if require_business_match:
            bm = data.get('business-memory')
            target = bm.get('path') if isinstance(bm, dict) else None
            if not isinstance(target, str) or not target.strip():
                continue
            try:
                if (owner / Path(target)).resolve() != root:
                    continue
            except OSError:
                continue
        projects = data.get('projects')
        if isinstance(projects, dict):
            return sorted(k for k in projects if isinstance(k, str) and k.startswith('project:'))
        return []
    return []


def _prototype_readme_statuses(path):
    try:
        lines = path.read_text(encoding='utf-8').splitlines()
    except OSError:
        return []
    return [
        m.group(1).lower()
        for line in lines
        for m in (REVIEW_STATUS_LINE.match(line),)
        if m
    ]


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

    for pid in _local_mapped_projects(root):
        if pid not in records or records[pid]['type'] != 'project':
            findings.append({'code': 'UNREGISTERED_LOCAL_PROJECT', 'project': pid})

    testing_scopes = set()
    has_global_testing = False
    for record in records.values():
        if not operational(record) or not record['path'].startswith('03-product/testing/'):
            continue
        covered = set(record['scopes']) | set(record.get('routing', {}).keys())
        if covered:
            testing_scopes.update(covered)
        else:
            has_global_testing = True

    for record in sorted(records.values(), key=lambda r: r['id']):
        if record['type'] != 'change':
            continue
        if record.get('archived') and record.get('state') == 'delivered':
            name = record['id'].removeprefix('change:')
            if 'upstream' in record:
                phases = record['upstream'].get('phases', {})
                cons = record['upstream'].get('consolidation')
                if (
                    any(phases.get(phase) == 'completed' for phase in ('vision', 'personas', 'design', 'synthesis'))
                    and cons in {'not_applicable', 'pending'}
                ):
                    findings.append({
                        'code': 'UNCONSOLIDATED_ARCHIVED_CHANGE',
                        'change': record['id'],
                        'consolidation': cons,
                    })
            arch_rel = f'00-project-status/architecture/{name}/ARCHITECTURE.md'
            try:
                arch_path = safe(root, arch_rel)
            except ValueError:
                arch_path = None
            if arch_path and arch_path.is_file():
                arch_status = _attachment_status(arch_path)
                if arch_status not in {'consolidated', 'superseded'}:
                    findings.append({
                        'code': 'UNCONSOLIDATED_ARCHITECTURE_ATTACHMENT',
                        'change': record['id'],
                        'path': arch_rel,
                        'actual': arch_status or 'missing',
                    })
            test_rel = f'00-project-status/testing/{name}/TEST-PLAN.md'
            try:
                test_path = safe(root, test_rel)
            except ValueError:
                test_path = None
            if test_path and test_path.is_file() and _attachment_status(test_path) == 'completed' and record['scopes']:
                if not has_global_testing and not (set(record['scopes']) & testing_scopes):
                    findings.append({
                        'code': 'MISSING_TEST_CATALOG_PROMOTION',
                        'change': record['id'],
                        'path': test_rel,
                        'scopes': list(record['scopes']),
                    })
        if 'upstream' not in record:
            continue
        proto_detail = record['upstream'].get('prototype_detail') or {}
        proto_rel = proto_detail.get('path')
        expected_status = proto_detail.get('review_status')
        if not proto_rel or not expected_status:
            continue
        try:
            proto_path = safe(root, proto_rel)
        except ValueError:
            continue
        if not proto_path.is_file():
            continue
        declared = _prototype_readme_statuses(proto_path)
        mismatch = next((s for s in declared if s != expected_status), None)
        if mismatch is not None:
            findings.append({
                'code': 'PROTOTYPE_REVIEW_STATUS_MISMATCH',
                'change': record['id'],
                'path': proto_rel,
                'expected': expected_status,
                'actual': mismatch,
            })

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
