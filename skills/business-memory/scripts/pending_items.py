"""Deterministic pending-item aggregation across hygiene, active changes, and domain gaps."""
import re
from pathlib import Path

from document_lifecycle import operational
from macro_graph import identifier, require, slug


OPEN_INTERVIEW_STATUSES = {'planned', 'asked', 'partial', 'deferred'}
OPEN_CLAIM_STATUSES = {'unresolved', 'conflicted', 'stale'}
BLOCKED_PHASE_STATUSES = {'blocked', 'stale'}
KNOWLEDGE_PREFIXES = ('01-business/', '02-processes/', '03-product/', '04-architecture/', '05-knowledge/')

LIST_ITEM = re.compile(r'^[ \t]*(?:[-*+]|\d+\.)[ \t]+(.+?)[ \t]*$')
TABLE_DELIMITER = re.compile(r':?-{3,}:?\Z')
NONE_BLOCKERS_RE = re.compile(r'^[ \t]*(?:[-*+][ \t]+)?(?:none\b|nenhum(?:a)?\b|no active blocker)', re.I)
REVIEW_STATUS_LINE = re.compile(
    r'^\s*(?:-\s*)?(?:\*\*)?review_status(?::\*\*|\*\*:|:)\s*`?(pending_review|reviewed|changes_requested)`?\s*$',
    re.IGNORECASE,
)
ATTACHMENT_STATUS_LINE = re.compile(
    r'^\s*(?:-\s*)?(?:\*\*)?Status(?::\*\*|\*\*:|:)\s*`?([a-z_]+)`?\s*$',
    re.IGNORECASE,
)


def attachment_status(path):
    try:
        lines = path.read_text(encoding='utf-8').splitlines()
    except OSError:
        return None
    for line in lines:
        match = ATTACHMENT_STATUS_LINE.match(line)
        if match:
            return match.group(1).lower()
    return None


def prototype_readme_statuses(path):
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


def _safe_child(root, rel):
    p = Path(rel)
    if p.is_absolute() or '..' in p.parts:
        return None
    root = Path(root).resolve()
    full = root / p
    for part in (full, *full.parents):
        if part == root:
            break
        if part.is_symlink():
            return None
    try:
        resolved = full.resolve()
    except OSError:
        return None
    return resolved if resolved.is_relative_to(root) else None


def _active_blocker_detail(blocked, lines):
    active_lines = [
        line.strip()
        for line in lines
        if line.strip() and not NONE_BLOCKERS_RE.match(line.strip())
    ]
    if active_lines:
        text = active_lines[0]
        return text if len(text) <= 160 else text[:159].rstrip() + '…'
    if blocked:
        return 'Change marked blocked'
    return None


def _open_interviews(lines):
    rows = []
    for line in lines:
        stripped = line.strip()
        if stripped.startswith('|') and stripped.endswith('|'):
            cells = [c.strip() for c in stripped.strip('|').split('|')]
            rows.append(cells)
    if len(rows) <= 2:
        return []
    out = []
    for row in rows[1:]:
        if all(TABLE_DELIMITER.fullmatch(c) for c in row if c):
            continue
        if len(row) < 4:
            continue
        item_id = row[0]
        status = row[2].strip('`').strip().lower()
        question = row[3]
        if item_id and status in OPEN_INTERVIEW_STATUSES:
            out.append({'item_id': item_id, 'status': status, 'detail': question})
    return out


def _open_questions(lines):
    out = []
    for line in lines:
        match = LIST_ITEM.match(line)
        if not match:
            continue
        item = match.group(1).strip()
        if item and not NONE_BLOCKERS_RE.match(item):
            out.append(item)
    return out


