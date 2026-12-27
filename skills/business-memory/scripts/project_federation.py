#!/usr/bin/env python3
"""Project Federation pointer validation and retrieval metadata."""


from document_lifecycle import operational


def validate_federation_pointer(mem, repository):
    """Validate the optional `memory` pointer on a project record."""
    if not isinstance(mem, dict) or set(mem) != {'graph', 'digest', 'revision'}:
        raise ValueError('invalid project federation pointer')
    if repository is None or mem['graph'] != 'docs/.graph.json' or mem['digest'] != 'docs/.digest.md':
        raise ValueError('invalid project federation repository/paths')
    rev = mem['revision']
    if rev is not None and not (isinstance(rev, str) and bool(rev.strip())):
        raise ValueError('invalid project federation revision')


def validate_project_record(data, headings, sections, require_evidence_fn):
    """Validate a canonical `project` record and its optional federation pointer."""
    repo = data.get('repository')
    if 'repository' not in data or not (repo is None or (isinstance(repo, str) and bool(repo.strip()))):
        raise ValueError('invalid repository')
    if 'memory' in data:
        validate_federation_pointer(data['memory'], repo)
    for heading in ('RESPONSIBILITY', 'CURRENT STATE', 'EVIDENCE'):
        if heading not in headings:
            raise ValueError(f'missing {heading}')
    require_evidence_fn(sections)


def validate_project_references(records):
    """Ensure all `projects` references on records resolve to canonical project records."""
    for id_, rec in sorted(records.items()):
        for pid in rec.get('projects', []):
            if pid not in records or records[pid]['type'] != 'project':
                raise ValueError(f'Unresolved project: {id_} -> {pid}')


def federated_project_entries(records, project_ids, change_ids=()):
    """Collect lookup candidates only from explicit project ownership in selected changes."""
    refs = {pid: set() for pid in project_ids}
    for cid in sorted(change_ids):
        change = records[cid]
        for pid in change.get('projects', []):
            if pid in refs:
                refs[pid].add(cid)
                refs[pid].update(e['target'] for e in change['edges']
                                 if operational(records[e['target']])
                                 and records[e['target']]['type'] not in {'change', 'project', 'status'})
    return [
        {
            'id': pid,
            **({'business_refs': sorted(refs[pid])} if refs[pid] else {}),
            'title': records[pid]['title'],
            'path': records[pid]['path'],
            'repository': records[pid]['repository'],
            'memory': records[pid].get('memory'),
        }
        for pid in sorted(project_ids)
    ]
