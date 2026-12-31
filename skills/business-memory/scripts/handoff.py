"""Read-only handoff checks against the selected local artifact revision."""
import argparse
import json
from pathlib import Path
import re
import sys

from memory_graph import change_plan, _validate_artifact_locator, markdown_structure, read_record, require, safe, slug
import initiative_memory as im
import workspace_temp as temp

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'pbb-design/scripts'))
from pbb_package import check_entry, links


def attachment(root, path):
    resolved = (root / path).resolve()
    require(resolved.is_relative_to(root) and resolved.is_file() and resolved.stat().st_size,
            f'Missing or unsafe attachment: {path}')
    return resolved


def verify_prototype(root, upstream, sections, entry=None, text=None):
    path = upstream.get('prototype_detail', {}).get('path')
    if not path:
        return
    readme = attachment(root, path)
    attachment(root, Path(path).with_name('index.html'))
    if entry and entry.is_relative_to(root):
        prototype_root = root / '03-product/design/prototypes'
        references = [target for target in links(root, entry, text)
                      if target.is_relative_to(prototype_root)]
        if references:
            require(readme in references, f'PBB links omit the active prototype: {path}')
        list(links(root, readme))
    for name in ('TRACEABILITY', 'EVIDENCE'):
        for line in sections.get(name, []):
            for ref in re.findall(r'03-product/design/prototypes/[^\s`#)]+?/README\.md', line):
                require(ref == path or 'Prototype:' not in line,
                        f'{name}: active Prototype must reference {path}')
                attachment(root, ref)


def verify_interview(sections):
    next_action = ' '.join(sections.get('NEXT ACTION', [])).strip()
    for row in sections.get('INTERVIEW', []):
        cells = [value.strip() for value in row.strip().strip('|').split('|', 3)]
        if len(cells) == 4 and cells[2] == 'answered' and re.fullmatch(r'Q\d+', cells[0]):
            require(not re.match(rf'^{cells[0]}\b', next_action),
                    f'NEXT ACTION still requests answered question {cells[0]}')


def verify_selection(upstream, records):
    items = {f"pbb:{upstream['pbb_id']}:{key}": fields['Refinement state']
             for key, fields in records.items() if key.startswith('PBI')}
    selected = upstream.get('selected_pbis')
    if selected == 'all':
        selected = sorted(items)
    require(selected, 'Missing Selected PBIs')
    deferred = set(upstream.get('deferred_pbis', []))
    missing = sorted(deferred.difference(items))
    require(not missing, 'Deferred PBIs missing from active PBB: ' + ', '.join(missing))
    invalid = [key for key in selected if key in deferred or items.get(key) != 'ready_for_refinement']
    require(not invalid, 'Missing, deferred or unready PBIs: ' + ', '.join(invalid))
    return selected


def assess(root, record, selected):
    up = record['upstream']
    plan = change_plan(root, record['id'])
    reconciliation = plan['reconciliation']
    blockers = []
    target = up.get('handoff_target')
    if target in ('direct-development', 'scope-refinement'):
        blockers.append(f'Legacy handoff target {target} is not allowed for new handoffs; route technical work to run-downstream')
    elif target != 'run-downstream':
        blockers.append('No active handoff target')
    if target in ('run-downstream', 'none', None) and not selected:
        blockers.append('No selected PBIs')
    if up.get('handoff_authorization', 'none') in ('none', 'pending'):
        blockers.append('Missing handoff authorization')
    if up.get('prototype_detail', {}).get('review_status') in ('pending_review', 'changes_requested'):
        blockers.append('Prototype pending review')
    if up.get('consolidation') in {'conflict_blocked', 'failed'}:
        blockers.append('Resolve consolidation conflict or failure')
    if reconciliation.get('needs_reconciliation') or reconciliation.get('handoff_stale') or plan['domain_claim_conflicts']:
        blockers.append('Reconcile baseline and conflicts')
    if record.get('blocked') or record.get('archived') or set(up['phases'].values()) & {'blocked', 'stale'}:
        blockers.append('Blocked, stale or archived change')
    local_only_accepted = bool(re.search(r'\blocal_only\b', up.get('handoff_authorization', ''), re.I))
    local_exception_eligible = (
        not blockers
        and up.get('artifact_availability') == 'local_only'
        and up['phases']['handoff'] == 'awaiting_review'
        and local_only_accepted
    )
    if up['phases']['handoff'] != 'completed':
        blockers.append('Incomplete handoff. Verify any local exception separately.')
    return dict(status='COMPLETED', structural_validation='PASSED', selected_pbis=selected,
                handoff_eligible=not blockers, local_exception_eligible=local_exception_eligible,
                baseline_fingerprint=plan.get('baseline_fingerprint'),
                development_authorized=False, blockers=blockers, requires_decision_verification=True)