def _downstream_phase_gaps(lines):
    rows = []
    for line in lines:
        stripped = line.strip()
        if stripped.startswith('|') and stripped.endswith('|'):
            cells = [c.strip() for c in stripped.strip('|').split('|')]
            rows.append(cells)
    if len(rows) <= 2:
        return []
    by_slice = {}
    for row in rows[1:]:
        if all(TABLE_DELIMITER.fullmatch(c) for c in row if c):
            continue
        if len(row) < 3:
            continue
        slice_id = row[0].strip('`').strip()
        phase_raw = row[1].strip('`').strip()
        match = re.match(r'^(0[0-5])\b', phase_raw)
        if slice_id and match:
            by_slice.setdefault(slice_id, set()).add(match.group(1))
    gaps = []
    for slice_id in sorted(by_slice):
        phases = by_slice[slice_id]
        if phases & {'04', '05'}:
            missing = [p for p in ('01', '02', '03') if p not in phases]
            if missing:
                max_phase = '05' if '05' in phases else '04'
                gaps.append({'slice': slice_id, 'max_phase': max_phase, 'missing': missing})
    return gaps


def _unlinked_delivery_projects(lines, linked_projects):
    linked = set(linked_projects or ())
    found = set()
    for line in lines:
        stripped = line.strip()
        if not (stripped.startswith('|') and stripped.endswith('|')):
            continue
        cells = [c.strip() for c in stripped.strip('|').split('|')]
        if len(cells) < 2:
            continue
        for pid in re.findall(r'\bproject:[a-z0-9][a-z0-9-]*\b', cells[1]):
            if pid not in linked:
                found.add(pid)
    return sorted(found)


def extract_record_signals(root, record, sections):
    """Extract lightweight pending signals from a validated record during read_record."""
    signals = {}
    rtype = record['type']
    if rtype == 'change':
        if not record.get('archived'):
            blocker = _active_blocker_detail(bool(record.get('blocked')), sections.get('BLOCKERS', ()))
            if blocker:
                signals['blocker'] = blocker
            interviews = _open_interviews(sections.get('INTERVIEW', ()))
            if interviews:
                signals['interviews'] = interviews
            phase_gaps = _downstream_phase_gaps(sections.get('DOWNSTREAM PHASE SUMMARY', ()))
            if phase_gaps:
                signals['downstream_phase_gaps'] = phase_gaps
            unlinked = _unlinked_delivery_projects(
                sections.get('DELIVERY PROGRESS', ()), record.get('projects', ()),
            )
            if unlinked:
                signals['unlinked_projects'] = unlinked
        elif record.get('state') == 'delivered':
            name = record['id'].removeprefix('change:')
            arch_rel = f'00-project-status/architecture/{name}/ARCHITECTURE.md'
            arch_path = _safe_child(root, arch_rel)
            if arch_path and arch_path.is_file():
                status = attachment_status(arch_path)
                if status not in {'consolidated', 'superseded', 'waived'}:
                    signals['arch_unconsolidated'] = {'path': arch_rel, 'actual': status or 'missing'}
            test_rel = f'00-project-status/testing/{name}/TEST-PLAN.md'
            test_path = _safe_child(root, test_rel)
            if test_path and test_path.is_file() and attachment_status(test_path) == 'completed':
                signals['test_completed'] = test_rel
        if 'upstream' in record:
            proto_detail = record['upstream'].get('prototype_detail') or {}
            proto_rel = proto_detail.get('path')
            expected_status = proto_detail.get('review_status')
            if proto_rel and expected_status:
                proto_path = _safe_child(root, proto_rel)
                if proto_path and proto_path.is_file():
                    declared = prototype_readme_statuses(proto_path)
                    mismatch = next((s for s in declared if s != expected_status), None)
                    if mismatch is not None:
                        signals['proto_mismatch'] = {
                            'path': proto_rel,
                            'expected': expected_status,
                            'actual': mismatch,
                        }
    elif record['path'].startswith(KNOWLEDGE_PREFIXES):
        questions = _open_questions(sections.get('OPEN QUESTIONS', ()))
        if questions:
            signals['open_questions'] = questions
    return signals or None


def _record_scopes(record):
    return set(record.get('scopes', ())) | set(record.get('routing', {}).keys())


def _matches_scopes(record, scope_set):
    if not scope_set:
        return True
    return bool(_record_scopes(record) & scope_set)


