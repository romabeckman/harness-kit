#!/usr/bin/env python3
"""Canonical domain compiler, record/ontology/checkpoint validation, index publication, and CLI."""
import argparse
import errno
import hashlib
import json
import os
import re
import stat
import sys
import textwrap
import tempfile
import time
from contextlib import contextmanager
from datetime import date
from pathlib import Path
from uuid import uuid4

_SCRIPTS_DIR = str(Path(__file__).resolve().parent)
if _SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, _SCRIPTS_DIR)

from initiative_graph import (  # noqa: E402
    ARCHIVED_STATES,
    INITIATIVE_INDEX,
    STATES,
    build_initiative_graph,
    is_prototype_path,
    valid_initiative_index,
)
from macro_graph import (  # noqa: E402
    AREAS,
    FINGERPRINT_RE,
    GLOBAL_PREFIXES,
    GLOBAL_STATUS_PATHS,
    build_macro_graph,
    find_plan_from_compiled,
    identifier,
    reading_policy,
    require,
    slug,
    unique_strings,
    valid_macro_index,
)
from scope_graph import (  # noqa: E402
    UPSTREAM_PHASES,
    build_scope_graph,
    change_plan_from_compiled,
    impact_plan_from_compiled,
    retrieve_plan_from_compiled,
    valid_scope_index,
    verify_change_live_baseline,
)
from document_lifecycle import validate_lifecycle, validate_replacements  # noqa: E402
from pending_items import extract_record_signals  # noqa: E402
from project_federation import (  # noqa: E402
    validate_project_record,
    validate_project_references,
)

BLOCK = re.compile(r'\A# ([^\n]+)\n\s*```memory\n(.*?)\n```(?:\n|\Z)', re.S)
FENCE = re.compile(r'^ {0,3}(`{3,}|~{3,})(.*)$')
HEADING = re.compile(r'^ {0,3}##[ \t]+(.+?)[ \t]*$')
LIST_ITEM = re.compile(r'^[ \t]*(?:[-*+]|\d+\.)[ \t]+(.+?)[ \t]*$')
EVIDENCE_LOCATOR = re.compile(r'(?:(?:repo|scope|decision|unpinned|pbb|source):|@|/|\.[a-z0-9]{2,4}\b)', re.I)
TABLE_DELIMITER = re.compile(r':?-{3,}:?\Z')
BACKLOG_ROOT = '00-project-status/pbb'
ARCHITECTURE_WORK_ROOT = '00-project-status/architecture'
TESTING_WORK_ROOT = '00-project-status/testing'
LEGACY_BACKLOG_ROOT = '03-product/design/backlogs'
ASSET_DIRS = {'wireframes', 'mockups', 'prototypes', 'design-system', 'backlogs'}
MARKDOWN_LIMIT = 20_000
KNOWLEDGE_AREAS = ('01-business/', '02-processes/', '03-product/', '04-architecture/', '05-knowledge/')
ONTOLOGY_TYPES = {'capability', 'rule', 'contract', 'decision'}
RELATIONS = {
    'constrained_by': ({'capability', 'contract'}, {'rule'}),
    'exposes': ({'capability'}, {'contract'}),
    'depends_on': ({'capability', 'contract'}, {'capability', 'contract'}),
    'governed_by': ({'capability', 'rule', 'contract'}, {'decision'}),
}
CLAIM_FIELDS = {'id', 'subject', 'relation', 'object', 'statement', 'kind', 'status', 'evidence', 'derived_from', 'gap'}
EVIDENCE_KINDS = {'request', 'specification', 'decision', 'execution', 'project_memory'}
TECHNICAL_EVIDENCE = {'code', 'configuration', 'test_definition'}
AUTHORITY_EVIDENCE = {'request', 'specification', 'decision'}
ROLES = {
    'product-owner', 'product-manager', 'business-analyst', 'domain-expert', 'scrum-master',
    'ux-designer', 'ui-designer', 'ux-researcher',
    'software-architect', 'tech-lead', 'developer', 'backend-developer', 'frontend-developer',
    'qa-engineer', 'devops-engineer',
    'security-dpo', 'data-specialist',
    'ai-agent', 'unknown',
}
CLAIM_ID = re.compile(r'claim:[a-z0-9][a-z0-9_-]*\Z')
DIGEST_LIMIT = 5_000
DIGEST_LINE_LIMIT = 60
UPSTREAM_MODES = {
    'full', 'discovery', 'vision', 'design', 'assessment',
    'sequencing', 'prototype', 'review', 'resume', 'handoff',
}
UPSTREAM_CURRENT_PHASES = {'bootstrap', *(p.lower() for p in UPSTREAM_PHASES)}
UPSTREAM_PHASE_STATES = {
    'pending', 'in_progress', 'awaiting_review', 'completed',
    'skipped', 'deferred', 'blocked', 'stale',
}
UPSTREAM_AVAILABILITY = {'none', 'shared', 'local_only', 'unavailable'}
UPSTREAM_CONSOLIDATION = {'not_applicable', 'pending', 'partial', 'consolidated', 'waived', 'conflict_blocked', 'failed'}
UPSTREAM_SYNC = {'not_applicable', 'local_only', 'pending', 'synced', 'failed'}
UPSTREAM_HANDOFF_TARGETS = {'none', 'pause', 'scope-refinement', 'run-downstream', 'direct-development'}
UPSTREAM_REQUIRED_KEYS = (
    'Mode', 'Scope', 'Current phase', 'Baseline revision', 'Last reconciled revision',
    'Latest milestone', 'Checkpoint revision', 'PBB ID', 'Artifact', 'Artifact availability', 'Consolidation',
)
UPSTREAM_OPTIONAL_KEYS = (
    'Baseline snapshots', 'Sync', 'Prototype', 'Selected PBIs',
    'Deferred PBIs', 'Handoff target', 'Handoff authorization',
)
UPSTREAM_BULLET = re.compile(r'^[ \t]*[-*][ \t]+(?:\*\*([^*:]+?):?\*\*|([^:*]+?)):[ \t]*(.*?)[ \t]*$')
MILESTONE_RE = re.compile(r'^(M0[0-9])(?:[ \t]*\((partial|waived|reopened)\))?(?:[ \t]*(?:—|--|-)[ \t]*(.+))?$')
SHARED_ARTIFACT_RE = re.compile(r'^(?:repo:)?([A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)*)@([A-Za-z0-9._/-]+):([^\s#]+)(?:#(\S+))?$')
UNPINNED_REVS = {'none', 'null', 'unpinned', 'local', 'head', 'working-tree', 'dirty', 'provisional'}
QUALIFIED_PBI_RE = re.compile(r'^pbb:([a-z0-9]+(?:-[a-z0-9]+)*):PBI\d{2,}$')
PROTOTYPE_WAIVED_RE = re.compile(r'^waived[ \t]*(?:\((.+)\)|(?::|—|--|-)[ \t]*(.+))$', re.I)
PROTOTYPE_SPEC_RE = re.compile(
    r'^(\S+)[ \t]+\((low|medium|high),[ \t]*(static|scripted|functional)(?:,[ \t]*(pending_review|reviewed|changes_requested))?\)$'
)
PROTOTYPE_LIFECYCLES = {'active', 'retained', 'archived'}
HEX_SHA_RE = re.compile(r'^[0-9a-f]{7,40}$', re.I)
PROTOTYPE_PATH_RE = re.compile(r'03-product/design/prototypes/[^\s)`"\']+?/README\.md')
AUTHORIZED_RE = re.compile(r'^authorized[ \t]*(?:\((.+)\)|(?::|—|--|-)[ \t]*(.+))$', re.I)
NONE_BLOCKERS_RE = re.compile(r'^[ \t]*(?:[-*+][ \t]+)?(?:none\b|nenhum(?:a)?\b|no active blocker)', re.I)
PROHIBITED_UPSTREAM_DIRS = ('docs/upstream', 'workspaces/upstream', 'upstream')
PROHIBITED_UPSTREAM_FILES = {'upstream-state.json', 'upstream.md', 'mvp-canvas.md'}


