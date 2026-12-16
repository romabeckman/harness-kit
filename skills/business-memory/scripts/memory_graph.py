#!/usr/bin/env python3
"""Build/check derived domain memory indexes; no external writes or network."""
import argparse
import errno
import hashlib
import json
import os
import re
import stat
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

AREAS = ('00-project-status', '01-business', '02-processes', '03-product', '04-architecture', '05-knowledge')
STATES = {'proposed', 'discovery', 'ready_for_refinement', 'refining', 'ready_for_implementation', 'in_development', 'validated', 'delivered', 'deferred', 'cancelled'}
PENDING_STATES = {'proposed', 'deferred'}
ARCHIVED_STATES = {'delivered', 'cancelled'}
GLOBAL_STATUS_PATHS = {
    '00-project-status/overview.md',
    '00-project-status/roadmap.md',
    '00-project-status/dependencies.md',
    '00-project-status/risks.md',
}
GLOBAL_PREFIXES = ('01-business/strategy/', '01-business/glossary/')
SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*\Z')
ID = re.compile(r'[a-z0-9][a-z0-9._-]*(?::[a-z0-9][a-z0-9._-]*)+\Z')
BLOCK = re.compile(r'\A# ([^\n]+)\n\s*```memory\n(.*?)\n```(?:\n|\Z)', re.S)
FENCE = re.compile(r'^ {0,3}(`{3,}|~{3,})(.*)$')
HEADING = re.compile(r'^ {0,3}##[ \t]+(.+?)[ \t]*$')
LIST_ITEM = re.compile(r'^[ \t]*(?:[-*+]|\d+\.)[ \t]+(.+?)[ \t]*$')
EVIDENCE_LOCATOR = re.compile(r'(?:(?:repo|scope|decision|unpinned|pbb|source):|@|/|\.[a-z0-9]{2,4}\b)', re.I)
TABLE_DELIMITER = re.compile(r':?-{3,}:?\Z')
ASSET_DIRS = {'wireframes', 'mockups', 'prototypes', 'design-system'}
MARKDOWN_LIMIT = 20_000
DIGEST_LIMIT = 5_000
DIGEST_LINE_LIMIT = 60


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
    return (set(policy) == {'read', 'when'} and policy.get('read') == 'optional'
            and isinstance(when, str) and bool(when.strip()) and len(when) <= 300)


def safe(root, path):
    """Reject traversal and all symlinks along a managed path."""
    root = root.resolve()
    p = root / path
    require(not Path(path).is_absolute() and '..' not in Path(path).parts, f'Unsafe path: {path}')
    for part in (p, *p.parents):
        if part == root:
            break
        require(not part.is_symlink(), f'Symlink not supported: {part}')
    require(p.resolve().is_relative_to(root), f'Path escapes root: {path}')
    return p


def no_duplicate_keys(pairs):
    out = {}
    for k, v in pairs:
        require(k not in out, f'Duplicate JSON key: {k}')
        out[k] = v
    return out


def read_markdown(root, rel, snapshot=None):
    raw = safe(root, rel).read_bytes()
    if snapshot is not None:
        snapshot[rel] = raw
    text = raw.decode('utf-8').replace('\r\n', '\n').replace('\r', '\n')
    limit = DIGEST_LIMIT if rel == '.digest.md' else MARKDOWN_LIMIT
    require(len(text) <= limit, f'{rel}: {len(text):,} characters exceeds {limit:,} whole-file limit')
    if rel == '.digest.md':
        require(len(text.splitlines()) < DIGEST_LINE_LIMIT, f'{rel}: must have fewer than {DIGEST_LINE_LIMIT} lines')
    return text


