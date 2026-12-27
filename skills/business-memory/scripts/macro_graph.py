#!/usr/bin/env python3
"""Macro-level domain index (`.graph.json`), global orientation/guardrails, catalog, and find."""
import re

from document_lifecycle import operational

AREAS = ('00-project-status', '01-business', '02-processes', '03-product', '04-architecture', '05-knowledge')
GLOBAL_STATUS_PATHS = {
    '00-project-status/overview.md',
    '00-project-status/roadmap.md',
    '00-project-status/dependencies.md',
    '00-project-status/risks.md',
}
GLOBAL_PREFIXES = ('01-business/strategy/', '01-business/glossary/')
SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*\Z')
ID = re.compile(r'[a-z0-9][a-z0-9._-]*(?::[a-z0-9][a-z0-9._-]*)+\Z')
FINGERPRINT_RE = re.compile(r'[0-9a-f]{16}\Z')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def slug(value):
    return isinstance(value, str) and bool(SLUG.fullmatch(value))


def identifier(value):
    return isinstance(value, str) and bool(ID.fullmatch(value))


def unique_strings(value, predicate):
    return isinstance(value, list) and all(predicate(x) for x in value) and len(value) == len(set(value))


def reading_policy(policy):
    if not isinstance(policy, dict):
        return False
    if policy.get('read') == 'must':
        return set(policy) == {'read'}
    when = policy.get('when')
    return (
        set(policy) == {'read', 'when'}
        and policy.get('read') == 'optional'
        and isinstance(when, str)
        and bool(when.strip())
        and len(when) <= 300
    )


def entry(records, i, *keys):
    r = records[i]
    result = {'id': i, **{k: sorted(r[k]) if isinstance(r[k], list) else r[k] for k in keys}}
    if 'lifecycle' in r:
        result['lifecycle'] = r['lifecycle']
        if r['lifecycle']['status'] == 'superseded':
            result['superseded_by'] = next(
                edge['target'] for edge in r['edges'] if edge['relation'] == 'superseded-by'
            )
    return result


def objects(value, keys, unique_key, valid):
    if not isinstance(value, list):
        return False
    seen = set()
    for obj in value:
        if not isinstance(obj, dict) or set(obj) != keys or not valid(obj):
            return False
        key = unique_key(obj)
        if key in seen:
            return False
        seen.add(key)
    return True


def valid_rel_path(path):
    return (
        isinstance(path, str)
        and path.split('/')[0] in AREAS
        and all(part not in {'', '.', '..'} for part in path.split('/'))
        and path.endswith('.md')
    )


def is_macro_record(r):
    """Macro keeps global orientation, cross-scope/shared records, projects, and active changes."""
    if r.get('archived') or not operational(r):
        return False
    if r['type'] in {'change', 'project'} or not r['scopes']:
        return True
    return len(set(r['scopes']) | set(r.get('routing', {}))) > 1


def build_macro_graph(records, all_edges, scopes):
    """Build the root `.graph.json` macro index and scope route table."""
    macro_nodes = [
        {k: r[k] for k in ('id', 'type', 'title', 'path')} | {'scopes': sorted(r['scopes']), 'tags': sorted(r.get('tags', []))}
        for _, r in sorted(records.items())
        if is_macro_record(r)
    ]
    macro_ids = {n['id'] for n in macro_nodes}
    macro_edges = [e for e in all_edges if e['source'] in macro_ids and e['target'] in macro_ids]
    routes = [{'id': s, 'graph': f'02-processes/{s}/.graph.json'} for s in sorted(scopes)]
    return {'version': 1, 'level': 'macro', 'nodes': macro_nodes, 'edges': macro_edges, 'scopes': routes}


def valid_macro_index(data):
    """Validate persisted root `.graph.json` v1 schema."""
    common = {'version', 'level', 'nodes', 'edges'}
    if not isinstance(data, dict) or type(data.get('version')) is not int or data['version'] != 1 or data.get('level') != 'macro':
        return False
    edges_valid = objects(
        data.get('edges'),
        {'source', 'target', 'relation'},
        lambda e: (e['source'], e['target'], e['relation']),
        lambda e: identifier(e['source']) and identifier(e['target']) and slug(e['relation']),
    )
    if not edges_valid:
        return False

    def valid_node(n):
        return (
            identifier(n['id'])
            and slug(n['type'])
            and isinstance(n['title'], str)
            and bool(n['title'].strip())
            and valid_rel_path(n['path'])
            and unique_strings(n['scopes'], slug)
            and unique_strings(n['tags'], slug)
        )

    if (
        set(data) != common | {'scopes'}
        or not objects(data['nodes'], {'id', 'type', 'title', 'path', 'scopes', 'tags'}, lambda n: n['id'], valid_node)
        or not objects(
            data['scopes'],
            {'id', 'graph'},
            lambda r: r['id'],
            lambda r: slug(r['id']) and r['graph'] == f"02-processes/{r['id']}/.graph.json",
        )
    ):
        return False
    ids = {n['id'] for n in data['nodes']}
    return (
        any(n['path'] == '00-project-status/overview.md' for n in data['nodes'])
        and {s for n in data['nodes'] for s in n['scopes']} <= {r['id'] for r in data['scopes']}
        and all(e['source'] in ids and e['target'] in ids for e in data['edges'])
    )


def orientation_paths(records):
    paths = ['AGENTS.md', '.digest.md', '00-project-status/overview.md']
    if any(r['path'] == '00-project-status/roadmap.md' for r in records.values()):
        paths.append('00-project-status/roadmap.md')
    return paths


def guardrail_ids(records):
    """Mandatory domain-wide reads: strategy and glossary only."""
    return sorted(i for i, r in records.items() if operational(r) and r['path'].startswith(GLOBAL_PREFIXES))


def catalog_plan(records, graphs):
    """Scope-free entrypoint: bounded scope catalog instead of the whole repository."""
    scopes = []
    for route in graphs['.graph.json']['scopes']:
        scope_graph = graphs[route['graph']]
        scopes.append({
            'id': route['id'],
            'records': len(scope_graph['nodes']),
            'must': sum(n['read'] == 'must' for n in scope_graph['nodes']),
            'changes': {k: len(v) for k, v in scope_graph['changes'].items()},
        })
    guards = set(guardrail_ids(records))
    unrouted = sorted(
        i for i, r in records.items()
        if operational(r) and not r['scopes'] and not r.get('routing') and i not in guards and r['path'] not in GLOBAL_STATUS_PATHS
    )
    return {
        'mode': 'catalog',
        'orientation': orientation_paths(records),
        'global_guardrails': [entry(records, i, 'type', 'title', 'path') for i in guardrail_ids(records)],
        'scopes': scopes,
        'domain_wide': [entry(records, i, 'type', 'title', 'path') for i in unrouted],
        'next': 'Rerun with --retrieve --scope <id>, or --find <term> when the scope is unknown.',
    }


def find_plan_from_compiled(records, terms):
    """Match all terms against record ID, title, type, tags, roles, and scopes; no body text."""
    needles = [t.strip().lower() for t in terms if t.strip()]
    require(needles, 'Empty --find term')
    hits = []
    for i, r in sorted(records.items()):
        hay = ' '.join([i, r['title'], r['type'], *r.get('tags', []), *r.get('roles', []), *r['scopes']]).lower()
        if all(n in hay for n in needles):
            hits.append(entry(records, i, 'type', 'title', 'path', 'scopes'))
    return {'mode': 'find', 'terms': needles, 'matches': hits}