def text(value):
    return isinstance(value, str) and bool(value.strip())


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
    md_text = raw.decode('utf-8').replace('\r\n', '\n').replace('\r', '\n')
    limit = DIGEST_LIMIT if rel == '.digest.md' else MARKDOWN_LIMIT
    require(len(md_text) <= limit, f'{rel}: {len(md_text):,} characters exceeds {limit:,} whole-file limit')
    if rel == '.digest.md':
        require(len(md_text.splitlines()) < DIGEST_LINE_LIMIT, f'{rel}: must have fewer than {DIGEST_LINE_LIMIT} lines')
    return md_text


def markdown_structure(md_text):
    """Return top-level memory fence count and H2 section lines outside examples/comments."""
    opened = None
    in_comment = False
    memory_count = 0
    sections = {}
    current = None
    for line in md_text.split('\n'):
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
            require(not (current == 'UPSTREAM CHECKPOINT' and current in sections), 'duplicate UPSTREAM CHECKPOINT section')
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
    require(
        any(EVIDENCE_LOCATOR.search(item) for item in items),
        'EVIDENCE requires at least one list item with a qualified locator (repo:, scope:, decision:, unpinned:, or path)',
    )


def validate_delivery_progress(state, lines):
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
    if not slice_states:
        return
    if state in ARCHIVED_STATES:
        require(
            all(s in ARCHIVED_STATES for s in slice_states),
            f'archived change cannot retain non-terminal DELIVERY PROGRESS slices (state={state})',
        )
        return
    require(
        not all(s in ARCHIVED_STATES for s in slice_states),
        f'active/reopened change (state={state}) cannot have all DELIVERY PROGRESS slices in delivered/cancelled state',
    )


def validate_prototype_history(sections):
    if 'PROTOTYPE HISTORY' not in sections:
        return []
    raw_lines = [ln.strip() for ln in sections['PROTOTYPE HISTORY'] if ln.strip()]
    if not raw_lines:
        return []
    rows = []
    for line in raw_lines:
        if line.startswith('|') and line.endswith('|'):
            cells = [c.strip() for c in line.strip('|').split('|')]
            rows.append(cells)
    require(len(rows) >= 2, 'PROTOTYPE HISTORY requires a Markdown table with header and delimiter')
    header = [c.strip('`').strip().lower() for c in rows[0]]
    require(
        header == ['prototype', 'lifecycle', 'revision', 'reason'],
        'PROTOTYPE HISTORY header must be: Prototype | Lifecycle | Revision | Reason',
    )
    require(
        all(TABLE_DELIMITER.fullmatch(c) for c in rows[1] if c),
        'PROTOTYPE HISTORY requires a Markdown delimiter row',
    )
    evidence_items = [
        m.group(1) for line in sections.get('EVIDENCE', ())
        if (m := LIST_ITEM.match(line))
    ]
    seen = set()
    entries = []
    for row in rows[2:]:
        require(len(row) == 4, 'PROTOTYPE HISTORY row must have exactly 4 columns')
        proto = row[0].strip('`').strip()
        lifecycle = row[1].strip('`').strip().lower()
        rev = row[2].strip('`').strip()
        reason = row[3].strip()
        require(is_prototype_path(proto), f'invalid PROTOTYPE HISTORY path (expected 03-product/design/prototypes/.../README.md): {proto}')
        require(proto not in seen, f'duplicate PROTOTYPE HISTORY entry: {proto}')
        seen.add(proto)
        require(lifecycle in PROTOTYPE_LIFECYCLES, f'invalid prototype lifecycle: {lifecycle}; expected active, retained, or archived')
        reason_missing = not reason or reason.lower() in {'-', 'none', 'n/a'}
        rev_missing = not rev or rev.lower() in {'-', 'none'}
        if lifecycle == 'archived':
            require(
                not rev_missing and HEX_SHA_RE.fullmatch(rev) is not None,
                f'archived prototype {proto} requires an immutable hex commit SHA (7-40 chars), got: {rev or "empty"}',
            )
            require(not reason_missing, f'archived prototype {proto} requires a Reason')
            proto_dir = proto.rsplit('/', 1)[0]
            require(
                any(
                    'repo:' in item and f'@{rev}' in item and (proto in item or proto_dir in item)
                    for item in evidence_items
                ),
                f'archived prototype {proto} requires a repo:<repository>@{rev}:<path> locator in EVIDENCE',
            )
        elif lifecycle == 'retained':
            require(not reason_missing, f'retained prototype {proto} requires a Reason')
            if not rev_missing:
                require(HEX_SHA_RE.fullmatch(rev) is not None, f'invalid prototype revision SHA: {rev}')
        elif not rev_missing:
            require(HEX_SHA_RE.fullmatch(rev) is not None, f'invalid prototype revision SHA: {rev}')
        entries.append({
            'path': proto,
            'lifecycle': lifecycle,
            'revision': None if rev_missing else rev,
            'reason': None if reason_missing else reason,
        })
    return entries


def find_orphan_prototypes(records, prototype_paths):
    """Return prototype README paths on disk with no active, retained, or live design reference."""
    referenced = set()
    for record in records.values():
        if record['type'] == 'change':
            detail = (record.get('upstream') or {}).get('prototype_detail') or {}
            locator = detail.get('path')
            if locator and not record['archived']:
                referenced.add(locator)
            for row in record.get('prototype_history', ()):
                if row['lifecycle'] in {'active', 'retained'}:
                    referenced.add(row['path'])
        elif not record['archived']:
            referenced.update(record.get('prototype_refs', ()))
    return sorted(p for p in prototype_paths if p not in referenced)