def markdown_structure(text):
    """Return top-level memory fence count and H2 section lines outside examples/comments."""
    opened = None
    in_comment = False
    memory_count = 0
    sections = {}
    current = None
    for line in text.split('\n'):
        fence = FENCE.fullmatch(line)
        if opened is not None:
            if fence and fence[1][0] == opened[0] and len(fence[1]) >= len(opened) and not fence[2].strip():
                opened = None
            continue
        if not in_comment and fence:
            opened = fence[1]
            if opened[0] == '`' and fence[2].strip() == 'memory':
                memory_count += 1
            continue
        if in_comment:
            _, end, line = line.partition('-->')
            if not end:
                continue
            in_comment = False
        while '<!--' in line:
            before, _, rest = line.partition('<!--')
            _, end, after = rest.partition('-->')
            line = before + after
            if not end:
                in_comment = True
                break
        heading = HEADING.fullmatch(line)
        if heading:
            current = re.sub(r'[ \t]+#+$', '', heading[1]).strip()
            sections.setdefault(current, [])
        elif current is not None:
            sections[current].append(line)
    return memory_count, sections


def require_qualified_evidence(sections):
    items = []
    for line in sections.get('EVIDENCE', ()):
        m = LIST_ITEM.match(line)
        if m:
            items.append(m.group(1))
    require(any(EVIDENCE_LOCATOR.search(item) for item in items),
            'EVIDENCE requires at least one list item with a qualified locator (repo:, scope:, decision:, unpinned:, or path)')


def validate_delivery_progress(state, lines):
    if state in ARCHIVED_STATES:
        return
    rows = []
    for line in lines:
        stripped = line.strip()
        if stripped.startswith('|') and stripped.endswith('|'):
            cells = [c.strip() for c in stripped.strip('|').split('|')]
            rows.append(cells)
    if len(rows) <= 2:
        return
    data_rows = [r for r in rows[1:] if not all(TABLE_DELIMITER.fullmatch(c) for c in r if c)]
    slice_states = [r[2].strip('`').strip().lower() for r in data_rows if len(r) >= 3 and r[2].strip()]
    if slice_states:
        require(not all(s in ARCHIVED_STATES for s in slice_states),
                f'active/reopened change (state={state}) cannot have all DELIVERY PROGRESS slices in delivered/cancelled state')


