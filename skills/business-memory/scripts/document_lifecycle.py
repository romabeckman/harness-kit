
"""Operational validity of canonical knowledge, independent of claim maturity."""

BUSINESS_STATES = {
    'problem': {'open', 'mitigated', 'resolved', 'reopened'},
    'opportunity': {'identified', 'prioritized', 'explored', 'discarded'},
    'outcome': {'expected', 'measuring', 'achieved', 'partially_achieved', 'missed'},
    'experiment': {'planned', 'running', 'conclusive', 'inconclusive'},
}
STATUSES = {'draft', 'active', 'deprecated', 'superseded', 'retired'}
HISTORICAL = {'superseded', 'retired'}


def lifecycle_status(record):
    return record.get('lifecycle', {}).get('status', 'active')


def operational(record):
    return lifecycle_status(record) not in HISTORICAL | {'draft'}


def validate_lifecycle(record):
    lifecycle = record['lifecycle']
    if not isinstance(lifecycle, dict) or set(lifecycle) - {'status', 'reason', 'business_state'}:
        raise ValueError('invalid lifecycle metadata')
    status = lifecycle.get('status')
    if not isinstance(status, str) or status not in STATUSES:
        raise ValueError('invalid lifecycle status')
    reason = lifecycle.get('reason')
    if ('reason' in lifecycle or status in HISTORICAL | {'deprecated'}) and (
            not isinstance(reason, str) or not reason.strip()):
        raise ValueError('lifecycle requires a nonempty reason')
    if 'business_state' in lifecycle:
        state = lifecycle['business_state']
        if not isinstance(state, str) or state not in BUSINESS_STATES.get(record['type'], ()):
            raise ValueError('invalid lifecycle business_state for document type')
    if not operational(record) and any(p['read'] == 'must' for p in record.get('routing', {}).values()):
        raise ValueError('draft and historical documents cannot use must routing')


def validate_replacements(records):
    successors = {}
    for ref, record in records.items():
        if 'lifecycle' not in record:
            continue
        targets = [edge['target'] for edge in record.get('edges', ()) if edge['relation'] == 'superseded-by']
        if lifecycle_status(record) == 'superseded':
            if len(targets) != 1 or records[targets[0]]['type'] != record['type']:
                raise ValueError(f'{ref}: superseded requires one same-type superseded-by target')
            successors[ref] = targets[0]
        elif targets:
            raise ValueError(f'{ref}: superseded-by requires superseded status')
    checked = set()
    for ref in successors:
        chain = set()
        while ref in successors and ref not in checked:
            if ref in chain:
                raise ValueError(f'{ref}: superseded-by cycle')
            chain.add(ref)
            ref = successors[ref]
        if chain and ref not in checked and not operational(records[ref]):
            raise ValueError(f'{ref}: replacement chain must end in operational knowledge')
        checked.update(chain)