def _safe_artifact_relpath(rel_path, context):
    parts = rel_path.split('/')
    require(
        bool(rel_path) and not rel_path.startswith('/') and '\\' not in rel_path and ':' not in rel_path
        and all(part not in {'', '.', '..'} for part in parts),
        f'invalid {context} path: {rel_path}',
    )
    return rel_path


def _validate_artifact_locator(locator, shared):
    m_shared = SHARED_ARTIFACT_RE.fullmatch(locator)
    if shared:
        require(
            m_shared is not None,
            'shared Artifact requires immutable [repo:]<repository>@<revision>:<path> locator',
        )
        rev = m_shared.group(2)
        require(
            rev.lower() not in UNPINNED_REVS and not rev.lower().startswith('provisional:'),
            f'shared Artifact requires pinned revision, got {rev}',
        )
        return _safe_artifact_relpath(m_shared.group(3), 'Artifact')
    if m_shared is not None:
        return _safe_artifact_relpath(m_shared.group(3), 'Artifact')
    raw = locator[len('unpinned:'):] if locator.startswith('unpinned:') else locator
    rel_path, _, _ = raw.partition('#')
    return _safe_artifact_relpath(rel_path, 'Artifact')


def _parse_pbi_selection(raw, allow_all, label):
    if raw is None or raw == 'none':
        return []
    if allow_all and raw == 'all':
        return 'all'
    inner = raw[1:-1].strip() if raw.startswith('[') and raw.endswith(']') else raw
    items = [x.strip() for x in inner.split(',') if x.strip()]
    require(
        bool(items) and len(items) == len(set(items)) and all(QUALIFIED_PBI_RE.fullmatch(x) for x in items),
        f'{label} must be none' + (', all,' if allow_all else '') + ' or unique qualified pbb:<pbb-id>:PBIxx IDs',
    )
    return items


def _parse_baseline_snapshots(raw):
    if raw is None or raw == 'none':
        return {}
    snaps = {}
    items = [x.strip() for x in raw.split(',') if x.strip()]
    require(bool(items), 'Baseline snapshots cannot be empty')
    for item in items:
        rid, sep, fp = item.partition('=')
        rid, fp = rid.strip(), fp.strip()
        require(
            sep == '=' and identifier(rid) and FINGERPRINT_RE.fullmatch(fp),
            f'invalid Baseline snapshots entry {item!r}; expected <record-id>=<16-hex-fingerprint>',
        )
        require(rid not in snaps, f'duplicate Baseline snapshots record: {rid}')
        snaps[rid] = fp
    return dict(sorted(snaps.items()))


def backlog_dir(change, package):
    name = change.removeprefix('change:')
    require(change == f'change:{name}' and slug(name), 'Expected change:<slug>')
    require(slug(package) and len(package) <= 20, 'Invalid package ID')
    return f'{BACKLOG_ROOT}/{name}/{package}'