def read_record(root, path, snapshot=None):
    rel = path.relative_to(root).as_posix()
    text = read_markdown(root, rel, snapshot)
    memory_count, sections = markdown_structure(text)
    headings = set(sections)
    parts = Path(rel).parts
    if len(parts) >= 4 and parts[:2] == ('03-product', 'design') and parts[2] in ASSET_DIRS and not memory_count:
        return None
    m = BLOCK.match(text)
    require(m is not None and m.group(1).strip() and memory_count == 1, f'{rel}: expected a title and one top memory block')
    try:
        d = json.loads(m.group(2), object_pairs_hook=no_duplicate_keys)
        require(isinstance(d, dict), 'memory block must be an object')
        require(identifier(d.get('id')), 'invalid id')
        require(slug(d.get('type')), 'invalid type')
        require(unique_strings(d.get('scopes'), slug), 'invalid scopes')
        require(unique_strings(d.get('tags', []), slug), 'invalid tags')
        if rel in GLOBAL_STATUS_PATHS or rel.startswith(GLOBAL_PREFIXES):
            require(not d['scopes'], 'domain-wide strategy, glossary, and root status views must use scopes: []')
        base = {'id', 'type', 'scopes', 'tags', 'edges', 'routing'}
        extra = {'state', 'blocked', 'projects', 'priority'} if d['type'] == 'change' else {'repository', 'memory'} if d['type'] == 'project' else set()
        require(set(d) <= base | extra, 'unsupported metadata keys')
        edges = d.get('edges', [])
        require(isinstance(edges, list), 'edges must be an array')
        pairs = []
        for e in edges:
            require(isinstance(e, dict) and set(e) == {'target', 'relation'} and identifier(e['target']) and slug(e['relation']), 'invalid edge')
            pairs.append((e['target'], e['relation']))
        require(len(pairs) == len(set(pairs)), 'duplicate edge')
        routing = d.get('routing', {})
        require(isinstance(routing, dict) and all(slug(s) for s in routing), 'invalid routing scopes')
        require(not d['scopes'] or set(routing) <= set(d['scopes']), 'routing outside scope')
        for policy in routing.values():
            require(reading_policy(policy), 'invalid optional or must routing policy')
        is_change_path = rel.startswith('00-project-status/changes/')
        is_archived = len(parts) == 4 and parts[:3] == ('00-project-status', 'changes', 'archived')
        is_project_path = rel.startswith('00-project-status/projects/')
        require(is_change_path == (d['type'] == 'change'), 'change type/path mismatch')
        require(is_project_path == (d['type'] == 'project'), 'project type/path mismatch')
        if d['type'] == 'change':
            require(len(parts) == 3 or is_archived, 'invalid change path; expected changes/<id>.md or changes/archived/<id>.md')
            require(isinstance(d.get('state'), str) and d['state'] in STATES, 'invalid state')
            require(type(d.get('blocked')) is bool, 'blocked must be boolean')
            require(unique_strings(d.get('projects'), identifier), 'invalid project references')
            require(d.get('priority') is None or isinstance(d['priority'], str), 'invalid priority')
            require(bool(edges), 'change record must declare at least one edge to an affected domain record')
            if is_archived:
                require(d['state'] in ARCHIVED_STATES, 'archived change must be delivered or cancelled')
                require(not d['blocked'], 'archived change cannot be blocked')
                require(all(p.get('read') != 'must' for p in routing.values()), 'archived change cannot require must read')
            for heading in ('OBJECTIVE', 'CURRENT STATE', 'TRACEABILITY', 'DELIVERY PROGRESS', 'NEXT ACTION', 'BLOCKERS', 'EVIDENCE', 'HISTORY'):
                require(heading in headings, f'missing {heading}')
            require_qualified_evidence(sections)
            validate_delivery_progress(d['state'], sections['DELIVERY PROGRESS'])
        elif d['type'] == 'project':
            require('repository' in d and (d['repository'] is None or isinstance(d['repository'], str) and bool(d['repository'].strip())), 'invalid repository')
            if 'memory' in d:
                mem = d['memory']
                require(isinstance(mem, dict) and set(mem) == {'graph', 'digest', 'revision'}, 'invalid nano pointer')
                require(d['repository'] is not None and mem['graph'] == 'docs/.graph.json' and mem['digest'] == 'docs/.digest.md', 'invalid nano repository/paths')
                require(mem['revision'] is None or isinstance(mem['revision'], str) and bool(mem['revision'].strip()), 'invalid nano revision')
            for heading in ('RESPONSIBILITY', 'CURRENT STATE', 'EVIDENCE'):
                require(heading in headings, f'missing {heading}')
            require_qualified_evidence(sections)
        elif rel.startswith(('01-business/', '02-processes/', '03-product/', '04-architecture/', '05-knowledge/')):
            for heading in ('PURPOSE', 'KNOWLEDGE', 'EVIDENCE'):
                require(heading in headings, f'missing {heading}')
            require_qualified_evidence(sections)
    except (ValueError, TypeError, KeyError) as exc:
        raise ValueError(f'{rel}: {exc}') from exc
    return {**d, 'title': m.group(1).strip(), 'path': rel, 'archived': is_archived}


