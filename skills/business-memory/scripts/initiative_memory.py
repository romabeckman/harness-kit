"""Publish immutable phase deltas through one change checkpoint."""
import argparse
import hashlib
import json
from pathlib import Path
import re

import memory_graph as graph
import workspace_temp as temp
from memory_graph import require, safe, text


POINTER = re.compile(r'^<!-- initiative: ([a-f0-9]{64}) -->(?: <!-- semantic-rev: ([1-9]\d*) -->)?$', re.M)
HUMAN_AUTHORITIES = ('user', 'human', 'human-validated decision')
DELEGATED_HUMAN_AUTHORITIES = ('delegated-human',)
ACCEPTED_DECISION_AUTHORITIES = HUMAN_AUTHORITIES + DELEGATED_HUMAN_AUTHORITIES

REQUIRED_CONTENT = {
    'decision': 'answer',
    'product': 'name intent scope boundaries as_is to_be constraints depth',
    'problem': 'difficulty cause impact basis',
    'expectation': 'outcome metrics basis',
    'vision': 'statement boundaries tradeoffs objectives signals conflicts',
    'persona': 'role responsibilities authority current_activity difficulty desired_activity',
    'flow': 'trigger steps branches handoffs outcome',
    'functionality': 'action benefits basis',
    'pbi': 'description outcome benefit journey_step dependencies acceptance readiness origin next_action',
    'assessment': 'value ux_impact ux_clarity effort confidence basis dependencies risks actions',
    'priority': 'rank status reason',
    'sequence': 'waves selected deferred dependencies blockers',
    'prototype': 'goal scope disposition reason findings',
    'review': 'scope coverage findings decisions impact',
}


def validate_content(row, phase):
    content, kind = row['content'], row['kind']
    require(content, f"Empty initiative content: {row['id']}")
    if content.get('retired') is True:
        return
    fields = REQUIRED_CONTENT.get(kind, '')
    if kind == 'review' and phase == '07':
        fields = 'goal scope findings'
    if kind == 'prototype' and content.get('disposition') == 'generated':
        fields += ' fidelity behavior implementation_fidelity review_status simulated omissions'
    for field in fields.split():
        require(field in content and (not isinstance(content[field], str) or text(content[field])),
                f"Missing initiative field: {kind}.{field}")
    if kind == 'decision':
        require(text(content['answer']), 'Expected a literal decision answer')
        if row.get('authority') in DELEGATED_HUMAN_AUTHORITIES:
            require(
                text(content.get('delegated_by')) and content.get('direct_human_review') is False,
                'Delegated decision requires delegated_by locator and direct_human_review: false',
            )


def encoded(value):
    return json.dumps(value, sort_keys=True, allow_nan=False, separators=(',', ':')).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def validate(delta, *, historical=False):
    fields = 'phase status changes evidence artifacts affected_ids gaps question next_action'
    require(isinstance(delta, dict) and set(delta) == set(fields.split()), 'Invalid phase envelope')
    require(delta['phase'] in [f'{n:02}' for n in range(1, 9)], 'Invalid phase')
    require(delta['status'] in ('COMPLETED', 'BLOCKED', 'FAILED'), 'Invalid phase status')
    for key in ('changes', 'evidence', 'artifacts', 'affected_ids', 'gaps'):
        require(isinstance(delta[key], list), f'Expected array: {key}')
    for key in ('question', 'next_action'):
        require(delta[key] is None or text(delta[key]), f'Invalid {key}')
    require(all(map(text, delta['affected_ids'] + delta['gaps'])), 'Invalid ID or gap')
    for item in delta['evidence'] + delta['artifacts']:
        require(isinstance(item, dict) and text(item.get('locator')), 'Missing locator')
    seen = set()
    for row in delta['changes']:
        require(isinstance(row, dict) and set(row) == {'id', 'kind', 'authority', 'content', 'refs'}
                and all(text(row[k]) for k in ('id', 'kind', 'authority'))
                and isinstance(row['content'], dict) and isinstance(row['refs'], list)
                and all(map(text, row['refs'])), 'Invalid semantic record')
        identity = (row['kind'], row['id'])
        require(identity not in seen, 'Duplicate semantic ID')
        seen.add(identity)
        if not historical and delta['status'] == 'COMPLETED':
            validate_content(row, delta['phase'])


def read_pointer(content):
    heads = POINTER.findall(content)
    require(content.count('<!-- initiative:') == len(heads) <= 1, 'Invalid initiative pointer')
    head, number = heads[0] if heads else (None, None)
    require(content.count('<!-- semantic-rev:') == int(bool(number)), 'Invalid initiative revision')
    return head, int(number) if number else None


