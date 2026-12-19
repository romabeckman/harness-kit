"""Active initiative and document lookups within the business repository."""

from document_lifecycle import operational
from macro_graph import identifier, objects, slug, unique_strings, valid_rel_path


INITIATIVE_INDEX = '00-project-status/.graph.json'
PROTOTYPE_ROOT = '03-product/design/prototypes/'
STATES = {
    'proposed', 'discovery', 'ready_for_refinement', 'refining',
    'ready_for_implementation', 'in_development', 'validated', 'delivered', 'deferred', 'cancelled',
}
ARCHIVED_STATES = {'delivered', 'cancelled'}
PENDING_STATES = {'proposed', 'deferred'}


def change_bucket(record):
    if record['archived']:
        return 'archived'
    return 'pending' if record['state'] in PENDING_STATES else 'in_progress'


def is_prototype_path(path):
    return (valid_rel_path(path) and '\\' not in path and ':' not in path
            and path.startswith(PROTOTYPE_ROOT) and path.endswith('/README.md'))


def reverse_links(changes, document_paths):
    documents = {ref: {'path': path, 'pending': [], 'in_progress': []}
                 for ref, path in sorted(document_paths.items())}
    prototypes = {}
    for cid, change in sorted(changes.items()):
        for link in change['documents']:
            bucket = documents[link['ref']][change['bucket']]
            if not bucket or bucket[-1] != cid:
                bucket.append(cid)
        if change['prototype'] is not None:
            prototypes.setdefault(change['prototype'], []).append(cid)
    return documents, dict(sorted(prototypes.items()))


def build_initiative_graph(records, prototype_paths):
    changes = {}
    document_paths = {}
    for cid, record in sorted(records.items()):
        if record['type'] != 'change' or record['archived']:
            continue
        links = []
        for edge in sorted(record['edges'], key=lambda e: (e['target'], e['relation'])):
            ref = edge['target']
            if records[ref]['type'] != 'change' and operational(records[ref]):
                links.append({'ref': ref, 'relation': edge['relation']})
                document_paths[ref] = records[ref]['path']
        detail = record.get('upstream', {}).get('prototype_detail') or {}
        locator = detail.get('locator')
        archived_protos = {
            row['path'] for row in record.get('prototype_history', ())
            if row.get('lifecycle') == 'archived'
        }
        changes[cid] = {
            'path': record['path'],
            'scopes': sorted(record['scopes']),
            'state': record['state'],
            'bucket': change_bucket(record),
            'documents': links,
            'prototype': locator if (locator in prototype_paths and locator not in archived_protos) else None,
        }
    documents, prototypes = reverse_links(changes, document_paths)
    return {'version': 1, 'level': 'initiative', 'changes': changes,
            'documents': documents, 'prototypes': prototypes}


def valid_initiative_index(data):
    if (not isinstance(data, dict) or set(data) != {'version', 'level', 'changes', 'documents', 'prototypes'}
            or type(data['version']) is not int or data['version'] != 1 or data['level'] != 'initiative'):
        return False
    changes, documents, prototypes = data['changes'], data['documents'], data['prototypes']
    if not all(isinstance(mapping, dict) for mapping in (changes, documents, prototypes)):
        return False
    for cid, change in changes.items():
        if not (
            identifier(cid) and isinstance(change, dict)
            and set(change) == {'path', 'scopes', 'state', 'bucket', 'documents', 'prototype'}
            and valid_rel_path(change['path']) and change['path'].startswith('00-project-status/changes/')
            and not change['path'].startswith('00-project-status/changes/archived/')
            and unique_strings(change['scopes'], slug)
            and isinstance(change['state'], str) and change['state'] in STATES
            and change['bucket'] == change_bucket({'state': change['state'], 'archived': False})
            and objects(change['documents'], {'ref', 'relation'}, lambda e: (e['ref'], e['relation']),
                        lambda e: identifier(e['ref']) and e['ref'] in documents and slug(e['relation']))
            and (change['prototype'] is None or is_prototype_path(change['prototype']))
        ):
            return False
    document_paths = {}
    for ref, document in documents.items():
        if not (identifier(ref) and isinstance(document, dict) and valid_rel_path(document.get('path'))):
            return False
        document_paths[ref] = document['path']
    expected_documents, expected_prototypes = reverse_links(changes, document_paths)
    return documents == expected_documents and prototypes == expected_prototypes