def validate_upstream_checkpoint(meta, sections):
    lines = sections.get('UPSTREAM CHECKPOINT', ())
    bullets = {}
    table_rows = []
    in_table = False
    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith('|') and stripped.endswith('|'):
            in_table = True
            table_rows.append([c.strip() for c in stripped[1:-1].split('|')])
            continue
        require(not in_table, f'invalid line in UPSTREAM CHECKPOINT after phase table: {stripped}')
        mb = UPSTREAM_BULLET.match(line)
        require(mb is not None, f'invalid line in UPSTREAM CHECKPOINT: {stripped}')
        key = (mb.group(1) or mb.group(2)).strip()
        val = mb.group(3).strip()
        require(key not in bullets, f'duplicate upstream key: {key}')
        require(key in UPSTREAM_REQUIRED_KEYS or key in UPSTREAM_OPTIONAL_KEYS, f'unsupported upstream key: {key}')
        require(bool(val), f'empty value for upstream key: {key}')
        bullets[key] = val

    for key in UPSTREAM_REQUIRED_KEYS:
        require(key in bullets, f'UPSTREAM CHECKPOINT missing {key}')

    mode = bullets['Mode']
    require(mode in UPSTREAM_MODES, f'invalid upstream Mode: {mode}')

    scopes = [s.strip() for s in bullets['Scope'].split(',') if s.strip()]
    require(bool(scopes) and len(scopes) == len(set(scopes)) and all(slug(s) for s in scopes), 'invalid upstream Scope')
    require(not meta['scopes'] or set(scopes) <= set(meta['scopes']), 'Scope must belong to change scopes')

    current_phase = bullets['Current phase'].lower()
    require(current_phase in UPSTREAM_CURRENT_PHASES, f'invalid Current phase: {bullets["Current phase"]}')

    baseline_rev = bullets['Baseline revision']
    require(baseline_rev.lower() not in {'none', 'null'}, f'invalid Baseline revision: {baseline_rev}')

    reconciled_rev = bullets['Last reconciled revision']
    require(reconciled_rev.lower() != 'null', 'invalid Last reconciled revision')
    is_reconciled = (
        reconciled_rev.lower() not in {'none', 'unreconciled', 'provisional'}
        and not reconciled_rev.lower().startswith('provisional:')
    )

    raw_ms = bullets['Latest milestone']
    if raw_ms == 'none':
        require(current_phase == 'bootstrap', 'Latest milestone none is valid only during bootstrap')
        milestone, milestone_qualifier = 'none', None
    else:
        mm = MILESTONE_RE.fullmatch(raw_ms)
        require(mm is not None, f'invalid Latest milestone: {raw_ms}')
        milestone, milestone_qualifier = mm.group(1), mm.group(2)

    raw_cp_rev = bullets['Checkpoint revision']
    require(bool(re.fullmatch(r'[1-9][0-9]*', raw_cp_rev)), 'Checkpoint revision must be a positive integer')
    checkpoint_rev = int(raw_cp_rev)

    pbb_id = bullets['PBB ID']
    require(pbb_id == 'none' or (slug(pbb_id) and len(pbb_id) <= 20), 'PBB ID must be none or a valid slug <= 20 chars')

    artifact = bullets['Artifact']
    availability = bullets['Artifact availability']
    require(availability in UPSTREAM_AVAILABILITY, f'invalid Artifact availability: {availability}')
    if artifact == 'none':
        require(
            pbb_id == 'none' and availability == 'none',
            'Artifact none requires PBB ID none and Artifact availability none',
        )
    else:
        require(availability != 'none', 'non-none Artifact requires shared, local_only, or unavailable availability')
        art_path = _validate_artifact_locator(artifact, shared=(availability == 'shared'))
        if pbb_id != 'none':
            canonical = f"{backlog_dir(meta['id'], pbb_id)}/PBB.md"
            previous = f'{LEGACY_BACKLOG_ROOT}/{pbb_id}/PBB.md'
            legacy = f'docs/pbb/{pbb_id}/'
            require(art_path in (canonical, previous) or art_path.startswith(legacy),
                    f'Artifact path must reference {legacy} (legacy) or {canonical}')

    consolidation = bullets['Consolidation']
    require(consolidation in UPSTREAM_CONSOLIDATION, f'invalid Consolidation: {consolidation}')

    baseline_snapshots = _parse_baseline_snapshots(bullets.get('Baseline snapshots'))

    sync_state = bullets.get('Sync')
    if sync_state is not None:
        require(sync_state in UPSTREAM_SYNC, f'invalid Sync: {sync_state}')

    prototype_raw = bullets.get('Prototype')
    prototype_waived = False
    prototype_pinned = True
    prototype_detail = None
    mp = None
    if prototype_raw is not None:
        if prototype_raw == 'none':
            prototype_detail = {'status': 'none'}
        else:
            mw = PROTOTYPE_WAIVED_RE.fullmatch(prototype_raw)
            if mw is not None:
                reason = (mw.group(1) or mw.group(2) or '').strip()
                require(bool(reason), 'waived Prototype requires a justification')
                prototype_waived = True
                prototype_detail = {'status': 'waived', 'reason': reason}
            else:
                mp = PROTOTYPE_SPEC_RE.fullmatch(prototype_raw)
                require(
                    mp is not None,
                    'invalid Prototype; expected none, waived (<reason>), or <locator> (<fidelity>, <behavior>[, <status>])',
                )
                proto_loc, proto_fid, proto_beh, proto_rev_status = mp.groups()
                proto_path = _validate_artifact_locator(proto_loc, shared=False)
                require(
                    artifact != 'none' or is_prototype_path(proto_path),
                    'generated Prototype without Artifact must reference a business-memory prototype README',
                )
                mps = SHARED_ARTIFACT_RE.fullmatch(proto_loc)
                prototype_pinned = (
                    mps is not None
                    and mps.group(2).lower() not in UNPINNED_REVS
                    and not mps.group(2).lower().startswith('provisional:')
                )
                prototype_detail = {
                    'locator': proto_loc,
                    'path': proto_path,
                    'fidelity': proto_fid,
                    'behavior': proto_beh,
                    'review_status': proto_rev_status or 'pending_review',
                    'pinned': prototype_pinned,
                }

    selected_pbis = _parse_pbi_selection(bullets.get('Selected PBIs'), allow_all=True, label='Selected PBIs')
    deferred_pbis = _parse_pbi_selection(bullets.get('Deferred PBIs'), allow_all=False, label='Deferred PBIs')
    if isinstance(selected_pbis, list) and deferred_pbis:
        require(not (set(selected_pbis) & set(deferred_pbis)), 'Selected PBIs and Deferred PBIs cannot overlap')
    if deferred_pbis:
        require(
            meta['state'] in {'discovery', 'deferred', 'cancelled'},
            'Deferred PBIs remain in discovery; cannot promote entire change past discovery without splitting',
        )

    handoff_target = bullets.get('Handoff target')
    if handoff_target is not None:
        require(handoff_target in UPSTREAM_HANDOFF_TARGETS, f'invalid Handoff target: {handoff_target}')

    handoff_auth = bullets.get('Handoff authorization')
    is_authorized = False
    if handoff_auth is not None and handoff_auth not in {'none', 'pending'}:
        ma = AUTHORIZED_RE.fullmatch(handoff_auth)
        require(
            ma is not None and bool((ma.group(1) or ma.group(2) or '').strip()),
            'invalid Handoff authorization; expected none, pending, or authorized (<evidence>)',
        )
        is_authorized = True

    require(
        len(table_rows) == 2 + len(UPSTREAM_PHASES),
        'UPSTREAM CHECKPOINT requires phase table with 9 canonical phases',
    )
    header, delim, *data_rows = table_rows
    require(
        header in (['Phase', 'Status'], ['Phase', 'Status', 'Notes']),
        'invalid phase table header; expected Phase | Status [| Notes]',
    )
    cols = len(header)
    require(len(delim) == cols and all(TABLE_DELIMITER.fullmatch(c) for c in delim), 'invalid phase table delimiter')

    phases = {}
    phase_notes = {}
    history_text = '\n'.join(sections.get('HISTORY', ())).lower()
    for expected_name, row in zip(UPSTREAM_PHASES, data_rows):
        require(len(row) == cols and row[0] == expected_name, f'expected phase row {expected_name} in canonical order')
        st = row[1].strip('`').strip()
        require(st in UPSTREAM_PHASE_STATES, f'invalid status for phase {expected_name}: {st}')
        note = row[2].strip() if cols == 3 else ''
        phases[expected_name.lower()] = st
        if note:
            phase_notes[expected_name.lower()] = note
        if st == 'skipped':
            justified = (
                bool(note)
                or (expected_name == 'Prototyping' and prototype_waived)
                or expected_name.lower() in history_text
                or any(w in history_text for w in ('skipped', 'waived', 'dispens', 'omit'))
            )
            require(
                justified,
                f'skipped phase {expected_name} requires explicit justification in table Notes, Prototype waiver, or HISTORY',
            )

    if prototype_waived:
        require(phases['prototyping'] != 'completed', 'waived Prototype cannot mark Prototyping as completed')
    if phases['prototyping'] == 'completed':
        require(mp is not None and mp.group(4) == 'reviewed',
                'Prototyping completed requires explicitly reviewed status, not pending_review or changes_requested')

    if meta['blocked'] or 'blocked' in phases.values():
        blocker_lines = [ln.strip() for ln in sections.get('BLOCKERS', ()) if ln.strip()]
        require(
            blocker_lines and not all(NONE_BLOCKERS_RE.match(ln) for ln in blocker_lines),
            'BLOCKERS must describe active impediment when change or upstream phase is blocked',
        )

    if (
        phases['sequencing'] == 'completed'
        or (milestone == 'M06' and milestone_qualifier not in {'partial', 'reopened'})
    ):
        if pbb_id != 'none':
            require(bool(selected_pbis), 'completed Sequencing with active PBB package requires Selected PBIs')

    if (
        phases['handoff'] == 'completed'
        or (milestone == 'M09' and milestone_qualifier not in {'partial', 'reopened'})
    ):
        require(
            phases['handoff'] == 'completed',
            'Latest milestone M09 requires Handoff phase completed (use M09 (partial) for awaiting_review or M09 (reopened))',
        )
        require(is_reconciled, 'completed Handoff requires a reconciled baseline')
        require(
            consolidation not in {'conflict_blocked', 'failed'},
            'completed Handoff cannot have conflicted or failed Consolidation',
        )
        require(sync_state != 'failed', 'completed Handoff cannot have failed Sync')
        require(artifact == 'none' or availability == 'shared', 'completed Handoff requires shared Artifact availability')
        require(prototype_pinned, 'completed Handoff requires pinned shared Prototype locator')
        require(
            not any(s in {'blocked', 'stale'} for s in phases.values()),
            'completed Handoff cannot leave phases blocked or stale',
        )
        require(handoff_target is not None and handoff_target != 'none', 'completed Handoff requires Handoff target')
        if handoff_target in {'scope-refinement', 'run-downstream', 'direct-development'}:
            require(is_authorized, f'Handoff target {handoff_target} requires explicit Handoff authorization')
        if handoff_target == 'run-downstream':
            require(
                pbb_id != 'none' and artifact != 'none' and bool(selected_pbis),
                'Handoff target run-downstream requires PBB package and Selected PBIs',
            )

    shared_complete = (
        availability in {'none', 'shared'}
        and prototype_pinned
        and consolidation not in {'conflict_blocked', 'failed'}
        and sync_state not in {'local_only', 'failed'}
    )
    out = {
        'mode': mode,
        'scopes': scopes,
        'current_phase': current_phase,
        'baseline_revision': baseline_rev,
        'last_reconciled_revision': reconciled_rev,
        'milestone': milestone,
        'milestone_qualifier': milestone_qualifier,
        'checkpoint_revision': checkpoint_rev,
        'pbb_id': pbb_id,
        'artifact': artifact,
        'artifact_availability': availability,
        'consolidation': consolidation,
        'shared_complete': shared_complete,
        'phases': phases,
    }
    if phase_notes:
        out['phase_notes'] = phase_notes
    if baseline_snapshots:
        out['baseline_snapshots'] = baseline_snapshots
    if sync_state is not None:
        out['sync'] = sync_state
    if prototype_raw is not None:
        out['prototype'] = prototype_raw
        out['prototype_detail'] = prototype_detail
    if selected_pbis:
        out['selected_pbis'] = selected_pbis
    if deferred_pbis:
        out['deferred_pbis'] = deferred_pbis
    if handoff_target is not None:
        out['handoff_target'] = handoff_target
    if handoff_auth is not None:
        out['handoff_authorization'] = handoff_auth
    return out