def pointer(content):
    return read_pointer(content)[0]


def location(root, change, key):
    name = change.removeprefix('change:')
    require(graph.slug(name) and change == 'change:' + name, 'Expected change:<slug>')
    require(isinstance(key, str) and re.fullmatch('[a-f0-9]{64}', key), 'Invalid initiative digest')
    return safe(root, f'00-project-status/initiatives/{name}/{key}.json')


def history(root, change, head, revision, semantic_revision=None):
    rows = []
    while head is not None:
        path = location(root, change, head)
        data = graph.index_bytes(path)
        require(data and digest(data) == head, f'Missing or damaged initiative partition: {path}')
        row = json.loads(data, object_pairs_hook=graph.no_duplicate_keys)
        require(isinstance(row, dict) and set(row) == {'owner','revision','previous','delta'}
                and row['owner'] == change and type(row['revision']) is int
                and 0 < row['revision'] <= revision, 'Invalid initiative lineage')
        if not rows and semantic_revision is not None:
            require(row['revision'] == semantic_revision, 'Stale initiative pointer')
        # Preserve immutable records written before field-level validation.
        validate(row['delta'], historical=True)
        rows.append(row)
        revision = row['revision'] - 1
        head = row['previous']
    return rows[::-1]


def state(root, change):
    records, _ = graph.compile_domain(root, skip_backlogs=True)
    record = records.get(change)
    require(record and record.get('upstream'), 'Missing upstream checkpoint')
    token = digest(encoded({k: v['fingerprint'] for k,v in records.items()
                            if k == change or v['type'] != 'change'}))
    return record, token


def retrieve(root, change):
    record, token = state(root, change)
    revision = record['upstream']['checkpoint_revision']
    rows = history(root, change, record.get('initiative_head'), revision, record.get('initiative_revision'))
    active = {}
    for row in rows:
        if row['delta']['status'] == 'COMPLETED':
            for entity in row['delta']['changes']:
                active[entity['kind'], entity['id']] = entity
    return dict(status='COMPLETED', change_id=change, fingerprint=token, revision=revision,
                history=rows, records=list(active.values()))


def prepare_bootstrap(root, change, candidate):
    kind, _, name = change.partition(':')
    require(kind == 'change' and graph.slug(name), 'Expected change:<id>')
    path = safe(root, f'00-project-status/changes/{name}.md')
    prepared = graph.stamp_history('', candidate)
    draft = graph.read_record(root, path, content=prepared)
    checkpoint = draft.get('upstream') or {}
    require(draft['id'] == change and checkpoint.get('milestone') == 'M00', 'Expected initial M00')
    require(all(status == 'pending' for status in checkpoint['phases'].values()),
            'New M00 phases must be pending')
    return prepared


def check_acceptance(previous, proposed, delta=None, *, prior_rows=None, upstream=None, source='attachment'):
    for number, name in enumerate(graph.UPSTREAM_PHASES[:8], 1):
        phase = name.lower()
        if proposed.get(phase) != 'completed' or previous.get(phase) == 'completed':
            continue
        code = f'{number:02}'
        require(delta is not None, f'{name}: {source} cannot approve a phase. Use awaiting_review.')
        accepted = any(
            row['kind'] == 'decision'
            and (
                row['authority'] in HUMAN_AUTHORITIES
                or (
                    row['authority'] in DELEGATED_HUMAN_AUTHORITIES
                    and text(row['content'].get('delegated_by'))
                    and row['content'].get('direct_human_review') is False
                )
            )
            and row['content'].get('accepted_phase') == code
            and any(isinstance(item.get('affected_ids'), list) and row['id'] in item['affected_ids']
                    for item in delta['evidence'])
            for row in delta['changes']
        )
        require(delta['phase'] == code and delta['status'] == 'COMPLETED' and accepted,
                f'{name}: missing human acceptance and linked evidence. Use awaiting_review.')
        active = {}
        partial_decisions = set()
        for row in prior_rows or ():
            if row['delta']['status'] == 'COMPLETED':
                for entity in row['delta']['changes']:
                    active[entity['kind'], entity['id']] = entity
            else:
                for entity in row['delta']['changes']:
                    if entity['kind'] == 'decision' and entity['authority'] in ACCEPTED_DECISION_AUTHORITIES:
                        partial_decisions.add(entity['id'])
        for entity in delta['changes']:
            active[entity['kind'], entity['id']] = entity
        completed_decisions = {eid for kind, eid in active if kind == 'decision'}
        unpromoted = sorted(partial_decisions - completed_decisions)
        require(not unpromoted,
                f"{name}: promote partial human decisions into COMPLETED records before completing phase: {', '.join(unpromoted)}")
        up = upstream or {}
        has_pbb = up.get('pbb_id', 'none') != 'none' and up.get('artifact', 'none') != 'none'
        active_kinds = {kind for kind, _ in active}
        if phase == 'design':
            require(has_pbb or {'functionality', 'pbi'}.issubset(active_kinds),
                    'Design: persist functionality and pbi records or publish the PBB package before completing phase.')
        if phase == 'synthesis' and proposed.get('design') == 'completed':
            require(has_pbb,
                    'Synthesis: materialize and publish the PBB package before completing Synthesis.')