def compile_domain(root, snapshot=None):
    root = root.resolve()
    records = {}
    require(root.is_dir(), 'Domain root must exist')
    digest_text = ''
    for name in ('AGENTS.md', 'README.md', '.digest.md'):
        p = safe(root, name)
        require(p.is_file(), f'Missing root orientation: {name}')
        content = read_markdown(root, name, snapshot)
        if name == '.digest.md':
            digest_text = content
    require('.graph.json' in digest_text and '00-project-status/overview.md' in digest_text,
            '.digest.md: must reference .graph.json and 00-project-status/overview.md')
    require(safe(root, '00-project-status/overview.md').is_file(), 'Missing status overview')
    for area in AREAS:
        p = safe(root, area)
        if not p.exists():
            continue
        require(p.is_dir(), f'Not a directory: {area}')
        for file in sorted(p.rglob('*.md')):
            r = read_record(root, file, snapshot)
            if r is None:
                continue
            require(r['id'] not in records, f"Duplicate ID: {r['id']}")
            records[r['id']] = r
    nodes, edges, scopes = [], [], set()
    for id_, r in sorted(records.items()):
        nodes.append({k: r[k] for k in ('id', 'type', 'title', 'path')} | {'scopes': sorted(r['scopes']), 'tags': sorted(r.get('tags', []))})
        scopes.update(r['scopes'])
        for e in r.get('edges', []):
            require(e['target'] in records, f"Unresolved edge: {id_} -> {e['target']}")
            edges.append({'source': id_, 'target': e['target'], 'relation': e['relation']})
        if r['type'] == 'change':
            require(any(records[e['target']]['type'] != 'status' for e in r.get('edges', [])),
                    f'{id_}: change record must declare at least one edge to a non-status domain record')
        for pid in r.get('projects', []):
            require(pid in records and records[pid]['type'] == 'project', f'Unresolved project: {id_} -> {pid}')
    for r in records.values():
        for scope in r.get('routing', {}):
            require(scope in scopes, f"Unknown routing scope: {r['id']} -> {scope}")
    edges.sort(key=lambda e: (e['source'], e['relation'], e['target']))
    routes = [{'id': s, 'graph': f'02-processes/{s}/.graph.json'} for s in sorted(scopes)]
    result = {'.graph.json': {'version': 1, 'level': 'macro', 'nodes': nodes, 'edges': edges, 'scopes': routes}}
    for route in routes:
        scope = route['id']
        members = {i for i, r in records.items() if scope in r['scopes'] or scope in r.get('routing', {})}
        refs = []
        pending_changes, in_progress_changes, archived_changes = [], [], []
        projects = {i for i in members if records[i]['type'] == 'project'}
        related = set()
        local_edges = []
        for i in sorted(members):
            r = records[i]
            default_when = 'Historical consultation of archived change' if r.get('archived') else 'Relevant to the requested change'
            policy = r.get('routing', {}).get(scope, {'read': 'optional', 'when': default_when})
            refs.append({'ref': i, 'type': r['type'], 'path': r['path'], **policy})
            if r['type'] == 'change':
                if r.get('archived'):
                    archived_changes.append(i)
                elif r['state'] in PENDING_STATES:
                    pending_changes.append(i)
                else:
                    in_progress_changes.append(i)
            projects.update(r.get('projects', []))
            related.update(r['scopes'])
        for e in edges:
            if e['source'] in members or e['target'] in members:
                local_edges.append(e)
                related.update(records[e['source']]['scopes'])
                related.update(records[e['target']]['scopes'])
        related.discard(scope)
        result[route['graph']] = {
            'version': 1,
            'level': 'micro',
            'scope': scope,
            'nodes': refs,
            'edges': local_edges,
            'changes': {
                'pending': pending_changes,
                'in_progress': in_progress_changes,
                'archived': archived_changes,
            },
            'related_scopes': sorted(related),
            'projects': sorted(projects),
        }
    return records, result


def build(root, snapshot=None):
    return compile_domain(root, snapshot)[1]


