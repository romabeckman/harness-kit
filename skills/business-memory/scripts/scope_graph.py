#!/usr/bin/env python3
"""Scope Graph indexes and scoped retrieval, change, and impact plans."""
import hashlib
import sys
from pathlib import Path

_SCRIPTS_DIR = str(Path(__file__).resolve().parent)
if _SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, _SCRIPTS_DIR)

from document_lifecycle import HISTORICAL, lifecycle_status, operational  # noqa: E402
from initiative_graph import change_bucket  # noqa: E402
from macro_graph import (  # noqa: E402
    FINGERPRINT_RE,
    GLOBAL_PREFIXES,
    GLOBAL_STATUS_PATHS,
    catalog_plan,
    entry,
    guardrail_ids,
    identifier,
    objects,
    orientation_paths,
    reading_policy,
    require,
    slug,
    unique_strings,
    valid_rel_path,
)
from pending_items import pending_counts_from_records  # noqa: E402
from project_federation import federated_project_entries  # noqa: E402

UPSTREAM_PHASES = (
    'Discovery', 'Vision', 'Personas', 'Design', 'Assessment',
    'Sequencing', 'Prototyping', 'Synthesis', 'Handoff',
)
# Downstream-consolidated areas must not stale an active upstream handoff baseline.
DOWNSTREAM_CONSOLIDATION_PREFIXES = ('04-architecture/', '03-product/testing/')


def build_scope_graph(records, all_edges, scope):
    """Build the derived Scope Graph at `02-processes/<scope>/.graph.json`."""
    members = {i for i, r in records.items() if scope in r['scopes'] or scope in r.get('routing', {})}
    refs = []
    changes = {'pending': [], 'in_progress': [], 'archived': []}
    projects = {i for i in members if records[i]['type'] == 'project'}
    related = set()
    local_edges = []
    for i in sorted(members):
        r = records[i]
        if not operational(r):
            continue
        default_when = 'Historical consultation of archived change' if r.get('archived') else 'Relevant to the requested change'
        policy = r.get('routing', {}).get(scope, {'read': 'optional', 'when': default_when})
        if not operational(r):
            policy = {'read': 'optional', 'when': 'Explicit historical or initiative review'}
        refs.append({'ref': i, 'type': r['type'], 'path': r['path'], **policy})
        if r['type'] == 'change':
            changes[change_bucket(r)].append(i)
        projects.update(r.get('projects', []))
        related.update(r['scopes'])
    indexed_ids = {row['ref'] for row in refs}
    for e in all_edges:
        if (e['source'] in indexed_ids or e['target'] in indexed_ids) \
                and operational(records[e['source']]) and operational(records[e['target']]):
            local_edges.append(e)
            related.update(records[e['source']]['scopes'])
            related.update(records[e['target']]['scopes'])
    related.discard(scope)
    return {
        'version': 1,
        'level': 'micro',
        'scope': scope,
        'nodes': refs,
        'edges': local_edges,
        'changes': changes,
        'related_scopes': sorted(related),
        'projects': sorted(projects),
    }


def valid_scope_index(data, scope):
    """Validate persisted `02-processes/<scope>/.graph.json` v1 schema."""
    common = {'version', 'level', 'nodes', 'edges'}
    if not isinstance(data, dict) or type(data.get('version')) is not int or data['version'] != 1 or data.get('level') != 'micro':
        return False
    edges_valid = objects(
        data.get('edges'),
        {'source', 'target', 'relation'},
        lambda e: (e['source'], e['target'], e['relation']),
        lambda e: identifier(e['source']) and identifier(e['target']) and slug(e['relation']),
    )
    if not edges_valid:
        return False
    refs = data['nodes'] if 'nodes' in data else None
    allowed = (common | {'scope', 'related_scopes', 'projects'}, common | {'scope', 'changes', 'related_scopes', 'projects'})
    if (
        set(data) not in allowed
        or data['scope'] != scope
        or not slug(scope)
        or not unique_strings(data['related_scopes'], slug)
        or scope in data['related_scopes']
        or not unique_strings(data['projects'], identifier)
        or not isinstance(refs, list)
    ):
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