def preserve_active_phase(previous, proposed):
    active = previous['current_phase']
    if active != 'prototyping' and previous['phases'].get(active) in ('in_progress', 'awaiting_review'):
        require(all(proposed.get(key) == previous.get(key) for key in
                    ('current_phase', 'milestone', 'milestone_qualifier')),
                'Preserve active phase and milestone for early prototype')


def publish(root, change, candidate, delta, expect):
    validate(delta)
    for artifact in delta.get('artifacts', []):
        require('.temp/' not in str(artifact).replace(chr(92), '/'), 'Temporary artifact reference')
    with graph.publication_lock(root):
        record, token = state(root, change)
        require(not record['archived'], 'Archived change')
        path = safe(root, record['path'])
        old = path.read_bytes()
        candidate = graph.stamp_history(old.decode('utf8'), candidate)
        head = record.get('initiative_head')
        previous, previous_revision = read_pointer(candidate)
        body = POINTER.sub('', candidate).rstrip()
        draft = graph.read_record(root, path, content=body)
        require(draft['id'] == change and draft.get('upstream'), 'Invalid checkpoint owner')
        if delta['phase'] == '07':
            preserve_active_phase(record['upstream'], draft['upstream'])
        prior_rows = history(root, change, head, record['upstream']['checkpoint_revision'],
                             record.get('initiative_revision'))
        check_acceptance(record['upstream']['phases'], draft['upstream']['phases'], delta,
                         prior_rows=prior_rows, upstream=draft['upstream'])
        rev = draft['upstream']['checkpoint_revision']
        key = digest(encoded(dict(owner=change, revision=rev, previous=previous, delta=delta)))
        updated = (body + f'\n\n<!-- initiative: {key} --> <!-- semantic-rev: {rev} -->\n').encode()
        if head == key and old == updated:
            graph.publish_indexes(root)
            return retrieve(root, change)
        require(token == expect and previous == head and previous_revision == record.get('initiative_revision'),
                'Concurrent initiative change')
        require(rev == record['upstream']['checkpoint_revision'] + 1, 'Expected one checkpoint increment')
        require(len(updated.decode()) <= graph.MARKDOWN_LIMIT, 'Checkpoint too large')
        partition = location(root, change, key)
        data = encoded(dict(owner=change, revision=rev, previous=head, delta=delta))
        if not partition.exists():
            graph.atomic_write(partition, data, lambda: require(not partition.exists(), 'Partition changed'), root=root)

        def unchanged():
            require(state(root, change)[1] == token and path.read_bytes() == old, 'Concurrent edit')
            require(partition.read_bytes() == data, 'Damaged initiative partition')

        graph.atomic_write(path, updated, unchanged, root=root)
        try:
            graph.publish_indexes(root)
            return retrieve(root, change)
        except (OSError, ValueError, KeyboardInterrupt):
            graph.atomic_write(path, old, lambda: require(path.read_bytes() == updated, 'Concurrent edit'), root=root)
            graph.publish_indexes(root)
            raise