def write_checklist(root, change_id, report):
    name = change_id.removeprefix('change:')
    require(slug(name) and change_id == 'change:' + name, 'Expected change:<slug>')
    target = safe(root, f'.temp/audit/{name}.md')
    if not report['auto_gaps'] and not report['human_gaps']:
        if target.exists():
            target.unlink()
        for folder in (target.parent, target.parent.parent):
            if folder.exists() and not any(folder.iterdir()):
                folder.rmdir()
        return None
    temp.protect(root)
    target.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        f"# Repair Checklist — {change_id}",
        '',
        f"- Checkpoint revision: {report['checkpoint_revision']}",
        f"- Semantic revision: {report['semantic_revision'] if report['semantic_revision'] is not None else 'none'}",
        f"- Baseline fingerprint: {report['baseline_fingerprint'] or 'none'}",
        f"- Ready for handoff proposal: {str(report['ready_for_handoff_proposal']).lower()}",
        '',
        '## Auto (resolve in one pass)',
        *([f"- [ ] [auto] {g['code']}: {g['detail']} — {g['action']}" for g in report['auto_gaps']] or ['None.']),
        '',
        '## Human (ask participant)',
        *([f"- [ ] [human] {g['code']}: {g['detail']} — {g['action']}" for g in report['human_gaps']] or ['None.']),
        '',
    ]
    target.write_text('\n'.join(lines), encoding='utf8')
    return str(target)


def has_interview_business_decisions(sections):
    for row in sections.get('INTERVIEW', []):
        cells = [value.strip() for value in row.strip().strip('|').split('|')]
        if len(cells) >= 6 and cells[2] == 'answered' and re.fullmatch(r'Q\d+', cells[0]):
            source = cells[5]
            if source and source != '-' and not re.search(r'\b(?:accept|waive|authorize)[-_]', source, re.I):
                return True
    return False


NO_PBB_ABSENCE_CLAUSE = re.compile(
    r'(?:no\s+pbb(?:\s+(?:exists?(?:\s+yet)?|available|linked|created|authored|materialized'
    r'|published|found|present|is\s+(?:available|linked|created|authored'
    r'|materialized|published|found|present)))?'
    r'|without\s+a\s+pbb'
    r'|pbb\s+(?:is\s+)?(?:not\s+yet\s+(?:created|authored|materialized)'
    r'|not\s+(?:created|authored|materialized)|pending\s+(?:creation|authoring)|missing|absent|none))',
    re.I,
)
QUALIFIED_ID = re.compile(r'\b[a-z][a-z0-9-]*:[A-Za-z0-9_-]+(?::[A-Za-z0-9_-]+)*\b')
DEPENDENCY_CLAUSE = re.compile(
    r'\b(?:dependenc(?:y|ies)|depends\s+on|prerequisite|pre-requisite|requires|blocked\s+by)\b',
    re.I,
)
UPSTREAM_PHASE_PAIRS = (
    ('01', 'discovery'),
    ('02', 'vision'),
    ('03', 'personas'),
    ('04', 'design'),
    ('05', 'assessment'),
    ('06', 'sequencing'),
    ('07', 'prototyping'),
    ('08', 'synthesis'),
)
MILESTONE_PHASES = dict(UPSTREAM_PHASE_PAIRS)
_PHASE_PAIR_ALT = '|'.join(
    rf'(?P<p{code}>{code})(?:\s*[-—:]\s*|\s+){name}\b'
    for code, name in UPSTREAM_PHASE_PAIRS
)
STALE_NEXT_ACTION_PHASE = re.compile(
    r'(?i)(?:^|\b(?:complete|finish|run|execute|publish|review|start|proceed\s+to|advance\s+to)\s+)'
    rf'(?:phase\s+)?(?:M(?P<m>0[1-8])\b|{_PHASE_PAIR_ALT})'
)


def _mask_qualified_ids(text):
    return QUALIFIED_ID.sub(lambda m: ' ' * len(m.group(0)), text)