def record_affected_phases(rec):
    path = rec['path']
    rtype = rec['type']
    if rtype in {'organization', 'business-model', 'problem', 'opportunity', 'outcome'}:
        return ['discovery', 'vision', 'assessment', 'sequencing', 'synthesis']
    if rtype in {'stakeholder', 'customer', 'job', 'research', 'feedback'}:
        return ['discovery', 'personas', 'design', 'synthesis']
    if rtype in {'metric', 'experiment', 'learning'}:
        return ['discovery', 'assessment', 'sequencing', 'synthesis']
    if rtype == 'constraint':
        return ['discovery', 'design', 'assessment', 'sequencing', 'synthesis']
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
        scope_graph = graphs[f'02-processes/{s}/.graph.json']
        for node in scope_graph['nodes']:
            ref = node['ref']
            r = records[ref]
            if (
                r['type'] in {'change', 'project'}
                or ref in guards
                or r['path'] in GLOBAL_STATUS_PATHS
                or r['path'].startswith(DOWNSTREAM_CONSOLIDATION_PREFIXES)
            ):
                continue
            if operational(r):
                member_ids.add(ref)
    baseline_ids = sorted(guards | member_ids)
    payload = '\n'.join(f"{rid}:{records[rid]['fingerprint']}" for rid in baseline_ids)
    return hashlib.sha256(payload.encode('utf-8')).hexdigest()[:16]


def verify_change_live_baseline(records, graphs, change_id):
    require(identifier(change_id), f'Invalid change ID: {change_id} (expected qualified ID like change:<slug>)')
    require(change_id in records and records[change_id]['type'] == 'change', f'Unknown change record: {change_id}')
    r = records[change_id]
    if r.get('archived') or 'upstream' not in r:
        return
    up = r['upstream']
    if up['phases']['handoff'] == 'completed' or (up['milestone'] == 'M09' and up['milestone_qualifier'] not in {'partial', 'reopened'}):
        for snap_id, snap_fp in up.get('baseline_snapshots', {}).items():
            require(snap_id in records, f'{change_id}: completed Handoff references missing baseline snapshot record {snap_id}')
            actual_fp = records[snap_id]['fingerprint']
            require(
                actual_fp == snap_fp,
                f'{change_id}: completed Handoff has stale baseline snapshot for {snap_id}: expected {snap_fp}, current {actual_fp}',
            )
        reconciled_rev = up['last_reconciled_revision']
        if FINGERPRINT_RE.fullmatch(reconciled_rev) and r['scopes']:
            live_bfp = _scope_baseline_fingerprint(records, graphs, sorted(set(r['scopes'])))
            require(
                reconciled_rev == live_bfp,
                f'{change_id}: completed Handoff Last reconciled revision {reconciled_rev} is stale against current scope baseline {live_bfp}',
            )


def _scoped_edges(graphs, scopes=None):
    seen, out = set(), []
    sources = [graphs['.graph.json']['edges']]
    if scopes is None:
        sources.extend(g['edges'] for g in graphs.values() if g['level'] == 'micro')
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


def _route_reads(plan, records):
    # Derive once per request. A record can appear in several views of the same packet.
    hot = {row['id'] for field in ('global_guardrails', 'must_read', 'impacted_records')
           for row in plan.get(field, ())}
    if 'change' in plan:
        hot.add(plan['change']['id'])
    hot.update(row['id'] for row in plan.get('concurrent_changes', ())
               if row['shared_targets'] or row['relations'])
    changes = plan.get('changes', {})
    groups = [plan.get(field, ()) for field in (
        'global_guardrails', 'must_read', 'optional_read', 'scope_index', 'one_hop_related',
        'impacted_records', 'concurrent_changes', 'projects')]
    groups.extend(changes.get(bucket, ()) for bucket in ('pending', 'in_progress', 'archived'))
    if 'change' in plan:
        groups.append([plan['change']])
    for group in groups:
        for row in group:
            record = records[row['id']]
            required = any(record.get('routing', {}).get(s, {}).get('read') == 'must'
                           for s in plan.get('scopes', ()))
            row['temperature'] = 'cold' if record.get('archived') else (
                'hot' if required or row['id'] in hot else 'warm')
            if row['temperature'] == 'warm' and record['type'] == 'change':
                row.update(record.get('preview', {}))
    return plan