def validate_knowledge(data, sections):
    """Check claim shape locally; cross-record resolution happens in compile_domain."""
    require(isinstance(data, dict) and set(data) == {'schema_version', 'claims'}, 'knowledge requires exactly schema_version and claims')
    require(type(data['schema_version']) is int and data['schema_version'] == 1, 'unsupported knowledge schema_version')
    require(isinstance(data['claims'], list) and data['claims'], 'knowledge claims must be a non-empty array; omit knowledge when no claims apply')
    seen = set()
    for c in data['claims']:
        require(isinstance(c, dict) and set(c) == CLAIM_FIELDS, 'claim: invalid fields')
        cid = c['id']
        require(isinstance(cid, str) and CLAIM_ID.fullmatch(cid), f'invalid claim id: {cid!r}')
        require(cid not in seen, f'duplicate claim id: {cid}')
        seen.add(cid)
        cid_re = re.compile(re.escape(cid) + r'(?![a-z0-9_-])')
        cited_lines = [ln for ln in sections.get('KNOWLEDGE', ()) if cid_re.search(ln)]
        require(bool(cited_lines), f'{cid}: must be cited in ## KNOWLEDGE')
        if c['kind'] == 'hypothesis' or c['status'] != 'supported':
            require(
                not any(re.search(r'\[effective\]', ln, re.I) for ln in cited_lines),
                f'{cid}: hypothesis or non-supported claim cannot be marked [Effective] in ## KNOWLEDGE',
            )
        require(text(c['subject']) and text(c['statement']), f'{cid}: invalid subject/statement')
        require(c['kind'] in ('requirement', 'observation', 'hypothesis'), f'{cid}: invalid kind')
        require(c['status'] in ('supported', 'unresolved', 'conflicted', 'stale', 'superseded'), f'{cid}: invalid status')
        require(
            (c['relation'] is None and c['object'] is None) or (c['relation'] in RELATIONS and text(c['object'])),
            f'{cid}: invalid relation/object pair',
        )
        require(isinstance(c['evidence'], list), f'{cid}: evidence must be an array')
        for e in c['evidence']:
            require(
                isinstance(e, dict)
                and {'kind', 'source', 'locator', 'snapshot'} <= set(e)
                and set(e) <= {'kind', 'source', 'locator', 'snapshot', 'role'},
                f'{cid}: invalid evidence fields',
            )
            require(
                e['kind'] not in TECHNICAL_EVIDENCE,
                f'{cid}: technical evidence kind {e["kind"]!r} is prohibited; cite the project claim with project_memory',
            )
            require(e['kind'] in EVIDENCE_KINDS, f'{cid}: invalid evidence kind')
            require(
                text(e['source']) and text(e['locator']) and (e['snapshot'] is None or text(e['snapshot'])),
                f'{cid}: invalid evidence source/locator/snapshot',
            )
            if 'role' in e:
                require(isinstance(e['role'], str) and e['role'] in ROLES, f'{cid}: invalid evidence role')
            if e['kind'] == 'project_memory':
                require('#' in e['locator'], f'{cid}: project_memory locator must be a qualified <node_id>#<claim-id>')
        require(isinstance(c['derived_from'], list) and all(map(text, c['derived_from'])), f'{cid}: invalid derived_from')
        if c['status'] == 'supported':
            require(
                c['kind'] != 'hypothesis' and c['evidence'] and c['gap'] is None,
                f'{cid}: supported claim requires evidence, gap null, and non-hypothesis kind',
            )
            if c['kind'] == 'requirement':
                require(
                    any(e['kind'] in AUTHORITY_EVIDENCE for e in c['evidence']),
                    f'{cid}: supported requirement needs request, specification or decision evidence',
                )
        else:
            require(text(c['gap']), f'{cid}: non-supported claim requires a gap')
        if c['status'] == 'conflicted':
            require(len(c['evidence']) >= 2, f'{cid}: conflicted claim requires both evidence sources')
        if c['status'] in ('stale', 'superseded'):
            require(c['evidence'], f'{cid}: {c["status"]} claim requires prior evidence')


def validate_ontology(records):
    """Resolve claim subjects, objects and derivations across canonical records."""
    claims = {(rid, c['id']): c for rid, r in records.items() for c in r.get('knowledge', {}).get('claims', [])}

    def claim_ref(owner, ref):
        rid, _, cid = ref.rpartition('#') if '#' in ref else (owner, '', ref)
        require((rid, cid) in claims, f'{owner}: unresolved claim reference {ref}')
        return rid, cid

    deps = {}
    for (rid, cid), c in sorted(claims.items()):
        where = f'{rid}#{cid}'
        require(c['subject'] in records, f'{where}: subject must be an existing record ID: {c["subject"]}')
        if c['relation'] is not None:
            require(c['object'] in records, f'{where}: object must be an existing record ID: {c["object"]}')
            origins, targets = RELATIONS[c['relation']]
            require(
                records[c['subject']]['type'] in origins and records[c['object']]['type'] in targets,
                f'{where}: invalid relation endpoint types for {c["relation"]}',
            )
        deps[(rid, cid)] = {claim_ref(rid, ref) for ref in c['derived_from']}
    while deps:
        ready = {k for k, refs in deps.items() if not refs}
        require(ready, 'Circular claim derivation')
        deps = {k: refs - ready for k, refs in deps.items() if k not in ready}


