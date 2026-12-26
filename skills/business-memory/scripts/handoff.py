"""Read-only handoff checks against the selected local artifact revision."""
import argparse
import json
from pathlib import Path
import re
import sys

from memory_graph import change_plan, _validate_artifact_locator, markdown_structure, read_record, require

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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('change', type=Path)
    parser.add_argument('--artifact-root', type=Path)
    args = parser.parse_args()
    try:
        root = args.root.resolve()
        path = attachment(root, args.change)
        content = path.read_text(encoding='utf8')
        record = read_record(root, path, content=content)
        require(record and record.get('upstream'), 'Expected a change with an upstream checkpoint')
        upstream = record['upstream']
        _, sections = markdown_structure(content)
        verify_interview(sections)
        entry = text = None
        selected = []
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