def _claims_pbb_absent(text):
    for raw_clause in re.split(r'[.;\n]+', text):
        clause = re.sub(r'[`*_]', '', raw_clause)
        clause = re.sub(r'^\s*(?:[-+]\s+|\d+[.)]\s+)', '', clause)
        clause = ' '.join(clause.split())
        if NO_PBB_ABSENCE_CLAUSE.fullmatch(clause):
            return True
    return False


def _split_traceability_clauses(line):
    clauses = []
    for part in line.split(';'):
        masked = _mask_qualified_ids(part)
        pos = 0
        for match in DEPENDENCY_CLAUSE.finditer(masked):
            if match.start() > pos:
                clauses.append(part[pos:match.start()])
            pos = match.start()
        clauses.append(part[pos:])
    return [c for c in clauses if c.strip()]


def _delivery_project_ids(sections):
    projects = []
    for line in sections.get('DELIVERY PROGRESS', ()):
        stripped = line.strip()
        if not (stripped.startswith('|') and stripped.endswith('|')):
            continue
        cells = [c.strip() for c in stripped.strip('|').split('|')]
        if len(cells) < 2:
            continue
        for pid in re.findall(r'\bproject:[a-z0-9][a-z0-9-]*\b', cells[1]):
            if pid not in projects:
                projects.append(pid)
    return projects