def publish_checkpoint(root, change, candidate, expect):
    """Publish a guarded checkpoint-only change update (e.g., M09 handoff) without a phase 01-08 delta."""
    with graph.publication_lock(root):
        record, token = state(root, change)
        require(not record['archived'], 'Archived change')
        path = safe(root, record['path'])
        old = path.read_bytes()
        normalized = candidate.replace('\r\n', '\n').replace('\r', '\n')
        stamped = graph.stamp_history(old.decode('utf8'), normalized)
        head = record.get('initiative_head')
        sem_rev = record.get('initiative_revision')
        cand_head, cand_rev = read_pointer(stamped)
        require(cand_head == head and cand_rev == sem_rev,
                'Preserve the initiative pointer in the change candidate')
        body = POINTER.sub('', stamped).rstrip()
        draft = graph.read_record(root, path, content=body)
        require(draft['id'] == change and draft.get('upstream'), 'Invalid checkpoint owner')
        if head and sem_rev is not None:
            updated_text = f'{body}\n\n<!-- initiative: {head} --> <!-- semantic-rev: {sem_rev} -->\n'
        elif head:
            updated_text = f'{body}\n\n<!-- initiative: {head} -->\n'
        else:
            updated_text = f'{body}\n'
        updated = updated_text.encode('utf8')
        if old.replace(b'\r\n', b'\n') == updated:
            graph.publish_indexes(root, active_change=change)
            _, current_token = state(root, change)
            return dict(status='COMPLETED', change_id=change,
                        revision=draft['upstream']['checkpoint_revision'], fingerprint=current_token)
        require(token == expect, 'Concurrent initiative change')
        check_acceptance(record['upstream']['phases'], draft['upstream']['phases'], None,
                         source='checkpoint-only')
        rev = draft['upstream']['checkpoint_revision']
        require(rev == record['upstream']['checkpoint_revision'] + 1, 'Expected one checkpoint increment')
        require(len(updated_text) <= graph.MARKDOWN_LIMIT, 'Checkpoint too large')

        def unchanged():
            require(state(root, change)[1] == token and path.read_bytes() == old, 'Concurrent edit')

        graph.atomic_write(path, updated, unchanged, root=root)
        try:
            graph.publish_indexes(root, active_change=change)
            _, new_token = state(root, change)
            return dict(status='COMPLETED', change_id=change, revision=rev, fingerprint=new_token)
        except (OSError, ValueError, KeyboardInterrupt):
            graph.atomic_write(path, old, lambda: require(path.read_bytes() == updated, 'Concurrent edit'), root=root)
            graph.publish_indexes(root)
            raise


def create_bootstrap(root, change, prepared):
    path = safe(root, f"00-project-status/changes/{change.split(':')[1]}.md")
    with graph.publication_lock(root):
        created = not path.exists()
        if created:
            graph.atomic_write(path, prepared.encode(), lambda: require(not path.exists(), 'Change exists'), root=root)
        try:
            require(path.read_text(encoding='utf8') == prepared, 'Existing change differs')
            graph.publish_indexes(root)
            require(path.read_text(encoding='utf8') == prepared, 'Bootstrap changed')
        except (OSError, ValueError, KeyboardInterrupt):
            if created and graph.index_bytes(path) == prepared.encode():
                path.unlink()
                graph.publish_indexes(root)
            raise
    return path


