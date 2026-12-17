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
FINGERPRINT_RE = re.compile(r'[0-9a-f]{16}\Z')
UPSTREAM_MODES = {
    'full', 'discovery', 'vision', 'design', 'assessment',
    'sequencing', 'prototype', 'review', 'resume', 'handoff',
}
UPSTREAM_PHASES = (
    'Discovery', 'Vision', 'Personas', 'Design', 'Assessment',
    'Sequencing', 'Prototyping', 'Synthesis', 'Handoff',
)
UPSTREAM_CURRENT_PHASES = {'bootstrap', *(p.lower() for p in UPSTREAM_PHASES)}
UPSTREAM_PHASE_STATES = {
    'pending', 'in_progress', 'awaiting_review', 'completed',
    'skipped', 'deferred', 'blocked', 'stale',
}
UPSTREAM_AVAILABILITY = {'none', 'shared', 'local_only', 'unavailable'}
UPSTREAM_CONSOLIDATION = {'not_applicable', 'pending', 'partial', 'consolidated', 'conflict_blocked', 'failed'}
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
AUTHORIZED_RE = re.compile(r'^authorized[ \t]*(?:\((.+)\)|(?::|—|--|-)[ \t]*(.+))$', re.I)
NONE_BLOCKERS_RE = re.compile(r'^[ \t]*(?:[-*+][ \t]+)?(?:none\b|nenhum(?:a)?\b|no active blocker)', re.I)
PROHIBITED_UPSTREAM_DIRS = ('docs/upstream', 'workspaces/upstream', 'upstream')
PROHIBITED_UPSTREAM_FILES = {'upstream-state.json', 'upstream.md', 'mvp-canvas.md'}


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


def _safe_artifact_relpath(rel_path, context):
    parts = rel_path.split('/')
    require(bool(rel_path) and not rel_path.startswith('/') and '\\' not in rel_path and ':' not in rel_path
            and all(part not in {'', '.', '..'} for part in parts), f'invalid {context} path: {rel_path}')
    return rel_path


def _validate_artifact_locator(locator, shared):
    m_shared = SHARED_ARTIFACT_RE.fullmatch(locator)
    if shared:
        require(m_shared is not None,
                'shared Artifact requires immutable [repo:]<repository>@<revision>:<path> locator')
        rev = m_shared.group(2)
        require(rev.lower() not in UNPINNED_REVS and not rev.lower().startswith('provisional:'),
                f'shared Artifact requires pinned revision, got {rev}')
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
    require(bool(items) and len(items) == len(set(items)) and all(QUALIFIED_PBI_RE.fullmatch(x) for x in items),
            f'{label} must be none' + (', all,' if allow_all else '') + ' or unique qualified pbb:<pbb-id>:PBIxx IDs')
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
        require(sep == '=' and identifier(rid) and FINGERPRINT_RE.fullmatch(fp),
                f'invalid Baseline snapshots entry {item!r}; expected <record-id>=<16-hex-fingerprint>')
        require(rid not in snaps, f'duplicate Baseline snapshots record: {rid}')
        snaps[rid] = fp
    return dict(sorted(snaps.items()))