def retrieve_plan(root, requested_scopes=()):
    records, graphs = compile_domain(root)
    available = [r['id'] for r in graphs['.graph.json']['scopes']]
    if requested_scopes:
        for s in requested_scopes:
            require(slug(s), f'Invalid scope slug: {s}')
            require(s in available, f"Unknown scope: {s}; available scopes: {', '.join(available) or 'none'}")
        selected = sorted(set(requested_scopes))
    else:
        selected = available

    orientation = ['AGENTS.md', '.digest.md', '00-project-status/overview.md']
    if any(r['path'] == '00-project-status/roadmap.md' for r in records.values()):
        orientation.append('00-project-status/roadmap.md')

    global_guardrails = [
        {'id': i, 'type': r['type'], 'title': r['title'], 'path': r['path'], 'tags': sorted(r.get('tags', []))}
        for i, r in sorted(records.items(), key=lambda kv: (kv[1]['path'], kv[0]))
        if not r['scopes'] and r['path'] not in GLOBAL_STATUS_PATHS
    ]
    guardrail_ids = {g['id'] for g in global_guardrails}

    must_ids, optional_when = set(), {}
    pending_ids, in_progress_ids, archived_ids = set(), set(), set()
    member_ids, project_ids, related_scopes = set(), set(), set()
    for s in selected:
        micro = graphs[f'02-processes/{s}/.graph.json']
        pending_ids.update(micro['changes']['pending'])
        in_progress_ids.update(micro['changes']['in_progress'])
        archived_ids.update(micro['changes']['archived'])
        project_ids.update(micro['projects'])
        related_scopes.update(micro['related_scopes'])
        for node in micro['nodes']:
            ref = node['ref']
            member_ids.add(ref)
            r = records[ref]
            if r['type'] in {'change', 'project'} or ref in guardrail_ids or r['path'] in GLOBAL_STATUS_PATHS:
                continue
            if node['read'] == 'must':
                must_ids.add(ref)
                optional_when.pop(ref, None)
            elif ref not in must_ids and ref not in optional_when:
                optional_when[ref] = node['when']

    if not selected:
        project_ids.update(i for i, r in records.items() if r['type'] == 'project')

    def change_entry(cid):
        r = records[cid]
        return {
            'id': cid,
            'title': r['title'],
            'path': r['path'],
            'state': r['state'],
            'blocked': r['blocked'],
            'projects': sorted(r.get('projects', [])),
            'scopes': sorted(r['scopes']),
        }

    seed_ids = member_ids | guardrail_ids
    neighbor_ids = set()
    for e in graphs['.graph.json']['edges']:
        if e['source'] in seed_ids and e['target'] not in seed_ids:
            neighbor_ids.add(e['target'])
        elif e['target'] in seed_ids and e['source'] not in seed_ids:
            neighbor_ids.add(e['source'])
    neighbor_ids = {i for i in neighbor_ids if records[i]['path'] not in GLOBAL_STATUS_PATHS and records[i]['type'] != 'project'}

    return {
        'mode': 'retrieve',
        'scopes': selected,
        'orientation': orientation,
        'global_guardrails': global_guardrails,
        'must_read': [
            {'id': i, 'type': records[i]['type'], 'title': records[i]['title'], 'path': records[i]['path'], 'scopes': sorted(records[i]['scopes'])}
            for i in sorted(must_ids)
        ],
        'changes': {
            'in_progress': [change_entry(i) for i in sorted(in_progress_ids)],
            'pending': [change_entry(i) for i in sorted(pending_ids)],
            'archived': [change_entry(i) for i in sorted(archived_ids)],
        },
        'optional_read': [
            {'id': i, 'type': records[i]['type'], 'title': records[i]['title'], 'path': records[i]['path'], 'when': optional_when[i]}
            for i in sorted(optional_when)
        ],
        'one_hop_related': [
            {'id': i, 'type': records[i]['type'], 'title': records[i]['title'], 'path': records[i]['path'], 'scopes': sorted(records[i]['scopes'])}
            for i in sorted(neighbor_ids)
        ],
        'related_scopes': sorted(related_scopes - set(selected)),
        'projects': [
            {
                'id': i,
                'title': records[i]['title'],
                'path': records[i]['path'],
                'repository': records[i]['repository'],
                'memory': records[i].get('memory'),
            }
            for i in sorted(project_ids)
        ],
    }