def verify_expected_revisions(records, expectations=()):
    for item in expectations:
        rec_id, sep, exp_fp = item.partition('=')
        require(
            sep == '=' and identifier(rec_id) and FINGERPRINT_RE.fullmatch(exp_fp),
            f'Invalid --expect specification {item!r}; expected <record-id>=<16-hex-fingerprint>',
        )
        require(rec_id in records, f'Expected record not found: {rec_id}')
        actual = records[rec_id]['fingerprint']
        require(actual == exp_fp, f'Revision mismatch for {rec_id}: expected {exp_fp}, current {actual}')


def change_preview(sections, state, blocked):
    """Extract bounded routing hints from the parsed change, excluding parked ideas."""
    preview = {}
    for heading, key, limit in (('OBJECTIVE', 'summary', 240), ('CURRENT STATE', 'current_state', 120),
                                ('BLOCKERS', 'blockers', 120)):
        if key == 'blockers' and not blocked:
            continue
        lines = []
        for line in sections[heading]:
            if line.strip().lower().rstrip('# ').strip() == '### parking lot':
                break
            lines.append(line)
        value = textwrap.shorten(' '.join(lines), width=limit, placeholder=' …')
        if value and value != state and value not in preview.values():
            preview[key] = value
    return preview


def stamp_history(previous, candidate):
    """Date new attributed history entries and preserve prior dates on retry."""
    event = re.compile(r'^- (?:\d{4}-\d{2}-\d{2}|TODAY) (\[[\w-]+\]: .+)$')
    prior = markdown_structure(previous)[1].get('HISTORY', [])
    existing = {}
    for line in prior:
        match = event.fullmatch(line)
        if match:
            existing.setdefault(match[1], []).append(line)
    today = date.today().isoformat()
    lines = candidate.splitlines(keepends=True)
    in_history = False
    for index, line in enumerate(lines):
        body = line.rstrip('\r\n')
        if HEADING.match(body):
            in_history = line.strip() == '## HISTORY'
        match = event.fullmatch(body) if in_history else None
        if match:
            saved = existing.get(match[1])
            stamped = saved.pop(0) if saved else f'- {today} {match[1]}'
            lines[index] = stamped + line[len(body):]
    return ''.join(lines)


def read_record(root, path, snapshot=None, *, content=None):
    rel = path.relative_to(root).as_posix()
    if content is None:
        content = read_markdown(root, rel, snapshot)
    fingerprint = hashlib.sha256(content.encode('utf-8')).hexdigest()[:16]
    memory_count, sections = markdown_structure(content)
    headings = set(sections)
    parts = Path(rel).parts
    if rel.startswith(BACKLOG_ROOT + '/'):
        require(not memory_count, f'{rel}: PBB attachments cannot own memory records')
        return None
    if rel.startswith(ARCHITECTURE_WORK_ROOT + '/'):
        require(not memory_count, f'{rel}: architecture attachments cannot own memory records')
        return None
    if rel.startswith(TESTING_WORK_ROOT + '/'):
        require(not memory_count, f'{rel}: testing attachments cannot own memory records')
        return None
    if len(parts) >= 4 and parts[:2] == ('03-product', 'design') and parts[2] in ASSET_DIRS and not memory_count:
        return None
    m = BLOCK.match(content)
    require(m is not None and m.group(1).strip() and memory_count == 1, f'{rel}: expected a title and one top memory block')
    upstream = None
    prototype_history = []
    try:
        d = json.loads(m.group(2), object_pairs_hook=no_duplicate_keys)
        require(isinstance(d, dict), 'memory block must be an object')
        require(identifier(d.get('id')), 'invalid id')
        require(slug(d.get('type')), 'invalid type')
        require(unique_strings(d.get('scopes'), slug), 'invalid scopes')
        require(unique_strings(d.get('tags', []), slug), 'invalid tags')
        if 'roles' in d:
            require(unique_strings(d['roles'], lambda r: isinstance(r, str) and r in ROLES), 'invalid roles')
        if rel in GLOBAL_STATUS_PATHS or rel.startswith(GLOBAL_PREFIXES):
            require(not d['scopes'], 'domain-wide strategy, glossary, and root status views must use scopes: []')
        base = {'id', 'type', 'scopes', 'tags', 'edges', 'routing', 'roles'}
        extra = {'state', 'blocked', 'projects', 'priority'} if d['type'] == 'change' else {'repository', 'memory'} if d['type'] == 'project' else set()
        if rel.startswith(KNOWLEDGE_AREAS):
            extra = extra | {'knowledge', 'lifecycle'}
        require('knowledge' not in d or 'knowledge' in extra, 'knowledge is allowed only in canonical records of areas 01-05')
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
        if 'lifecycle' in d:
            validate_lifecycle(d)
        is_change_path = rel.startswith('00-project-status/changes/')
        is_archived = len(parts) == 4 and parts[:3] == ('00-project-status', 'changes', 'archived')
        is_project_path = rel.startswith('00-project-status/projects/')
        require(is_change_path == (d['type'] == 'change'), 'change type/path mismatch')
        require(is_project_path == (d['type'] == 'project'), 'project type/path mismatch')
        require('UPSTREAM CHECKPOINT' not in headings or d['type'] == 'change',
                'UPSTREAM CHECKPOINT is allowed only in change records')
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
            if 'UPSTREAM CHECKPOINT' in headings:
                upstream = validate_upstream_checkpoint(d, sections)
            prototype_history = validate_prototype_history(sections)
            if upstream is not None and prototype_history:
                archived_protos = {r['path'] for r in prototype_history if r['lifecycle'] == 'archived'}
                active_proto = (upstream.get('prototype_detail') or {}).get('path')
                require(
                    active_proto not in archived_protos,
                    f'archived prototype cannot remain the active UPSTREAM CHECKPOINT Prototype: {active_proto}',
                )
        elif d['type'] == 'project':
            validate_project_record(d, headings, sections, require_qualified_evidence)
        elif rel.startswith(('01-business/', '02-processes/', '03-product/', '04-architecture/', '05-knowledge/')):
            for heading in ('PURPOSE', 'KNOWLEDGE', 'EVIDENCE'):
                require(heading in headings, f'missing {heading}')
            require_qualified_evidence(sections)
            if 'knowledge' in d:
                validate_knowledge(d['knowledge'], sections)
    except (ValueError, TypeError, KeyError) as exc:
        raise ValueError(f'{rel}: {exc}') from exc
    out = {**d, 'title': m.group(1).strip(), 'path': rel, 'archived': is_archived, 'fingerprint': fingerprint}
    if d['type'] == 'change' and not is_archived:
        out['preview'] = change_preview(sections, d['state'], d['blocked'])
    if upstream is not None:
        out['upstream'] = upstream
        if '<!-- initiative:' in content or '<!-- semantic-rev:' in content:
            import initiative_memory
            head, revision = initiative_memory.read_pointer(content)
            initiative_memory.history(root, d['id'], head, upstream['checkpoint_revision'], revision)
            out['initiative_head'] = head
            if revision is not None:
                out['initiative_revision'] = revision
    if prototype_history:
        out['prototype_history'] = prototype_history
    if rel.startswith('03-product/design/'):
        refs = sorted(set(PROTOTYPE_PATH_RE.findall(content)))
        if refs:
            out['prototype_refs'] = refs
    signals = extract_record_signals(root, out, sections)
    if signals:
        out['_pending'] = signals
    return out