def record_affected_phases(rec):
    path = rec['path']
    rtype = rec['type']
    if path.startswith('01-business/strategy/') or rtype == 'vision':
        return ['vision', 'synthesis']
    if path.startswith('01-business/glossary/') or rtype == 'glossary':
        return ['discovery', 'design', 'synthesis']
    if path.startswith('03-product/product-briefs/') or rtype in {'brief', 'persona'}:
        return ['discovery', 'personas', 'synthesis']
    if path.startswith(('03-product/user-journeys/', '02-processes/')) or rtype in {'journey', 'process', 'flow'}:
        return ['personas', 'design', 'prototyping', 'synthesis']
    if path.startswith('03-product/design/') or rtype == 'design':
        return ['prototyping', 'synthesis']
    if path == '00-project-status/roadmap.md':
        return ['sequencing', 'synthesis']
    if path in {'00-project-status/risks.md', '00-project-status/dependencies.md'}:
        return ['assessment', 'sequencing', 'synthesis']
    if path.startswith('05-knowledge/'):
        return ['discovery', 'assessment', 'synthesis']
    return ['design', 'assessment', 'sequencing', 'synthesis']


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
    is_reconciled = (reconciled_rev.lower() not in {'none', 'unreconciled', 'provisional'}
                     and not reconciled_rev.lower().startswith('provisional:'))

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
        require(pbb_id == 'none' and availability == 'none',
                'Artifact none requires PBB ID none and Artifact availability none')
    else:
        require(availability != 'none', 'non-none Artifact requires shared, local_only, or unavailable availability')
        art_path = _validate_artifact_locator(artifact, shared=(availability == 'shared'))
        if pbb_id != 'none':
            require(art_path.startswith(f'docs/pbb/{pbb_id}/'), f'Artifact path must reference docs/pbb/{pbb_id}/')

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
                require(mp is not None,
                        'invalid Prototype; expected none, waived (<reason>), or <locator> (<fidelity>, <behavior>[, <status>])')
                proto_loc, proto_fid, proto_beh, proto_rev_status = mp.groups()
                _validate_artifact_locator(proto_loc, shared=False)
                require(artifact != 'none',
                        'generated Prototype requires Artifact and Artifact availability to track working package or standalone prototype')
                mps = SHARED_ARTIFACT_RE.fullmatch(proto_loc)
                prototype_pinned = (mps is not None and mps.group(2).lower() not in UNPINNED_REVS
                                    and not mps.group(2).lower().startswith('provisional:'))
                prototype_detail = {
                    'locator': proto_loc,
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
        require(meta['state'] in {'discovery', 'deferred', 'cancelled'},
                'Deferred PBIs remain in discovery; cannot promote entire change past discovery without splitting')

    handoff_target = bullets.get('Handoff target')
    if handoff_target is not None:
        require(handoff_target in UPSTREAM_HANDOFF_TARGETS, f'invalid Handoff target: {handoff_target}')

    handoff_auth = bullets.get('Handoff authorization')
    is_authorized = False
    if handoff_auth is not None and handoff_auth not in {'none', 'pending'}:
        ma = AUTHORIZED_RE.fullmatch(handoff_auth)
        require(ma is not None and bool((ma.group(1) or ma.group(2) or '').strip()),
                'invalid Handoff authorization; expected none, pending, or authorized (<evidence>)')
        is_authorized = True

    require(len(table_rows) == 2 + len(UPSTREAM_PHASES),
            'UPSTREAM CHECKPOINT requires phase table with 9 canonical phases')
    header, delim, *data_rows = table_rows
    require(header in (['Phase', 'Status'], ['Phase', 'Status', 'Notes']),
            'invalid phase table header; expected Phase | Status [| Notes]')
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
            justified = (bool(note) or (expected_name == 'Prototyping' and prototype_waived)
                         or expected_name.lower() in history_text
                         or any(w in history_text for w in ('skipped', 'waived', 'dispens', 'omit')))
            require(justified,
                    f'skipped phase {expected_name} requires explicit justification in table Notes, Prototype waiver, or HISTORY')

    if prototype_waived:
        require(phases['prototyping'] != 'completed', 'waived Prototype cannot mark Prototyping as completed')
    if prototype_detail and 'review_status' in prototype_detail:
        if mp.group(4) is None and phases['prototyping'] == 'completed':
            prototype_detail['review_status'] = 'reviewed'
        if phases['prototyping'] == 'completed':
            require(prototype_detail['review_status'] != 'pending_review',
                    'Prototyping completed requires reviewed or changes_requested Prototype status, not pending_review')

    if meta['blocked'] or 'blocked' in phases.values():
        blocker_lines = [ln.strip() for ln in sections.get('BLOCKERS', ()) if ln.strip()]
        require(blocker_lines and not all(NONE_BLOCKERS_RE.match(ln) for ln in blocker_lines),
                'BLOCKERS must describe active impediment when change or upstream phase is blocked')

    if (phases['sequencing'] == 'completed'
            or (milestone == 'M06' and milestone_qualifier not in {'partial', 'reopened'})):
        if pbb_id != 'none':
            require(bool(selected_pbis),
                    'completed Sequencing with active PBB package requires Selected PBIs')

    if phases['handoff'] == 'completed' or (milestone == 'M09' and milestone_qualifier != 'reopened'):
        require(phases['handoff'] == 'completed',
                'Latest milestone M09 requires Handoff phase completed (unless reopened)')
        require(is_reconciled, 'completed Handoff requires a reconciled baseline')
        require(consolidation not in {'conflict_blocked', 'failed'},
                'completed Handoff cannot have conflicted or failed Consolidation')
        require(sync_state != 'failed', 'completed Handoff cannot have failed Sync')
        require(artifact == 'none' or availability == 'shared',
                'completed Handoff requires shared Artifact availability')
        require(prototype_pinned, 'completed Handoff requires pinned shared Prototype locator')
        require(not any(s in {'blocked', 'stale'} for s in phases.values()),
                'completed Handoff cannot leave phases blocked or stale')
        require(handoff_target is not None and handoff_target != 'none',
                'completed Handoff requires Handoff target')
        if handoff_target in {'scope-refinement', 'run-downstream', 'direct-development'}:
            require(is_authorized, f'Handoff target {handoff_target} requires explicit Handoff authorization')
        if handoff_target == 'run-downstream':
            require(pbb_id != 'none' and artifact != 'none' and bool(selected_pbis),
                    'Handoff target run-downstream requires PBB package and Selected PBIs')

    shared_complete = (availability in {'none', 'shared'}
                       and prototype_pinned
                       and consolidation not in {'conflict_blocked', 'failed'}
                       and sync_state not in {'local_only', 'failed'})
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


def text(value):
    return isinstance(value, str) and bool(value.strip())


def validate_knowledge(data, sections):
    """Check claim shape locally; cross-record resolution happens in compile_domain."""
    require(isinstance(data, dict) and set(data) == {'schema_version', 'claims'}, 'knowledge requires exactly schema_version and claims')
    require(type(data['schema_version']) is int and data['schema_version'] == 1, 'unsupported knowledge schema_version')
    require(isinstance(data['claims'], list) and data['claims'], 'knowledge claims must be a non-empty array; omit knowledge when no claims apply')
    cited = '\n'.join(sections.get('KNOWLEDGE', ()))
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
            require(not any(re.search(r'\[effective\]', ln, re.I) for ln in cited_lines),
                    f'{cid}: hypothesis or non-supported claim cannot be marked [Effective] in ## KNOWLEDGE')
        require(text(c['subject']) and text(c['statement']), f'{cid}: invalid subject/statement')
        require(c['kind'] in ('requirement', 'observation', 'hypothesis'), f'{cid}: invalid kind')
        require(c['status'] in ('supported', 'unresolved', 'conflicted', 'stale', 'superseded'), f'{cid}: invalid status')
        require((c['relation'] is None and c['object'] is None)
                or (c['relation'] in RELATIONS and text(c['object'])), f'{cid}: invalid relation/object pair')
        require(isinstance(c['evidence'], list), f'{cid}: evidence must be an array')
        for e in c['evidence']:
            require(isinstance(e, dict)
                    and {'kind', 'source', 'locator', 'snapshot'} <= set(e)
                    and set(e) <= {'kind', 'source', 'locator', 'snapshot', 'role'},
                    f'{cid}: invalid evidence fields')
            require(e['kind'] not in TECHNICAL_EVIDENCE,
                    f'{cid}: technical evidence kind {e["kind"]!r} is prohibited; cite the project claim with project_memory')
            require(e['kind'] in EVIDENCE_KINDS, f'{cid}: invalid evidence kind')
            require(text(e['source']) and text(e['locator']) and (e['snapshot'] is None or text(e['snapshot'])),
                    f'{cid}: invalid evidence source/locator/snapshot')
            if 'role' in e:
                require(isinstance(e['role'], str) and e['role'] in ROLES, f'{cid}: invalid evidence role')
            if e['kind'] == 'project_memory':
                require('#' in e['locator'], f'{cid}: project_memory locator must be a qualified <node_id>#<claim-id>')
        require(isinstance(c['derived_from'], list) and all(map(text, c['derived_from'])), f'{cid}: invalid derived_from')
        if c['status'] == 'supported':
            require(c['kind'] != 'hypothesis' and c['evidence'] and c['gap'] is None,
                    f'{cid}: supported claim requires evidence, gap null, and non-hypothesis kind')
            if c['kind'] == 'requirement':
                require(any(e['kind'] in AUTHORITY_EVIDENCE for e in c['evidence']),
                        f'{cid}: supported requirement needs request, specification or decision evidence')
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
            require(records[c['subject']]['type'] in origins and records[c['object']]['type'] in targets,
                    f'{where}: invalid relation endpoint types for {c["relation"]}')
        deps[(rid, cid)] = {claim_ref(rid, ref) for ref in c['derived_from']}
    while deps:
        ready = {k for k, refs in deps.items() if not refs}
        require(ready, 'Circular claim derivation')
        deps = {k: refs - ready for k, refs in deps.items() if k not in ready}


def read_record(root, path, snapshot=None):
    rel = path.relative_to(root).as_posix()
    content = read_markdown(root, rel, snapshot)
    fingerprint = hashlib.sha256(content.encode('utf-8')).hexdigest()[:16]
    memory_count, sections = markdown_structure(content)
    headings = set(sections)
    parts = Path(rel).parts
    if len(parts) >= 4 and parts[:2] == ('03-product', 'design') and parts[2] in ASSET_DIRS and not memory_count:
        return None
    m = BLOCK.match(content)
    require(m is not None and m.group(1).strip() and memory_count == 1, f'{rel}: expected a title and one top memory block')
    upstream = None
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
            extra = extra | {'knowledge'}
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
            if 'knowledge' in d:
                validate_knowledge(d['knowledge'], sections)
    except (ValueError, TypeError, KeyError) as exc:
        raise ValueError(f'{rel}: {exc}') from exc
    out = {**d, 'title': m.group(1).strip(), 'path': rel, 'archived': is_archived, 'fingerprint': fingerprint}
    if upstream is not None:
        out['upstream'] = upstream
    return out


def _is_macro_record(r):
    """Macro keeps global orientation, cross-scope/shared records, projects, and active changes."""
    if r.get('archived'):
        return False
    if r['type'] in {'change', 'project'} or not r['scopes']:
        return True
    return len(set(r['scopes']) | set(r.get('routing', {}))) > 1


def compile_domain(root, snapshot=None):
    root = root.resolve()
    records = {}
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
    for area in AREAS:
        p = safe(root, area)
        if not p.exists():
            continue
        require(p.is_dir(), f'Not a directory: {area}')
        for item in sorted(p.rglob('*')):
            if item.is_file():
                require(item.name.lower() not in PROHIBITED_UPSTREAM_FILES,
                        f'Prohibited standalone upstream/canvas file in domain repository: {item.relative_to(root).as_posix()}')
            elif item.is_dir():
                require(item.name.lower() != 'upstream',
                        f'Prohibited standalone upstream directory in domain repository: {item.relative_to(root).as_posix()}')
        for file in sorted(p.rglob('*.md')):
            r = read_record(root, file, snapshot)
            if r is None:
                continue
            require(r['id'] not in records, f"Duplicate ID: {r['id']}")
            records[r['id']] = r
    macro_nodes, all_edges, scopes = [], [], set()
    for id_, r in sorted(records.items()):
        scopes.update(r['scopes'])
        if _is_macro_record(r):
            macro_nodes.append({k: r[k] for k in ('id', 'type', 'title', 'path')} | {'scopes': sorted(r['scopes']), 'tags': sorted(r.get('tags', []))})
        for e in r.get('edges', []):
            require(e['target'] in records, f"Unresolved edge: {id_} -> {e['target']}")
            all_edges.append({'source': id_, 'target': e['target'], 'relation': e['relation']})
        if r['type'] == 'change':
            require(any(not records[e['target']]['path'].startswith('00-project-status/') for e in r.get('edges', [])),
                    f'{id_}: change record must declare at least one edge to a non-status domain record')
        for pid in r.get('projects', []):
            require(pid in records and records[pid]['type'] == 'project', f'Unresolved project: {id_} -> {pid}')
    validate_ontology(records)
    for r in records.values():
        for scope in r.get('routing', {}):
            require(scope in scopes, f"Unknown routing scope: {r['id']} -> {scope}")
    all_edges.sort(key=lambda e: (e['source'], e['relation'], e['target']))
    macro_ids = {n['id'] for n in macro_nodes}
    macro_edges = [e for e in all_edges if e['source'] in macro_ids and e['target'] in macro_ids]
    routes = [{'id': s, 'graph': f'02-processes/{s}/.graph.json'} for s in sorted(scopes)]
    result = {'.graph.json': {'version': 1, 'level': 'macro', 'nodes': macro_nodes, 'edges': macro_edges, 'scopes': routes}}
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
        for e in all_edges:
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


def verify_change_live_baseline(records, graphs, change_id):
    require(identifier(change_id), f'Invalid change ID: {change_id}')
    require(change_id in records and records[change_id]['type'] == 'change', f'Unknown change record: {change_id}')
    r = records[change_id]
    if r.get('archived') or 'upstream' not in r:
        return
    up = r['upstream']
    if up['phases']['handoff'] == 'completed' or (up['milestone'] == 'M09' and up['milestone_qualifier'] != 'reopened'):
        for snap_id, snap_fp in up.get('baseline_snapshots', {}).items():
            require(snap_id in records, f'{change_id}: completed Handoff references missing baseline snapshot record {snap_id}')
            actual_fp = records[snap_id]['fingerprint']
            require(actual_fp == snap_fp,
                    f'{change_id}: completed Handoff has stale baseline snapshot for {snap_id}: expected {snap_fp}, current {actual_fp}')
        reconciled_rev = up['last_reconciled_revision']
        if FINGERPRINT_RE.fullmatch(reconciled_rev) and r['scopes']:
            live_bfp = _scope_baseline_fingerprint(records, graphs, sorted(set(r['scopes'])))
            require(reconciled_rev == live_bfp,
                    f'{change_id}: completed Handoff Last reconciled revision {reconciled_rev} is stale against current scope baseline {live_bfp}')


def build(root, snapshot=None):
    return compile_domain(root, snapshot)[1]


def entry(records, i, *keys):
    r = records[i]
    return {'id': i, **{k: sorted(r[k]) if isinstance(r[k], list) else r[k] for k in keys}}


def orientation_paths(records):
    paths = ['AGENTS.md', '.digest.md', '00-project-status/overview.md']
    if any(r['path'] == '00-project-status/roadmap.md' for r in records.values()):
        paths.append('00-project-status/roadmap.md')
    return paths


def guardrail_ids(records):
    """Mandatory domain-wide reads: strategy and glossary only."""
    return sorted(i for i, r in records.items() if r['path'].startswith(GLOBAL_PREFIXES))


def catalog_plan(records, graphs):
    """Scope-free entrypoint: bounded scope catalog instead of the whole repository."""
    scopes = []
    for route in graphs['.graph.json']['scopes']:
        micro = graphs[route['graph']]
        scopes.append({'id': route['id'], 'records': len(micro['nodes']),
                       'must': sum(n['read'] == 'must' for n in micro['nodes']),
                       'changes': {k: len(v) for k, v in micro['changes'].items()}})
    guards = set(guardrail_ids(records))
    unrouted = sorted(i for i, r in records.items() if not r['scopes'] and not r.get('routing')
                      and i not in guards and r['path'] not in GLOBAL_STATUS_PATHS)
    return {
        'mode': 'catalog',
        'orientation': orientation_paths(records),
        'global_guardrails': [entry(records, i, 'type', 'title', 'path') for i in guardrail_ids(records)],
        'scopes': scopes,
        'domain_wide': [entry(records, i, 'type', 'title', 'path') for i in unrouted],
        'next': 'Rerun with --retrieve --scope <id>, or --find <term> when the scope is unknown.',
    }


def find_plan(root, terms):
    """Match all terms against record ID, title, type, tags and scopes; no body text."""
    records, _ = compile_domain(root)
    needles = [t.strip().lower() for t in terms if t.strip()]
    require(needles, 'Empty --find term')
    hits = []
    for i, r in sorted(records.items()):
        hay = ' '.join([i, r['title'], r['type'], *r.get('tags', []), *r.get('roles', []), *r['scopes']]).lower()
        if all(n in hay for n in needles):
            hits.append(entry(records, i, 'type', 'title', 'path', 'scopes'))
    return {'mode': 'find', 'terms': needles, 'matches': hits}


def verify_expected_revisions(records, expectations=()):
    for item in expectations:
        rec_id, sep, exp_fp = item.partition('=')
        require(sep == '=' and identifier(rec_id) and FINGERPRINT_RE.fullmatch(exp_fp),
                f'Invalid --expect specification {item!r}; expected <record-id>=<16-hex-fingerprint>')
        require(rec_id in records, f'Expected record not found: {rec_id}')
        actual = records[rec_id]['fingerprint']
        require(actual == exp_fp, f'Revision mismatch for {rec_id}: expected {exp_fp}, current {actual}')


def change_entry(records, cid):
    item = entry(records, cid, 'title', 'path', 'state', 'blocked', 'projects', 'fingerprint')
    if 'upstream' in records[cid]:
        item['upstream'] = records[cid]['upstream']
    return item


def change_summary_entry(records, cid):
    item = entry(records, cid, 'title', 'path', 'state', 'blocked', 'projects', 'fingerprint')
    if 'upstream' in records[cid]:
        up = records[cid]['upstream']
        item['upstream'] = {
            'mode': up['mode'],
            'scopes': up['scopes'],
            'current_phase': up['current_phase'],
            'milestone': up['milestone'],
            'milestone_qualifier': up['milestone_qualifier'],
            'checkpoint_revision': up['checkpoint_revision'],
            'pbb_id': up['pbb_id'],
            'artifact_availability': up['artifact_availability'],
            'consolidation': up['consolidation'],
            'shared_complete': up['shared_complete'],
        }
    return item


def _scope_baseline_fingerprint(records, graphs, selected):
    guards = set(guardrail_ids(records))
    member_ids = set()
    for s in selected:
        micro = graphs[f'02-processes/{s}/.graph.json']
        for node in micro['nodes']:
            ref = node['ref']
            r = records[ref]
            if r['type'] in {'change', 'project'} or ref in guards or r['path'] in GLOBAL_STATUS_PATHS:
                continue
            member_ids.add(ref)
    baseline_ids = sorted(guards | member_ids)
    payload = '\n'.join(f"{rid}:{records[rid]['fingerprint']}" for rid in baseline_ids)
    return hashlib.sha256(payload.encode('utf-8')).hexdigest()[:16]


def _scoped_edges(graphs, scopes=None):
    seen, out = set(), []
    sources = [graphs['.graph.json']['edges']]
    if scopes is None:
        sources.extend(g['edges'] for k, g in graphs.items() if k != '.graph.json')
    else:
        sources.extend(graphs[f'02-processes/{s}/.graph.json']['edges'] for s in scopes)
    for edge_list in sources:
        for e in edge_list:
            key = (e['source'], e['relation'], e['target'])
            if key not in seen:
                seen.add(key)
                out.append(e)
    out.sort(key=lambda e: (e['source'], e['relation'], e['target']))
    return out


def _scoped_plan(records, graphs, selected):
    guards = set(guardrail_ids(records))
    must_ids, optional_when, member_ids = set(), {}, set()
    pending_ids, in_progress_ids, archived_ids = set(), set(), set()
    project_ids, related_scopes = set(), set()
    for s in selected:
        micro = graphs[f'02-processes/{s}/.graph.json']
        pending_ids.update(micro['changes']['pending'])
        in_progress_ids.update(micro['changes']['in_progress'])
        archived_ids.update(micro['changes']['archived'])
        project_ids.update(micro['projects'])
        related_scopes.update(micro['related_scopes'])
        for node in micro['nodes']:
            ref = node['ref']
            r = records[ref]
            if r['type'] in {'change', 'project'} or ref in guards or r['path'] in GLOBAL_STATUS_PATHS:
                continue
            member_ids.add(ref)
            if node['read'] == 'must':
                must_ids.add(ref)
                optional_when.pop(ref, None)
            elif ref not in must_ids and s in r.get('routing', {}):
                optional_when.setdefault(ref, node['when'])
    # Only explicit routing conditions are actionable; the rest is listed by title only.
    other_ids = member_ids - must_ids - set(optional_when)

    edges = _scoped_edges(graphs, selected)
    # Archived changes: reopening candidates touch a must-read record; the rest is only counted.
    related_archived = {e['source'] for e in edges if e['source'] in archived_ids and e['target'] in must_ids}

    seeds = must_ids | in_progress_ids | guards
    listed = seeds | member_ids | pending_ids | related_archived
    neighbor_ids = set()
    for e in edges:
        for a, b in ((e['source'], e['target']), (e['target'], e['source'])):
            if a in seeds and b not in listed:
                neighbor_ids.add(b)
    neighbor_ids = {i for i in neighbor_ids if records[i]['path'] not in GLOBAL_STATUS_PATHS
                    and records[i]['type'] not in {'project', 'change'}}

    baseline_fp = _scope_baseline_fingerprint(records, graphs, selected)

    return {
        'mode': 'retrieve',
        'scopes': selected,
        'baseline_fingerprint': baseline_fp,
        'orientation': orientation_paths(records),
        'global_guardrails': [entry(records, i, 'type', 'title', 'path', 'fingerprint') for i in sorted(guards)],
        'must_read': [entry(records, i, 'type', 'title', 'path', 'fingerprint') for i in sorted(must_ids)],
        'changes': {
            'in_progress': [change_entry(records, i) for i in sorted(in_progress_ids)],
            'pending': [change_entry(records, i) for i in sorted(pending_ids)],
            'archived': [entry(records, i, 'title', 'path', 'state') for i in sorted(related_archived)],
            'archived_total': len(archived_ids),
        },
        'optional_read': [{**entry(records, i, 'title', 'path'), 'when': optional_when[i]} for i in sorted(optional_when)],
        'scope_index': [entry(records, i, 'title', 'path') for i in sorted(other_ids)],
        'one_hop_related': [entry(records, i, 'title', 'path') for i in sorted(neighbor_ids)],
        'related_scopes': sorted(related_scopes - set(selected)),
        'projects': [entry(records, i, 'title', 'path', 'repository') | {'memory': records[i].get('memory')}
                     for i in sorted(project_ids)],
    }


def retrieve_plan(root, requested_scopes=(), expectations=()):
    records, graphs = compile_domain(root)
    verify_expected_revisions(records, expectations)
    available = [r['id'] for r in graphs['.graph.json']['scopes']]
    if not requested_scopes:
        return catalog_plan(records, graphs)
    for s in requested_scopes:
        require(slug(s), f'Invalid scope slug: {s}')
        require(s in available, f"Unknown scope: {s}; available scopes: {', '.join(available) or 'none'}")
    return _scoped_plan(records, graphs, sorted(set(requested_scopes)))


def change_plan(root, change_id, requested_scopes=(), expectations=()):
    records, graphs = compile_domain(root)
    verify_expected_revisions(records, expectations)
    require(identifier(change_id), f'Invalid change ID: {change_id}')
    require(change_id in records and records[change_id]['type'] == 'change', f'Unknown change record: {change_id}')
    available = [r['id'] for r in graphs['.graph.json']['scopes']]
    for s in requested_scopes:
        require(slug(s), f'Invalid scope slug: {s}')
        require(s in available, f"Unknown scope: {s}; available scopes: {', '.join(available) or 'none'}")
    chg = records[change_id]
    selected = sorted(set(requested_scopes) | set(chg['scopes']))
    scoped = _scoped_plan(records, graphs, selected) if selected else {}
    target_edges = sorted(chg.get('edges', []), key=lambda x: (x['target'], x['relation']))
    domain_target_ids = {e['target'] for e in target_edges if records[e['target']]['type'] != 'change'}
    impacted_records = [
        {
            **entry(records, e['target'], 'type', 'title', 'path', 'scopes', 'fingerprint'),
            'relation': e['relation'],
            'affected_phases': record_affected_phases(records[e['target']]),
        }
        for e in target_edges if records[e['target']]['type'] != 'change'
    ]
    cross_change_relations = []
    direct_rel_by_other = {}
    for e in _scoped_edges(graphs, selected if selected else None):
        if e['source'] == change_id and records[e['target']]['type'] == 'change':
            oid = e['target']
            direct_rel_by_other.setdefault(oid, set()).add(e['relation'])
            cross_change_relations.append({
                'change_id': oid, 'direction': 'outbound', 'relation': e['relation'],
                'state': records[oid]['state'], 'archived': records[oid]['archived'],
            })
        elif e['target'] == change_id and records[e['source']]['type'] == 'change':
            oid = e['source']
            direct_rel_by_other.setdefault(oid, set()).add(e['relation'])
            cross_change_relations.append({
                'change_id': oid, 'direction': 'inbound', 'relation': e['relation'],
                'state': records[oid]['state'], 'archived': records[oid]['archived'],
            })

    concurrent = []
    chg_conflict_blocked = chg.get('upstream', {}).get('consolidation') == 'conflict_blocked'
    for oid, orec in sorted(records.items()):
        if oid == change_id or orec['type'] != 'change' or orec.get('archived'):
            continue
        shared_scopes = sorted(set(chg['scopes']) & set(orec['scopes']))
        other_targets = {e['target'] for e in orec.get('edges', []) if records[e['target']]['type'] != 'change'}
        shared_targets = sorted(domain_target_ids & other_targets)
        rels = direct_rel_by_other.get(oid, set())
        if shared_scopes or shared_targets or rels:
            other_conflict_blocked = orec.get('upstream', {}).get('consolidation') == 'conflict_blocked'
            if 'conflicts-with' in rels:
                classification = 'contradictory'
            elif rels & {'depends-on', 'blocks', 'blocked-by'}:
                classification = 'dependent'
            elif shared_targets and chg_conflict_blocked and other_conflict_blocked:
                classification = 'contradictory'
            elif shared_targets:
                classification = 'target_overlap'
            elif shared_scopes:
                classification = 'scope_overlap'
            else:
                classification = 'linked'
            concurrent.append({
                **change_summary_entry(records, oid),
                'scopes': sorted(orec['scopes']),
                'shared_scopes': shared_scopes,
                'shared_targets': shared_targets,
                'relations': sorted(rels),
                'classification': classification,
            })

    watched_ids = domain_target_ids | {r['id'] for r in scoped.get('must_read', ())} | {g['id'] for g in scoped.get('global_guardrails', ())}
    domain_claim_conflicts = [
        {'record_id': rid, 'claim_id': c['id'], 'gap': c['gap']}
        for rid in sorted(watched_ids)
        for c in records[rid].get('knowledge', {}).get('claims', [])
        if c['status'] == 'conflicted'
    ]

    reconciliation = None
    if 'upstream' in chg:
        up = chg['upstream']
        rec_rev = up['last_reconciled_revision']
        live_bfp = scoped.get('baseline_fingerprint')
        scope_drifted = bool(live_bfp and FINGERPRINT_RE.fullmatch(rec_rev) and rec_rev != live_bfp)
        drifted_records = []
        impacted_phase_set = set()
        snaps = up.get('baseline_snapshots', {})
        for snap_id, snap_fp in snaps.items():
            if snap_id not in records:
                drifted_records.append({
                    'id': snap_id, 'status': 'removed',
                    'expected_fingerprint': snap_fp, 'current_fingerprint': None,
                    'affected_phases': ['design', 'synthesis'],
                })
                impacted_phase_set.update(('design', 'synthesis'))
            elif records[snap_id]['fingerprint'] != snap_fp:
                aff = record_affected_phases(records[snap_id])
                drifted_records.append({
                    'id': snap_id, 'status': 'modified',
                    'expected_fingerprint': snap_fp, 'current_fingerprint': records[snap_id]['fingerprint'],
                    'affected_phases': aff,
                })
                impacted_phase_set.update(aff)
        added_scope_records = []
        if snaps:
            expected_scope_ids = (
                {g['id'] for g in scoped.get('global_guardrails', ())}
                | {r['id'] for r in scoped.get('must_read', ())}
            )
            for new_id in sorted(expected_scope_ids - set(snaps) - {change_id}):
                added_scope_records.append({
                    'id': new_id, 'status': 'added',
                    'current_fingerprint': records[new_id]['fingerprint'],
                    'affected_phases': record_affected_phases(records[new_id]),
                })
        phase_order = [p.lower() for p in UPSTREAM_PHASES]
        stale_candidates = [p for p in phase_order if p in impacted_phase_set and up['phases'].get(p) == 'completed']
        remote_provisional = (rec_rev.lower() == 'provisional' or rec_rev.lower().startswith('provisional:')
                              or up.get('sync') in {'local_only', 'failed'})
        reconciliation = {
            'scope_baseline_drifted': scope_drifted,
            'drifted_records': drifted_records,
            'added_scope_records': added_scope_records,
            'stale_phase_candidates': stale_candidates,
            'handoff_stale': bool((up['phases']['handoff'] == 'completed' or up['milestone'] == 'M09')
                                  and (scope_drifted or drifted_records
                                       or rec_rev.lower() in {'none', 'unreconciled'}
                                       or remote_provisional)),
            'remote_provisional': remote_provisional,
            'needs_reconciliation': bool(scope_drifted or drifted_records
                                         or rec_rev.lower() in {'none', 'unreconciled'}
                                         or remote_provisional),
        }

    chg_detail = {
        **change_entry(records, change_id),
        'scopes': sorted(chg['scopes']),
        'priority': chg.get('priority'),
        'archived': chg['archived'],
        'edges': target_edges,
    }
    return {
        'mode': 'change',
        'change': chg_detail,
        'reconciliation': reconciliation,
        'impacted_records': impacted_records,
        'cross_change_relations': cross_change_relations,
        'concurrent_changes': concurrent,
        'domain_claim_conflicts': domain_claim_conflicts,
        **{k: v for k, v in scoped.items() if k != 'mode'},
    }


def impact_plan(root, target_ids, requested_scopes=(), expectations=()):
    records, graphs = compile_domain(root)
    verify_expected_revisions(records, expectations)
    require(bool(target_ids), 'Empty --impact target')
    for tid in target_ids:
        require(identifier(tid), f'Invalid record ID: {tid}')
        require(tid in records, f'Unknown record ID: {tid}')
    available = [r['id'] for r in graphs['.graph.json']['scopes']]
    for s in requested_scopes:
        require(slug(s), f'Invalid scope slug: {s}')
        require(s in available, f"Unknown scope: {s}; available scopes: {', '.join(available) or 'none'}")
    queried = sorted(set(target_ids))
    queried_set = set(queried)
    affected_scopes = set()
    for tid in queried:
        trec = records[tid]
        if trec['path'].startswith(GLOBAL_PREFIXES):
            affected_scopes.update(available)
        else:
            affected_scopes.update(trec['scopes'])
            affected_scopes.update(trec.get('routing', {}).keys())
    if requested_scopes:
        affected_scopes &= set(requested_scopes)

    dependent_records = []
    seen_dep = set()
    for e in _scoped_edges(graphs):
        for other, direction in ((e['target'], 'outbound'), (e['source'], 'inbound')):
            anchor = e['source'] if direction == 'outbound' else e['target']
            if anchor in queried_set and other not in queried_set and records[other]['type'] not in {'change', 'project'}:
                key = (other, e['relation'], direction)
                if key not in seen_dep:
                    seen_dep.add(key)
                    dependent_records.append({
                        **entry(records, other, 'type', 'title', 'path', 'scopes', 'fingerprint'),
                        'relation': e['relation'],
                        'direction': direction,
                    })
    dependent_records.sort(key=lambda r: (r['id'], r['direction'], r['relation']))

    impacted_changes = []
    scope_filter = set(requested_scopes) if requested_scopes else None
    for cid, crec in sorted(records.items()):
        if crec['type'] != 'change':
            continue
        if scope_filter is not None and not (set(crec['scopes']) & scope_filter):
            continue
        direct = sorted({e['target'] for e in crec.get('edges', []) if e['target'] in queried_set})
        guardrail_hits = [tid for tid in queried if records[tid]['path'].startswith(GLOBAL_PREFIXES)]
        must_hits = [
            tid for tid in queried
            if any(records[tid].get('routing', {}).get(s, {}).get('read') == 'must' for s in crec['scopes'])
        ]
        scope_hits = [tid for tid in queried if set(records[tid]['scopes']) & set(crec['scopes'])]
        if direct:
            reason, matched = 'direct_edge', direct
        elif guardrail_hits:
            reason, matched = 'global_guardrail', guardrail_hits
        elif must_hits:
            reason, matched = 'scope_must_read', must_hits
        elif scope_hits:
            reason, matched = 'shared_scope', scope_hits
        else:
            continue
        impact_item = {
            **change_entry(records, cid),
            'scopes': sorted(crec['scopes']),
            'archived': crec['archived'],
            'impact': reason,
            'matched_records': matched,
        }
        if 'upstream' in crec:
            aff_set = {ph for mid in matched for ph in record_affected_phases(records[mid])}
            phase_order = [p.lower() for p in UPSTREAM_PHASES]
            impact_item['stale_phase_candidates'] = [
                ph for ph in phase_order if ph in aff_set and crec['upstream']['phases'].get(ph) == 'completed'
            ]
        impacted_changes.append(impact_item)
    return {
        'mode': 'impact',
        'targets': [
            {
                **entry(records, tid, 'type', 'title', 'path', 'scopes', 'fingerprint'),
                'affected_phases': record_affected_phases(records[tid]),
            }
            for tid in queried
        ],
        'affected_scopes': sorted(affected_scopes),
        'dependent_records': dependent_records,
        'impacted_changes': impacted_changes,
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
            and {s for n in data['nodes'] for s in n['scopes']} <= {r['id'] for r in data['scopes']}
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
    modes.add_argument('--retrieve', action='store_true', help='scoped/change/impact retrieval plan; scope catalog without selectors (read-only)')
    modes.add_argument('--find', nargs='+', metavar='TERM', help='match records by id, title, type, tags or scopes (read-only)')
    parser.add_argument('--prune', action='store_true', help='with --write, remove recognized obsolete micro indexes')
    parser.add_argument('--scope', action='append', default=[], help='with --retrieve, filter by scope slug (repeatable)')
    parser.add_argument('--change', default=None, help='resume context with --retrieve, or verify active change handoff baseline parity with --check/--write')
    parser.add_argument('--impact', action='append', default=[], help='with --retrieve, list impacted changes/records for a canonical record ID (repeatable)')
    parser.add_argument('--expect', action='append', default=[], metavar='ID=FINGERPRINT',
                        help='verify expected 16-hex content fingerprint for optimistic concurrency (repeatable)')
    args = parser.parse_args()
    if args.prune and not args.write:
        parser.error('--prune requires --write')
    if (args.scope or args.impact) and not args.retrieve:
        parser.error('--scope and --impact require --retrieve')
    if args.change and args.find:
        parser.error('--change cannot be combined with --find')
    if args.change and args.impact:
        parser.error('--change and --impact cannot be combined')
    if args.expect and args.find:
        parser.error('--expect cannot be combined with --find')
    try:
        if args.retrieve or args.find:
            if args.find:
                result = find_plan(args.root, args.find)
            elif args.change:
                result = change_plan(args.root, args.change, args.scope, args.expect)
            elif args.impact:
                result = impact_plan(args.root, args.impact, args.scope, args.expect)
            else:
                result = retrieve_plan(args.root, args.scope, args.expect)
            # Compact output: LLM consumers pay for every whitespace token.
            print(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
            return 0
        changes, stale = reconcile(args.root, args.write, args.prune, args.expect, args.change)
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