def encoded(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + '\n'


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
    return (isinstance(path, str) and path.split('/')[0] in AREAS
            and all(part not in {'', '.', '..'} for part in path.split('/')) and path.endswith('.md'))


def valid_index(data, level, scope):
    common = {'version', 'level', 'nodes', 'edges'}
    if not isinstance(data, dict) or type(data.get('version')) is not int or data['version'] != 1 or data.get('level') != level:
        return False
    edges_valid = objects(data.get('edges'), {'source', 'target', 'relation'},
                          lambda e: (e['source'], e['target'], e['relation']),
                          lambda e: identifier(e['source']) and identifier(e['target']) and slug(e['relation']))
    if not edges_valid:
        return False
    if level == 'micro':
        refs = data['nodes'] if 'nodes' in data else None
        allowed = (common | {'scope', 'related_scopes', 'projects'}, common | {'scope', 'changes', 'related_scopes', 'projects'})
        if (set(data) not in allowed or data['scope'] != scope
                or not slug(scope) or not unique_strings(data['related_scopes'], slug)
                or scope in data['related_scopes'] or not unique_strings(data['projects'], identifier)
                or not isinstance(refs, list)):
            return False
        seen = set()
        for ref in refs:
            if not isinstance(ref, dict) or not identifier(ref.get('ref')) or ref['ref'] in seen:
                return False
            if 'type' in ref or 'path' in ref:
                if not ('type' in ref and 'path' in ref and slug(ref['type']) and valid_rel_path(ref['path'])):
                    return False
            if not reading_policy({k: v for k, v in ref.items() if k not in {'ref', 'type', 'path'}}):
                return False
            seen.add(ref['ref'])
        if 'changes' in data:
            changes = data['changes']
            if not isinstance(changes, dict) or set(changes) != {'pending', 'in_progress', 'archived'}:
                return False
            buckets = (changes['pending'], changes['in_progress'], changes['archived'])
            if not all(unique_strings(b, identifier) for b in buckets):
                return False
            flat = [c for b in buckets for c in b]
            if len(flat) != len(set(flat)) or not (set(flat) <= seen):
                return False
        return bool(seen) and all(e['source'] in seen or e['target'] in seen for e in data['edges'])

    def valid_node(n):
        return (identifier(n['id']) and slug(n['type']) and isinstance(n['title'], str)
                and bool(n['title'].strip()) and valid_rel_path(n['path'])
                and unique_strings(n['scopes'], slug) and unique_strings(n['tags'], slug))

    if (set(data) != common | {'scopes'} or not objects(data['nodes'], {'id', 'type', 'title', 'path', 'scopes', 'tags'},
                                                        lambda n: n['id'], valid_node)
            or not objects(data['scopes'], {'id', 'graph'}, lambda r: r['id'],
                           lambda r: slug(r['id']) and r['graph'] == f"02-processes/{r['id']}/.graph.json")):
        return False
    ids = {n['id'] for n in data['nodes']}
    return (any(n['path'] == '00-project-status/overview.md' for n in data['nodes'])
            and {r['id'] for r in data['scopes']} == {s for n in data['nodes'] for s in n['scopes']}
            and all(e['source'] in ids and e['target'] in ids for e in data['edges']))


def index_bytes(path):
    if not path.exists():
        return None
    require(path.is_file(), f'Index target is not a file: {path}')
    return path.read_bytes()


def recognize_index(raw, rel, level, scope=None, obsolete=False):
    kind = 'obsolete' if obsolete else 'existing'
    message = f'Unrecognized {kind} index: {rel}; manual review required'
    try:
        data = json.loads(raw, object_pairs_hook=no_duplicate_keys)
    except (ValueError, TypeError) as exc:
        raise ValueError(message) from exc
    require(valid_index(data, level, scope), message)


def inspect_indexes(root, expected):
    current = {}
    changes = {}
    stale = []
    for rel, value in expected.items():
        raw = current[rel] = index_bytes(safe(root, rel))
        target = encoded(value).encode('utf-8')
        if raw != target:
            if raw is not None:
                recognize_index(raw, rel, value['level'], value.get('scope'))
            changes[rel] = target
    for p in sorted(safe(root, '02-processes').glob('*/.graph.json')):
        rel = p.relative_to(root).as_posix()
        if rel not in expected:
            raw = current[rel] = index_bytes(safe(root, rel))
            recognize_index(raw, rel, 'micro', p.parent.name, obsolete=True)
            stale.append(rel)
    return current, changes, stale


@contextmanager
def publication_lock(root):
    """Serialize cooperating writers without creating a persistent lock file in root."""
    if os.name == 'nt':
        import msvcrt

        key = hashlib.sha256(os.path.normcase(str(root.resolve())).encode('utf-8')).hexdigest()[:16]
        lock_path = Path(tempfile.gettempdir()) / f'business-memory-{key}.lock'
        fd = os.open(lock_path, os.O_CREAT | os.O_RDWR)
        locked = False
        try:
            deadline = time.monotonic() + 30.0
            while True:
                try:
                    os.lseek(fd, 0, os.SEEK_SET)
                    msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
                    locked = True
                    break
                except OSError:
                    if time.monotonic() >= deadline:
                        raise TimeoutError(f'Timed out waiting for publication lock: {root}')
                    time.sleep(0.05)
            yield
        finally:
            if locked:
                try:
                    os.lseek(fd, 0, os.SEEK_SET)
                    msvcrt.locking(fd, msvcrt.LK_UNLCK, 1)
                except OSError:
                    pass
            os.close(fd)
            try:
                lock_path.unlink(missing_ok=True)
            except OSError:
                pass
        return

    try:
        import fcntl
    except ImportError as exc:
        raise ValueError('Index publication requires POSIX or Windows file locking; --check is still available') from exc
    fd = os.open(root, os.O_RDONLY | os.O_DIRECTORY)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        os.close(fd)


def atomic_write(path, data, verify):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(f'{path.name}.{uuid4().hex}.tmp')
    try:
        with temporary.open('xb') as stream:
            if path.exists() and hasattr(os, 'fchmod'):
                os.fchmod(stream.fileno(), stat.S_IMODE(path.stat().st_mode))
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        verify()
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def reconcile(root, write=False, prune=False):
    root = root.resolve()
    require(not prune or write, 'Pruning requires write mode')
    if not write:
        _, changes, stale = inspect_indexes(root, build(root))
        return list(changes), stale

    require(root.is_dir(), 'Domain root must exist')
    with publication_lock(root):
        snapshot = {}
        expected = build(root, snapshot)
        current, changes, stale = inspect_indexes(root, expected)
        if not changes and not (prune and stale):
            return [], stale
        latest = {}
        build(root, latest)
        require(snapshot == latest, 'Canonical inputs changed during publication; rerun the check')
        require(current == inspect_indexes(root, expected)[0], 'Indexes changed during publication; rerun the check')

        def unchanged(rel):
            require(index_bytes(safe(root, rel)) == current[rel], f'Index changed during publication: {rel}')

        for rel, target in changes.items():
            atomic_write(safe(root, rel), target, lambda: unchanged(rel))
        if prune:
            for rel in stale:
                unchanged(rel)
                p = safe(root, rel)
                p.unlink()
                try:
                    p.parent.rmdir()
                except OSError as exc:
                    if exc.errno not in {errno.ENOTEMPTY, errno.EEXIST}:
                        raise
        return list(changes), stale


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--check', action='store_true')
    modes.add_argument('--write', action='store_true')
    modes.add_argument('--retrieve', action='store_true', help='resolve scoped retrieval plan (read-only)')
    parser.add_argument('--prune', action='store_true', help='with --write, remove recognized obsolete micro indexes')
    parser.add_argument('--scope', action='append', default=[], help='with --retrieve, filter by scope slug (repeatable)')
    args = parser.parse_args()
    if args.prune and not args.write:
        parser.error('--prune requires --write')
    if args.scope and not args.retrieve:
        parser.error('--scope requires --retrieve')
    try:
        if args.retrieve:
            result = retrieve_plan(args.root, args.scope)
            print(json.dumps(result, ensure_ascii=False, indent=2))
            return 0
        changes, stale = reconcile(args.root, args.write, args.prune)
    except (ValueError, OSError) as exc:
        print(f'ERROR: {exc}', file=sys.stderr)
        return 2
    if args.write:
        result = {'mode': 'write', 'changed': changes, 'removed': stale if args.prune else [], 'obsolete': [] if args.prune else stale}
    else:
        result = {'mode': 'check', 'missing_or_stale': changes, 'obsolete': stale}
    print(json.dumps(result, ensure_ascii=False))
    return 1 if args.check and (changes or stale) else 0


if __name__ == '__main__':
    sys.exit(main())