def _scoped_plan(records, graphs, selected, history, targets=(), *, focus=None):
    guards = set(guardrail_ids(records))
    must_ids, optional_when, member_ids = set(), {}, set()
    pending_ids, in_progress_ids, archived_ids = set(), set(), set()
    project_ids, related_scopes = set(), set()
    historical_ids = {
        rid for rid, record in records.items()
        if history and any(scope in record['scopes'] for scope in selected)
        and lifecycle_status(record) in HISTORICAL
    }
    for s in selected:
        scope_graph = graphs[f'02-processes/{s}/.graph.json']
        pending_ids.update(scope_graph['changes']['pending'])
        in_progress_ids.update(scope_graph['changes']['in_progress'])
        archived_ids.update(scope_graph['changes']['archived'])
        project_ids.update(scope_graph['projects'])
        related_scopes.update(scope_graph['related_scopes'])
        for node in scope_graph['nodes']:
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
    other_ids = member_ids - must_ids - set(optional_when)

    edges = _scoped_edges(graphs, selected)
    anchors = must_ids.union(targets)
    related_archived = {e['source'] for e in edges
                        if history and e['source'] in archived_ids and e['target'] in anchors}

    seeds = must_ids | in_progress_ids | guards
    listed = seeds | member_ids | pending_ids | related_archived
    neighbor_ids = set()
    for e in edges:
        for a, b in ((e['source'], e['target']), (e['target'], e['source'])):
            if a in seeds and b not in listed:
                neighbor_ids.add(b)
    neighbor_ids = {
        i for i in neighbor_ids
        if operational(records[i]) and records[i]['path'] not in GLOBAL_STATUS_PATHS and records[i]['type'] not in {'project', 'change'}
    }

    baseline_fp = _scope_baseline_fingerprint(records, graphs, selected)

    return {
        'mode': 'retrieve',
        'scopes': selected,
        'baseline_fingerprint': baseline_fp,
        'orientation': orientation_paths(records),
        'global_guardrails': [entry(records, i, 'type', 'title', 'path', 'fingerprint') for i in sorted(guards)],
        'must_read': [entry(records, i, 'type', 'title', 'path', 'fingerprint') for i in sorted(must_ids)],
        'changes': {
            'in_progress': [change_summary_entry(records, i) for i in sorted(in_progress_ids)],
            'pending': [change_summary_entry(records, i) for i in sorted(pending_ids)],
            'archived': [entry(records, i, 'title', 'path', 'state') for i in sorted(related_archived)],
            'archived_total': len(archived_ids),
        },
        'optional_read': [{**entry(records, i, 'title', 'path', 'fingerprint'), 'when': optional_when[i]} for i in sorted(optional_when)],
        **({'historical_documents': [
            entry(records, i, 'type', 'title', 'path', 'fingerprint')
            for i in sorted(historical_ids)
        ]} if history and historical_ids else {}),
        'scope_index': [entry(records, i, 'title', 'path') for i in sorted(other_ids)],
        'one_hop_related': [entry(records, i, 'title', 'path') for i in sorted(neighbor_ids)],
        'related_scopes': sorted(related_scopes - set(selected)),
        'projects': federated_project_entries(records, project_ids, {focus} if focus else pending_ids | in_progress_ids),
        'pending_counts': pending_counts_from_records(records, scopes=selected),
    }


def retrieve_plan_from_compiled(records, graphs, requested_scopes=(), *, history=False):
    available = [r['id'] for r in graphs['.graph.json']['scopes']]
    if not requested_scopes:
        plan = catalog_plan(records, graphs)
        plan['pending_counts'] = pending_counts_from_records(records)
        return plan
    for s in requested_scopes:
        require(slug(s), f'Invalid scope slug: {s}')
        require(s in available, f"Unknown scope: {s}; available scopes: {', '.join(available) or 'none'}")
    return _route_reads(_scoped_plan(records, graphs, sorted(set(requested_scopes)), history), records)