def _validated_domain(root, snapshot=None, *, skip_backlogs=False, deletion_journal=None):
    root = root.resolve()
    records = {}
    prototype_paths = set()
    require(root.is_dir(), 'Domain root must exist')
    for bad_dir in PROHIBITED_UPSTREAM_DIRS:
        require(not (root / bad_dir).exists(),
                f'Prohibited standalone upstream directory in domain repository: {bad_dir}')
    for child in sorted(root.iterdir()):
        require(child.name.lower() not in PROHIBITED_UPSTREAM_FILES,
                f'Prohibited standalone upstream/canvas file in domain repository: {child.name}')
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
    status = safe(root, '00-project-status')
    require(all(path == deletion_journal for path in status.glob('.delete-*')),
            'Recover interrupted change deletion before compiling the domain')
    for area in AREAS:
        p = safe(root, area)
        if not p.exists():
            continue
        require(p.is_dir(), f'Not a directory: {area}')
        markdown = []
        for item in sorted(p.rglob('*')):
            if deletion_journal in item.parents or item == deletion_journal:
                continue
            if item.match('*.md'):
                markdown.append(item)
            if item.is_file():
                require(item.name.lower() not in PROHIBITED_UPSTREAM_FILES,
                        f'Prohibited standalone upstream/canvas file in domain repository: {item.relative_to(root).as_posix()}')
            elif item.is_dir():
                require(item.name.lower() != 'upstream',
                        f'Prohibited standalone upstream directory in domain repository: {item.relative_to(root).as_posix()}')
        for file in markdown:
            if skip_backlogs and any(file.is_relative_to(root / base) for base in (BACKLOG_ROOT, LEGACY_BACKLOG_ROOT)):
                continue
            r = read_record(root, file, snapshot)
            if r is None:
                rel = file.relative_to(root).as_posix()
                if is_prototype_path(rel):
                    prototype_paths.add(rel)
                continue
            require(r['id'] not in records, f"Duplicate ID: {r['id']}")
            records[r['id']] = r

    all_edges, scopes = [], set()
    for id_, r in sorted(records.items()):
        scopes.update(r['scopes'])
        for e in r.get('edges', []):
            require(e['target'] in records, f"Unresolved edge: {id_} -> {e['target']}")
            all_edges.append({'source': id_, 'target': e['target'], 'relation': e['relation']})
        if r['type'] == 'change':
            require(any(not records[e['target']]['path'].startswith('00-project-status/') for e in r.get('edges', [])),
                    f'{id_}: change record must declare at least one edge to a non-status domain record')
    validate_replacements(records)
    validate_project_references(records)
    validate_ontology(records)
    for r in records.values():
        for scope in r.get('routing', {}):
            require(scope in scopes, f"Unknown routing scope: {r['id']} -> {scope}")
    all_edges.sort(key=lambda e: (e['source'], e['relation'], e['target']))
    return records, all_edges, scopes, prototype_paths


def _routing_graphs(records, all_edges, scopes, selected=()):
    # Catalog and unscoped change queries need every micro graph.
    macro = build_macro_graph(records, all_edges, scopes)
    result = {'.graph.json': macro}
    for route in macro['scopes']:
        if not selected or route['id'] in selected:
            result[route['graph']] = build_scope_graph(records, all_edges, route['id'])
    return result


def scan_domain(root, snapshot=None, *, skip_backlogs=False, deletion_journal=None):
    records, edges, scopes, prototype_paths = _validated_domain(
        root, snapshot, skip_backlogs=skip_backlogs, deletion_journal=deletion_journal)
    result = _routing_graphs(records, edges, scopes)
    result[INITIATIVE_INDEX] = build_initiative_graph(records, prototype_paths)
    return records, result, find_orphan_prototypes(records, prototype_paths)


def compile_domain(root, snapshot=None, *, skip_backlogs=False, deletion_journal=None):
    records, result, _ = scan_domain(root, snapshot, skip_backlogs=skip_backlogs,
                                     deletion_journal=deletion_journal)
    return records, result


def build(root, snapshot=None):
    return compile_domain(root, snapshot)[1]


def history_response(plan, records, previous):
    if 'changes' not in plan:
        return plan
    # Both archive fields are replaced together. Hash everything the caller reuses.
    changes = plan['changes']
    active = {key: changes[key] for key in ('pending', 'in_progress')}
    revisions = {
        row['id']: records[row['id']]['fingerprint']
        for field in ('projects', 'one_hop_related', 'optional_read', 'scope_index')
        for row in plan[field]
    }
    reusable = {k: v for k, v in plan.items() if k != 'historical_documents'}
    payload = json.dumps([{**reusable, 'changes': active}, revisions], sort_keys=True, separators=(',', ':'))
    current = hashlib.sha256(payload.encode()).hexdigest()[:16]
    plan['context_fingerprint'] = current
    if previous != current:
        return plan
    return {
        'mode': 'history',
        **({'historical_documents': plan['historical_documents']} if 'historical_documents' in plan else {}),
        'change_id': plan.get('change', {}).get('id'),
        'scopes': plan['scopes'],
        'context_fingerprint': current,
        'baseline_fingerprint': plan['baseline_fingerprint'],
        'changes': {key: changes[key] for key in ('archived_total', 'archived')},
    }


def _retrieval_context(root, requested_scopes, change_id=None):
    records, edges, scopes, _ = _validated_domain(root, skip_backlogs=True)
    selected = set(requested_scopes)
    if change_id:
        selected.update(records.get(change_id, {}).get('scopes', ()))
    return records, _routing_graphs(records, edges, scopes, selected)


def retrieve_plan(root, requested_scopes=(), expectations=(), *, history=False, history_only=None):
    records, graphs = _retrieval_context(root, requested_scopes)
    verify_expected_revisions(records, expectations)
    plan = retrieve_plan_from_compiled(records, graphs, requested_scopes, history=history or history_only is not None)
    return history_response(plan, records, history_only)


def find_plan(root, terms):
    records, _ = compile_domain(root)
    return find_plan_from_compiled(records, terms)


def change_plan(root, change_id, requested_scopes=(), expectations=(), *, history=False, history_only=None):
    records, graphs = _retrieval_context(root, requested_scopes, change_id)
    verify_expected_revisions(records, expectations)
    plan = change_plan_from_compiled(records, graphs, change_id, requested_scopes, history=history or history_only is not None)
    return history_response(plan, records, history_only)