def _testing_coverage(records):
    testing_scopes = set()
    has_global = False
    for record in records.values():
        if not operational(record) or not record['path'].startswith('03-product/testing/'):
            continue
        covered = _record_scopes(record)
        if covered:
            testing_scopes.update(covered)
        else:
            has_global = True
    return testing_scopes, has_global


def _hygiene_from_records(records, *, scope_set=None, change_id=None):
    testing_scopes, has_global_testing = _testing_coverage(records)
    items = []
    for record in sorted(records.values(), key=lambda r: r['id']):
        if record['type'] != 'change':
            continue
        cid = record['id']
        if change_id and cid != change_id:
            continue
        if scope_set and not _matches_scopes(record, scope_set):
            continue
        sig = record.get('_pending') or {}
        rec_scopes = sorted(record.get('scopes', ()))
        if record.get('archived') and record.get('state') == 'delivered':
            if 'upstream' in record:
                phases = record['upstream'].get('phases', {})
                cons = record['upstream'].get('consolidation')
                if (
                    any(phases.get(phase) == 'completed' for phase in ('vision', 'personas', 'design', 'synthesis'))
                    and cons in {'not_applicable', 'pending'}
                ):
                    items.append({
                        'code': 'UNCONSOLIDATED_ARCHIVED_CHANGE',
                        'record_id': cid,
                        'path': record['path'],
                        'scopes': rec_scopes,
                        'detail': f'Consolidation is {cons} with completed upstream phases',
                    })
            if 'arch_unconsolidated' in sig:
                arch = sig['arch_unconsolidated']
                items.append({
                    'code': 'UNCONSOLIDATED_ARCHITECTURE_ATTACHMENT',
                    'record_id': cid,
                    'path': arch['path'],
                    'scopes': rec_scopes,
                    'detail': f"Architecture attachment status is {arch['actual']}",
                })
            if 'test_completed' in sig and record['scopes']:
                if not has_global_testing and not (set(record['scopes']) & testing_scopes):
                    items.append({
                        'code': 'MISSING_TEST_CATALOG_PROMOTION',
                        'record_id': cid,
                        'path': sig['test_completed'],
                        'scopes': rec_scopes,
                        'detail': f"Completed TEST-PLAN not promoted to 03-product/testing/ for scopes: {', '.join(rec_scopes)}",
                    })
        if 'proto_mismatch' in sig:
            pm = sig['proto_mismatch']
            items.append({
                'code': 'PROTOTYPE_REVIEW_STATUS_MISMATCH',
                'record_id': cid,
                'path': pm['path'],
                'scopes': rec_scopes,
                'detail': f"Prototype review_status is {pm['actual']}, expected {pm['expected']}",
            })
    return items