def reconcile_baseline(root, change, *, local_only=False):
    with graph.publication_lock(root):
        record, token = state(root, change)
        require(not record['archived'], 'Archived change')
        plan = graph.change_plan(root, change)
        require(not plan['domain_claim_conflicts'], 'Resolve domain claim conflicts before reconciling baseline')
        bfp = plan['baseline_fingerprint']
        require(bfp, 'Missing baseline fingerprint')
        path = safe(root, record['path'])
        old_bytes = path.read_bytes()
        old_text = old_bytes.decode('utf8').replace('\r\n', '\n').replace('\r', '\n')
        updated_text, count = re.subn(
            r'(?m)^(- Last reconciled revision: ).+$',
            rf'\g<1>{bfp}',
            old_text,
            count=1,
        )
        require(count == 1, 'Missing Last reconciled revision line')
        if local_only:
            if re.search(r'(?m)^- Sync: ', updated_text):
                updated_text = re.sub(r'(?m)^(- Sync: ).+$', r'\g<1>local_only', updated_text, count=1)
            else:
                updated_text, ins = re.subn(
                    r'(?m)^(- (?:Consolidation|Artifact availability): .+)$',
                    r'\g<1>\n- Sync: local_only',
                    updated_text,
                    count=1,
                )
                require(ins == 1, 'Unable to insert Sync bullet')
        current_rev = record['upstream']['checkpoint_revision']
        if updated_text == old_text:
            return dict(status='COMPLETED', change_id=change, revision=current_rev,
                        baseline_fingerprint=bfp, updated=False, fingerprint=token)
        new_rev = current_rev + 1
        updated_text, rev_count = re.subn(
            r'(?m)^(- Checkpoint revision: )\d+$',
            rf'\g<1>{new_rev}',
            updated_text,
            count=1,
        )
        require(rev_count == 1, 'Missing Checkpoint revision line')
        sync_note = ' (Sync: local_only)' if local_only else ''
        entry = f'- TODAY [ai-agent]: Reconciled baseline revision to {bfp}{sync_note}.'
        pointer_match = POINTER.search(updated_text)
        if pointer_match:
            before_ptr = updated_text[:pointer_match.start()].rstrip()
            ptr_line = pointer_match.group(0)
            updated_text = f'{before_ptr}\n{entry}\n\n{ptr_line}\n'
        else:
            updated_text = updated_text.rstrip() + f'\n{entry}\n'
        updated_text = graph.stamp_history(old_text, updated_text)
        require(read_pointer(updated_text) == (record.get('initiative_head'), record.get('initiative_revision')),
                'Initiative pointer changed during baseline reconciliation')
        body = POINTER.sub('', updated_text).rstrip()
        draft = graph.read_record(root, path, content=body)
        require(draft['id'] == change and draft.get('upstream'), 'Invalid reconciled checkpoint')
        updated_bytes = updated_text.encode('utf8')
        require(len(updated_text) <= graph.MARKDOWN_LIMIT, 'Checkpoint too large')

        def unchanged():
            require(state(root, change)[1] == token and path.read_bytes() == old_bytes, 'Concurrent edit')

        graph.atomic_write(path, updated_bytes, unchanged, root=root)
        try:
            graph.publish_indexes(root)
            _, new_token = state(root, change)
            return dict(status='COMPLETED', change_id=change, revision=new_rev,
                        baseline_fingerprint=bfp, updated=True, fingerprint=new_token)
        except (OSError, ValueError, KeyboardInterrupt):
            graph.atomic_write(path, old_bytes, lambda: require(path.read_bytes() == updated_bytes, 'Concurrent edit'), root=root)
            graph.publish_indexes(root)
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=[
        'prepare-bootstrap', 'create-bootstrap', 'snapshot', 'retrieve',
        'publish', 'publish-checkpoint', 'reconcile-baseline',
    ])
    parser.add_argument('root', type=Path)
    parser.add_argument('change')
    parser.add_argument('--candidate', type=Path)
    parser.add_argument('--delta', type=Path)
    parser.add_argument('--expect')
    parser.add_argument('--local-only', action='store_true')
    args = parser.parse_args()
    root = args.root.resolve()
    try:
        if args.operation == 'reconcile-baseline':
            print(json.dumps(reconcile_baseline(root, args.change, local_only=args.local_only)))
            return 0
        captured = None
        if args.operation in ('prepare-bootstrap', 'create-bootstrap', 'publish', 'publish-checkpoint'):
            require(args.candidate, 'Missing --candidate')
            work = temp.input_folder(root, args.change, args.candidate, 'candidate.md')
            paths = [args.candidate]
            if args.operation == 'publish':
                require(args.delta and args.expect, 'Need --delta and --expect')
                require(temp.input_folder(root, args.change, args.delta, 'delta.json') == work,
                        'Use the same operation for both inputs')
                paths.append(args.delta)
            elif args.operation == 'publish-checkpoint':
                require(args.expect, 'Need --expect')
            if work:
                captured = temp.capture(root, args.change, paths)
            candidate = args.candidate.read_text(encoding='utf8')
        if args.operation in ('prepare-bootstrap', 'create-bootstrap'):
            prepared = prepare_bootstrap(root, args.change, candidate)
            if args.operation == 'prepare-bootstrap':
                print(json.dumps(dict(status='COMPLETED', candidate=prepared)))
                return 0
            require(work, 'Use a managed candidate for creation')
            path = create_bootstrap(root, args.change, prepared)
            print(json.dumps(dict(status='COMPLETED', path=str(path), **temp.finish(root, args.change, captured))))
            return 0
        if args.operation == 'publish-checkpoint':
            result = publish_checkpoint(root, args.change, candidate, args.expect)
            result.update(temp.finish(root, args.change, captured))
            print(json.dumps(result))
            return 0
        if args.operation == 'publish':
            delta = json.loads(args.delta.read_text(encoding='utf8'), object_pairs_hook=graph.no_duplicate_keys)
            result = publish(root, args.change, candidate, delta, args.expect)
            result.update(temp.finish(root, args.change, captured))
        else:
            result = retrieve(root, args.change)
        if args.operation != 'retrieve':
            del result['history'], result['records']
        print(json.dumps(result))
    except (OSError, ValueError) as error:
        print(json.dumps(dict(status='BLOCKED', reason=str(error))))
        return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