def impact_plan(root, target_ids, requested_scopes=(), expectations=()):
    records, graphs = compile_domain(root)
    verify_expected_revisions(records, expectations)
    return impact_plan_from_compiled(records, graphs, target_ids, requested_scopes)


def encoded(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n'


def valid_index(data, level, scope):
    if level == 'micro':
        return valid_scope_index(data, scope)
    if level == 'initiative':
        return valid_initiative_index(data)
    return valid_macro_index(data)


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


def atomic_write(path, data, verify, *, root=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    directory = path.parent
    if root is None and path.name in ('.gitignore', '.local-memory.toml') and (directory / '00-project-status/overview.md').is_file():
        root = directory.resolve()
    if root is not None:
        directory = safe(root, '.temp')
        require(directory.resolve() == directory, 'Redirected scratch path')
        directory.mkdir(mode=0o700, exist_ok=True)
    temporary = directory / f'.{uuid4().hex}.tmp'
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
        if root is not None:
            try:
                directory.rmdir()
            except OSError as exc:
                if exc.errno not in (errno.ENOTEMPTY, errno.EEXIST, errno.ENOENT):
                    raise


def reconcile(root, write=False, prune=False, expectations=(), active_change=None):
    root = root.resolve()
    require(not prune or write, 'Pruning requires write mode')
    if not write:
        expected = build(root)
        if expectations or active_change:
            records, graphs = compile_domain(root)
            verify_expected_revisions(records, expectations)
            if active_change:
                verify_change_live_baseline(records, graphs, active_change)
        _, changes, stale = inspect_indexes(root, expected)
        return list(changes), stale

    require(root.is_dir(), 'Domain root must exist')
    with publication_lock(root):
        return publish_indexes(root, prune, expectations, active_change)


def publish_indexes(root, prune=False, expectations=(), active_change=None):
    """Publish while the caller holds publication_lock."""
    snapshot = {}
    expected = build(root, snapshot)
    if expectations or active_change:
        exp_snap = {}
        records, graphs = compile_domain(root, exp_snap)
        require(snapshot == exp_snap, 'Canonical inputs changed during publication; rerun the check')
        verify_expected_revisions(records, expectations)
        if active_change:
            verify_change_live_baseline(records, graphs, active_change)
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
        atomic_write(safe(root, rel), target, lambda: unchanged(rel), root=root)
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
    modes.add_argument('--retrieve', action='store_true', help='scoped/change/impact retrieval plan; scope catalog without selectors (read-only)')
    modes.add_argument('--find', nargs='+', metavar='TERM', help='match records by id, title, type, tags or scopes (read-only)')
    modes.add_argument('--coverage', action='store_true', help='check persisted graph reachability and report graph size (read-only)')
    modes.add_argument('--pending', action='store_true', help='list active pending items across hygiene, active changes, and domain gaps (read-only)')
    parser.add_argument('--prune', action='store_true', help='with --write, remove recognized obsolete Scope Graph indexes')
    history = parser.add_mutually_exclusive_group()
    history.add_argument('--history', action='store_true', help='include archived reopening candidates in scope or change retrieval')
    history.add_argument('--history-only', nargs='?', const='', metavar='CONTEXT_FINGERPRINT',
                         help='return archive fields for matching context, otherwise full retrieval with history')
    parser.add_argument('--scope', action='append', default=[], help='with --retrieve or --pending, filter by scope slug (repeatable)')
    parser.add_argument('--change', default=None, help='filter or verify a change with --retrieve, --check, --write, --coverage, or --pending')
    parser.add_argument('--impact', action='append', default=[], help='with --retrieve, list impacted changes/records for a canonical record ID (repeatable)')
    parser.add_argument('--expect', action='append', default=[], metavar='ID=FINGERPRINT',
                        help='verify expected 16-hex content fingerprint for optimistic concurrency (repeatable)')
    parser.add_argument('--project-docs', action='append', default=[], metavar='PROJECT_ID=DOCS_PATH',
                        help='with --coverage, validate listed local Project Memory Nano Graphs')
    args = parser.parse_args()
    if (args.history or args.history_only is not None) and (not args.retrieve or args.impact or not (args.scope or args.change)):
        parser.error('history requires --retrieve with --scope or --change, without --impact')
    if args.prune and not args.write:
        parser.error('--prune requires --write')
    if args.scope and not (args.retrieve or args.pending):
        parser.error('--scope requires --retrieve or --pending')
    if args.impact and not args.retrieve:
        parser.error('--impact requires --retrieve')
    if args.change and args.find:
        parser.error('--change cannot be combined with --find')
    if args.change and args.impact:
        parser.error('--change and --impact cannot be combined')
    if args.expect and (args.find or args.pending):
        parser.error('--expect cannot be combined with --find or --pending')
    if args.project_docs and not args.coverage:
        parser.error('--project-docs requires --coverage')
    try:
        if args.coverage:
            from graph_coverage import validate_coverage
            project_paths = []
            for item in args.project_docs:
                project_id, separator, docs_path = item.partition('=')
                if not separator or not project_id or not docs_path:
                    parser.error('--project-docs requires PROJECT_ID=DOCS_PATH')
                project_paths.append((project_id, Path(docs_path)))
            result = validate_coverage(args.root, project_paths, change_id=args.change)
            print(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
            return 0 if result['status'] == 'PASS' else 1
        if args.pending:
            from pending_items import collect_pending
            result = collect_pending(args.root, scopes=args.scope, change_id=args.change)
            print(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
            return 0
        if args.retrieve or args.find:
            if args.find:
                result = find_plan(args.root, args.find)
            elif args.change:
                result = change_plan(args.root, args.change, args.scope, args.expect,
                                     history=args.history, history_only=args.history_only)
            elif args.impact:
                result = impact_plan(args.root, args.impact, args.scope, args.expect)
            else:
                result = retrieve_plan(args.root, args.scope, args.expect,
                                       history=args.history, history_only=args.history_only)
            # Compact output: LLM consumers pay for every whitespace token.
            print(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
            return 0
        if args.change:
            from business_design import verify
            verify(args.root.resolve(), args.change)
        changes, stale = reconcile(args.root, args.write, args.prune, args.expect, args.change)
        orphans = scan_domain(args.root)[2]
    except (ValueError, OSError) as exc:
        print(f'ERROR: {exc}', file=sys.stderr)
        return 2
    if args.write:
        result = {'mode': 'write', 'changed': changes, 'removed': stale if args.prune else [], 'obsolete': [] if args.prune else stale}
    else:
        result = {'mode': 'check', 'missing_or_stale': changes, 'obsolete': stale}
    if orphans:
        result['orphan_prototypes'] = orphans
    print(json.dumps(result, ensure_ascii=False))
    return 1 if args.check and (changes or stale) else 0


if __name__ == '__main__':
    sys.exit(main())