def _active_change_items(records, *, scope_set=None, change_id=None):
    items = []
    for record in sorted(records.values(), key=lambda r: r['id']):
        if record['type'] != 'change' or record.get('archived'):
            continue
        cid = record['id']
        if change_id and cid != change_id:
            continue
        if scope_set and not _matches_scopes(record, scope_set):
            continue
        rec_scopes = sorted(record.get('scopes', ()))
        sig = record.get('_pending') or {}
        if 'blocker' in sig:
            items.append({
                'kind': 'blocker',
                'record_id': cid,
                'path': record['path'],
                'fingerprint': record['fingerprint'],
                'scopes': rec_scopes,
                'detail': sig['blocker'],
            })
        for row in sig.get('interviews', ()):
            items.append({
                'kind': 'interview',
                'record_id': cid,
                'path': record['path'],
                'fingerprint': record['fingerprint'],
                'scopes': rec_scopes,
                'item_id': row['item_id'],
                'status': row['status'],
                'detail': row['detail'],
            })
        for gap in sig.get('downstream_phase_gaps', ()):
            items.append({
                'kind': 'downstream_phase_gap',
                'record_id': cid,
                'path': record['path'],
                'fingerprint': record['fingerprint'],
                'scopes': rec_scopes,
                'item_id': gap['slice'],
                'detail': f"Downstream phase summary for {gap['slice']} records {gap['max_phase']} without prior phases: {', '.join(gap['missing'])}",
            })
        for pid in sig.get('unlinked_projects', ()):
            items.append({
                'kind': 'unlinked_project',
                'record_id': cid,
                'path': record['path'],
                'fingerprint': record['fingerprint'],
                'scopes': rec_scopes,
                'item_id': pid,
                'detail': f'Delivery progress references {pid} missing from change.projects',
            })
        up = record.get('upstream')
        if up:
            for pbi in up.get('deferred_pbis', ()):
                items.append({
                    'kind': 'deferred_pbi',
                    'record_id': cid,
                    'path': record['path'],
                    'fingerprint': record['fingerprint'],
                    'scopes': rec_scopes,
                    'item_id': pbi,
                    'detail': f'Deferred PBI {pbi} requires split or exclusion',
                })
            for phase, status in sorted(up.get('phases', {}).items()):
                if status in BLOCKED_PHASE_STATUSES:
                    items.append({
                        'kind': 'phase',
                        'record_id': cid,
                        'path': record['path'],
                        'fingerprint': record['fingerprint'],
                        'scopes': rec_scopes,
                        'item_id': phase,
                        'status': status,
                        'detail': f'Upstream phase {phase} is {status}',
                    })
    items.sort(key=lambda i: (i['record_id'], i['kind'], i.get('item_id') or '', i['detail']))
    return items


def _domain_gap_items(records, *, scope_set=None, change_id=None):
    direct_targets = None
    if change_id:
        direct_targets = {
            e['target']
            for e in records[change_id].get('edges', ())
            if e['target'] in records and records[e['target']]['type'] != 'change'
        }
    items = []
    for record in sorted(records.values(), key=lambda r: r['id']):
        if not record['path'].startswith(KNOWLEDGE_PREFIXES):
            continue
        if not operational(record):
            continue
        rid = record['id']
        if direct_targets is not None:
            if rid not in direct_targets:
                continue
        elif scope_set and not _matches_scopes(record, scope_set):
            continue
        rec_scopes = sorted(record.get('scopes', ()))
        sig = record.get('_pending') or {}
        for question in sig.get('open_questions', ()):
            items.append({
                'kind': 'open_question',
                'record_id': rid,
                'path': record['path'],
                'fingerprint': record['fingerprint'],
                'scopes': rec_scopes,
                'detail': question,
            })
        for claim in record.get('knowledge', {}).get('claims', ()):
            if claim['status'] in OPEN_CLAIM_STATUSES:
                items.append({
                    'kind': 'claim_gap',
                    'record_id': rid,
                    'path': record['path'],
                    'fingerprint': record['fingerprint'],
                    'scopes': rec_scopes,
                    'item_id': claim['id'],
                    'status': claim['status'],
                    'detail': claim.get('gap') or claim['statement'],
                })
    items.sort(key=lambda i: (i['record_id'], i['kind'], i.get('item_id') or '', i['detail']))
    return items


def pending_counts_from_records(records, *, scopes=(), change_id=None):
    """Return compact pending counts derived purely from compiled records."""
    scope_set = set(scopes) if scopes else None
    hygiene = _hygiene_from_records(records, scope_set=scope_set, change_id=change_id)
    active = _active_change_items(records, scope_set=scope_set, change_id=change_id)
    gaps = _domain_gap_items(records, scope_set=scope_set, change_id=change_id)
    return {
        'hygiene': len(hygiene),
        'active_changes': len(active),
        'domain_gaps': len(gaps),
    }