def change_plan_from_compiled(records, graphs, change_id, requested_scopes=(), *, history=False):
    require(identifier(change_id), f'Invalid change ID: {change_id} (expected qualified ID like change:<slug>)')
    require(change_id in records and records[change_id]['type'] == 'change', f'Unknown change record: {change_id}')
    available = [r['id'] for r in graphs['.graph.json']['scopes']]
    for s in requested_scopes:
        require(slug(s), f'Invalid scope slug: {s}')
        require(s in available, f"Unknown scope: {s}; available scopes: {', '.join(available) or 'none'}")
    chg = records[change_id]
    selected = sorted(set(requested_scopes) | set(chg['scopes']))
    target_edges = sorted(chg.get('edges', []), key=lambda x: (x['target'], x['relation']))
    domain_target_ids = {e['target'] for e in target_edges if records[e['target']]['type'] != 'change'}
    scoped = _scoped_plan(records, graphs, selected, history, domain_target_ids, focus=change_id) if selected else {}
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

    watched_ids = (
        domain_target_ids
        | {r['id'] for r in scoped.get('must_read', ())}
        | {g['id'] for g in scoped.get('global_guardrails', ())}
    )
    domain_claim_conflicts = [
        {'record_id': rid, 'claim_id': c['id'], 'gap': c['gap']}
        for rid in sorted(watched_ids)
        if operational(records[rid])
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
                if records[new_id]['path'].startswith(DOWNSTREAM_CONSOLIDATION_PREFIXES):
                    continue
                added_scope_records.append({
                    'id': new_id, 'status': 'added',
                    'current_fingerprint': records[new_id]['fingerprint'],
                    'affected_phases': record_affected_phases(records[new_id]),
                })
        phase_order = [p.lower() for p in UPSTREAM_PHASES]
        stale_candidates = [p for p in phase_order if p in impacted_phase_set and up['phases'].get(p) == 'completed']
        remote_provisional = (
            rec_rev.lower() == 'provisional'
            or rec_rev.lower().startswith('provisional:')
            or up.get('sync') in {'local_only', 'failed'}
        )
        # A local checkout can establish freshness independently of remote publication.
        verified_local = (
            up.get('sync') == 'local_only'
            and bool(live_bfp)
            and rec_rev == live_bfp
        )
        needs_reconciliation = bool(
            scope_drifted or drifted_records or added_scope_records
            or rec_rev.lower() in {'none', 'unreconciled'}
            or (remote_provisional and not verified_local)
        )
        reconciliation = {
            'scope_baseline_drifted': bool(scope_drifted or drifted_records or added_scope_records),
            'drifted_records': drifted_records,
            'added_scope_records': added_scope_records,
            'stale_phase_candidates': stale_candidates,
            'handoff_stale': needs_reconciliation and (
                up['phases']['handoff'] == 'completed' or up['milestone'] == 'M09'
            ),
            'remote_provisional': remote_provisional,
            'needs_reconciliation': needs_reconciliation,
        }

    chg_detail = {
        **change_entry(records, change_id),
        'scopes': sorted(chg['scopes']),
        'priority': chg.get('priority'),
        'archived': chg['archived'],
        'edges': target_edges,
    }
    plan = _route_reads({
        'mode': 'change',
        'change': chg_detail,
        'reconciliation': reconciliation,
        'impacted_records': impacted_records,
        'cross_change_relations': cross_change_relations,
        'concurrent_changes': concurrent,
        'domain_claim_conflicts': domain_claim_conflicts,
        **({} if selected else {'pending_counts': pending_counts_from_records(records, change_id=change_id)}),
        **{k: v for k, v in scoped.items() if k != 'mode'},
    }, records)
    summaries = {
        row['id']: row
        for bucket in ('in_progress', 'pending')
        for row in plan.get('changes', {}).get(bucket, ())
    }
    for row in concurrent:
        summary = summaries.get(row['id'])
        if row['temperature'] == 'warm' and summary is not None:
            for key in summary.keys() - {'id', 'temperature'}:
                row.pop(key, None)
    return plan


def impact_plan_from_compiled(records, graphs, target_ids, requested_scopes=()):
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