def audit(root, change, *, artifact_root=None, persist_checklist=False):
    root = Path(root).resolve()
    path = attachment(root, change)
    content = path.read_text(encoding='utf8')
    record = read_record(root, path, content=content)
    require(record and record.get('upstream'), 'Expected a change with an upstream checkpoint')
    up = record['upstream']
    phases = up['phases']
    _, sections = markdown_structure(content)
    auto_gaps, human_gaps = [], []

    def add(bucket, code, detail, action):
        bucket.append({'code': code, 'detail': detail, 'action': action})

    active_business_decisions = False
    if record.get('initiative_head'):
        try:
            rows = im.history(root, record['id'], record['initiative_head'],
                              up['checkpoint_revision'], record.get('initiative_revision'))
        except (ValueError, OSError) as err:
            add(auto_gaps, 'damaged_initiative_history', str(err),
                'Repair initiative partition or pointer before handoff.')
        else:
            active, partial_decisions = {}, set()
            for row in rows:
                if row['delta']['status'] == 'COMPLETED':
                    for entity in row['delta']['changes']:
                        active[entity['kind'], entity['id']] = entity
                else:
                    for entity in row['delta']['changes']:
                        if entity['kind'] == 'decision' and entity['authority'] in im.ACCEPTED_DECISION_AUTHORITIES:
                            partial_decisions.add(entity['id'])
            completed_decisions = {eid for kind, eid in active if kind == 'decision'}
            active_business_decisions = any(
                kind == 'decision' and 'accepted_phase' not in entity.get('content', {})
                for (kind, _), entity in active.items()
            )
            unpromoted = sorted(partial_decisions - completed_decisions)
            if unpromoted:
                add(auto_gaps, 'unpromoted_partial_decisions', ', '.join(unpromoted),
                    'Promote all partial human decisions into a COMPLETED semantic delta.')
            has_pbb = up.get('pbb_id', 'none') != 'none' and up.get('artifact', 'none') != 'none'
            if (phases.get('design') == 'completed' or phases.get('synthesis') == 'completed') and not has_pbb:
                if not {'functionality', 'pbi'}.issubset({kind for kind, _ in active}):
                    add(auto_gaps, 'missing_design_records',
                        'Missing active functionality and pbi records for completed Design/Synthesis.',
                        'Publish functionality and pbi semantic records in a COMPLETED delta.')

    try:
        verify_interview(sections)
    except ValueError as err:
        add(auto_gaps, 'stale_next_action', str(err),
            'Update NEXT ACTION so it no longer requests an already answered question.')

    entry = text = None
    raw_selected = up.get('selected_pbis')
    selected = ['all'] if raw_selected == 'all' else list(raw_selected or [])
    needs_pbb = (
        up.get('pbb_id', 'none') != 'none'
        or up.get('handoff_target') == 'run-downstream'
        or bool(selected)
        or phases.get('design') == 'completed'
        or phases.get('synthesis') == 'completed'
    )
    if needs_pbb:
        if up.get('pbb_id', 'none') == 'none' or up.get('artifact', 'none') == 'none':
            add(auto_gaps, 'missing_pbb_package', 'No active PBB package linked to this change.',
                'Materialize and publish PBB.md (PBB-Contract: 2) via pbb-design and business_design.py.')
        else:
            try:
                locator = _validate_artifact_locator(up['artifact'], up['artifact_availability'] == 'shared')
                entry = attachment((Path(artifact_root) if artifact_root else root).resolve(), locator)
                text = entry.read_text(encoding='utf8')
                records = check_entry(text, False)
            except (ValueError, OSError) as err:
                add(auto_gaps, 'invalid_pbb_package', str(err),
                    'Repair PBB.md or artifact locator and republish.')
            else:
                items = {f"pbb:{up['pbb_id']}:{key}": fields['Refinement state']
                         for key, fields in records.items() if key.startswith('PBI')}
                raw_selected = up.get('selected_pbis')
                selected = sorted(items) if raw_selected == 'all' else list(raw_selected or [])
                if not selected:
                    add(auto_gaps, 'missing_selected_pbis', 'Missing Selected PBIs.',
                        'Set Selected PBIs (all or explicit pbb:<id>:PBIxx list) in UPSTREAM CHECKPOINT.')
                deferred = set(up.get('deferred_pbis', []))
                missing_deferred = sorted(deferred.difference(items))
                if missing_deferred:
                    add(auto_gaps, 'deferred_pbis_missing', ', '.join(missing_deferred),
                        'Remove stale IDs from Deferred PBIs or restore them in PBB.md.')
                invalid_selected = [k for k in selected if k not in items or k in deferred]
                if invalid_selected:
                    add(auto_gaps, 'invalid_selected_pbis', ', '.join(invalid_selected),
                        'Align Selected PBIs with active non-deferred PBIs in PBB.md.')
                unready = [k for k in selected if k in items and k not in deferred and items[k] != 'ready_for_refinement']
                if unready:
                    add(human_gaps, 'unready_selected_pbis', ', '.join(unready),
                        'Verify whether missing details are business rules (ask or defer) or downstream technical scope (set ready_for_refinement).')
                has_q_records = any(key.startswith('Q') for key in records)
                all_empty_refs = bool(items) and all(
                    records[key].get('Decision refs', '[]') == '[]'
                    for key in records if key.startswith('PBI')
                )
                if (active_business_decisions or has_interview_business_decisions(sections)) and all_empty_refs and not has_q_records:
                    add(auto_gaps, 'missing_decision_traceability',
                        'Confirmed business decisions exist in the change, but PBB.md has no Qxx records or PBI Decision refs.',
                        'Map confirmed interview decisions into PBB.md 9. Open Questions and PBI Decision refs (e.g., via pbb_package.py scaffold) and republish.')
                if selected:
                    pbb_id = up['pbb_id']
                    active_pbi_re = re.compile(rf'\bpbb:{re.escape(pbb_id)}:PBI\d+\b')
                    trace_lines = sections.get('TRACEABILITY', ())
                    trace_text = '\n'.join(trace_lines)
                    selected_mentioned = set()
                    for line in trace_lines:
                        for clause in _split_traceability_clauses(line):
                            if DEPENDENCY_CLAUSE.search(_mask_qualified_ids(clause)):
                                continue
                            selected_mentioned.update(active_pbi_re.findall(clause))
                    has_no_pbb_claim = _claims_pbb_absent(trace_text)
                    check_missing = raw_selected != 'all' or bool(selected_mentioned) or has_no_pbb_claim
                    missing_in_trace = sorted(set(selected) - selected_mentioned) if check_missing else []
                    stale_in_trace = sorted(selected_mentioned - set(selected) - deferred)
                    if missing_in_trace or stale_in_trace or has_no_pbb_claim:
                        parts = []
                        if has_no_pbb_claim:
                            parts.append('claims PBB is absent')
                        if missing_in_trace:
                            parts.append('missing: ' + ', '.join(missing_in_trace))
                        if stale_in_trace:
                            parts.append('stale: ' + ', '.join(stale_in_trace))
                        add(auto_gaps, 'traceability_pbi_mismatch',
                            f"TRACEABILITY PBIs disagree with UPSTREAM CHECKPOINT Selected PBIs ({'; '.join(parts)}).",
                            'Reconcile TRACEABILITY to match UPSTREAM CHECKPOINT Selected PBIs.')

    if up.get('pbb_id', 'none') != 'none' and up.get('artifact', 'none') != 'none':
        current_state_text = '\n'.join(sections.get('CURRENT STATE', ()))
        if _claims_pbb_absent(current_state_text):
            add(auto_gaps, 'stale_current_state',
                f"CURRENT STATE claims no PBB exists while active PBB {up['pbb_id']} is linked.",
                'Update CURRENT STATE to reflect the linked PBB and latest verified milestone.')

    next_action_text = '\n'.join(sections.get('NEXT ACTION', ())).strip()
    stale_phase_found = False
    for clause in re.split(r'[.;\n]+', next_action_text):
        if not clause.strip():
            continue
        for match in STALE_NEXT_ACTION_PHASE.finditer(clause):
            code = next((v for v in match.groupdict().values() if v), None)
            phase_name = MILESTONE_PHASES.get(code)
            if phase_name and phases.get(phase_name) == 'completed':
                add(auto_gaps, 'stale_next_action',
                    f"NEXT ACTION still targets completed phase {phase_name} (M{code}).",
                    'Update NEXT ACTION to match the current active phase or handoff state.')
                stale_phase_found = True
                break
        if stale_phase_found:
            break

    linked_projects = set(record.get('projects', ()))
    unlinked_projects = sorted(set(_delivery_project_ids(sections)) - linked_projects)
    if unlinked_projects:
        add(auto_gaps, 'unlinked_delivery_project',
            'DELIVERY PROGRESS cites project(s) missing from change.projects: ' + ', '.join(unlinked_projects),
            'Add referenced project IDs to the change memory block projects list and register them if needed.')

    try:
        verify_prototype(root, up, sections, entry, text)
    except (ValueError, OSError) as err:
        add(auto_gaps, 'invalid_prototype', str(err),
            'Repair prototype files, README backlinks, or checkpoint locator.')
    if up.get('prototype_detail', {}).get('review_status') in ('pending_review', 'changes_requested'):
        add(human_gaps, 'prototype_pending_review', 'Prototype review is still pending or requested changes.',
            'Complete participant prototype review before handoff.')

    plan = change_plan(root, record['id'])
    reconciliation = plan['reconciliation']
    bfp = plan.get('baseline_fingerprint')
    if reconciliation.get('needs_reconciliation') or reconciliation.get('handoff_stale'):
        add(auto_gaps, 'baseline_unreconciled', 'Baseline revision is unreconciled or stale.',
            f'Reconcile baseline and record Last reconciled revision: {bfp} (plus Sync: local_only in local-only workspaces).')
    if plan['domain_claim_conflicts']:
        add(human_gaps, 'domain_claim_conflicts', f"{len(plan['domain_claim_conflicts'])} domain claim conflict(s).",
            'Resolve domain claim conflicts with participant before handoff.')
    if up.get('consolidation') in {'conflict_blocked', 'failed'}:
        add(human_gaps, 'consolidation_blocked', f"Consolidation is {up.get('consolidation')}.",
            'Resolve consolidation conflict or failure before handoff.')
    if (
        any(phases.get(phase) == 'completed' for phase in ('vision', 'personas', 'design', 'synthesis'))
        and up.get('consolidation') in {'not_applicable', 'pending'}
    ):
        add(
            auto_gaps,
            'upstream_consolidation_pending',
            f"Completed upstream phases exist, but Consolidation is {up.get('consolidation')}.",
            'Consolidate approved upstream knowledge (strategy/vision, capabilities/rules, processes, briefs, roadmap) '
            'into 01-03 via business-memory consolidate, set Consolidation to partial or consolidated, '
            'and then run reconcile-baseline.',
        )
    if record.get('blocked') or record.get('archived') or set(phases.values()) & {'blocked', 'stale'}:
        add(human_gaps, 'blocked_or_stale_phase', 'Change is blocked, archived, or has blocked/stale phases.',
            'Resolve active blockers or re-validate stale phases before handoff.')

    target = up.get('handoff_target')
    auth = up.get('handoff_authorization', 'none')
    if target in ('direct-development', 'scope-refinement'):
        add(human_gaps, 'legacy_handoff_target', f'Legacy handoff target {target} is not allowed.',
            'Present Phase 09 options A (run-downstream) / B (pause) and rebind target.')
    elif target != 'run-downstream':
        add(human_gaps, 'missing_handoff_target', 'No active run-downstream handoff target recorded.',
            'Present Phase 09 options A (run-downstream) / B (pause).')
    if auth in ('none', 'pending'):
        add(human_gaps, 'missing_handoff_authorization', 'Missing explicit human handoff authorization.',
            'Request explicit human authorization (including local_only acceptance when local workspace).')
    local_only_accepted = bool(re.search(r'\blocal_only\b', auth, re.I))
    if target == 'run-downstream' and auth not in ('none', 'pending'):
        if up.get('artifact_availability') == 'local_only' and not local_only_accepted:
            add(human_gaps, 'missing_local_only_authorization',
                'Local-only PBB requires explicit local_only acceptance in Handoff authorization.',
                'Obtain explicit participant acceptance of local_only workspace handoff.')
        elif phases['handoff'] != 'completed' and not (
            up.get('artifact_availability') == 'local_only' and phases['handoff'] == 'awaiting_review' and local_only_accepted
        ):
            add(auto_gaps, 'handoff_not_closed', f"Handoff phase is {phases['handoff']}.",
                'Set Handoff to completed (shared) or awaiting_review with M09 (partial) and Sync: local_only.')

    handoff_eligible = not auto_gaps and not human_gaps and phases['handoff'] == 'completed'
    local_exception_eligible = (
        not auto_gaps and not human_gaps
        and up.get('artifact_availability') == 'local_only'
        and phases['handoff'] == 'awaiting_review'
        and local_only_accepted
    )
    proposal_only = {'missing_handoff_target', 'missing_handoff_authorization', 'missing_local_only_authorization'}
    ready_for_handoff_proposal = not auto_gaps and not [g for g in human_gaps if g['code'] not in proposal_only]
    checklist = (
        [f"- [ ] [auto] {g['code']}: {g['detail']} — {g['action']}" for g in auto_gaps]
        + [f"- [ ] [human] {g['code']}: {g['detail']} — {g['action']}" for g in human_gaps]
    )
    report = dict(
        status='COMPLETED',
        change_id=record['id'],
        checkpoint_revision=up['checkpoint_revision'],
        semantic_revision=record.get('initiative_revision'),
        baseline_fingerprint=bfp,
        selected_pbis=selected,
        ready_for_handoff_proposal=ready_for_handoff_proposal,
        handoff_eligible=handoff_eligible,
        local_exception_eligible=local_exception_eligible,
        auto_gaps=auto_gaps,
        human_gaps=human_gaps,
        checklist=checklist,
        checklist_path=None,
    )
    if persist_checklist:
        report['checklist_path'] = write_checklist(root, record['id'], report)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('change', type=Path)
    parser.add_argument('--artifact-root', type=Path)
    parser.add_argument('--audit', action='store_true')
    parser.add_argument('--write-checklist', action='store_true')
    args = parser.parse_args()
    try:
        if args.write_checklist:
            require(args.audit, '--write-checklist requires --audit')
        if args.audit:
            print(json.dumps(audit(args.root, args.change, artifact_root=args.artifact_root,
                                   persist_checklist=args.write_checklist)))
            return 0
        root = args.root.resolve()
        path = attachment(root, args.change)
        content = path.read_text(encoding='utf8')
        record = read_record(root, path, content=content)
        require(record and record.get('upstream'), 'Expected a change with an upstream checkpoint')
        upstream = record['upstream']
        _, sections = markdown_structure(content)
        verify_interview(sections)
        entry = text = None
        raw_selected = upstream.get('selected_pbis')
        selected = ['all'] if raw_selected == 'all' else list(raw_selected or [])
        if upstream.get('handoff_target') == 'run-downstream':
            locator = _validate_artifact_locator(upstream['artifact'], upstream['artifact_availability'] == 'shared')
            entry = attachment((args.artifact_root or root).resolve(), locator)
            text = entry.read_text(encoding='utf8')
        verify_prototype(root, upstream, sections, entry, text)
        if entry:
            selected = verify_selection(upstream, check_entry(text, False))
        print(json.dumps(assess(root, record, selected)))
        return 0
    except (ValueError, OSError, KeyError, RuntimeError) as error:
        print(json.dumps(dict(status='BLOCKED', structural_validation='FAILED', reason=str(error),
                              handoff_eligible=False, local_exception_eligible=False,
                              development_authorized=False, selected_pbis=[], blockers=[str(error)])))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