def _format_hygiene_finding(finding, records):
    code = finding['code']
    if code == 'UNREGISTERED_LOCAL_PROJECT':
        pid = finding['project']
        return {
            'code': code,
            'record_id': pid,
            'path': '.local-memory.toml',
            'scopes': [],
            'detail': f'Local project mapping {pid} has no canonical project record',
        }
    cid = finding['change']
    record = records[cid]
    rec_scopes = sorted(record.get('scopes', ()))
    fp = record['fingerprint']
    if code == 'UNCONSOLIDATED_ARCHIVED_CHANGE':
        return {
            'code': code,
            'record_id': cid,
            'path': record['path'],
            'fingerprint': fp,
            'scopes': rec_scopes,
            'detail': f"Consolidation is {finding['consolidation']} with completed upstream phases",
        }
    if code == 'UNCONSOLIDATED_ARCHITECTURE_ATTACHMENT':
        return {
            'code': code,
            'record_id': cid,
            'path': finding['path'],
            'fingerprint': fp,
            'scopes': rec_scopes,
            'detail': f"Architecture attachment status is {finding['actual']}",
        }
    if code == 'MISSING_TEST_CATALOG_PROMOTION':
        return {
            'code': code,
            'record_id': cid,
            'path': finding['path'],
            'fingerprint': fp,
            'scopes': rec_scopes,
            'detail': f"Completed TEST-PLAN not promoted to 03-product/testing/ for scopes: {', '.join(finding['scopes'])}",
        }
    if code == 'PROTOTYPE_REVIEW_STATUS_MISMATCH':
        return {
            'code': code,
            'record_id': cid,
            'path': finding['path'],
            'fingerprint': fp,
            'scopes': rec_scopes,
            'detail': f"Prototype review_status is {finding['actual']}, expected {finding['expected']}",
        }
    return {
        'code': code,
        'record_id': cid,
        'path': finding.get('path', record['path']),
        'fingerprint': fp,
        'scopes': rec_scopes,
        'detail': code,
    }


def collect_pending(root, records=None, *, scopes=(), change_id=None):
    """Collect all active pending items across hygiene, active changes, and domain gaps."""
    from graph_coverage import collect_hygiene_findings
    from memory_graph import compile_domain

    root = Path(root).resolve()
    if records is None:
        records, expected = compile_domain(root)
        available_scopes = [r['id'] for r in expected['.graph.json']['scopes']]
    else:
        available_scopes = sorted({s for r in records.values() for s in r.get('scopes', ())})

    selected_scopes = sorted(set(scopes))
    for s in selected_scopes:
        require(slug(s), f'Invalid scope slug: {s}')
        require(s in available_scopes, f"Unknown scope: {s}; available scopes: {', '.join(available_scopes) or 'none'}")

    if change_id is not None:
        require(identifier(change_id), f'Invalid change ID: {change_id} (expected qualified ID like change:<slug>)')
        require(change_id in records and records[change_id]['type'] == 'change', f'Unknown change record: {change_id}')

    scope_set = set(selected_scopes) if selected_scopes else None
    raw_hygiene = collect_hygiene_findings(root, records)
    change_projects = set(records[change_id].get('projects', ())) if change_id else set()
    hygiene = []
    for finding in raw_hygiene:
        if finding['code'] == 'UNREGISTERED_LOCAL_PROJECT':
            if change_id:
                if finding['project'] not in change_projects:
                    continue
            elif scope_set:
                continue
        else:
            cid = finding['change']
            if change_id and cid != change_id:
                continue
            if scope_set and not _matches_scopes(records[cid], scope_set):
                continue
        hygiene.append(_format_hygiene_finding(finding, records))
    hygiene.sort(key=lambda i: (i['record_id'], i['code'], i['detail']))

    active = _active_change_items(records, scope_set=scope_set, change_id=change_id)
    gaps = _domain_gap_items(records, scope_set=scope_set, change_id=change_id)

    return {
        'mode': 'pending',
        'scopes': selected_scopes,
        'change': change_id,
        'counts': {
            'hygiene': len(hygiene),
            'active_changes': len(active),
            'domain_gaps': len(gaps),
            'total': len(hygiene) + len(active) + len(gaps),
        },
        'hygiene': hygiene,
        'active_changes': active,
        'domain_gaps': gaps,
    }
