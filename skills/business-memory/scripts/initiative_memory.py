"""Publish immutable phase deltas through one change checkpoint."""
import argparse
import hashlib
import json
from pathlib import Path
import re

import memory_graph as graph
from memory_graph import require, safe, text


POINTER = re.compile(r'^<!-- initiative: ([a-f0-9]{64}) -->$', re.M)


def encoded(value):
    return json.dumps(value, sort_keys=True, allow_nan=False, separators=(',', ':')).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def validate(delta):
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
        require(row['id'] not in seen, 'Duplicate semantic ID')
        seen.add(row['id'])


def pointer(content):
    heads = POINTER.findall(content)
    require(content.count('<!-- initiative:') == len(heads) <= 1, 'Invalid initiative pointer')
    return heads[0] if heads else None


def location(root, change, key):
    name = change.removeprefix('change:')
    require(graph.slug(name) and change == 'change:' + name, 'Expected change:<slug>')
    require(isinstance(key, str) and re.fullmatch('[a-f0-9]{64}', key), 'Invalid initiative digest')
    return safe(root, f'00-project-status/initiatives/{name}/{key}.json')


def history(root, change, head, revision):
    rows = []
    while head is not None:
        path = location(root, change, head)
        data = graph.index_bytes(path)
        require(data and digest(data) == head, f'Missing or damaged initiative partition: {path}')
        row = json.loads(data, object_pairs_hook=graph.no_duplicate_keys)
        require(isinstance(row, dict) and set(row) == {'owner','revision','previous','delta'}
                and row['owner'] == change and type(row['revision']) is int
                and 0 < row['revision'] <= revision, 'Invalid initiative lineage')
        validate(row['delta'])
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
    rows = history(root, change, record.get('initiative_head'), revision)
    active = {}
    for row in rows:
        if row['delta']['status'] == 'COMPLETED':
            for entity in row['delta']['changes']:
                active[entity['id']] = entity
    return dict(status='COMPLETED', change_id=change, fingerprint=token, revision=revision,
                history=rows, records=list(active.values()))


def publish(root, change, candidate, delta, expect):
    validate(delta)
    with graph.publication_lock(root):
        record, token = state(root, change)
        require(not record['archived'], 'Archived change')
        path = safe(root, record['path'])
        old = path.read_bytes()
        head = record.get('initiative_head')
        previous = pointer(candidate)
        body = POINTER.sub('', candidate).rstrip()
        draft = graph.read_record(root, path, content=body)
        require(draft['id'] == change and draft.get('upstream'), 'Invalid checkpoint owner')
        rev = draft['upstream']['checkpoint_revision']
        key = digest(encoded(dict(owner=change, revision=rev, previous=previous, delta=delta)))
        updated = (body + f'\n\n<!-- initiative: {key} -->\n').encode()
        if head == key and old == updated:
            graph.publish_indexes(root)
            return retrieve(root, change)
        require(token == expect and previous == head, 'Concurrent initiative change')
        require(rev == record['upstream']['checkpoint_revision'] + 1, 'Expected one checkpoint increment')
        require(len(updated.decode()) <= graph.MARKDOWN_LIMIT, 'Checkpoint too large')
        partition = location(root, change, key)
        data = encoded(dict(owner=change, revision=rev, previous=head, delta=delta))
        if not partition.exists():
            graph.atomic_write(partition, data, lambda: require(not partition.exists(), 'Partition changed'))

        def unchanged():
            require(state(root, change)[1] == token and path.read_bytes() == old, 'Concurrent edit')
            require(partition.read_bytes() == data, 'Damaged initiative partition')

        graph.atomic_write(path, updated, unchanged)
        try:
            graph.publish_indexes(root)
            return retrieve(root, change)
        except (OSError, ValueError, KeyboardInterrupt):
            graph.atomic_write(path, old, lambda: require(path.read_bytes() == updated, 'Concurrent edit'))
            graph.publish_indexes(root)
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=['snapshot','retrieve','publish'])
    parser.add_argument('root', type=Path)
    parser.add_argument('change')
    parser.add_argument('--candidate', type=Path)
    parser.add_argument('--delta', type=Path)
    parser.add_argument('--expect')
    args = parser.parse_args()
    root = args.root.resolve()
    try:
        if args.operation == 'publish':
            require(args.candidate and args.delta and args.expect, 'Need --candidate, --delta and --expect')
            delta = json.loads(args.delta.read_text(encoding='utf8'), object_pairs_hook=graph.no_duplicate_keys)
            result = publish(root, args.change, args.candidate.read_text(encoding='utf8'), delta, args.expect)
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
