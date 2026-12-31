import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from helpers.business_memory import GraphTestCase, MemoryGraphTestCase, UpstreamCheckpointTestCase
from helpers.paths import load_skill_module

m = load_skill_module('business-memory', 'memory_graph')
for _sibling in ('graph_coverage', 'initiative_memory', 'workspace_temp', 'business_design', 'handoff'):
    load_skill_module('business-memory', _sibling)


class GraphTests(GraphTestCase):
    def test_retrieval_builds_only_required_scope_indexes(self):
        self.rule()
        self.change()
        self.record('01-business/rules/stock.md', {
            'id': 'rule:stock', 'type': 'rule', 'scopes': ['inventory']})
        records, graphs = m.compile_domain(self.root, skip_backlogs=True)
        for scopes, change, expected in [
            (['payment'], None, {'payment'}),
            ([], 'change:refund', {'payment'}),
            (['inventory'], 'change:refund', {'inventory', 'payment'}),
            ([], None, {'inventory', 'payment', 'order'}),
        ]:
            with self.subTest(scopes=scopes, change=change), patch.object(
                    m, 'build_scope_graph', wraps=m.build_scope_graph) as build_scope:
                if change:
                    packet = m.change_plan(self.root, change, scopes)
                    reference = m.change_plan_from_compiled(records, graphs, change, scopes)
                else:
                    packet = m.retrieve_plan(self.root, scopes)
                    reference = m.retrieve_plan_from_compiled(records, graphs, scopes)
                self.assertEqual(packet, m.history_response(reference, records, None))
                self.assertCountEqual([call.args[2] for call in build_scope.call_args_list], expected)

    def test_scoped_retrieval_revalidates_external_changes_outside_scope(self):
        self.rule()
        self.change()
        m.change_plan(self.root, 'change:refund')
        self.record('01-business/rules/stock.md', {
            'id': 'rule:stock', 'type': 'rule', 'scopes': ['inventory'],
            'edges': [{'target': 'rule:missing', 'relation': 'implements'}]})
        with self.assertRaisesRegex(ValueError, 'Unresolved edge'):
            m.change_plan(self.root, 'change:refund')

    def test_troubleshooting_cases_do_not_change_domain_indexes_or_retrieval(self):
        self.rule()
        indexes = m.build(self.root)
        packet = m.retrieve_plan(self.root, ['payment'])
        case = self.root / '06-troubleshooting' / 'payment-runner-config.md'
        case.parent.mkdir()
        case.write_text('# Payment runner configuration\n\n- Lifecycle: active\n', encoding='utf-8')
        self.assertEqual(indexes, m.build(self.root))
        self.assertEqual(packet, m.retrieve_plan(self.root, ['payment']))

    def test_semantic_lifecycle_recovery_and_federation(self):
        self.project()
        old = 'problem:old'
        current = 'problem:current'
        self.record('01-business/problems/current.md', {
            'id': current, 'type': 'problem', 'scopes': ['payment'],
            'lifecycle': {'status': 'active', 'business_state': 'resolved'}})
        self.record('01-business/problems/old.md', {
            'id': old, 'type': 'problem', 'scopes': ['payment', 'order'],
            'edges': [{'target': current, 'relation': 'superseded-by'}],
            'lifecycle': {'status': 'superseded', 'reason': 'Reframed after review'}})
        self.change(projects=['project:payment'], edges=[
            {'target': ref, 'relation': 'tracks'} for ref in (old, current)])
        graphs = m.build(self.root)
        self.assertNotIn(old, {n['id'] for n in graphs['.graph.json']['nodes']})
        self.assertNotIn(old, graphs[m.INITIATIVE_INDEX]['documents'])
        plan = m.change_plan(self.root, 'change:refund')
        self.assertEqual(['change:refund', current], plan['projects'][0]['business_refs'])
        self.assertEqual([current], [row['id'] for row in plan['scope_index']])
        history = m.retrieve_plan(self.root, ['payment'], history=True)
        self.assertEqual([old], [row['id'] for row in history['historical_documents']])
        self.assertEqual('superseded', history['historical_documents'][0]['lifecycle']['status'])
        self.assertEqual(current, history['historical_documents'][0]['superseded_by'])
        self.assertEqual(old, m.find_plan(self.root, ['problem:old'])['matches'][0]['id'])

    def test_knowledge_survives_change_archival_and_reopening(self):
        problem = 'problem:delay'
        self.record('01-business/problems/delay.md', {
            'id': problem, 'type': 'problem', 'scopes': ['payment'],
            'lifecycle': {'status': 'deprecated', 'reason': 'Transition in progress'}})
        edges = [{'target': problem, 'relation': 'tracks'}]
        change = self.change(state='cancelled', edges=edges)
        archived = change.parent / 'archived' / change.name
        archived.parent.mkdir()
        change.rename(archived)
        graphs = m.build(self.root)
        self.assertNotIn('change:refund', graphs[m.INITIATIVE_INDEX]['changes'])
        self.assertEqual('deprecated', m.retrieve_plan(self.root, ['payment'])['scope_index'][0]['lifecycle']['status'])
        archived.rename(change)
        self.change(state='discovery', edges=edges)
        self.assertIn(problem, m.build(self.root)[m.INITIATIVE_INDEX]['documents'])

    def test_semantic_lifecycle_rejects_invalid_states_and_cycles(self):
        def record(name, target, **lifecycle):
            return self.record(f'01-business/problems/{name}.md', {
                'id': f'problem:{name}', 'type': 'problem', 'scopes': ['payment'],
                'lifecycle': lifecycle,
                'edges': [{'target': f'problem:{target}', 'relation': 'superseded-by'}]})
        record('old', 'new', status='superseded', reason='Replaced')
        record('new', 'old', status='superseded', reason='Replaced')
        with self.assertRaisesRegex(ValueError, 'cycle'):
            m.build(self.root)
        record('new', 'old', status='active', business_state='achieved')
        with self.assertRaisesRegex(ValueError, 'business_state'):
            m.build(self.root)

    def test_discovery_routes_and_federation(self):
        self.project()
        self.record('01-business/metrics/local/time.md', {
            'id':'metric:time', 'type':'metric', 'scopes':['payment']})
        self.record('01-business/problems/delay.md', {
            'id':'problem:delay', 'type':'problem', 'scopes':['payment','order'],
            'edges':[{'target':'metric:time','relation':'measured-by'}]})
        self.change(projects=['project:payment'], edges=[
            {'target':'metric:time','relation':'tracks'}])
        graphs = m.build(self.root)
        macro = {n['id'] for n in graphs['.graph.json']['nodes']}
        self.assertIn('problem:delay', macro)
        self.assertNotIn('metric:time', macro)
        self.assertIn('metric:time', graphs[m.INITIATIVE_INDEX]['documents'])
        micro = graphs['02-processes/payment/.graph.json']
        self.assertIn('metric:time', {n['ref'] for n in micro['nodes']})
        self.assertIn('assessment', m.change_plan(self.root, 'change:refund')['impacted_records'][0]['affected_phases'])
        self.assertIn('discovery', m.change_plan(self.root, 'change:refund')['impacted_records'][0]['affected_phases'])
        self.assertEqual(['change:refund','metric:time'], m.retrieve_plan(self.root, ['payment'])['projects'][0]['business_refs'])

    def test_semantic_coverage_across_graphs(self):
        self.project()
        edges = []
        for area, kinds in {
            '01-business': 'organization business-model stakeholder customer problem opportunity outcome metric constraint',
            '02-processes/payment': 'process',
            '03-product': 'persona job research experiment feedback',
            '05-knowledge': 'learning',
        }.items():
            for kind in kinds.split():
                ref = kind + ':example'
                self.record(f'{area}/{kind}/example.md', {
                    'id':ref, 'type':kind, 'scopes':['payment']})
                edges.append({'target':ref,'relation':'informed-by'})
        self.change(projects=['project:payment'], edges=edges)
        graphs = m.build(self.root)
        ids = {e['target'] for e in edges}
        self.assertIn('payment', {s['id'] for s in graphs['.graph.json']['scopes']})
        self.assertEqual(ids, set(graphs[m.INITIATIVE_INDEX]['documents']))
        self.assertTrue(ids <= {n['ref'] for n in graphs['02-processes/payment/.graph.json']['nodes']})
        plan = m.change_plan(self.root, 'change:refund')
        self.assertEqual(ids | {'change:refund'}, set(plan['projects'][0]['business_refs']))

    def test_coverage_cli_detects_unreachable_and_obsolete_entries(self):
        from graph_coverage import validate_coverage

        self.record('01-business/problems/delay.md', {
            'id': 'problem:delay', 'type': 'problem', 'scopes': ['payment']})
        self.change()
        m.reconcile(self.root, write=True)
        self.assertEqual('PASS', validate_coverage(self.root)['status'])

        scope_path = self.root / '02-processes/payment/.graph.json'
        scope = json.loads(scope_path.read_text(encoding='utf-8'))
        scope['nodes'] = [node for node in scope['nodes'] if node['ref'] != 'problem:delay']
        scope_path.write_text(json.dumps(scope), encoding='utf-8')
        result = validate_coverage(self.root)
        self.assertEqual('FAIL', result['status'])
        self.assertIn('UNREACHABLE_DOCUMENT', {item['code'] for item in result['findings']})

    def test_coverage_excludes_obsolete_records(self):
        from graph_coverage import validate_coverage

        self.record('01-business/problems/old.md', {
            'id': 'problem:old', 'type': 'problem', 'scopes': ['payment'],
            'lifecycle': {'status': 'retired', 'reason': 'No longer applicable'}})
        self.change()
        m.reconcile(self.root, write=True)
        result = validate_coverage(self.root)
        self.assertEqual('PASS', result['status'])
        self.assertNotIn('problem:old', json.dumps(result))

    def test_coverage_detects_stale_initiative_and_malformed_macro(self):
        from graph_coverage import validate_coverage

        self.change()
        m.reconcile(self.root, write=True)
        initiative = self.root / m.INITIATIVE_INDEX
        graph = json.loads(initiative.read_text(encoding='utf-8'))
        graph['changes'] = {}
        graph['documents'] = {}
        initiative.write_text(json.dumps(graph), encoding='utf-8')
        self.assertIn({'code': 'STALE_GRAPH', 'path': m.INITIATIVE_INDEX},
                      validate_coverage(self.root)['findings'])
        (self.root / '.graph.json').write_text('[]', encoding='utf-8')
        self.assertIn({'code': 'INVALID_GRAPH_SCHEMA', 'path': '.graph.json'},
                      validate_coverage(self.root)['findings'])

    def test_coverage_checks_federated_nano_references(self):
        from graph_coverage import validate_coverage

        self.project()
        self.record('01-business/problems/delay.md', {
            'id': 'problem:delay', 'type': 'problem', 'scopes': ['payment']})
        self.change(projects=['project:payment'], edges=[
            {'target': 'problem:delay', 'relation': 'tracks'}])
        m.reconcile(self.root, write=True)
        docs = self.root / 'consumer' / 'docs'
        docs.mkdir(parents=True)
        graph = {'nodes': [{'id': 'feature:editor', 'business_refs': ['change:refund', 'problem:delay']}], 'edges': []}
        (docs / '.graph.json').write_text(json.dumps(graph), encoding='utf-8')
        result = validate_coverage(self.root, [('project:payment', docs)])
        self.assertEqual('PASS', result['status'])
        graph['nodes'][0]['business_refs'].append('problem:missing')
        (docs / '.graph.json').write_text(json.dumps(graph), encoding='utf-8')
        result = validate_coverage(self.root, [('project:payment', docs)])
        self.assertEqual('FAIL', result['status'])
        codes = {finding['code'] for finding in result['findings']}
        self.assertIn('BROKEN_NANO_REFERENCE', codes)

    def test_coverage_preserves_archived_nano_provenance_on_the_same_node(self):
        from graph_coverage import validate_coverage

        self.project()
        self.record('01-business/problems/old.md', {
            'id': 'problem:old', 'type': 'problem', 'scopes': ['payment'],
            'lifecycle': {'status': 'retired', 'reason': 'Replaced workflow'}})
        change = self.change(state='cancelled', projects=['project:payment'], edges=[
            {'target': 'problem:old', 'relation': 'tracks'}])
        archive = change.parent / 'archived'
        archive.mkdir()
        change.rename(archive / change.name)
        m.reconcile(self.root, write=True)
        docs = self.root / 'consumer' / 'docs'
        docs.mkdir(parents=True)
        index = docs / '.graph.json'
        graph = {'nodes': [{'id': 'feature:refund', 'business_refs': ['change:refund', 'problem:old']}]}
        index.write_text(json.dumps(graph), encoding='utf-8')
        report = validate_coverage(self.root, [('project:payment', docs)])
        self.assertEqual('PASS', report['status'])
        self.assertEqual(['change:refund', 'problem:old'], report['federation'][0]['historical_business_refs'])
        self.assertEqual(0, report['federation'][0]['candidate_business_refs'])

        graph['nodes'].append({'id': 'feature:other', 'business_refs': ['problem:old', 'problem:missing']})
        index.write_text(json.dumps(graph), encoding='utf-8')
        codes = {finding['code'] for finding in validate_coverage(self.root, [('project:payment', docs)])['findings']}
        self.assertIn('OBSOLETE_NANO_REFERENCE', codes)
        self.assertIn('BROKEN_NANO_REFERENCE', codes)

    def test_project_lookup_isolated_by_change(self):
        self.project()
        self.change(projects=['project:payment'])
        self.record('00-project-status/changes/other.md', {
            'id':'change:other', 'type':'change', 'scopes':['payment'], 'state':'discovery',
            'blocked':False, 'projects':['project:payment'], 'edges':self.default_change_edges()},
            ('OBJECTIVE','CURRENT STATE','TRACEABILITY','DELIVERY PROGRESS','NEXT ACTION','BLOCKERS','EVIDENCE','HISTORY'))
        self.assertNotIn('change:other', m.change_plan(self.root, 'change:refund')['projects'][0]['business_refs'])

    def test_macro_scope_graph_and_project_federation(self):
        self.rule(routing={'payment':{'read':'must'}})
        self.project(); self.change(projects=['project:payment'])
        out = m.build(self.root)
        self.assertEqual(4, len(out['.graph.json']['nodes']))
        payment = out['02-processes/payment/.graph.json']
        self.assertEqual('micro', payment['level'])
        self.assertIn({'ref':'rule:refund','type':'rule','path':'01-business/rules/refund.md','read':'must'}, payment['nodes'])
        self.assertEqual(['order'], payment['related_scopes'])
        self.assertEqual(['project:payment'], payment['projects'])
        self.assertNotIn('docs/.digest.md', json.dumps(out))

        m.reconcile(self.root, write=True)
        for rel in ('.graph.json', '02-processes/payment/.graph.json', '02-processes/order/.graph.json', m.INITIATIVE_INDEX):
            raw = (self.root / rel).read_text(encoding='utf-8')
            self.assertEqual(1, len(raw.splitlines()), f'{rel} must be a single line')
            self.assertEqual(json.dumps(out[rel], ensure_ascii=False, separators=(',', ':')), raw.rstrip('\n'))

    def test_check_and_idempotent_write(self):
        self.rule()
        self.assertTrue(m.reconcile(self.root)[0]); self.assertFalse((self.root/'.graph.json').exists())
        m.reconcile(self.root, True)
        stamp = (self.root/'.graph.json').stat().st_mtime_ns
        self.assertEqual(([], []), m.reconcile(self.root, True))
        self.assertEqual(stamp, (self.root/'.graph.json').stat().st_mtime_ns)

    def test_duplicate_ids_rejected(self):
        self.rule(); self.record('03-product/requirements/r.md', {'id':'rule:refund','type':'requirement','scopes':[]})
        with self.assertRaisesRegex(ValueError,'Duplicate ID'): m.reconcile(self.root, True)
        self.assertFalse((self.root/'.graph.json').exists())

    def test_dangling_edges_rejected(self):
        self.rule(edges=[{'target':'rule:missing','relation':'depends-on'}])
        with self.assertRaisesRegex(ValueError,'Unresolved edge'): m.build(self.root)

    def test_invalid_state_rejected(self):
        self.change('complete')
        with self.assertRaisesRegex(ValueError,'invalid state'): m.build(self.root)

    def test_missing_project_rejected(self):
        self.change(projects=['project:missing'])
        with self.assertRaisesRegex(ValueError,'Unresolved project'): m.build(self.root)

    def test_invalid_routing_rejected(self):
        self.rule(routing={'payment':{'read':'optional','when':''}})
        with self.assertRaisesRegex(ValueError,'invalid optional'): m.build(self.root)

    def test_obsolete_index_removed_only_on_explicit_prune(self):
        p = self.rule()
        m.reconcile(self.root, True)
        p.unlink()
        old = self.root / '02-processes/payment/.graph.json'
        kept = self.root / '02-processes/order/notes.txt'
        kept.write_text('Keep this file', encoding='utf-8')
        self.assertIn('02-processes/payment/.graph.json', m.reconcile(self.root)[1])
        self.assertTrue(old.exists())
        m.reconcile(self.root, write=True)
        self.assertTrue(old.exists())
        m.reconcile(self.root, write=True, prune=True)
        self.assertFalse(old.parent.exists())
        self.assertTrue(kept.is_file())

    def test_malformed_obsolete_index_preserved(self):
        p = self.rule()
        m.reconcile(self.root, True)
        p.unlink()
        old = self.root / '02-processes/payment/.graph.json'
        malformed = json.loads(old.read_text(encoding='utf-8'))
        malformed['nodes'] = [{'ref': 'rule:refund', 'read': 'optional'}]
        old.write_text(json.dumps(malformed), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'Unrecognized obsolete index'):
            m.reconcile(self.root, write=True)
        self.assertEqual(malformed, json.loads(old.read_text(encoding='utf-8')))

    def test_relative_root_and_symlinked_ancestor(self):
        relative = Path(os.path.relpath(self.root))
        self.assertEqual(m.build(self.root), m.build(relative))
        with tempfile.TemporaryDirectory() as outer:
            alias = Path(outer) / 'alias'
            self.symlink_or_skip(alias, self.root.parent, target_is_directory=True)
            self.assertEqual(m.reconcile(self.root), m.reconcile(alias / self.root.name))

    def test_global_rule_routes_only_to_explicit_scopes(self):
        self.record('02-processes/payment.md', {'id': 'process:payment', 'type': 'process', 'scopes': ['payment']})
        self.record('02-processes/order.md', {'id': 'process:order', 'type': 'process', 'scopes': ['order']})
        self.record('01-business/policies/retention.md', {
            'id': 'policy:retention', 'type': 'policy', 'scopes': [],
            'routing': {'payment': {'read': 'must'}},
        })
        graphs = m.build(self.root)
        self.assertIn({'ref': 'policy:retention', 'type': 'policy', 'path': '01-business/policies/retention.md', 'read': 'must'}, graphs['02-processes/payment/.graph.json']['nodes'])
        self.assertNotIn('policy:retention', {n['ref'] for n in graphs['02-processes/order/.graph.json']['nodes']})
        self.assertFalse({'payment', 'order'} & set(graphs['02-processes/payment/.graph.json']['related_scopes']))

    def test_unknown_global_route_is_rejected(self):
        self.record('01-business/policies/retention.md', {
            'id': 'policy:retention', 'type': 'policy', 'scopes': [],
            'routing': {'unregistered': {'read': 'must'}},
        })
        with self.assertRaisesRegex(ValueError, 'Unknown routing scope'):
            m.build(self.root)

    def test_markdown_attachment_is_not_indexed(self):
        owner = self.record('03-product/design/DESIGN.md', {'id': 'design:checkout', 'type': 'design', 'scopes': []})
        with owner.open('a', encoding='utf-8') as doc:
            doc.write('\n[Prototype notes](prototypes/README.md)\n')
        attachment = owner.parent / 'prototypes/README.md'
        attachment.parent.mkdir()
        attachment.write_text('# Prototype instructions\n', encoding='utf-8')
        nodes = m.build(self.root)['.graph.json']['nodes']
        self.assertIn('design:checkout', {n['id'] for n in nodes})
        self.assertNotIn('03-product/design/prototypes/README.md', {n['path'] for n in nodes})
        attachment.write_text('# Broken canonical record\n\n```memory\nnot-json\n```\n', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'prototypes/README.md'):
            m.build(self.root)

    def test_domain_record_requires_purpose_knowledge_evidence(self):
        for area in ('01-business/rules', '02-processes', '03-product/requirements', '04-architecture/decisions', '05-knowledge/patterns'):
            for missing in ('PURPOSE', 'KNOWLEDGE', 'EVIDENCE'):
                with self.subTest(area=area, missing=missing):
                    present = tuple(h for h in ('PURPOSE', 'KNOWLEDGE', 'EVIDENCE') if h != missing)
                    path = self.record(f'{area}/item.md', {'id': 'rule:item', 'type': 'rule', 'scopes': ['payment']}, headings=present)
                    with self.assertRaisesRegex(ValueError, 'missing ' + missing):
                        m.read_record(self.root, path)
                    path.unlink()

    def test_state_headings_in_examples_and_comments_do_not_count(self):
        for wrapper in ('```md\n{}\n```', '~~~~md\n{}\n~~~~', '<!--\n{}\n-->'):
            for record, title in ((self.change, 'NEXT ACTION'), (self.project, 'RESPONSIBILITY'), (self.rule, 'EVIDENCE')):
                with self.subTest(wrapper=wrapper, title=title):
                    path = record()
                    heading = f'## {title}'
                    path.write_text(path.read_text(encoding='utf-8').replace(heading, wrapper.format(heading)), encoding='utf-8')
                    with self.assertRaisesRegex(ValueError, 'missing ' + title):
                        m.read_record(self.root, path)

    def test_markdown_limit_counts_unicode_entire_file_and_normalizes_newlines(self):
        for p in (self.root / 'AGENTS.md', self.root / 'README.md', self.rule()):
            with self.subTest(path=p):
                start = p.read_text(encoding='utf-8')
                try:
                    fits = start + 'é' * (20_000 - len(start))
                    p.write_bytes(fits.replace('\n', '\r\n').encode('utf-8'))
                    m.build(self.root)
                    p.write_bytes((fits + 'é').replace('\n', '\r').encode('utf-8'))
                    with self.assertRaisesRegex(ValueError, r'20,001 characters exceeds 20,000'):
                        m.reconcile(self.root, True)
                    self.assertFalse((self.root / '.graph.json').exists())
                finally:
                    p.write_text(start, encoding='utf-8')

    def test_digest_separate_character_and_line_limits(self):
        digest = self.root / '.digest.md'
        prefix = 'See .graph.json and 00-project-status/overview.md\n'
        digest.write_text(prefix + 'é' * (5000 - len(prefix)), encoding='utf-8')
        m.build(self.root)
        digest.write_text(prefix + 'é' * (5001 - len(prefix)), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, r'5,001 characters exceeds 5,000'):
            m.build(self.root)
        prefix_bytes = prefix.replace('\n', '\r\n').encode('utf-8')
        digest.write_bytes(prefix_bytes + b'Line\r\n' * 58)
        m.build(self.root)
        digest.write_bytes(prefix_bytes + b'Line\r\n' * 59)
        with self.assertRaisesRegex(ValueError, 'fewer than 60 lines'):
            m.build(self.root)

    def test_canonical_change_detected_before_publication(self):
        path = self.rule()
        m.reconcile(self.root, True)
        macro = self.root / '.graph.json'
        old = macro.read_bytes()
        original = m.build
        path.write_text(path.read_text(encoding='utf-8').replace('# Record', '# First edit'), encoding='utf-8')

        def change_after_build(*args, **kwargs):
            result = original(*args, **kwargs)
            path.write_text(path.read_text(encoding='utf-8').replace('# First edit', '# Concurrent edit'), encoding='utf-8')
            return result

        with patch.object(m, 'build', side_effect=change_after_build):
            with self.assertRaisesRegex(ValueError, 'Canonical inputs changed'):
                m.reconcile(self.root, True)
        self.assertEqual(old, macro.read_bytes())

    def test_derived_graph_can_exceed_markdown_limit(self):
        for i in range(50):
            path = self.record(f'01-business/rules/rule-{i}.md', {
                'id': f'rule:rule-{i}', 'type': 'rule', 'scopes': ['order', 'payment'],
            })
            path.write_text(path.read_text(encoding='utf-8').replace('# Record', '# ' + 'Title ' * 100), encoding='utf-8')
        m.reconcile(self.root, write=True)
        self.assertGreater(len((self.root / '.graph.json').read_text(encoding='utf-8')), 20_000)
        self.assertEqual(([], []), m.reconcile(self.root))

    def test_failed_atomic_replace_preserves_old_target(self):
        p = self.rule()
        m.reconcile(self.root, True)
        macro = self.root / '.graph.json'
        old = macro.read_bytes()
        p.write_text(p.read_text(encoding='utf-8').replace('# Record', '# New title'), encoding='utf-8')
        with patch('os.replace', side_effect=OSError('replace interrupted')):
            with self.assertRaisesRegex(OSError, 'replace interrupted'):
                m.reconcile(self.root, True)
        self.assertEqual(old, macro.read_bytes())
        self.assertEqual([], list(self.root.glob('.graph.json.*.tmp')))

    def test_existing_unrecognized_index_preserved(self):
        p = self.root/'.graph.json'; p.write_text('{"other": true}', encoding='utf-8')
        with self.assertRaisesRegex(ValueError,'Unrecognized existing index'): m.reconcile(self.root, True)
        self.assertEqual('{"other": true}', p.read_text(encoding='utf-8'))

    def test_title_whitespace_is_stripped(self):
        path = self.rule()
        path.write_text(path.read_text(encoding='utf-8').replace('# Record', '#   Refund eligibility  \t'), encoding='utf-8')
        rec = m.read_record(self.root, path)
        self.assertEqual('Refund eligibility', rec['title'])

    def test_micro_includes_transitive_change_project_reference(self):
        self.record('00-project-status/projects/billing.md', {
            'id': 'project:billing', 'type': 'project', 'scopes': ['billing'], 'repository': 'company/billing',
        }, ('RESPONSIBILITY', 'CURRENT STATE', 'EVIDENCE'))
        self.change(projects=['project:billing'])
        out = m.build(self.root)
        self.assertIn('project:billing', out['02-processes/payment/.graph.json']['projects'])

    def test_micro_signals_pending_in_progress_and_archived_changes(self):
        self.change_at('00-project-status/changes/split.md', 'change:payment-split', state='proposed')
        self.change_at('00-project-status/changes/crypto.md', 'change:payment-crypto', state='deferred')
        self.change_at('00-project-status/changes/refund.md', 'change:payment-refund', state='in_development')
        self.change_at('00-project-status/changes/archived/mvp.md', 'change:payment-mvp', state='delivered')
        self.change_at('00-project-status/changes/archived/legacy.md', 'change:payment-legacy', state='cancelled')
        out = m.build(self.root)
        payment = out['02-processes/payment/.graph.json']
        self.assertEqual({
            'pending': ['change:payment-crypto', 'change:payment-split'],
            'in_progress': ['change:payment-refund'],
            'archived': ['change:payment-legacy', 'change:payment-mvp'],
        }, payment['changes'])
        self.assertIn({
            'ref': 'change:payment-mvp',
            'type': 'change',
            'path': '00-project-status/changes/archived/mvp.md',
            'read': 'optional',
            'when': 'Historical consultation of archived change',
        }, payment['nodes'])
        m.reconcile(self.root, write=True)
        self.assertEqual(([], []), m.reconcile(self.root))

    def test_initiative_index_links_active_changes_and_explicit_documents(self):
        self.rule(routing={'payment': {'read': 'must'}})
        other = self.record('03-product/requirements/checkout.md', {
            'id': 'requirement:checkout', 'type': 'requirement', 'scopes': ['order'],
        })
        pending = self.change_at('00-project-status/changes/split.md', 'change:split', state='proposed')
        self.change_at('00-project-status/changes/refund.md', 'change:refund', edges=[
            {'target': 'requirement:checkout', 'relation': 'addresses'},
            {'target': 'requirement:checkout', 'relation': 'depends-on'},
        ])
        self.change_at('00-project-status/changes/archived/done.md', 'change:done', state='delivered')
        self.assertIn(m.INITIATIVE_INDEX, m.reconcile(self.root)[0])
        m.reconcile(self.root, write=True)
        path = self.root / m.INITIATIVE_INDEX
        index = json.loads(path.read_text(encoding='utf-8'))
        self.assertEqual({'change:refund', 'change:split'}, set(index['changes']))
        self.assertEqual([
            {'ref': 'requirement:checkout', 'relation': 'addresses'},
            {'ref': 'requirement:checkout', 'relation': 'depends-on'},
        ], index['changes']['change:refund']['documents'])
        self.assertEqual({'path': other.relative_to(self.root).as_posix(), 'pending': [],
                          'in_progress': ['change:refund']}, index['documents']['requirement:checkout'])
        self.assertEqual(['change:split'], index['documents']['rule:refund']['pending'])
        self.assertEqual([], index['documents']['rule:refund']['in_progress'])

        pending.write_text(pending.read_text(encoding='utf-8').replace('"proposed"', '"discovery"'), encoding='utf-8')
        self.assertIn(m.INITIATIVE_INDEX, m.reconcile(self.root)[0])
        m.reconcile(self.root, write=True)
        updated = json.loads(path.read_text(encoding='utf-8'))
        self.assertEqual([], updated['documents']['rule:refund']['pending'])
        self.assertEqual(['change:split'], updated['documents']['rule:refund']['in_progress'])
        self.assertEqual(([], []), m.reconcile(self.root, write=True))

    def test_unrecognized_initiative_index_is_preserved(self):
        path = self.root / m.INITIATIVE_INDEX
        path.write_text('{"other": true}', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'Unrecognized existing index: 00-project-status'):
            m.reconcile(self.root, write=True)
        self.assertEqual('{"other": true}', path.read_text(encoding='utf-8'))

    def test_archived_change_can_be_reopened_and_resumed(self):
        archived = self.change_at('00-project-status/changes/archived/coupon-rules.md', 'change:coupon-rules', state='delivered')
        m.reconcile(self.root, write=True)
        micro_path = self.root / '02-processes/payment/.graph.json'
        self.assertEqual(['change:coupon-rules'], json.loads(micro_path.read_text(encoding='utf-8'))['changes']['archived'])

        archived.unlink()
        reopened = self.change_at('00-project-status/changes/coupon-rules.md', 'change:coupon-rules', state='proposed')
        m.reconcile(self.root, write=True)
        changes = json.loads(micro_path.read_text(encoding='utf-8'))['changes']
        self.assertEqual({'pending': ['change:coupon-rules'], 'in_progress': [], 'archived': []}, changes)

        reopened.unlink()
        self.change_at('00-project-status/changes/coupon-rules.md', 'change:coupon-rules', state='discovery')
        m.reconcile(self.root, write=True)
        changes = json.loads(micro_path.read_text(encoding='utf-8'))['changes']
        self.assertEqual({'pending': [], 'in_progress': ['change:coupon-rules'], 'archived': []}, changes)
        self.assertEqual(([], []), m.reconcile(self.root))

    def test_archived_change_constraints_enforced(self):
        p = self.change_at('00-project-status/changes/archived/bad-state.md', 'change:bad-state', state='in_development')
        with self.assertRaisesRegex(ValueError, 'archived change must be delivered or cancelled'):
            m.build(self.root)
        p.unlink()

        p = self.change_at('00-project-status/changes/archived/blocked.md', 'change:blocked', state='delivered', blocked=True)
        with self.assertRaisesRegex(ValueError, 'archived change cannot be blocked'):
            m.build(self.root)
        p.unlink()

        p = self.change_at('00-project-status/changes/archived/must.md', 'change:must', state='delivered',
                           routing={'payment': {'read': 'must'}})
        with self.assertRaisesRegex(ValueError, 'archived change cannot require must read'):
            m.build(self.root)
        p.unlink()

        p = self.change_at('00-project-status/changes/nested/invalid.md', 'change:nested', state='delivered')
        with self.assertRaisesRegex(ValueError, 'invalid change path'):
            m.build(self.root)
        p.unlink()

    def test_legacy_micro_index_upgrades_cleanly_while_corrupt_changes_rejected(self):
        self.change()
        m.reconcile(self.root, write=True)
        micro_path = self.root / '02-processes/payment/.graph.json'
        legacy = json.loads(micro_path.read_text(encoding='utf-8'))
        del legacy['changes']
        micro_path.write_text(json.dumps(legacy), encoding='utf-8')
        self.assertIn('02-processes/payment/.graph.json', m.reconcile(self.root)[0])
        m.reconcile(self.root, write=True)
        self.assertIn('changes', json.loads(micro_path.read_text(encoding='utf-8')))

        corrupt = json.loads(micro_path.read_text(encoding='utf-8'))
        corrupt['changes']['archived'] = ['change:refund']
        micro_path.write_text(json.dumps(corrupt), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'Unrecognized existing index'):
            m.reconcile(self.root, write=True)

    def test_digest_requires_graph_and_overview_pointers(self):
        (self.root / '.digest.md').write_text('# Bare digest\n', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, r'\.digest\.md: must reference \.graph\.json and 00-project-status/overview\.md'):
            m.build(self.root)

    def test_global_strategy_glossary_and_status_require_empty_scopes(self):
        for rel, rec_type in (
            ('01-business/strategy/vision.md', 'vision'),
            ('01-business/glossary/terms.md', 'glossary'),
            ('00-project-status/roadmap.md', 'status'),
        ):
            with self.subTest(rel=rel):
                p = self.record(rel, {'id': f'{rec_type}:item', 'type': rec_type, 'scopes': ['payment']})
                with self.assertRaisesRegex(ValueError, 'must use scopes: \\[\\]'):
                    m.build(self.root)
                p.unlink()

    def test_change_requires_non_status_edge(self):
        p = self.change_at('00-project-status/changes/no-edge.md', 'change:no-edge', edges=[])
        with self.assertRaisesRegex(ValueError, 'change record must declare at least one edge'):
            m.build(self.root)
        p.unlink()

        p = self.change_at('00-project-status/changes/status-only.md', 'change:status-only',
                           edges=[{'target': 'status:overview', 'relation': 'references'}])
        with self.assertRaisesRegex(ValueError, 'non-status domain record'):
            m.build(self.root)
        p.unlink()

    def test_evidence_requires_qualified_locator(self):
        p = self.rule()
        p.write_text(p.read_text(encoding='utf-8').replace('- scope:test#R1 — supported.', '- BFF specification.'), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'EVIDENCE requires at least one list item with a qualified locator'):
            m.build(self.root)

    def test_active_or_reopened_change_rejects_all_delivered_slices(self):
        p = self.change(state='in_development')
        table = (
            '| Qualified PBI / work slice | Project ID | State | Evidence / revision |\n'
            '| --- | --- | --- | --- |\n'
            '| pbb:refund:PBI01 | project:payment | delivered | wave1-rev-101 |'
        )
        p.write_text(p.read_text(encoding='utf-8').replace('## DELIVERY PROGRESS\nExample.', '## DELIVERY PROGRESS\n' + table), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'cannot have all DELIVERY PROGRESS slices in delivered/cancelled state'):
            m.build(self.root)

        reopened_table = table + '\n| pbb:refund:PBI02 | project:payment | in_development | scope:reopen#R2 |'
        p.write_text(p.read_text(encoding='utf-8').replace(table, reopened_table), encoding='utf-8')
        m.build(self.root)

    def test_archived_change_rejects_non_terminal_delivery_progress_slices(self):
        p = self.change_at('00-project-status/changes/archived/done.md', 'change:done', state='delivered')
        non_terminal_table = (
            '| Qualified PBI / work slice | Project ID | State | Evidence / revision |\n'
            '| --- | --- | --- | --- |\n'
            '| pbb:refund:PBI01 | project:payment | delivered | wave1-rev-101 |\n'
            '| pbb:refund:PBI02 | project:payment | in_development | pending |'
        )
        p.write_text(p.read_text(encoding='utf-8').replace('## DELIVERY PROGRESS\nExample.', '## DELIVERY PROGRESS\n' + non_terminal_table), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'archived change cannot retain non-terminal DELIVERY PROGRESS slices'):
            m.build(self.root)

        terminal_table = non_terminal_table.replace('| in_development |', '| cancelled |')
        p.write_text(p.read_text(encoding='utf-8').replace(non_terminal_table, terminal_table), encoding='utf-8')
        m.build(self.root)

    def test_coverage_flags_unregistered_local_project_mapping(self):
        from graph_coverage import validate_coverage

        self.rule()
        self.change()
        m.reconcile(self.root, write=True)
        cache = self.root.parent / '.local-memory.toml'
        cache.write_text(
            f'[business-memory]\npath = "{self.root.name}"\n\n[projects."project:payment"]\npath = "payment"\n',
            encoding='utf-8',
        )
        self.addCleanup(lambda: cache.unlink(missing_ok=True))
        report = validate_coverage(self.root)
        self.assertEqual('FAIL', report['status'])
        self.assertIn({'code': 'UNREGISTERED_LOCAL_PROJECT', 'project': 'project:payment'}, report['findings'])

        self.project()
        m.reconcile(self.root, write=True)
        report = validate_coverage(self.root)
        self.assertEqual('PASS', report['status'])
        self.assertEqual([], report['findings'])

    def test_symlink_rejected(self):
        p = self.root/'.graph.json'
        self.symlink_or_skip(p, self.root/'README.md')
        with self.assertRaisesRegex(ValueError,'Symlink'): m.reconcile(self.root, True)

    def test_retrieve_without_scope_returns_bounded_catalog(self):
        self.record('01-business/strategy/vision.md', {'id': 'business:vision', 'type': 'vision', 'scopes': []})
        self.record('01-business/governance/audit.md', {'id': 'policy:audit', 'type': 'policy', 'scopes': []})
        self.rule(routing={'payment': {'read': 'must'}})
        self.change()
        plan = m.retrieve_plan(self.root)
        self.assertEqual('catalog', plan['mode'])
        self.assertNotIn('must_read', plan)
        self.assertEqual(['business:vision'], [g['id'] for g in plan['global_guardrails']])
        self.assertEqual(['policy:audit'], [d['id'] for d in plan['domain_wide']])
        payment = next(s for s in plan['scopes'] if s['id'] == 'payment')
        self.assertEqual({'records': 2, 'must': 1, 'changes': {'pending': 0, 'in_progress': 1, 'archived': 0}},
                         {k: payment[k] for k in ('records', 'must', 'changes')})

    def test_find_matches_metadata_terms(self):
        self.rule(tags=['refund'])
        self.record('03-product/requirements/checkout.md', {'id': 'requirement:checkout', 'type': 'requirement', 'scopes': ['order']})
        self.assertEqual(['rule:refund'], [h['id'] for h in m.find_plan(self.root, ['REFUND', 'payment'])['matches']])
        self.assertEqual([], m.find_plan(self.root, ['refund', 'checkout'])['matches'])
        with self.assertRaisesRegex(ValueError, 'Empty'): m.find_plan(self.root, [' '])

    def test_history_only_reconstructs_full_packet_and_reloads_after_peer_edit(self):
        self.rule(routing={'payment': {'read': 'must'}})
        self.change()
        peer = self.change_at('00-project-status/changes/peer.md', 'change:peer')
        original = m.change_plan(self.root, 'change:refund')
        token = original['context_fingerprint']
        self.change_at('00-project-status/changes/archived/past.md', 'change:past', state='delivered')
        delta = m.change_plan(self.root, 'change:refund', history_only=token)
        self.assertEqual('history', delta['mode'])
        self.assertEqual(1, delta['changes']['archived_total'])
        original['changes'].update(delta['changes'])
        self.assertEqual(m.change_plan(self.root, 'change:refund', history=True), original)
        peer.write_text(peer.read_text(encoding='utf-8') + 'New evidence.\n', encoding='utf-8')
        refreshed = m.change_plan(self.root, 'change:refund', history_only=token)
        self.assertEqual(original['baseline_fingerprint'], refreshed['baseline_fingerprint'])
        self.assertNotEqual(token, refreshed['context_fingerprint'])
        self.assertEqual(m.change_plan(self.root, 'change:refund', history=True), refreshed)

    def test_archive_growth_only_changes_default_scope_and_resume_counts(self):
        self.rule(routing={'payment': {'read': 'must'}})
        self.change()
        def packets():
            return [m.retrieve_plan(self.root, ['payment']), m.change_plan(self.root, 'change:refund')]

        before = packets()
        for i in range(12):
            self.change_at(f'00-project-status/changes/archived/past-{i}.md', f'change:past-{i}', state='delivered')
        for original, current in zip(before, packets()):
            self.assertEqual(12, current['changes']['archived_total'])
            original['changes']['archived_total'] = 12
            self.assertEqual(original, current)
        self.assertEqual(12, len(m.retrieve_plan(self.root, ['payment'], history=True)['changes']['archived']))

    def test_warm_preview_is_bounded_and_derived_from_live_sections(self):
        self.rule()
        path = self.change_at('00-project-status/changes/email.md', 'change:email', blocked=True)
        body = path.read_text(encoding='utf-8')
        body = body.replace('Example.', 'Verify email before QR. ' + 'detail ' * 50, 1)
        body = body.replace('Example.', 'Pending review.\n### Parking Lot\nHidden idea.', 1)
        body = body.replace('## BLOCKERS\nExample.', '## BLOCKERS\nMissing approval.')
        path.write_text(body, encoding='utf-8')
        row = m.retrieve_plan(self.root, ['payment'])['changes']['in_progress'][0]
        self.assertTrue(row['summary'].startswith('Verify email before QR.'))
        self.assertTrue(row['summary'].endswith('…'))
        self.assertLessEqual(len(row['summary']), 240)
        self.assertEqual('Pending review.', row['current_state'])
        self.assertEqual('Missing approval.', row['blockers'])
        self.assertNotIn('Verify email', json.dumps(m.build(self.root)))
        selected = m.change_plan(self.root, 'change:email')
        self.assertNotIn('summary', selected['changes']['in_progress'][0])

    def test_archived_changes_limited_to_reopen_candidates(self):
        self.rule(routing={'payment': {'read': 'must'}})
        self.record('01-business/capabilities/wallet.md', {'id': 'capability:wallet', 'type': 'capability', 'scopes': ['payment']})
        self.change_at('00-project-status/changes/archived/a.md', 'change:a', state='delivered')
        self.change_at('00-project-status/changes/archived/b.md', 'change:b', state='delivered',
                       edges=[{'target': 'capability:wallet', 'relation': 'evolves'}])
        changes = m.retrieve_plan(self.root, ['payment'], history=True)['changes']
        self.assertEqual('cold', changes['archived'][0]['temperature'])
        self.assertEqual('cold', m.change_plan(self.root, 'change:a')['change']['temperature'])
        self.assertEqual(['change:a'], [c['id'] for c in changes['archived']])
        self.assertEqual(2, changes['archived_total'])

    def test_default_when_goes_to_scope_index_and_domain_wide_not_mandatory(self):
        self.rule(routing={'payment': {'read': 'optional', 'when': 'Refund changes'}})
        self.record('01-business/capabilities/wallet.md', {'id': 'capability:wallet', 'type': 'capability', 'scopes': ['payment']})
        self.record('03-product/design/DESIGN.md', {'id': 'design:system', 'type': 'design', 'scopes': [],
                                                    'routing': {'payment': {'read': 'must'}}})
        plan = m.retrieve_plan(self.root, ['payment'])
        self.assertEqual([('rule:refund', 'Refund changes')], [(o['id'], o['when']) for o in plan['optional_read']])
        self.assertEqual(['capability:wallet'], [s['id'] for s in plan['scope_index']])
        self.assertEqual([], plan['global_guardrails'])
        self.assertEqual(['design:system'], [r['id'] for r in plan['must_read']])


class OntologyTests(MemoryGraphTestCase):
    def claim(self, cid='claim:refund-window', **over):
        c = {'id': cid, 'subject': 'capability:refund', 'relation': 'constrained_by', 'object': 'rule:refund',
             'statement': 'Refunds are eligible within 7 days of settlement.', 'kind': 'requirement', 'status': 'supported',
             'evidence': [{'kind': 'decision', 'source': 'decision:fin-12', 'locator': 'Approval note', 'snapshot': None}],
             'derived_from': [], 'gap': None}
        c.update(over)
        return c

    def knowledge_record(self, claims, path='01-business/rules/refund.md', cite=True, **meta):
        data = {'id': 'rule:refund', 'type': 'rule', 'scopes': ['payment'],
                'knowledge': {'schema_version': 1, 'claims': claims}, **meta}
        cites = ' '.join(f'`[{c["id"]}]`' for c in claims if isinstance(c, dict)) if cite else ''
        p = self.root / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text('# Refund\n\n```memory\n' + json.dumps(data) + '\n```\n\n## PURPOSE\nX.\n\n## KNOWLEDGE\n- **R1** '
                     + cites + '\n\n## EVIDENCE\n- decision:fin-12 — approval.\n', encoding='utf-8')

    def capability(self):
        self.record('01-business/capabilities/refund.md', {'id': 'capability:refund', 'type': 'capability', 'scopes': ['payment']})

    def test_valid_knowledge_not_copied_into_indexes(self):
        self.capability(); self.knowledge_record([self.claim()])
        out = json.dumps(m.build(self.root))
        self.assertNotIn('claim:refund-window', out)
        self.assertNotIn('knowledge', out)
        self.assertNotIn('claim:refund-window', json.dumps(m.retrieve_plan(self.root)))

    def test_claim_must_be_cited_in_knowledge_section(self):
        self.capability(); self.knowledge_record([self.claim()], cite=False)
        with self.assertRaisesRegex(ValueError, 'must be cited in ## KNOWLEDGE'): m.build(self.root)

    def test_technical_evidence_prohibited(self):
        self.capability()
        ev = [{'kind': 'code', 'source': 'src/refund.py', 'locator': 'refund()', 'snapshot': None}]
        self.knowledge_record([self.claim(kind='observation', evidence=ev)])
        with self.assertRaisesRegex(ValueError, 'technical evidence kind'): m.build(self.root)

    def test_requirement_needs_authority_evidence(self):
        self.capability()
        ev = [{'kind': 'project_memory', 'source': 'repo:company/payment@abc:docs/feature/refund.md',
               'locator': 'feature:refund#claim:guard', 'snapshot': 'abc'}]
        self.knowledge_record([self.claim(evidence=ev)])
        with self.assertRaisesRegex(ValueError, 'supported requirement needs'): m.build(self.root)
        self.knowledge_record([self.claim(kind='observation', evidence=ev)])
        m.build(self.root)

    def test_project_memory_locator_must_be_qualified(self):
        self.capability()
        ev = [{'kind': 'project_memory', 'source': 'repo:company/payment', 'locator': 'guard', 'snapshot': None}]
        self.knowledge_record([self.claim(kind='observation', evidence=ev)])
        with self.assertRaisesRegex(ValueError, 'qualified'): m.build(self.root)

    def test_hypothesis_cannot_be_supported_and_unresolved_needs_gap(self):
        self.capability(); self.knowledge_record([self.claim(kind='hypothesis')])
        with self.assertRaisesRegex(ValueError, 'non-hypothesis'): m.build(self.root)
        self.knowledge_record([self.claim(kind='hypothesis', status='unresolved', evidence=[])])
        with self.assertRaisesRegex(ValueError, 'requires a gap'): m.build(self.root)
        self.knowledge_record([self.claim(kind='hypothesis', status='unresolved', evidence=[], gap='Needs approval.')])
        m.build(self.root)

    def test_unresolved_subject_and_invalid_endpoint_types(self):
        self.knowledge_record([self.claim()])
        with self.assertRaisesRegex(ValueError, 'subject must be an existing record'): m.build(self.root)
        self.capability()
        self.knowledge_record([self.claim(subject='rule:refund', object='capability:refund')])
        with self.assertRaisesRegex(ValueError, 'invalid relation endpoint types'): m.build(self.root)

    def test_cross_record_derivation_and_cycles(self):
        self.capability()
        self.knowledge_record([self.claim(), self.claim('claim:b', derived_from=['rule:refund#claim:refund-window'])])
        m.build(self.root)
        self.knowledge_record([self.claim(derived_from=['claim:b']), self.claim('claim:b', derived_from=['claim:refund-window'])])
        with self.assertRaisesRegex(ValueError, 'Circular claim derivation'): m.build(self.root)
        self.knowledge_record([self.claim(derived_from=['claim:missing'])])
        with self.assertRaisesRegex(ValueError, 'unresolved claim reference'): m.build(self.root)

    def test_knowledge_rejected_outside_domain_areas_and_empty(self):
        self.record('00-project-status/risks.md', {'id': 'status:risks', 'type': 'status', 'scopes': [],
                                                   'knowledge': {'schema_version': 1, 'claims': []}})
        with self.assertRaisesRegex(ValueError, 'areas 01-05'): m.build(self.root)
        (self.root / '00-project-status/risks.md').unlink()
        self.capability(); self.knowledge_record([])
        with self.assertRaisesRegex(ValueError, 'non-empty'): m.build(self.root)


class UpstreamCheckpointTests(UpstreamCheckpointTestCase):
    def test_legacy_change_without_upstream_checkpoint_remains_valid(self):
        self.checkout_domain()
        self.write_upstream_change(checkpoint='')
        graphs = m.build(self.root)
        self.assertNotIn('upstream', json.dumps(graphs))
        self.assertNotIn('fingerprint', json.dumps(graphs))
        plan = m.retrieve_plan(self.root, ['checkout'])
        chg = plan['changes']['in_progress'][0]
        self.assertEqual('change:chg-001', chg['id'])
        self.assertNotIn('upstream', chg)
        self.assertRegex(chg['fingerprint'], r'^[0-9a-f]{16}$')

    def test_plan_section_6_upstream_checkpoint_valid_and_parsed(self):
        self.checkout_domain()
        path = self.write_upstream_change()
        rec = m.read_record(self.root, path)
        up = rec['upstream']
        self.assertEqual('design', up['mode'])
        self.assertEqual(['checkout'], up['scopes'])
        self.assertEqual('design', up['current_phase'])
        self.assertEqual('abc123', up['baseline_revision'])
        self.assertEqual('abc456', up['last_reconciled_revision'])
        self.assertEqual('M03', up['milestone'])
        self.assertIsNone(up['milestone_qualifier'])
        self.assertEqual(7, up['checkpoint_revision'])
        self.assertEqual('checkout-fast', up['pbb_id'])
        self.assertEqual('product-design-repo@def789:docs/pbb/checkout-fast/PBB.md', up['artifact'])
        self.assertEqual('shared', up['artifact_availability'])
        self.assertEqual('pending', up['consolidation'])
        self.assertTrue(up['shared_complete'])
        self.assertEqual('in_progress', up['phases']['design'])
        self.assertEqual('completed', up['phases']['discovery'])
        m.reconcile(self.root, write=True)
        self.assertEqual(([], []), m.reconcile(self.root))
        self.assertNotIn('UPSTREAM', (self.root / '.graph.json').read_text(encoding='utf-8'))

    def test_upstream_checkpoint_prohibited_outside_change_records(self):
        self.checkout_domain()
        rule_path = self.root / '01-business/rules/checkout-eligibility.md'
        rule_path.write_text(
            rule_path.read_text(encoding='utf-8') + '\n## UPSTREAM CHECKPOINT\n\n' + self.checkpoint_block() + '\n',
            encoding='utf-8',
        )
        with self.assertRaisesRegex(ValueError, 'UPSTREAM CHECKPOINT is allowed only in change records'):
            m.build(self.root)

    def test_upstream_checkpoint_field_and_table_validations(self):
        self.checkout_domain()
        bad_cases = [
            ({'Mode': 'waterfall'}, None, 'invalid upstream Mode'),
            ({'Scope': 'billing'}, None, 'Scope must belong to change scopes'),
            ({'Current phase': 'coding'}, None, 'invalid Current phase'),
            ({'Baseline revision': 'none'}, None, 'invalid Baseline revision'),
            ({'Latest milestone': 'M12'}, None, 'invalid Latest milestone'),
            ({'Checkpoint revision': '0'}, None, 'Checkpoint revision must be a positive integer'),
            ({'PBB ID': 'checkout-fast-over-twenty-chars'}, None, 'PBB ID must be none or a valid slug <= 20 chars'),
            ({'Consolidation': 'done'}, None, 'invalid Consolidation'),
            (None, {'Design': 'running'}, 'invalid status for phase Design'),
        ]
        for over, ph, err in bad_cases:
            with self.subTest(err=err):
                self.write_upstream_change(checkpoint=self.checkpoint_block(over, ph))
                with self.assertRaisesRegex(ValueError, err):
                    m.build(self.root)

        # Qualified milestones and bootstrap phase with none PBB/Artifact are valid.
        self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'discovery',
            'Current phase': 'bootstrap',
            'Latest milestone': 'M00 — Context loaded',
            'Last reconciled revision': 'none',
            'PBB ID': 'none',
            'Artifact': 'none',
            'Artifact availability': 'none',
            'Consolidation': 'not_applicable',
        }, {'Discovery': 'pending', 'Vision': 'pending', 'Personas': 'pending', 'Design': 'pending'}))
        rec = m.read_record(self.root, self.root / '00-project-status/changes/chg-001.md')
        self.assertEqual('M00', rec['upstream']['milestone'])

        # Duplicate key or stray prose inside UPSTREAM CHECKPOINT is rejected.
        self.write_upstream_change(checkpoint=self.checkpoint_block(extra_bullets=['- Mode: full']))
        with self.assertRaisesRegex(ValueError, 'duplicate upstream key'):
            m.build(self.root)
        self.write_upstream_change(checkpoint='Freeform paragraph not allowed.\n\n' + self.checkpoint_block())
        with self.assertRaisesRegex(ValueError, 'invalid line in UPSTREAM CHECKPOINT'):
            m.build(self.root)

    def test_artifact_availability_prevents_false_shared_checkpoint(self):
        self.checkout_domain()
        # Shared cannot use unpinned or HEAD revision.
        for bad_art in (
            'unpinned:docs/pbb/checkout-fast/PBB.md',
            'docs/pbb/checkout-fast/PBB.md',
            'product-design-repo@HEAD:docs/pbb/checkout-fast/PBB.md',
        ):
            with self.subTest(artifact=bad_art):
                self.write_upstream_change(checkpoint=self.checkpoint_block({'Artifact': bad_art, 'Artifact availability': 'shared'}))
                with self.assertRaisesRegex(ValueError, 'shared Artifact requires'):
                    m.build(self.root)

        # PBB ID mismatch in Artifact path rejected.
        self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Artifact': 'product-design-repo@def789:docs/pbb/other-pkg/PBB.md',
        }))
        with self.assertRaisesRegex(ValueError, 'Artifact path must reference docs/pbb/checkout-fast/'):
            m.build(self.root)

        # local_only allows unpinned working path and marks shared_complete False.
        p = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Artifact': 'unpinned:docs/pbb/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
        }))
        rec = m.read_record(self.root, p)
        self.assertFalse(rec['upstream']['shared_complete'])

    def test_skipped_phase_and_waived_prototype_require_justification(self):
        self.checkout_domain()
        # Skipped without note, waived Prototype, or history justification fails.
        self.write_upstream_change(checkpoint=self.checkpoint_block(phases={'Prototyping': 'skipped'}))
        with self.assertRaisesRegex(ValueError, 'skipped phase Prototyping requires explicit justification'):
            m.build(self.root)

        # Waived prototype cannot mark Prototyping completed.
        self.write_upstream_change(checkpoint=self.checkpoint_block(
            phases={'Prototyping': 'completed'},
            extra_bullets=['- Prototype: waived (Backend-only eligibility rule)'],
        ))
        with self.assertRaisesRegex(ValueError, 'waived Prototype cannot mark Prototyping as completed'):
            m.build(self.root)

        # Waived prototype with Prototyping skipped succeeds.
        self.write_upstream_change(checkpoint=self.checkpoint_block(
            {'Latest milestone': 'M07 (waived)'},
            phases={'Prototyping': 'skipped'},
            extra_bullets=['- Prototype: waived (Backend-only eligibility rule)'],
        ))
        rec = m.read_record(self.root, self.root / '00-project-status/changes/chg-001.md')
        self.assertEqual('waived', rec['upstream']['milestone_qualifier'])

        # Valid generated prototype descriptor succeeds.
        self.write_upstream_change(checkpoint=self.checkpoint_block(
            {'Latest milestone': 'M07'},
            phases={'Prototyping': 'completed'},
            extra_bullets=['- Prototype: product-design-repo@def789:docs/pbb/checkout-fast/ui-prototype/main/index.html (medium, scripted, reviewed)'],
        ))
        m.build(self.root)

    def test_blocked_phase_partial_handoff_and_handoff_gates(self):
        self.checkout_domain()
        # Blocked phase cannot leave BLOCKERS claiming none.
        self.write_upstream_change(
            blocked=True,
            blockers='- Nenhum bloqueio ativo.',
            checkpoint=self.checkpoint_block(phases={'Design': 'blocked'}),
        )
        with self.assertRaisesRegex(ValueError, 'BLOCKERS must describe active impediment'):
            m.build(self.root)

        # Partial handoff with Deferred PBIs cannot promote entire change past discovery.
        partial_cp = self.checkpoint_block(
            {'Mode': 'handoff', 'Current phase': 'handoff', 'Latest milestone': 'M09', 'Consolidation': 'consolidated'},
            phases={
                'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'No UI change'), 'Synthesis': 'completed', 'Handoff': 'completed',
                'Design': 'completed',
            },
            extra_bullets=[
                '- Selected PBIs: pbb:checkout-fast:PBI01',
                '- Deferred PBIs: pbb:checkout-fast:PBI02',
                '- Handoff target: run-downstream',
                '- Handoff authorization: authorized (decision:po-09)',
            ],
        )
        self.write_upstream_change(state='ready_for_refinement', checkpoint=partial_cp)
        with self.assertRaisesRegex(ValueError, 'Deferred PBIs remain in discovery'):
            m.build(self.root)

        # Keeping state=discovery on partial handoff succeeds.
        self.write_upstream_change(state='discovery', checkpoint=partial_cp)
        m.build(self.root)

        # Handoff completed without authorization, shared artifact, or reconciled baseline fails.
        for bad_over, bad_extra, err in (
            ({'Last reconciled revision': 'provisional'}, [
                '- Selected PBIs: pbb:checkout-fast:PBI01',
                '- Handoff target: scope-refinement',
                '- Handoff authorization: authorized (decision:po-09)',
            ], 'reconciled baseline'),
            ({'Artifact': 'unpinned:docs/pbb/checkout-fast/PBB.md', 'Artifact availability': 'local_only'}, [
                '- Selected PBIs: pbb:checkout-fast:PBI01',
                '- Handoff target: scope-refinement',
                '- Handoff authorization: authorized (decision:po-09)',
            ], 'shared Artifact'),
            ({}, [
                '- Selected PBIs: pbb:checkout-fast:PBI01',
                '- Handoff target: direct-development',
                '- Handoff authorization: pending',
            ], 'explicit Handoff authorization'),
        ):
            with self.subTest(err=err):
                cp = self.checkpoint_block(
                    {'Mode': 'handoff', 'Current phase': 'handoff', 'Latest milestone': 'M09', 'Consolidation': 'consolidated', **bad_over},
                    phases={
                        'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                        'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'completed',
                    },
                    extra_bullets=bad_extra,
                )
                self.write_upstream_change(state='discovery', checkpoint=cp)
                with self.assertRaisesRegex(ValueError, err):
                    m.build(self.root)

    def test_partial_discovery_pause_and_multi_participant_resume(self):
        self.checkout_domain()
        # Participant A bootstraps discovery (M00) and pauses mid-discovery at M01 (partial) without PBB yet.
        initial_bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        chg_path = self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'discovery',
                'Current phase': 'discovery',
                'Baseline revision': initial_bfp,
                'Last reconciled revision': initial_bfp,
                'Latest milestone': 'M01 (partial)',
                'Checkpoint revision': '2',
                'PBB ID': 'none',
                'Artifact': 'none',
                'Artifact availability': 'none',
                'Consolidation': 'not_applicable',
            }, {
                'Discovery': ('in_progress', 'Problem framed; fraud rule hypothesis open'),
                'Vision': 'pending', 'Personas': 'pending', 'Design': 'pending',
            }),
            history='- M00: context loaded by participant A.\n- M01 (partial): problem confirmed; paused awaiting fraud policy owner.',
        )
        m.reconcile(self.root, write=True)
        fp_after_pause = m.read_record(self.root, chg_path)['fingerprint']

        # Participant B resumes from business-repository in a separate session via --retrieve --change.
        resumed = m.change_plan(self.root, 'change:chg-001', expectations=[f'change:chg-001={fp_after_pause}'])
        self.assertEqual('M01', resumed['change']['upstream']['milestone'])
        self.assertEqual('partial', resumed['change']['upstream']['milestone_qualifier'])
        self.assertEqual(2, resumed['change']['upstream']['checkpoint_revision'])
        self.assertEqual(initial_bfp, resumed['baseline_fingerprint'])

        # Participant B consolidates reusable problem brief, completes Discovery (M01), and guards concurrent edits.
        self.record('03-product/product-briefs/checkout-friction.md', {
            'id': 'brief:checkout-friction', 'type': 'brief', 'scopes': ['checkout'],
        })
        new_bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        self.write_upstream_change(
            edges=[
                {'target': 'capability:checkout', 'relation': 'evolves'},
                {'target': 'rule:checkout-eligibility', 'relation': 'updates'},
                {'target': 'brief:checkout-friction', 'relation': 'grounds'},
            ],
            checkpoint=self.checkpoint_block({
                'Mode': 'resume',
                'Current phase': 'vision',
                'Baseline revision': initial_bfp,
                'Last reconciled revision': new_bfp,
                'Latest milestone': 'M01',
                'Checkpoint revision': '3',
                'PBB ID': 'none',
                'Artifact': 'none',
                'Artifact availability': 'none',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed',
                'Vision': 'pending', 'Personas': 'pending', 'Design': 'pending',
            }),
            history=(
                '- M00: context loaded by participant A.\n'
                '- M01 (partial): problem confirmed; paused awaiting fraud policy owner.\n'
                '- M01: resumed by participant B; discovery completed and brief:checkout-friction consolidated.'
            ),
        )
        new_chg_fp = m.read_record(self.root, chg_path)['fingerprint']
        m.reconcile(self.root, write=True, expectations=[f'change:chg-001={new_chg_fp}'])
        self.assertEqual(([], []), m.reconcile(self.root))

    def test_initiative_index_uses_only_persisted_prototype_attachments(self):
        self.checkout_domain()
        attached = '03-product/design/prototypes/chg-001/review/README.md'
        local = 'docs/pbb/checkout-fast/ui-prototype/review/README.md'
        proto = self.root / attached
        proto.parent.mkdir(parents=True)
        proto.write_text('# Prototype\n', encoding='utf-8')
        self.write_upstream_change(checkpoint=self.checkpoint_block(extra_bullets=[
            f'- Prototype: {attached} (low, scripted, reviewed)',
        ]))
        m.reconcile(self.root, write=True)
        index = m.build(self.root)[m.INITIATIVE_INDEX]
        self.assertEqual(attached, index['changes']['change:chg-001']['prototype'])
        self.assertEqual({attached: ['change:chg-001']}, index['prototypes'])

        proto.unlink()
        self.assertIn(m.INITIATIVE_INDEX, m.reconcile(self.root)[0])
        self.assertEqual({}, m.build(self.root)[m.INITIATIVE_INDEX]['prototypes'])
        self.write_upstream_change(checkpoint=self.checkpoint_block(extra_bullets=[
            f'- Prototype: unpinned:{local} (low, scripted, reviewed)',
        ]))
        index = m.build(self.root)[m.INITIATIVE_INDEX]
        self.assertIsNone(index['changes']['change:chg-001']['prototype'])
        self.assertEqual({}, index['prototypes'])
        self.assertNotIn(local, json.dumps(index))

    def test_initiative_identity_and_content(self):
        import initiative_memory as im
        self.checkout_domain()
        change = self.write_upstream_change()
        args = self.root, 'change:chg-001'
        def commit(kind, content, phase='01', key='PBI01'):
            packet = im.retrieve(*args)
            rev = packet['revision']
            candidate = change.read_text(encoding='utf8').replace(
                f'Checkpoint revision: {rev}', f'Checkpoint revision: {rev+1}')
            delta = dict(phase=phase, status='COMPLETED', changes=[dict(
                id=key, kind=kind, authority='user', refs=[], content=content)],
                evidence=[], artifacts=[], affected_ids=[key], gaps=[], question=None, next_action=None)
            return im.publish(*args, candidate, delta, packet['fingerprint'])

        commit('decision', {'answer': '7 days'}, key='Q01')
        before = change.read_bytes()
        for invalid in ({}, {'answer': ' '}, {'reason': 'missing answer'}):
            with self.assertRaises(ValueError):
                commit('decision', invalid, key='Q01')
        self.assertEqual(before, change.read_bytes())
        commit('pbi', dict(description='Refund', outcome='Paid', benefit='Recovery',
                           journey_step=1, dependencies=[], acceptance=['Paid once'],
                           readiness='ready_for_refinement', origin='S01', next_action='Review'), '04')
        commit('assessment', dict(value='High', ux_impact='Low', ux_clarity='High',
               effort='Low', confidence='High', basis='S01', dependencies=[], risks=[], actions=[]), '05')
        commit('priority', dict(rank=1, status='confirmed', reason='S01'), '06')
        packet = commit('priority', dict(rank=2, status='proposed', reason='S02'), '06')
        self.assertEqual(['decision','pbi','assessment','priority'], [r['kind'] for r in packet['records']])
        self.assertEqual(2, packet['records'][-1]['content']['rank'])
        with self.assertRaises(ValueError):
            commit('pbi', {'description':'Incomplete'}, '04')
        self.assertEqual(packet, im.retrieve(*args))

    def test_interview_survives_resume_and_question_retirement(self):
        import initiative_memory as im
        self.checkout_domain()
        change = self.write_upstream_change()
        args = self.root, 'change:chg-001'
        question = 'Who requests a refund?'
        asked = f'| Q01 | 01 | asked | {question} | - | - |'
        planned = '| Q02 | 01 | planned | Which card? | - | - |'
        table = ('## INTERVIEW\n| ID | Phase | Status | Question | Answer or pending detail | Source |\n'
                 '| --- | --- | --- | --- | --- | --- |\n' + asked + '\n' + planned + '\n\n')
        draft = change.read_text(encoding='utf8').replace('Checkpoint revision: 7', 'Checkpoint revision: 8')
        draft = draft.replace('## NEXT ACTION', table + '## NEXT ACTION')
        delta = dict(phase='01', status='BLOCKED', changes=[], evidence=[], artifacts=[],
                     affected_ids=[], gaps=['Requester'], question=question, next_action='Resolve Q01')
        im.publish(*args, draft, delta, im.retrieve(*args)['fingerprint'])
        resumed = im.retrieve(*args)
        saved = change.read_text(encoding='utf8')
        self.assertIn(table, saved)
        answer = '| Q01 | 01 | answered | Who requests a refund? | Buyer | decision:buyer |'
        draft = saved.replace('Checkpoint revision: 8', 'Checkpoint revision: 9')
        draft = draft.replace(asked, answer).replace(planned, '| Q03 | 01 | planned | When? | - | - |')
        decision = dict(id='decision:buyer', kind='decision', authority='human', refs=[],
                        content=dict(answer='Buyer', retired='Q02: card payments excluded'))
        delta.update(changes=[decision], status='COMPLETED', gaps=[], question=None, next_action='Ask Q03')
        im.publish(*args, draft, delta, resumed['fingerprint'])
        saved = change.read_text(encoding='utf8')
        self.assertIn(answer, saved)
        self.assertNotIn(planned, saved)
        self.assertIn('Q03', saved)
        self.assertIn(question, json.dumps(im.retrieve(*args)['history']))

    def test_initiative_head_revision_independent_of_checkpoint(self):
        import initiative_memory as im
        self.checkout_domain()
        change = self.write_upstream_change()
        args = self.root, 'change:chg-001'
        delta = dict(phase='01', status='COMPLETED', changes=[], evidence=[], artifacts=[],
                     affected_ids=[], gaps=[], question=None, next_action=None)
        def advance(rev):
            return change.read_text(encoding='utf8').replace(
                f'Checkpoint revision: {rev}', f'Checkpoint revision: {rev+1}')
        im.publish(*args, advance(7), delta, im.retrieve(*args)['fingerprint'])
        old = im.pointer(change.read_text(encoding='utf8'))
        self.assertEqual((old, 8), im.read_pointer(change.read_text(encoding='utf8')))
        self.assertEqual((old, None), im.read_pointer(f'<!-- initiative: {old} -->'))
        change.write_text(advance(8), encoding='utf8')
        packet = im.retrieve(*args)
        self.assertEqual(9, packet['revision'])
        im.publish(*args, advance(9), delta, packet['fingerprint'])
        content = change.read_text(encoding='utf8')
        change.write_text(content.replace(im.pointer(content), old), encoding='utf8')
        with self.assertRaisesRegex(ValueError, 'initiative'):
            im.retrieve(*args)

    def test_phase_completion_requires_matching_human_evidence(self):
        import initiative_memory as im
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block(phases={'Discovery':'awaiting_review'}))
        args = self.root, 'change:chg-001'
        token = im.retrieve(*args)['fingerprint']
        draft = change.read_text(encoding='utf8').replace('revision: 7', 'revision: 8')
        draft = draft.replace('Discovery | awaiting_review', 'Discovery | completed')
        decision = dict(id='accept-01', kind='decision', authority='model', refs=[],
                        content=dict(answer='Approved', accepted_phase='01'))
        delta = dict(phase='01', status='COMPLETED', changes=[decision], evidence=[],
                     artifacts=[], affected_ids=[], gaps=[], question=None, next_action=None)
        for authority in ('model', 'human'):
            decision['authority'] = authority
            with self.assertRaisesRegex(ValueError, 'awaiting_review'):
                im.publish(*args, draft, delta, token)
        delta['evidence'] = [dict(locator='meeting:review-1', affected_ids=['accept-01'])]
        im.publish(*args, draft, delta, token)

    def test_phase_completion_supports_auditable_delegated_human_authority(self):
        import initiative_memory as im
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block(phases={'Discovery': 'awaiting_review'}))
        args = self.root, 'change:chg-001'
        token = im.retrieve(*args)['fingerprint']
        draft = change.read_text(encoding='utf8').replace('revision: 7', 'revision: 8')
        draft = draft.replace('Discovery | awaiting_review', 'Discovery | completed')
        base_evidence = [dict(locator='decision:operator-2026-12-31', affected_ids=['accept-01'])]

        # Missing delegated_by or missing direct_human_review=False must fail.
        for bad_content in (
            dict(answer='Delegated acceptance', accepted_phase='01'),
            dict(answer='Delegated acceptance', accepted_phase='01', delegated_by='decision:operator-2026-12-31'),
            dict(answer='Delegated acceptance', accepted_phase='01', delegated_by='decision:operator-2026-12-31', direct_human_review=True),
            dict(answer='Delegated acceptance', accepted_phase='01', delegated_by='', direct_human_review=False),
        ):
            decision = dict(id='accept-01', kind='decision', authority='delegated-human', refs=[], content=bad_content)
            delta = dict(phase='01', status='COMPLETED', changes=[decision], evidence=base_evidence,
                         artifacts=[], affected_ids=['change:chg-001'], gaps=[], question=None, next_action=None)
            with self.assertRaises(ValueError):
                im.publish(*args, draft, delta, token)

        # Complete delegated-human record without linked evidence must still fail.
        valid_decision = dict(
            id='accept-01', kind='decision', authority='delegated-human', refs=[],
            content=dict(answer='Delegated acceptance', accepted_phase='01',
                         delegated_by='decision:operator-2026-12-31', direct_human_review=False),
        )
        unlinked = dict(phase='01', status='COMPLETED', changes=[valid_decision], evidence=[],
                        artifacts=[], affected_ids=['change:chg-001'], gaps=[], question=None, next_action=None)
        with self.assertRaisesRegex(ValueError, 'awaiting_review'):
            im.publish(*args, draft, unlinked, token)

        # Complete auditable delegated-human acceptance succeeds and preserves disclosure.
        linked = dict(unlinked, evidence=base_evidence)
        im.publish(*args, draft, linked, token)
        records = im.retrieve(*args)['records']
        saved = next(r for r in records if r['id'] == 'accept-01')
        self.assertEqual('delegated-human', saved['authority'])
        self.assertEqual('decision:operator-2026-12-31', saved['content']['delegated_by'])
        self.assertIs(False, saved['content']['direct_human_review'])

    def test_markdown_structure_rejects_duplicate_h2_sections(self):
        md = (
            '# Title\n\n'
            '## NEXT ACTION\nFirst.\n\n'
            '## NEXT ACTION\nSecond.\n'
        )
        with self.assertRaisesRegex(ValueError, 'duplicate NEXT ACTION section'):
            m.markdown_structure(md)

    def test_phase_completion_blocks_unpromoted_partial_decisions(self):
        import initiative_memory as im
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block(phases={'Discovery': 'awaiting_review'}))
        args = self.root, 'change:chg-001'
        token = im.retrieve(*args)['fingerprint']
        blocked_draft = change.read_text(encoding='utf8').replace('revision: 7', 'revision: 8')
        partial_decision = dict(id='decision:book-fields', kind='decision', authority='human', refs=[],
                                content=dict(answer='title and ISBN'))
        blocked_delta = dict(phase='01', status='BLOCKED', changes=[partial_decision],
                             evidence=[dict(locator='scope:chg-001#q01', affected_ids=['decision:book-fields'])],
                             artifacts=[], affected_ids=['change:chg-001'], gaps=['Review'],
                             question='Approve discovery?', next_action='Await approval')
        res = im.publish(*args, blocked_draft, blocked_delta, token)

        complete_draft = change.read_text(encoding='utf8').replace('revision: 8', 'revision: 9')
        complete_draft = complete_draft.replace('Discovery | awaiting_review', 'Discovery | completed')
        accept = dict(id='decision:accept-01', kind='decision', authority='human', refs=[],
                      content=dict(answer='Approved', accepted_phase='01'))
        complete_delta = dict(phase='01', status='COMPLETED', changes=[accept],
                              evidence=[dict(locator='scope:chg-001#accept-01', affected_ids=['decision:accept-01'])],
                              artifacts=[], affected_ids=['change:chg-001'], gaps=[], question=None, next_action=None)
        with self.assertRaisesRegex(ValueError, 'promote partial human decisions.*decision:book-fields'):
            im.publish(*args, complete_draft, complete_delta, res['fingerprint'])

        complete_delta['changes'] = [partial_decision, accept]
        published = im.publish(*args, complete_draft, complete_delta, res['fingerprint'])
        ids = {r['id'] for r in published['records']}
        self.assertTrue({'decision:book-fields', 'decision:accept-01'}.issubset(ids))

    def test_design_and_synthesis_completion_gates(self):
        import initiative_memory as im
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block(
            {'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none'},
            {'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
             'Design': 'awaiting_review', 'Assessment': 'pending', 'Sequencing': 'pending',
             'Prototyping': ('skipped', 'API only'), 'Synthesis': 'pending', 'Handoff': 'pending'}))
        args = self.root, 'change:chg-001'
        token = im.retrieve(*args)['fingerprint']

        design_draft = change.read_text(encoding='utf8').replace('revision: 7', 'revision: 8')
        design_draft = design_draft.replace('Design | awaiting_review', 'Design | completed')
        accept_design = dict(id='decision:accept-04', kind='decision', authority='human', refs=[],
                             content=dict(answer='Approved', accepted_phase='04'))
        design_delta = dict(phase='04', status='COMPLETED', changes=[accept_design],
                            evidence=[dict(locator='scope:chg-001#accept-04', affected_ids=['decision:accept-04'])],
                            artifacts=[], affected_ids=['change:chg-001'], gaps=[], question=None, next_action=None)
        with self.assertRaisesRegex(ValueError, 'Design:.*functionality and pbi.*PBB'):
            im.publish(*args, design_draft, design_delta, token)

        fn = dict(id='functionality:book-01', kind='functionality', authority='human', refs=[],
                  content=dict(action='Create book', benefits='Catalog', basis='Q01'))
        pbi = dict(id='pbi:book-01', kind='pbi', authority='human', refs=['functionality:book-01'],
                   content=dict(description='Create book', outcome='Book saved', benefit='Catalog',
                                journey_step=1, dependencies=[], acceptance=['Unique ISBN'],
                                readiness='ready_for_refinement', origin='Q01', next_action='Sequence'))
        design_delta['changes'] = [fn, pbi, accept_design]
        res = im.publish(*args, design_draft, design_delta, token)

        synth_draft = change.read_text(encoding='utf8').replace('revision: 8', 'revision: 9')
        synth_draft = synth_draft.replace('Synthesis | pending', 'Synthesis | completed')
        accept_synth = dict(id='decision:accept-08', kind='decision', authority='human', refs=[],
                            content=dict(answer='Approved', accepted_phase='08'))
        synth_delta = dict(phase='08', status='COMPLETED', changes=[accept_synth],
                           evidence=[dict(locator='scope:chg-001#accept-08', affected_ids=['decision:accept-08'])],
                           artifacts=[], affected_ids=['change:chg-001'], gaps=[], question=None, next_action=None)
        with self.assertRaisesRegex(ValueError, 'Synthesis:.*PBB'):
            im.publish(*args, synth_draft, synth_delta, res['fingerprint'])

        synth_with_pbb = (synth_draft
                          .replace('- PBB ID: none', '- PBB ID: book-catalog')
                          .replace('- Artifact: none', '- Artifact: unpinned:00-project-status/pbb/chg-001/book-catalog/PBB.md')
                          .replace('- Artifact availability: none', '- Artifact availability: local_only'))
        im.publish(*args, synth_with_pbb, synth_delta, res['fingerprint'])

    def test_bootstrap_preflight(self):
        import initiative_memory as im
        self.checkout_domain()
        phases = dict.fromkeys(m.UPSTREAM_PHASES, 'pending')
        cp = self.checkpoint_block({'Current phase':'bootstrap', 'Latest milestone':'M00'}, phases)
        draft = self.write_upstream_change(checkpoint=cp).read_text(encoding='utf8')
        args = self.root, 'change:chg-001'
        with self.assertRaisesRegex(ValueError, 'DELIVERY PROGRESS'):
            im.prepare_bootstrap(*args, draft.replace('## DELIVERY PROGRESS', '## OTHER'))
        self.assertEqual(im.prepare_bootstrap(*args, draft), draft)

    def test_new_history_uses_runtime_date(self):
        from datetime import date
        old = '## HISTORY\n- 2020-01-01 [unknown]: prior\n'
        draft = old + '- 1999-01-01 [ai-agent]: reviewed evidence from 2010-01-01\n'
        expected = draft.replace('1999-01-01', date.today().isoformat())
        self.assertEqual(m.stamp_history(old, draft), expected)
        self.assertEqual(m.stamp_history(expected, draft), expected)

    def test_initiative_history_without_canvas(self):
        import initiative_memory as im
        self.checkout_domain()
        change = self.write_upstream_change()
        args = self.root, 'change:chg-001'
        delta = dict(phase='01', status='COMPLETED', changes=[dict(
            id='Q01', kind='decision', authority='user', refs=[], content={'answer':'7 days'})],
            evidence=[], artifacts=[], affected_ids=['Q01'], gaps=[], question=None, next_action=None)
        token = im.retrieve(*args)['fingerprint']
        candidate = change.read_text(encoding='utf8').replace('revision: 7', 'revision: 8')
        with self.assertRaises(ValueError):
            im.publish(*args, candidate, dict(delta, changes=[{}]), token)
        with patch.object(im.graph, 'publish_indexes', side_effect=ValueError('failure')):
            with self.assertRaises(ValueError):
                im.publish(*args, candidate, delta, token)
        self.assertEqual(im.retrieve(*args)['fingerprint'], token)
        first = im.publish(*args, candidate, delta, token)
        self.assertEqual(im.publish(*args, candidate, delta, token), first)
        with self.assertRaises(ValueError):
            im.publish(*args, candidate, dict(delta, phase='02'), token)
        candidate = change.read_text(encoding='utf8').replace('revision: 8', 'revision: 9')
        delta['changes'][0]['content']['answer'] = '15 days'
        im.publish(*args, candidate, dict(delta, status='BLOCKED'), first['fingerprint'])
        packet = im.retrieve(*args)
        self.assertEqual(packet['records'][0]['content']['answer'], '7 days')
        self.assertEqual(len(packet['history']), 2)
        self.assertEqual(m.reconcile(self.root), ([], []))
        backlog = self.root / m.BACKLOG_ROOT / 'unrelated' / 'PBB.md'
        backlog.parent.mkdir(parents=True)
        backlog.write_bytes(b'\xff')
        self.assertEqual(im.retrieve(*args), packet)
        m.change_plan(*args)
        backlog.unlink()
        entry = next((self.root / '00-project-status/initiatives/chg-001').glob('*.json'))
        entry.write_text('{}')
        with self.assertRaisesRegex(ValueError, 'initiative'):
            m.reconcile(self.root)

    def test_early_prototype_preserves_discovery(self):
        import initiative_memory as im
        previous = dict(current_phase='discovery', milestone='M01', phases={'discovery':'awaiting_review'})
        im.preserve_active_phase(previous, dict(previous, prototype='pending_review'))
        with self.assertRaisesRegex(ValueError, 'Preserve active phase'):
            im.preserve_active_phase(previous, dict(previous, current_phase='prototyping', milestone='M07'))

    def test_prototype_preparation_guards(self):
        import business_design as design
        import workspace_temp as temp
        import handoff
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
        }))
        args = self.root, 'change:chg-001'
        with self.assertRaises(ValueError):
            design.prepare(*args, 'missing', 'demo', 'static', None)
        self.assertFalse((self.root / '.temp').exists())
        with self.assertRaises(ValueError):
            design.prepare(*args, 'none', 'demo', 'functional', None)
        work = temp.create(*args)
        temp.cancel(*args, work)
        self.assertFalse(work.exists())
        result = design.prepare(*args, 'none', 'demo', 'static', None)
        with self.assertRaises(ValueError):
            temp.cancel(*args, Path(result['work']))
        folder = Path(result['destination'])
        (folder / 'index.html').write_text('<script>alert(1)</script>')
        (folder / 'README.md').write_text('Behavior: static\n## Structural Specification\nExample')
        with self.assertRaisesRegex(ValueError, 'Static'):
            design.check_behavior(design.files(folder), 'static')
        packet = handoff.assess(self.root, m.read_record(self.root, change), [])
        self.assertFalse(packet['handoff_eligible'])
        self.assertFalse(packet['development_authorized'])
        self.assertTrue(packet['blockers'])

    def test_owned_temp_cleanup_and_recovery(self):
        import workspace_temp as temp
        args = self.root, 'change:chg-001'
        first = temp.create(*args)
        other = temp.create(*args)
        candidate = first / 'candidate.md'
        candidate.write_bytes(b'old')
        self.assertEqual(m.build(self.root)['.graph.json']['version'], 1)
        with self.assertRaises(ValueError):
            temp.cleanup(*args, first)
        receipt = temp.capture(*args, [candidate])
        candidate.write_bytes(b'new')
        self.assertIn('cleanupPending', temp.finish(*args, receipt))
        self.assertEqual(candidate.read_bytes(), b'new')
        candidate.write_bytes(b'old')
        temp.cleanup(*args, first)
        self.assertFalse(first.exists())
        self.assertTrue(other.exists())
        with self.assertRaises(ValueError):
            temp.capture(self.root, 'change:other', [other / 'candidate.md'])

    def test_owned_temp_cleans_pbb_staging_files_alongside_package(self):
        import workspace_temp as temp
        args = self.root, 'change:chg-001'
        op = temp.create(*args)
        pkg = op / 'package'
        pkg.mkdir()
        (pkg / 'PBB.md').write_text('# PBB\n', encoding='utf8')
        (op / 'retrieved.json').write_text('{"status":"COMPLETED"}\n', encoding='utf8')
        (op / 'projection.json').write_text('{"title":"CMS"}\n', encoding='utf8')
        receipt = temp.capture(*args, [pkg])
        result = temp.finish(*args, receipt)
        self.assertEqual({}, result)
        self.assertFalse(op.exists())

        # Unrecognized extra files must still be preserved with cleanupPending.
        op2 = temp.create(*args)
        pkg2 = op2 / 'package'
        pkg2.mkdir()
        (pkg2 / 'PBB.md').write_text('# PBB\n', encoding='utf8')
        (op2 / 'notes.txt').write_text('keep me\n', encoding='utf8')
        receipt2 = temp.capture(*args, [pkg2])
        result2 = temp.finish(*args, receipt2)
        self.assertIn('cleanupPending', result2)
        self.assertTrue((op2 / 'notes.txt').is_file())

    def test_register_direct_prototype(self):
        import business_design as design
        import workspace_temp as temp
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
        }))
        args = self.root, 'change:chg-001', 'none'
        operation = temp.create(*args[:2])
        variant = design.reserve(*args, operation, 'example')
        with self.assertRaises((ValueError, FileExistsError)):
            design.reserve(*args, operation, 'example')
        (variant / 'README.md').write_text('[Open](index.html)\n## Structural Specification\nScreens')
        candidate = operation / 'candidate.md'
        content = change.read_text(encoding='utf8').replace('Checkpoint revision: 7', 'Checkpoint revision: 8')
        content = content.replace('- Consolidation:', '- Prototype: 03-product/design/prototypes/chg-001/example/README.md (high, static, pending_review)\n- Consolidation:')
        candidate.write_text(content.replace('docs/pbb/checkout-fast/PBB.md', '01-business/capabilities/checkout.md'), encoding='utf8')
        with self.assertRaises(ValueError):
            design.register(*args, candidate, design.snapshot(*args))
        (variant / 'index.html').write_text('<main>Ready</main>')
        token = design.snapshot(*args)
        (variant / 'index.html').write_text('<main>Changed</main>')
        with self.assertRaises(ValueError):
            design.register(*args, candidate, token)
        design.register(*args, candidate, design.snapshot(*args))
        design.verify(*args[:2])
        self.assertTrue((variant / 'index.html').exists())
        self.assertIn('pending_review', change.read_text())

    def test_design_round_trip_conflict_and_recovery(self):
        import business_design as design
        self.checkout_domain()
        change = self.write_upstream_change()
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            package = work / 'checkout-fast'
            variant = package / 'ui-prototype/main'
            variant.mkdir(parents=True)
            (variant / 'README.md').write_text('[Backlog](../../PBB.md)\n## Structural Specification\nScreen', encoding='utf8')
            (variant / 'index.html').write_text('<main>Test</main>', encoding='utf8')
            (package / 'PBB.md').write_text('# Checkout\nPBB-Contract: 2\n[Review](ui-prototype/main/README.md#screen)', encoding='utf8')
            candidate = work / 'candidate.md'
            content = change.read_text(encoding='utf8').replace('docs/pbb/', '00-project-status/pbb/chg-001/')
            content = content.replace('Checkpoint revision: 7', 'Checkpoint revision: 8')
            content = content.replace('## HISTORY', '## HISTORY\n- TODAY [ai-agent]: Package published')
            content = content.replace('- Consolidation:', '- Prototype: 03-product/design/prototypes/chg-001/main/README.md (high, static, pending_review)\n- Consolidation:')
            candidate.write_text(content, encoding='utf8')
            args = (self.root, 'change:chg-001', 'checkout-fast')
            token = design.snapshot(*args)
            candidate.write_text(content.replace('Design | in_progress', 'Design | completed'), encoding='utf8')
            with self.assertRaisesRegex(ValueError, 'awaiting_review'):
                design.publish(*args, package, candidate, token)
            self.assertEqual(token, design.snapshot(*args))
            candidate.write_text(content, encoding='utf8')
            with patch.object(design, 'verify', side_effect=ValueError('interrupted')):
                with self.assertRaisesRegex(ValueError, 'interrupted'):
                    design.publish(*args, package, candidate, token)
            self.assertEqual(token, design.snapshot(*args))
            design.publish(*args, package, candidate, token)
            design.verify(self.root, 'change:chg-001')
            self.assertNotIn('TODAY', change.read_text(encoding='utf8'))
            self.assertTrue((self.root / '00-project-status/pbb/chg-001/checkout-fast/PBB.md').is_file())
            package.rename(work / 'discarded')
            design.export(*args, package)
            self.assertEqual((work / 'discarded/PBB.md').read_bytes(), (package / 'PBB.md').read_bytes())
            self.assertEqual('[Backlog](../../PBB.md)\n## Structural Specification\nScreen', (variant / 'README.md').read_text(encoding='utf8'))
            token = design.snapshot(*args)
            (self.root / '03-product/design/prototypes/chg-001/main/index.html').unlink()
            with self.assertRaisesRegex(ValueError, 'changed'):
                design.publish(*args, package, candidate, token)
            with self.assertRaisesRegex(ValueError, 'index.html'):
                design.verify(self.root, 'change:chg-001')

    def test_design_standalone_publish_and_export(self):
        import business_design as design
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
        }))
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder) / 'work'
            variant = work / 'ui-prototype/example'
            variant.mkdir(parents=True)
            (variant / 'README.md').write_text('[Open](index.html)\n## Structural Specification\nScreen', encoding='utf8')
            (variant / 'index.html').write_text('<img src="logo.png">', encoding='utf8')
            candidate = work.parent / 'draft.md'
            content = change.read_text(encoding='utf8').replace('Checkpoint revision: 7', 'Checkpoint revision: 8')
            content = content.replace('- Consolidation:', '- Prototype: 03-product/design/prototypes/chg-001/example/README.md (high, static, pending_review)\n- Consolidation:')
            content = content.replace('docs/pbb/checkout-fast/PBB.md', '01-business/capabilities/checkout.md')
            candidate.write_text(content, encoding='utf8')
            args = (self.root, 'change:chg-001', 'none')
            token = design.snapshot(*args)
            with self.assertRaisesRegex(ValueError, 'logo.png'):
                design.publish(*args, work, candidate, token)
            (variant / 'logo.png').write_bytes(b'asset')
            candidate.write_text(content + '\n<!-- semantic-rev: 7 -->\n', encoding='utf8')
            with self.assertRaisesRegex(ValueError, 'initiative'):
                design.publish(*args, work, candidate, token)
            candidate.write_text(content, encoding='utf8')
            result = design.publish(*args, work, candidate, token)
            self.assertEqual(result, design.publish(*args, work, candidate, token))
            target = work.parent / 'copy'
            design.export(*args, target)
            self.assertEqual(b'asset', (target / 'ui-prototype/example/logo.png').read_bytes())

    def test_design_rejects_prototype_without_structural_specification(self):
        import business_design as design
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
        }))
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder) / 'work'
            variant = work / 'ui-prototype/layout'
            variant.mkdir(parents=True)
            (variant / 'README.md').write_text('# Summary only\n[Open](index.html)\n', encoding='utf8')
            (variant / 'index.html').write_text('<main>Layout</main>', encoding='utf8')
            candidate = work.parent / 'draft.md'
            content = change.read_text(encoding='utf8').replace('Checkpoint revision: 7', 'Checkpoint revision: 8')
            content = content.replace('- Consolidation:', '- Prototype: 03-product/design/prototypes/chg-001/layout/README.md (medium, static, pending_review)\n- Consolidation:')
            candidate.write_text(content.replace('docs/pbb/checkout-fast/PBB.md', '01-business/capabilities/checkout.md'), encoding='utf8')
            args = (self.root, 'change:chg-001', 'none')
            with self.assertRaisesRegex(ValueError, 'Missing structural specification'):
                design.publish(*args, work, candidate, design.snapshot(*args))
            (variant / 'README.md').write_text(
                '# Layout\n[Open](index.html)\n## Structural Specification\n### Visual Specification\n',
                encoding='utf8',
            )
            design.publish(*args, work, candidate, design.snapshot(*args))
            published_readme = self.root / '03-product/design/prototypes/chg-001/layout/README.md'
            published_readme.write_text('# Summary only\n[Open](index.html)\n', encoding='utf8')
            with self.assertRaisesRegex(ValueError, 'Missing structural specification'):
                design.verify(self.root, 'change:chg-001')

    def test_publish_and_verify_enforce_static_behavior_and_block_embedded_active_content(self):
        import business_design as design
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
        }))
        args = (self.root, 'change:chg-001', 'none')
        payloads = [
            ('script-tag', '<script>alert(1)</script>'),
            ('srcdoc-encoded', '<iframe srcdoc="&lt;script&gt;alert(1)&lt;/script&gt;"></iframe>'),
            ('iframe-data-url', '<iframe src="data:text/html,<script>alert(1)</script>"></iframe>'),
            ('anchor-data-url', '<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">open</a>'),
            ('object-data-url', '<object data="data:text/html,<script>alert(1)</script>"></object>'),
            ('svg-slash-handler', '<svg/onload=alert(1)></svg>'),
            ('entity-js-href', '<a href="&#106;avascript:alert(1)">go</a>'),
            ('meta-refresh', '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">'),
        ]
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder) / 'work'
            variant = work / 'ui-prototype/static-check'
            variant.mkdir(parents=True)
            candidate = work.parent / 'draft.md'
            content = change.read_text(encoding='utf8').replace('Checkpoint revision: 7', 'Checkpoint revision: 8')
            content = content.replace(
                '- Consolidation:',
                '- Prototype: 03-product/design/prototypes/chg-001/static-check/README.md (high, static, pending_review)\n- Consolidation:',
            )
            candidate.write_text(
                content.replace('docs/pbb/checkout-fast/PBB.md', '01-business/capabilities/checkout.md'),
                encoding='utf8',
            )
            (variant / 'README.md').write_text(
                'Behavior: static\n[Open](index.html)\n## Structural Specification\nScreen\n',
                encoding='utf8',
            )
            for label, html in payloads:
                with self.subTest(payload=label):
                    (variant / 'index.html').write_text(html, encoding='utf8')
                    with self.assertRaisesRegex(ValueError, 'Static'):
                        design.publish(*args, work, candidate, design.snapshot(*args))

            # Mismatched README behavior vs checkpoint behavior is rejected on publish.
            (variant / 'index.html').write_text('<main>Clean</main>', encoding='utf8')
            (variant / 'README.md').write_text(
                'Behavior: scripted\n[Open](index.html)\n## Structural Specification\nScreen\n',
                encoding='utf8',
            )
            with self.assertRaisesRegex(ValueError, 'Behavior'):
                design.publish(*args, work, candidate, design.snapshot(*args))

            # Clean static prototype publishes successfully.
            (variant / 'README.md').write_text(
                'Behavior: static\n[Open](index.html)\n## Structural Specification\nScreen\n',
                encoding='utf8',
            )
            design.publish(*args, work, candidate, design.snapshot(*args))
            design.verify(self.root, 'change:chg-001')

            # Tampering published static HTML or adding a script fails verify().
            published_html = self.root / '03-product/design/prototypes/chg-001/static-check/index.html'
            for label, html in payloads[:3]:
                with self.subTest(verify_payload=label):
                    published_html.write_text(html, encoding='utf8')
                    with self.assertRaisesRegex(ValueError, 'Static'):
                        design.verify(self.root, 'change:chg-001')
            published_html.write_text('<main>Clean</main>', encoding='utf8')
            (published_html.parent / 'app.js').write_text('console.log(1);', encoding='utf8')
            with self.assertRaisesRegex(ValueError, 'Static'):
                design.verify(self.root, 'change:chg-001')

    def test_design_rejects_cross_change_package(self):
        import business_design as design
        self.checkout_domain()
        self.write_upstream_change()
        self.write_upstream_change('00-project-status/changes/chg-002.md', 'change:chg-002')
        with self.assertRaisesRegex(ValueError, 'already owned'):
            design.snapshot(self.root, 'change:chg-002', 'checkout-fast')

    def test_design_rejects_legacy_publication_and_missing_review(self):
        import business_design as design
        self.checkout_domain()
        self.write_upstream_change()
        with self.assertRaisesRegex(ValueError, 'Artifact'):
            design.verify(self.root, 'change:chg-001')
        for review in ('', ', changes_requested'):
            self.write_upstream_change(checkpoint=self.checkpoint_block(
                phases={'Prototyping': 'completed'}, extra_bullets=[
                    f'- Prototype: 03-product/design/prototypes/chg-001/main/README.md (high, static{review})',
                ]))
            with self.assertRaisesRegex(ValueError, 'reviewed'):
                m.build(self.root)

    def test_previous_backlog_is_exportable_for_migration(self):
        import business_design as design
        self.checkout_domain()
        change = self.write_upstream_change()
        legacy = '03-product/design/backlogs/checkout-fast/PBB.md'
        entry = self.root / legacy
        entry.parent.mkdir(parents=True)
        entry.write_text('# Checkout\nPBB-Contract: 2\n', encoding='utf8')
        change.write_text(change.read_text(encoding='utf8').replace('docs/pbb/checkout-fast/PBB.md', legacy), encoding='utf8')
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder) / 'export'
            args = (self.root, 'change:chg-001', 'checkout-fast')
            token = design.export(*args, work)
            candidate = work.parent / 'candidate.md'
            target = '00-project-status/pbb/chg-001/checkout-fast/PBB.md'
            candidate.write_text(change.read_text(encoding='utf8').replace(legacy, target).replace(
                'Checkpoint revision: 7', 'Checkpoint revision: 8'), encoding='utf8')
            design.publish(*args, work, candidate, token)
            self.assertEqual(entry.read_bytes(), (self.root / target).read_bytes())

    def test_business_design_backlog_is_an_attachment_and_has_canonical_locator(self):
        self.checkout_domain()
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        (package / 'flows').mkdir(parents=True)
        (package / 'PBB.md').write_text('# Checkout\n\nPBB-Contract: 2\n', encoding='utf-8')
        (package / 'flows/FL01.md').write_text('# Checkout flow\n', encoding='utf-8')
        locator = 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md'
        path = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Artifact': locator, 'Artifact availability': 'local_only',
        }))
        m.build(self.root)
        self.assertEqual(locator, m.read_record(self.root, path)['upstream']['artifact'])
        self.assertIsNone(m.read_record(self.root, package / 'flows/FL01.md'))
        self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Artifact': locator.replace('chg-001', 'chg-002'), 'Artifact availability': 'local_only',
        }))
        with self.assertRaisesRegex(ValueError, 'Artifact path'):
            m.build(self.root)

        self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Artifact': locator.replace('PBB.md', 'flows/FL01.md'),
            'Artifact availability': 'local_only',
        }))
        with self.assertRaisesRegex(ValueError, 'Artifact path must reference'):
            m.build(self.root)

    def test_canonical_standalone_prototype_needs_no_pbb_artifact(self):
        self.checkout_domain()
        prototype = '03-product/design/prototypes/chg-001/main/README.md'
        (self.root / prototype).parent.mkdir(parents=True)
        (self.root / prototype).write_text('# Prototype\n', encoding='utf-8')
        path = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'prototype', 'Current phase': 'prototyping', 'Latest milestone': 'M00',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
        }, {'Prototyping': 'awaiting_review'}, extra_bullets=[
            f'- Prototype: {prototype} (high, static, pending_review)',
        ]))
        m.build(self.root)
        self.assertEqual(prototype, m.read_record(self.root, path)['upstream']['prototype_detail']['path'])

        self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'prototype', 'Current phase': 'prototyping', 'Latest milestone': 'M00',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
        }, {'Prototyping': 'awaiting_review'}, extra_bullets=[
            f'- Prototype: business-repo@def789:{prototype} (high, static, pending_review)',
        ]))
        index = m.build(self.root)[m.INITIATIVE_INDEX]
        self.assertEqual(prototype, index['changes']['change:chg-001']['prototype'])

    def test_standalone_prototyping_without_pbb_and_incremental_feedback_loop(self):
        self.checkout_domain()
        # 1. Standalone prototype mode (PBB ID: none, Discovery..Sequencing pending, local unreviewed prototype).
        standalone_pending = {
            'Discovery': 'pending', 'Vision': 'pending', 'Personas': 'pending',
            'Design': 'pending', 'Assessment': 'pending', 'Sequencing': 'pending',
            'Prototyping': 'awaiting_review', 'Synthesis': 'pending', 'Handoff': 'pending',
        }
        p = self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'prototype',
                'Current phase': 'prototyping',
                'Latest milestone': 'M00',
                'Checkpoint revision': '1',
                'PBB ID': 'none',
                'Artifact': 'unpinned:docs/pbb/checkout-ui/ui-prototype/quick/index.html',
                'Artifact availability': 'local_only',
                'Consolidation': 'not_applicable',
            }, standalone_pending, extra_bullets=[
                '- Prototype: unpinned:docs/pbb/checkout-ui/ui-prototype/quick/index.html (medium, scripted, pending_review)',
            ]),
        )
        rec = m.read_record(self.root, p)
        self.assertFalse(rec['upstream']['shared_complete'])
        self.assertEqual('pending_review', rec['upstream']['prototype_detail']['review_status'])
        self.assertFalse(rec['upstream']['prototype_detail']['pinned'])

        # Cannot mark Prototyping completed while review_status is explicitly pending_review.
        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'prototype',
                'Current phase': 'prototyping',
                'Latest milestone': 'M07',
                'Checkpoint revision': '2',
                'PBB ID': 'none',
                'Artifact': 'design-repo@def789:docs/pbb/checkout-ui/ui-prototype/quick/index.html',
                'Artifact availability': 'shared',
                'Consolidation': 'not_applicable',
            }, {**standalone_pending, 'Prototyping': 'completed'}, extra_bullets=[
                '- Prototype: design-repo@def789:docs/pbb/checkout-ui/ui-prototype/quick/index.html (medium, scripted, pending_review)',
            ]),
        )
        with self.assertRaisesRegex(ValueError, 'not pending_review'):
            m.build(self.root)

        # Standalone prototype reviewed and shared without forcing discovery/PBB completion.
        p = self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'prototype',
                'Current phase': 'prototyping',
                'Latest milestone': 'M07',
                'Checkpoint revision': '2',
                'PBB ID': 'none',
                'Artifact': 'design-repo@def789:docs/pbb/checkout-ui/ui-prototype/quick/index.html',
                'Artifact availability': 'shared',
                'Consolidation': 'consolidated',
            }, {**standalone_pending, 'Prototyping': 'completed'}, extra_bullets=[
                '- Prototype: design-repo@def789:docs/pbb/checkout-ui/ui-prototype/quick/index.html (medium, scripted, reviewed)',
            ]),
        )
        rec = m.read_record(self.root, p)
        self.assertTrue(rec['upstream']['shared_complete'])
        self.assertEqual('reviewed', rec['upstream']['prototype_detail']['review_status'])
        self.assertEqual('pending', rec['upstream']['phases']['discovery'])

        # 2. Incremental PBB + unpinned local prototype marks shared_complete False and blocks Handoff completed.
        p = self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'design',
                'Current phase': 'design',
                'Latest milestone': 'M04 (reopened)',
                'Checkpoint revision': '5',
                'PBB ID': 'checkout-fast',
                'Artifact': 'product-design-repo@def789:docs/pbb/checkout-fast/PBB.md',
                'Artifact availability': 'shared',
                'Consolidation': 'pending',
            }, {
                'Design': ('in_progress', 'Reopened from prototype feedback on PBI02'),
                'Prototyping': 'in_progress',
            }, extra_bullets=[
                '- Prototype: unpinned:docs/pbb/checkout-fast/ui-prototype/flow/index.html (high, scripted, changes_requested)',
            ]),
        )
        rec = m.read_record(self.root, p)
        self.assertFalse(rec['upstream']['shared_complete'])
        self.assertEqual('changes_requested', rec['upstream']['prototype_detail']['review_status'])

        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'handoff',
                'Current phase': 'handoff',
                'Latest milestone': 'M09',
                'Checkpoint revision': '6',
                'Consolidation': 'consolidated',
            }, {
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': 'completed', 'Synthesis': 'completed', 'Handoff': 'completed',
            }, extra_bullets=[
                '- Prototype: unpinned:docs/pbb/checkout-fast/ui-prototype/flow/index.html (high, scripted, reviewed)',
                '- Selected PBIs: pbb:checkout-fast:PBI01',
                '- Handoff target: run-downstream',
                '- Handoff authorization: authorized (decision:po-11)',
            ]),
        )
        with self.assertRaisesRegex(ValueError, 'pinned shared Prototype locator'):
            m.build(self.root)

    def test_lean_inception_full_and_selective_progressive_consolidation(self):
        self.checkout_domain()
        # 1. Selective vision mode (M02): Discovery omitted -> stays pending; hypothesis cannot be tagged [Effective].
        vision_claims = [
            {
                'id': 'claim:no-crypto-mvp',
                'subject': 'capability:checkout',
                'relation': None,
                'object': None,
                'statement': 'Checkout Is Not a cryptocurrency wallet and Does Not settle on-chain.',
                'kind': 'requirement',
                'status': 'supported',
                'evidence': [{'kind': 'decision', 'source': 'decision:exec-01', 'locator': 'Vision review M02', 'snapshot': None}],
                'derived_from': [],
                'gap': None,
            },
            {
                'id': 'claim:conversion-target',
                'subject': 'capability:checkout',
                'relation': None,
                'object': None,
                'statement': 'Hypothesis: express checkout increases mobile completion by 12%.',
                'kind': 'hypothesis',
                'status': 'unresolved',
                'evidence': [],
                'derived_from': [],
                'gap': 'Awaiting Wave 1 A/B baseline telemetry.',
            },
        ]
        vision_path = self.root / '01-business/strategy/vision.md'
        vision_path.parent.mkdir(parents=True, exist_ok=True)
        bad_vision = (
            '# Product Vision\n\n```memory\n'
            + json.dumps({'id': 'business:vision', 'type': 'vision', 'scopes': [],
                          'knowledge': {'schema_version': 1, 'claims': vision_claims}})
            + '\n```\n\n## PURPOSE\nProduct vision and Is/Is Not/Does/Does Not guardrails.\n\n## KNOWLEDGE\n'
            + '- **R1** `[Effective]` `[claim:no-crypto-mvp]`\n'
            + '- **R2** `[Effective]` `[claim:conversion-target]`\n\n'
            + '## EVIDENCE\n- decision:exec-01 — executive vision sign-off.\n'
        )
        vision_path.write_text(bad_vision, encoding='utf-8')
        with self.assertRaisesRegex(ValueError, r'cannot be marked \[Effective\]'):
            m.build(self.root)

        vision_path.write_text(
            bad_vision.replace('- **R2** `[Effective]` `[claim:conversion-target]`',
                               '- **R2** `[Hypothesis]` `[claim:conversion-target]`'),
            encoding='utf-8',
        )
        bfp_m02 = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'vision',
                'Current phase': 'vision',
                'Baseline revision': bfp_m02,
                'Last reconciled revision': bfp_m02,
                'Latest milestone': 'M02',
                'Checkpoint revision': '1',
                'PBB ID': 'none',
                'Artifact': 'none',
                'Artifact availability': 'none',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'pending', 'Vision': 'completed', 'Personas': 'pending',
                'Design': 'pending', 'Assessment': 'pending', 'Sequencing': 'pending',
                'Prototyping': 'pending', 'Synthesis': 'pending', 'Handoff': 'pending',
            }),
        )
        m.build(self.root)

        # 2. Full progressive consolidation across Personas/Flows (M03), Design (M04), Assessment (M05), Sequencing (M06), Synthesis (M08).
        self.record('03-product/product-briefs/shopper.md', {'id': 'brief:shopper', 'type': 'brief', 'scopes': ['checkout']})
        self.record('02-processes/checkout/express-flow.md', {'id': 'process:express-checkout', 'type': 'process', 'scopes': ['checkout']})
        self.record('00-project-status/risks.md', {'id': 'status:risks', 'type': 'status', 'scopes': []}, ('PURPOSE', 'KNOWLEDGE', 'EVIDENCE'))
        self.record('00-project-status/dependencies.md', {'id': 'status:dependencies', 'type': 'status', 'scopes': []}, ('PURPOSE', 'KNOWLEDGE', 'EVIDENCE'))
        roadmap = self.root / '00-project-status/roadmap.md'
        roadmap.write_text(
            '# Roadmap Wave Sequencer\n\n```memory\n'
            + json.dumps({'id': 'status:roadmap', 'type': 'status', 'scopes': [],
                          'edges': [{'target': 'change:chg-001', 'relation': 'sequences'},
                                    {'target': 'capability:checkout', 'relation': 'tracks'}]})
            + '\n```\n\n## Wave 1 — MVP\n- Objective: validate one-tap express checkout (`change:chg-001`, `capability:checkout`, status: `in_progress`).\n'
            + '\n## Deferred\n- `pbb:checkout-fast:PBI02` — secondary installment split.\n',
            encoding='utf-8',
        )

        # Sequencing completed with active PBB ID requires Selected PBIs.
        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'sequencing',
                'Current phase': 'sequencing',
                'Latest milestone': 'M06',
                'Consolidation': 'consolidated',
            }, {
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            }),
        )
        with self.assertRaisesRegex(ValueError, 'completed Sequencing with active PBB package requires Selected PBIs'):
            m.build(self.root)

        # Valid M08 Synthesis across all 7 canonical Lean Inception owners (zero MVP-CANVAS.md).
        self.write_upstream_change(
            edges=[
                {'target': 'business:vision', 'relation': 'aligns-with'},
                {'target': 'brief:shopper', 'relation': 'serves'},
                {'target': 'process:express-checkout', 'relation': 'improves'},
                {'target': 'capability:checkout', 'relation': 'evolves'},
                {'target': 'rule:checkout-eligibility', 'relation': 'updates'},
            ],
            checkpoint=self.checkpoint_block({
                'Mode': 'full',
                'Current phase': 'synthesis',
                'Baseline revision': bfp_m02,
                'Last reconciled revision': 'm08-sync',
                'Latest milestone': 'M08',
                'Checkpoint revision': '8',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'Covered by approved design baseline'),
                'Synthesis': 'completed', 'Handoff': 'pending',
            }, extra_bullets=[
                '- Prototype: waived (Covered by approved design baseline)',
                '- Selected PBIs: pbb:checkout-fast:PBI01',
                '- Deferred PBIs: pbb:checkout-fast:PBI02',
            ]),
        )
        bfp_m08 = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        self.assertNotEqual(bfp_m02, bfp_m08)
        m.reconcile(self.root, write=True)
        self.assertEqual(([], []), m.reconcile(self.root))
        plan = m.retrieve_plan(self.root, ['checkout'])
        self.assertIn('00-project-status/roadmap.md', plan['orientation'])
        self.assertEqual(['business:vision'], [g['id'] for g in plan['global_guardrails']])

    def test_prohibited_upstream_and_mvp_canvas_files_rejected(self):
        self.checkout_domain()
        for bad_rel, is_dir in (
            ('docs/upstream', True),
            ('workspaces/upstream', True),
            ('03-product/upstream', True),
            ('UPSTREAM-STATE.json', False),
            ('UPSTREAM.md', False),
            ('MVP-CANVAS.md', False),
            ('03-product/MVP-CANVAS.md', False),
        ):
            with self.subTest(path=bad_rel):
                target = self.root / bad_rel
                if is_dir:
                    target.mkdir(parents=True, exist_ok=True)
                else:
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_text('prohibited\n', encoding='utf-8')
                try:
                    with self.assertRaisesRegex(ValueError, 'Prohibited standalone upstream'):
                        m.build(self.root)
                finally:
                    if is_dir:
                        target.rmdir()
                        if target.parent != self.root and not any(target.parent.iterdir()):
                            target.parent.rmdir()
                    else:
                        target.unlink()

    def test_selective_baseline_drift_invalidates_only_impacted_phases_and_blocks_stale_handoff(self):
        self.checkout_domain()
        vision_p = self.record('01-business/strategy/vision.md', {'id': 'business:vision', 'type': 'vision', 'scopes': []})
        brief_p = self.record('03-product/product-briefs/shopper.md', {'id': 'brief:shopper', 'type': 'brief', 'scopes': ['checkout']})
        rule_p = self.root / '01-business/rules/checkout-eligibility.md'

        fp_v = m.read_record(self.root, vision_p)['fingerprint']
        fp_b = m.read_record(self.root, brief_p)['fingerprint']
        fp_r = m.read_record(self.root, rule_p)['fingerprint']
        bfp_initial = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        snapshots_line = f'- Baseline snapshots: business:vision={fp_v}, brief:shopper={fp_b}, rule:checkout-eligibility={fp_r}'

        self.write_upstream_change(
            edges=[
                {'target': 'business:vision', 'relation': 'aligns-with'},
                {'target': 'brief:shopper', 'relation': 'serves'},
                {'target': 'capability:checkout', 'relation': 'evolves'},
                {'target': 'rule:checkout-eligibility', 'relation': 'updates'},
            ],
            checkpoint=self.checkpoint_block({
                'Mode': 'sequencing',
                'Current phase': 'sequencing',
                'Baseline revision': bfp_initial,
                'Last reconciled revision': bfp_initial,
                'Latest milestone': 'M06',
                'Checkpoint revision': '6',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': 'pending', 'Synthesis': 'pending', 'Handoff': 'pending',
            }, extra_bullets=[
                snapshots_line,
                '- Selected PBIs: pbb:checkout-fast:PBI01',
            ]),
        )

        # Parallel change updates ONLY rule:checkout-eligibility; vision and brief stay untouched.
        rule_p.write_text(
            rule_p.read_text(encoding='utf-8').replace('Example.', '- **R1** `[Effective]`: Cart total > 0.\n- **R2** `[Pending delivery: change:chg-002]`: Allow split card auth.'),
            encoding='utf-8',
        )
        resumed = m.change_plan(self.root, 'change:chg-001')
        rec_info = resumed['reconciliation']
        self.assertTrue(rec_info['scope_baseline_drifted'])
        self.assertEqual(['rule:checkout-eligibility'], [d['id'] for d in rec_info['drifted_records']])
        # Only rule-governed completed phases (design, assessment, sequencing) are stale candidates; discovery, vision, personas stay valid!
        self.assertEqual(['design', 'assessment', 'sequencing'], rec_info['stale_phase_candidates'])

        imp = m.impact_plan(self.root, ['rule:checkout-eligibility'])
        self.assertEqual(['design', 'assessment', 'sequencing'], imp['impacted_changes'][0]['stale_phase_candidates'])

        # Attempting completed M09 Handoff with stale Baseline snapshots or stale 16-hex Last reconciled revision is mechanically blocked.
        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'handoff',
                'Current phase': 'handoff',
                'Baseline revision': bfp_initial,
                'Last reconciled revision': bfp_initial,
                'Latest milestone': 'M09',
                'Checkpoint revision': '7',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'No UI'), 'Synthesis': 'completed', 'Handoff': 'completed',
            }, extra_bullets=[
                snapshots_line,
                '- Selected PBIs: pbb:checkout-fast:PBI01',
                '- Handoff target: scope-refinement',
                '- Handoff authorization: authorized (decision:po-20)',
            ]),
        )
        with self.assertRaisesRegex(ValueError, 'stale baseline snapshot for rule:checkout-eligibility'):
            m.reconcile(self.root, write=True, active_change='change:chg-001')

        # Refreshing snapshots alone while leaving 16-hex Last reconciled revision stale also blocks Handoff.
        fp_r_new = m.read_record(self.root, rule_p)['fingerprint']
        fresh_snaps = f'- Baseline snapshots: business:vision={fp_v}, brief:shopper={fp_b}, rule:checkout-eligibility={fp_r_new}'
        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'handoff',
                'Current phase': 'handoff',
                'Baseline revision': bfp_initial,
                'Last reconciled revision': bfp_initial,
                'Latest milestone': 'M09',
                'Checkpoint revision': '7',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'No UI'), 'Synthesis': 'completed', 'Handoff': 'completed',
            }, extra_bullets=[
                fresh_snaps,
                '- Selected PBIs: pbb:checkout-fast:PBI01',
                '- Handoff target: scope-refinement',
                '- Handoff authorization: authorized (decision:po-20)',
            ]),
        )
        with self.assertRaisesRegex(ValueError, 'stale against current scope baseline'):
            m.reconcile(self.root, write=False, active_change='change:chg-001')

        # Reconciling both snapshots and scope baseline_fingerprint lets M09 Handoff succeed.
        bfp_new = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        chg_p = self.root / '00-project-status/changes/chg-001.md'
        chg_p.write_text(chg_p.read_text(encoding='utf-8').replace(f'Last reconciled revision: {bfp_initial}', f'Last reconciled revision: {bfp_new}'), encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        # Subsequent domain evolution by chg-002 does NOT break repository compilation, while flagging handoff_stale on chg-001.
        rule_p.write_text(rule_p.read_text(encoding='utf-8') + '\n- **R3** `[Pending delivery: change:chg-002]`: Max 3 cards.\n', encoding='utf-8')
        m.reconcile(self.root, write=True)
        self.assertTrue(m.change_plan(self.root, 'change:chg-001')['reconciliation']['handoff_stale'])

    def test_contradictory_parallel_changes_and_cross_change_dependency_classification(self):
        self.checkout_domain()
        # Conflicted ontology claim on rule:checkout-eligibility with two competing sources.
        conflicted_claim = [{
            'id': 'claim:guest-limit',
            'subject': 'capability:checkout',
            'relation': 'constrained_by',
            'object': 'rule:checkout-eligibility',
            'statement': 'Guest checkout threshold under competing proposals ($50 vs $200).',
            'kind': 'requirement',
            'status': 'conflicted',
            'evidence': [
                {'kind': 'specification', 'source': 'pbb:checkout-fast', 'locator': 'Q03 ($200 cap)', 'snapshot': None},
                {'kind': 'specification', 'source': 'pbb:multi-card', 'locator': 'Q01 ($50 cap)', 'snapshot': None},
            ],
            'derived_from': [],
            'gap': 'Risk committee must arbitrate guest checkout cap between chg-001 and chg-002.',
        }]
        rule_p = self.root / '01-business/rules/checkout-eligibility.md'
        rule_p.write_text(
            '# Checkout Eligibility\n\n```memory\n'
            + json.dumps({
                'id': 'rule:checkout-eligibility', 'type': 'rule', 'scopes': ['checkout'],
                'edges': [{'target': 'capability:checkout', 'relation': 'governs'}],
                'routing': {'checkout': {'read': 'must'}},
                'knowledge': {'schema_version': 1, 'claims': conflicted_claim},
            })
            + '\n```\n\n## PURPOSE\nEligibility rules.\n\n## KNOWLEDGE\n- **R1** `[Conflicted]` `[claim:guest-limit]`\n\n'
            + '## EVIDENCE\n- pbb:checkout-fast#Q03 — competing cap.\n',
            encoding='utf-8',
        )
        self.write_upstream_change(
            rel='00-project-status/changes/chg-001.md', cid='change:chg-001',
            checkpoint=self.checkpoint_block({'Consolidation': 'conflict_blocked'}),
        )
        self.write_upstream_change(
            rel='00-project-status/changes/chg-002.md', cid='change:chg-002',
            checkpoint=self.checkpoint_block({
                'PBB ID': 'multi-card',
                'Artifact': 'product-design-repo@aaa111:docs/pbb/multi-card/PBB.md',
                'Consolidation': 'conflict_blocked',
            }),
        )
        # Change with ONLY cross-change edge (no 01-05 domain edge) is rejected.
        chg3_p = self.write_upstream_change(
            rel='00-project-status/changes/chg-003.md', cid='change:chg-003',
            edges=[{'target': 'change:chg-001', 'relation': 'depends-on'}],
            checkpoint=self.checkpoint_block({
                'PBB ID': 'post-checkout',
                'Artifact': 'product-design-repo@bbb222:docs/pbb/post-checkout/PBB.md',
            }),
        )
        with self.assertRaisesRegex(ValueError, 'non-status domain record'):
            m.build(self.root)

        # Adding domain edge alongside cross-change depends-on edge classifies relations accurately.
        self.write_upstream_change(
            rel='00-project-status/changes/chg-003.md', cid='change:chg-003',
            edges=[
                {'target': 'capability:checkout', 'relation': 'evolves'},
                {'target': 'change:chg-001', 'relation': 'depends-on'},
            ],
            checkpoint=self.checkpoint_block({
                'PBB ID': 'post-checkout',
                'Artifact': 'product-design-repo@bbb222:docs/pbb/post-checkout/PBB.md',
            }),
        )
        plan1 = m.change_plan(self.root, 'change:chg-001')
        by_cid = {c['id']: c for c in plan1['concurrent_changes']}
        self.assertEqual('contradictory', by_cid['change:chg-002']['classification'])
        self.assertEqual('dependent', by_cid['change:chg-003']['classification'])
        self.assertEqual([{'record_id': 'rule:checkout-eligibility', 'claim_id': 'claim:guest-limit',
                           'gap': 'Risk committee must arbitrate guest checkout cap between chg-001 and chg-002.'}],
                         plan1['domain_claim_conflicts'])
        chg3_p.unlink()

    def test_concurrent_same_change_merge_and_explicit_failure_states(self):
        self.checkout_domain()
        # Both Participant A and B read chg-001 at Checkpoint revision 2.
        chg_p = self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Current phase': 'vision', 'Latest milestone': 'M01', 'Checkpoint revision': '2',
            }, {'Discovery': 'completed', 'Vision': 'in_progress', 'Personas': 'pending', 'Design': 'pending'}),
            history='- M01: discovery confirmed by team.',
        )
        fp_base = m.read_record(self.root, chg_p)['fingerprint']

        # Participant B writes Vision completion (Checkpoint revision 3).
        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Current phase': 'personas', 'Latest milestone': 'M02', 'Checkpoint revision': '3',
            }, {'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'in_progress', 'Design': 'pending'}),
            history='- M01: discovery confirmed by team.\n- M02: vision guardrails approved by participant B.',
        )
        fp_b = m.read_record(self.root, chg_p)['fingerprint']

        # Participant A runs pre-write optimistic check with stale fp_base -> aborted before overwriting!
        with self.assertRaisesRegex(ValueError, 'Revision mismatch for change:chg-001'):
            m.reconcile(self.root, write=False, expectations=[f'change:chg-001={fp_base}'])

        # Participant A reloads fp_b, preserves B's history & Vision completion, adds Personas completion (rev 4).
        live_text = chg_p.read_text(encoding='utf-8')
        self.assertIn('approved by participant B', live_text)
        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Current phase': 'design', 'Latest milestone': 'M03', 'Checkpoint revision': '4',
            }, {'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed', 'Design': 'in_progress'}),
            history=(
                '- M01: discovery confirmed by team.\n'
                '- M02: vision guardrails approved by participant B.\n'
                '- M03: reconciled B checkpoint and completed personas by participant A.'
            ),
        )
        fp_merged = m.read_record(self.root, chg_p)['fingerprint']
        m.reconcile(self.root, write=True, expectations=[f'change:chg-001={fp_merged}'])
        merged_text = chg_p.read_text(encoding='utf-8')
        self.assertIn('participant B', merged_text)
        self.assertIn('participant A', merged_text)

        # Explicit failure / degraded states never claim shared_complete and block M09 Handoff.
        for over, extra in (
            ({'Consolidation': 'failed'}, []),
            ({}, ['- Sync: failed']),
            ({'Artifact availability': 'unavailable'}, []),
            ({'Last reconciled revision': 'provisional:offline-1'}, ['- Sync: local_only']),
        ):
            with self.subTest(over=over, extra=extra):
                self.write_upstream_change(checkpoint=self.checkpoint_block(over, extra_bullets=extra))
                up = m.read_record(self.root, chg_p)['upstream']
                self.assertFalse(up['shared_complete'])

    def test_handoff_preflight_checks_selection_and_prototype(self):
        import handoff
        prototype = '03-product/design/prototypes/chg-001/preview/README.md'
        readme = self.root / prototype
        readme.parent.mkdir(parents=True)
        readme.write_text('[Play](index.html)', encoding='utf8')
        up = {'prototype_detail': {'path': prototype}}
        sections = {'TRACEABILITY': [f'- Prototype: `{prototype}`']}
        with self.assertRaisesRegex(ValueError, 'index.html'):
            handoff.verify_prototype(self.root, up, sections)
        (readme.parent / 'index.html').write_text('<html></html>', encoding='utf8')
        handoff.verify_prototype(self.root, up, sections)
        with self.assertRaisesRegex(ValueError, 'broken link'):
            handoff.verify_prototype(self.root, up, sections, self.root / 'PBB.md',
                                     '[Prototype](03-product/design/prototypes/chg-001/README.md)')
        sections['TRACEABILITY'] = ['- Prototype: `03-product/design/prototypes/chg-001/README.md`']
        with self.assertRaisesRegex(ValueError, 'TRACEABILITY'):
            handoff.verify_prototype(self.root, up, sections)

        records = {'PBI01': {'Refinement state': 'ready_for_refinement'},
                   'PBI02': {'Refinement state': 'needs_clarification'}}
        up.update(pbb_id='checkout', selected_pbis='all')
        with self.assertRaisesRegex(ValueError, 'PBI02'):
            handoff.verify_selection(up, records)
        up['selected_pbis'] = ['pbb:checkout:PBI01']
        self.assertEqual(handoff.verify_selection(up, records), up['selected_pbis'])
        up['selected_pbis'] = ['pbb:other:PBI01']
        with self.assertRaisesRegex(ValueError, 'other'):
            handoff.verify_selection(up, records)

    def test_handoff_preflight_checks_deferred_ids_without_requiring_readiness(self):
        import handoff
        records = {'PBI01': {'Refinement state': 'ready_for_refinement'},
                   'PBI02': {'Refinement state': 'needs_clarification'}}
        up = dict(pbb_id='checkout', selected_pbis=['pbb:checkout:PBI01'],
                  deferred_pbis=['pbb:checkout:PBI02'])
        self.assertEqual(handoff.verify_selection(up, records), up['selected_pbis'])
        up['deferred_pbis'] += ['pbb:checkout:PBI99', 'pbb:other:PBI02']
        with self.assertRaises(ValueError) as error:
            handoff.verify_selection(up, records)
        self.assertIn('pbb:checkout:PBI99', str(error.exception))
        self.assertIn('pbb:other:PBI02', str(error.exception))
        self.assertNotIn('pbb:checkout:PBI02', str(error.exception))

    def test_handoff_preflight_rejects_answered_next_action(self):
        import handoff
        sections = {'INTERVIEW': ['| Q05 | 09 | answered | Proceed? | Yes | decision:1 |'],
                    'NEXT ACTION': ['Q05 - Obtain authorization']}
        with self.assertRaisesRegex(ValueError, 'Q05'):
            handoff.verify_interview(sections)
        sections['NEXT ACTION'] = ['Review Q06']
        handoff.verify_interview(sections)

    def test_local_handoff_freshness_requires_verified_scope(self):
        self.checkout_domain()
        baseline = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        for revision, sync, stale in ((baseline, 'local_only', False), ('provisional:test', 'local_only', True),
                                      ('1234567890123456', 'local_only', True), (baseline, 'failed', True)):
            with self.subTest(revision=revision, sync=sync):
                checkpoint = self.checkpoint_block({
                    'Mode': 'handoff', 'Current phase': 'handoff', 'Latest milestone': 'M09 (partial)',
                    'Baseline revision': baseline, 'Last reconciled revision': revision,
                    'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
                    'Artifact availability': 'local_only',
                }, {'Handoff': 'awaiting_review'}, extra_bullets=[
                    f'- Sync: {sync}', '- Selected PBIs: all', '- Handoff target: run-downstream',
                    '- Handoff authorization: authorized (decision:test - local_only accepted)'])
                self.write_upstream_change(checkpoint=checkpoint)
                result = m.change_plan(self.root, 'change:chg-001')['reconciliation']
                self.assertTrue(result['remote_provisional'])
                self.assertEqual(stale, result['handoff_stale'])
                self.assertEqual(stale, result['needs_reconciliation'])

    def test_partial_handoff_downstream_feedback_and_explicit_split(self):
        self.checkout_domain()
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        progress_header = '| Qualified PBI / work slice | Project ID | State | Evidence / revision |\n| --- | --- | --- | --- |\n'

        # 1. Partial handoff: PBI01 to run-downstream, PBI02 stays in discovery on the same change.
        chg_p = self.write_upstream_change(
            state='discovery',
            checkpoint=self.handoff_checkpoint(bfp, 'pbb:checkout-fast:PBI01', 'pbb:checkout-fast:PBI02'),
        )
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        packet = m.change_plan(self.root, 'change:chg-001')
        up = packet['change']['upstream']
        self.assertEqual(['pbb:checkout-fast:PBI01'], up['selected_pbis'])
        self.assertEqual(['pbb:checkout-fast:PBI02'], up['deferred_pbis'])
        self.assertEqual('run-downstream', up['handoff_target'])
        self.assertFalse(packet['reconciliation']['handoff_stale'])

        # Promoting the whole change while PBI02 is deferred is rejected.
        for state in ('in_development', 'validated', 'delivered'):
            with self.subTest(state=state):
                self.write_upstream_change(
                    state=state,
                    checkpoint=self.handoff_checkpoint(bfp, 'pbb:checkout-fast:PBI01', 'pbb:checkout-fast:PBI02'),
                )
                with self.assertRaisesRegex(ValueError, 'Deferred PBIs remain in discovery'):
                    m.build(self.root)

        # 2. Downstream delivery evidence returns via business-memory sync on the same change (slice-level progress).
        self.write_upstream_change(
            state='discovery',
            checkpoint=self.handoff_checkpoint(bfp, 'pbb:checkout-fast:PBI01', 'pbb:checkout-fast:PBI02', cp_rev='10'),
            delivery=progress_header
            + '| pbb:checkout-fast:PBI01 | project:payment | validated | repo:company/payment@abc123:docs/product/DECISIONS.md#F01 |\n'
            + '| pbb:checkout-fast:PBI02 | project:payment | discovery | change:chg-001 deferred |',
        )
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        # 3. Explicit human split: PBI02 moves to sibling change; original change may advance.
        self.write_upstream_change(
            rel='00-project-status/changes/chg-001b.md', cid='change:chg-001b', title='Installments split',
            state='discovery',
            edges=[{'target': 'capability:checkout', 'relation': 'evolves'},
                   {'target': 'change:chg-001', 'relation': 'split-from'}],
            checkpoint=self.checkpoint_block({
                'Mode': 'design', 'Current phase': 'design', 'Latest milestone': 'M04 (partial)',
                'Checkpoint revision': '1', 'Consolidation': 'pending',
            }),
        )
        self.write_upstream_change(
            state='in_development',
            checkpoint=self.handoff_checkpoint(bfp, 'pbb:checkout-fast:PBI01', cp_rev='11'),
            delivery=progress_header
            + '| pbb:checkout-fast:PBI01 | project:payment | in_development | repo:company/payment@abc123:docs/product/DECISIONS.md#F01 |',
            history='- M09: handoff PBI01.\n- Split: PBI02 moved to change:chg-001b by decision:po-31.',
        )
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        sib = {c['id']: c for c in m.change_plan(self.root, 'change:chg-001b')['concurrent_changes']}
        self.assertIn('change:chg-001', sib)
        self.assertIn('split-from', sib['change:chg-001']['relations'])

        # 4. run-downstream handoff without Selected PBIs or authorization is rejected.
        self.write_upstream_change(state='discovery', checkpoint=self.checkpoint_block({
            'Mode': 'handoff', 'Current phase': 'handoff',
            'Baseline revision': bfp, 'Last reconciled revision': bfp,
            'Latest milestone': 'M09', 'Checkpoint revision': '12', 'Consolidation': 'consolidated',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': ('skipped', 'Direct handoff check'),
            'Prototyping': ('skipped', 'No UI change'), 'Synthesis': 'completed', 'Handoff': 'completed',
        }, extra_bullets=[
            '- Selected PBIs: none',
            '- Handoff target: run-downstream',
            '- Handoff authorization: authorized (decision:po-30)',
        ]))
        with self.assertRaisesRegex(ValueError, 'requires PBB package and Selected PBIs'):
            m.build(self.root)

    def test_pause_and_direct_development_handoff_targets(self):
        self.checkout_domain()
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']

        # 1. Final vision / pause target succeeds without consumer authorization and without PBB.
        self.write_upstream_change(
            state='discovery',
            checkpoint=self.checkpoint_block({
                'Mode': 'handoff', 'Current phase': 'handoff',
                'Baseline revision': bfp, 'Last reconciled revision': bfp,
                'Latest milestone': 'M09', 'Checkpoint revision': '5',
                'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed', 'Vision': 'completed',
                'Personas': ('skipped', 'Final vision pause'),
                'Design': ('skipped', 'Final vision pause'),
                'Assessment': ('skipped', 'Final vision pause'),
                'Sequencing': ('skipped', 'Final vision pause'),
                'Prototyping': ('skipped', 'No UI scope'),
                'Synthesis': 'completed', 'Handoff': 'completed',
            }, extra_bullets=[
                '- Handoff target: pause',
                '- Handoff authorization: none',
            ]),
        )
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        # 2. Authorized direct-development handoff with reconciled baseline succeeds; missing authorization fails.
        self.write_upstream_change(
            state='ready_for_implementation',
            checkpoint=self.checkpoint_block({
                'Mode': 'handoff', 'Current phase': 'handoff',
                'Baseline revision': bfp, 'Last reconciled revision': bfp,
                'Latest milestone': 'M09', 'Checkpoint revision': '6',
                'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'Backend eligibility fix'),
                'Synthesis': 'completed', 'Handoff': 'completed',
            }, extra_bullets=[
                '- Handoff target: direct-development',
                '- Handoff authorization: authorized (decision:tech-lead-07)',
            ]),
        )
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        rec = m.change_plan(self.root, 'change:chg-001')['change']
        self.assertEqual('direct-development', rec['upstream']['handoff_target'])
        self.assertEqual('authorized (decision:tech-lead-07)', rec['upstream']['handoff_authorization'])

    def test_added_scope_records_superseded_claim_and_compact_concurrent_changes(self):
        self.checkout_domain()
        fp_c = m.read_record(self.root, self.root / '01-business/capabilities/checkout.md')['fingerprint']
        fp_r = m.read_record(self.root, self.root / '01-business/rules/checkout-eligibility.md')['fingerprint']
        bfp_initial = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'design', 'Current phase': 'design',
                'Baseline revision': bfp_initial, 'Last reconciled revision': bfp_initial,
                'Latest milestone': 'M04', 'Checkpoint revision': '4', 'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed', 'Design': 'completed',
            }, extra_bullets=[f'- Baseline snapshots: capability:checkout={fp_c}, rule:checkout-eligibility={fp_r}']),
        )
        # Sibling change adds a new must_read rule in the same scope and holds extra phase notes.
        self.record('01-business/rules/new-auth.md',
                    {'id': 'rule:new-auth', 'type': 'rule', 'scopes': ['checkout'],
                     'routing': {'checkout': {'read': 'must'}}})
        self.write_upstream_change(
            rel='00-project-status/changes/chg-002.md', cid='change:chg-002', title='Sibling auth change',
            checkpoint=self.checkpoint_block(
                {'Mode': 'discovery', 'Current phase': 'discovery', 'Latest milestone': 'M01'},
                {'Discovery': ('completed', 'Long note that should stay out of sibling summary')},
            ),
        )
        m.reconcile(self.root, write=True)
        plan = m.change_plan(self.root, 'change:chg-001')
        self.assertIn('rule:new-auth', [d['id'] for d in plan['reconciliation']['added_scope_records']])
        self.assertTrue(plan['reconciliation']['scope_baseline_drifted'])
        sib = plan['concurrent_changes'][0]
        self.assertNotIn('phase_notes', sib['upstream'])
        self.assertEqual('M01', sib['upstream']['milestone'])

        # Superseded claim status validates with gap and prior evidence.
        legacy_meta = {
            'id': 'rule:legacy', 'type': 'rule', 'scopes': ['checkout'],
            'knowledge': {'schema_version': 1, 'claims': [{
                'id': 'claim:old-rule', 'subject': 'rule:legacy', 'relation': None, 'object': None,
                'statement': 'Legacy rule replaced by rule:new-auth.',
                'kind': 'requirement', 'status': 'superseded',
                'evidence': [{'kind': 'decision', 'source': 'decision:old-1', 'locator': 'Old note', 'snapshot': None}],
                'derived_from': [], 'gap': 'Superseded by decision:sec-1.',
            }]},
        }
        (self.root / '01-business/rules/legacy.md').write_text(
            f'# Legacy\n\n```memory\n{json.dumps(legacy_meta)}\n```\n\n## PURPOSE\nLegacy.\n## KNOWLEDGE\n- **R1** `[Superseded]` `[claim:old-rule]`\n## EVIDENCE\n- `decision:old-1` — old.\n',
            encoding='utf-8',
        )
        m.build(self.root)

    def test_macro_excludes_archived_and_intra_scope_keeps_micro_detail(self):
        self.record('01-business/strategy/vision.md', {'id': 'strategy:vision', 'type': 'strategy', 'scopes': []})
        self.record('01-business/capabilities/catalog.md', {
            'id': 'capability:catalog', 'type': 'capability', 'scopes': ['catalog'],
            'routing': {'catalog': {'read': 'must'}},
        })
        self.record('01-business/rules/catalog-local.md', {
            'id': 'rule:catalog-local', 'type': 'rule', 'scopes': ['catalog'],
            'edges': [{'target': 'capability:catalog', 'relation': 'governs'}],
            'routing': {'catalog': {'read': 'must'}},
        })
        self.record('01-business/rules/shared-rule.md', {
            'id': 'rule:shared-rule', 'type': 'rule', 'scopes': ['catalog', 'cms'],
            'edges': [{'target': 'strategy:vision', 'relation': 'aligns-with'}],
            'routing': {'catalog': {'read': 'must'}, 'cms': {'read': 'optional', 'when': 'When shared'}},
        })
        self.record('01-business/capabilities/cms.md', {'id': 'capability:cms', 'type': 'capability', 'scopes': ['cms']})
        self.write_upstream_change(
            rel='00-project-status/changes/active.md', cid='change:active', title='Active catalog change',
            state='discovery', scopes=['catalog'],
            edges=[{'target': 'capability:catalog', 'relation': 'evolves'}],
            checkpoint=self.checkpoint_block({'Scope': 'catalog'}),
        )
        self.record(
            '00-project-status/changes/archived/done.md',
            {'id': 'change:done', 'type': 'change', 'scopes': ['catalog'], 'state': 'delivered',
             'blocked': False, 'projects': [], 'edges': [{'target': 'capability:catalog', 'relation': 'evolves'}]},
            ('OBJECTIVE', 'CURRENT STATE', 'TRACEABILITY', 'DELIVERY PROGRESS', 'NEXT ACTION', 'BLOCKERS', 'EVIDENCE', 'HISTORY'),
        )
        out = m.build(self.root)
        macro = out['.graph.json']
        macro_ids = {n['id'] for n in macro['nodes']}
        self.assertEqual({'status:overview', 'strategy:vision', 'rule:shared-rule', 'change:active'}, macro_ids)
        self.assertNotIn('change:done', macro_ids)
        self.assertNotIn('capability:catalog', macro_ids)
        self.assertNotIn('rule:catalog-local', macro_ids)
        self.assertEqual(['catalog', 'cms'], [s['id'] for s in macro['scopes']])
        self.assertEqual([{'source': 'rule:shared-rule', 'target': 'strategy:vision', 'relation': 'aligns-with'}], macro['edges'])

        micro_cat = out['02-processes/catalog/.graph.json']
        micro_cat_refs = {n['ref'] for n in micro_cat['nodes']}
        self.assertTrue({'capability:catalog', 'rule:catalog-local', 'rule:shared-rule', 'change:active', 'change:done'} <= micro_cat_refs)
        self.assertEqual(['change:active'], micro_cat['changes']['in_progress'])
        self.assertEqual(['change:done'], micro_cat['changes']['archived'])
        self.assertIn({'source': 'change:done', 'target': 'capability:catalog', 'relation': 'evolves'}, micro_cat['edges'])

        # Retrieval and impact still surface archived reopen candidates and single-scope dependents via Scope Graph edges.
        scoped = m.retrieve_plan(self.root, ['catalog'], history=True)
        self.assertEqual(['change:done'], [c['id'] for c in scoped['changes']['archived']])
        imp = m.impact_plan(self.root, ['capability:catalog'])
        self.assertIn('rule:catalog-local', [r['id'] for r in imp['dependent_records']])
        self.assertIn('change:done', [c['id'] for c in imp['impacted_changes']])
        self.assertIn('change:done', [x['id'] for x in m.find_plan(self.root, ['done'])['matches']])

    def test_canonical_roles_on_records_and_find(self):
        self.record('01-business/capabilities/payment.md', {
            'id': 'capability:payment', 'type': 'capability', 'scopes': ['payment'],
            'roles': ['product-owner', 'business-analyst'],
        })
        self.record('00-project-status/projects/payment.md', {
            'id': 'project:payment', 'type': 'project', 'scopes': ['payment'],
            'repository': 'company/payment', 'roles': ['developer', 'qa-engineer'],
        }, ('RESPONSIBILITY', 'CURRENT STATE', 'EVIDENCE'))
        self.record('00-project-status/changes/chg-roles.md', {
            'id': 'change:chg-roles', 'type': 'change', 'scopes': ['payment'],
            'state': 'discovery', 'blocked': False, 'projects': ['project:payment'],
            'roles': ['product-owner', 'ux-designer'],
            'edges': [{'target': 'capability:payment', 'relation': 'evolves'}],
        }, ('OBJECTIVE', 'CURRENT STATE', 'TRACEABILITY', 'DELIVERY PROGRESS', 'NEXT ACTION', 'BLOCKERS', 'EVIDENCE', 'HISTORY'))
        m.build(self.root)
        po_hits = {x['id'] for x in m.find_plan(self.root, ['product-owner'])['matches']}
        self.assertEqual({'capability:payment', 'change:chg-roles'}, po_hits)
        dev_hits = {x['id'] for x in m.find_plan(self.root, ['developer'])['matches']}
        self.assertEqual({'project:payment'}, dev_hits)

    def test_invalid_or_duplicate_roles_rejected(self):
        self.record('01-business/rules/r1.md', {
            'id': 'rule:r1', 'type': 'rule', 'scopes': ['payment'],
            'roles': ['john.doe@example.com'],
        })
        with self.assertRaisesRegex(ValueError, 'invalid roles'):
            m.build(self.root)
        self.record('01-business/rules/r1.md', {
            'id': 'rule:r1', 'type': 'rule', 'scopes': ['payment'],
            'roles': ['product-owner', 'product-owner'],
        })
        with self.assertRaisesRegex(ValueError, 'invalid roles'):
            m.build(self.root)

    def test_optional_role_on_knowledge_evidence(self):
        p = self.root / '01-business/rules/refund.md'
        p.parent.mkdir(parents=True, exist_ok=True)
        meta = {
            'id': 'rule:refund', 'type': 'rule', 'scopes': ['payment'],
            'knowledge': {
                'schema_version': 1,
                'claims': [{
                    'id': 'claim:refund-window', 'subject': 'rule:refund',
                    'relation': None, 'object': None,
                    'statement': 'Refunds within 7 days.',
                    'kind': 'requirement', 'status': 'supported',
                    'evidence': [{'kind': 'decision', 'source': 'decision:fin-12', 'locator': 'Minute 12', 'snapshot': None, 'role': 'product-owner'}],
                    'derived_from': [], 'gap': None,
                }],
            },
        }
        p.write_text('# Refund\n\n```memory\n' + json.dumps(meta) + '\n```\n\n## PURPOSE\nP.\n\n## KNOWLEDGE\n- **R1** `[Effective]` `[claim:refund-window]`\n\n## EVIDENCE\n- decision:fin-12 — minute.\n', encoding='utf-8')
        m.build(self.root)

        meta['knowledge']['claims'][0]['evidence'][0]['role'] = 'ceo-personal-name'
        p.write_text('# Refund\n\n```memory\n' + json.dumps(meta) + '\n```\n\n## PURPOSE\nP.\n\n## KNOWLEDGE\n- **R1** `[Effective]` `[claim:refund-window]`\n\n## EVIDENCE\n- decision:fin-12 — minute.\n', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'invalid evidence role'):
            m.build(self.root)

    def test_run03_gap_fixes_m09_partial_optional_fp_and_change_id_hint(self):
        self.record('01-business/capabilities/checkout.md', {'id': 'capability:checkout', 'type': 'capability', 'scopes': ['checkout']})
        self.record('01-business/rules/opt.md', {
            'id': 'rule:opt', 'type': 'rule', 'scopes': ['checkout'],
            'routing': {'checkout': {'read': 'optional', 'when': 'When optional applies'}},
        })
        self.write_upstream_change(
            rel='00-project-status/changes/chg-m09p.md', cid='change:chg-m09p', title='Local-only handoff',
            edges=[{'target': 'capability:checkout', 'relation': 'evolves'}],
            checkpoint=self.checkpoint_block(
                {
                    'Mode': 'handoff', 'Current phase': 'handoff', 'Latest milestone': 'M09 (partial)',
                    'PBB ID': 'checkout-mvp', 'Artifact': 'unpinned:docs/pbb/checkout-mvp/PBB.md',
                    'Artifact availability': 'local_only', 'Handoff target': 'scope-refinement',
                    'Handoff authorization': 'authorized (decision:po-local-only)',
                },
                {'Handoff': ('awaiting_review', 'Local-only workspace without VCS commit')},
            ),
        )
        m.reconcile(self.root, write=True)
        scoped = m.retrieve_plan(self.root, ['checkout'])
        opt = next(o for o in scoped['optional_read'] if o['id'] == 'rule:opt')
        self.assertRegex(opt['fingerprint'], r'^[0-9a-f]{16}$')
        with self.assertRaisesRegex(ValueError, 'expected qualified ID like change:<slug>'):
            m.change_plan(self.root, 'chg-m09p')

    def test_prototype_history_valid_lifecycles_and_evidence(self):
        v2 = '03-product/design/prototypes/chg-001/editor-v2/README.md'
        v3 = '03-product/design/prototypes/chg-001/editor-v3/README.md'
        self._write_proto(v2)
        self._write_proto(v3)
        self._write_proto_history_change(
            '00-project-status/changes/archived/chg-001.md', 'change:chg-001', 'delivered',
            [
                '| 03-product/design/prototypes/chg-001/editor-v1/README.md | archived | abc1234 | Superseded by v2 |',
                f'| {v2} | retained | - | Shared reference for page editor |',
                f'| {v3} | active | def5678 | Follow-up draft |',
            ],
            evidence_lines=[
                '- repo:company/domain@abc1234:03-product/design/prototypes/chg-001/editor-v1/README.md — archived snapshot.',
            ],
        )
        records, graphs, orphans = m.scan_domain(self.root)
        self.assertEqual([], orphans)
        hist = records['change:chg-001']['prototype_history']
        self.assertEqual(['archived', 'retained', 'active'], [r['lifecycle'] for r in hist])
        self.assertEqual({}, graphs[m.INITIATIVE_INDEX]['prototypes'])

    def test_prototype_history_rejects_invalid_archived_and_retained_rows(self):
        cases = [
            (
                ['| 03-product/design/prototypes/chg-001/v1/README.md | archived | HEAD | Replaced |'],
                ['- repo:company/domain@HEAD:03-product/design/prototypes/chg-001/v1/README.md — bad.'],
                'immutable hex commit SHA',
            ),
            (
                ['| 03-product/design/prototypes/chg-001/v1/README.md | archived | unpinned | Replaced |'],
                ['- scope:test#R1 — no sha.'],
                'immutable hex commit SHA',
            ),
            (
                ['| 03-product/design/prototypes/chg-001/v1/README.md | archived | abc1234 | - |'],
                ['- repo:company/domain@abc1234:03-product/design/prototypes/chg-001/v1/README.md — no reason.'],
                'requires a Reason',
            ),
            (
                ['| 03-product/design/prototypes/chg-001/v1/README.md | archived | abc1234 | Replaced |'],
                ['- scope:test#R1 — missing repo locator.'],
                'requires a repo:<repository>@abc1234',
            ),
            (
                ['| 03-product/design/prototypes/chg-001/v1/README.md | retained | - | none |'],
                ['- scope:test#R1 — ok.'],
                'requires a Reason',
            ),
            (
                ['| 03-product/design/prototypes/chg-001/v1/README.md | reviewed | abc1234 | Bad lifecycle |'],
                ['- scope:test#R1 — ok.'],
                'invalid prototype lifecycle',
            ),
            (
                ['| 03-product/design/prototypes/chg-001/v1 | active | - | Missing README.md |'],
                ['- scope:test#R1 — ok.'],
                'expected 03-product/design/prototypes/.../README.md',
            ),
        ]
        for idx, (rows, ev, pattern) in enumerate(cases):
            with self.subTest(case=idx):
                self._write_proto_history_change(
                    f'00-project-status/changes/chg-bad-{idx}.md', f'change:chg-bad-{idx}', 'discovery', rows, ev,
                )
                with self.assertRaisesRegex(ValueError, pattern):
                    m.build(self.root)
                (self.root / f'00-project-status/changes/chg-bad-{idx}.md').unlink()

    def test_archived_prototype_cannot_remain_active_in_upstream_checkpoint(self):
        proto = '03-product/design/prototypes/chg-002/editor/README.md'
        self._write_proto(proto)
        cp = self.checkpoint_block(
            {
                'Mode': 'prototype', 'Scope': 'pages', 'Current phase': 'prototyping',
                'Latest milestone': 'M07', 'PBB ID': 'pages-ui',
                'Artifact': 'design-repo@abc1234:docs/pbb/pages-ui/PBB.md',
                'Artifact availability': 'shared',
            },
            {'Prototyping': ('completed', 'Reviewed')},
            [f'- Prototype: {proto} (medium, scripted, reviewed)'],
        )
        self._write_proto_history_change(
            '00-project-status/changes/chg-002.md', 'change:chg-002', 'discovery',
            [f'| {proto} | archived | abc1234 | Superseded |'],
            evidence_lines=[f'- repo:company/domain@abc1234:{proto} — archived.'],
            extra_sections='## UPSTREAM CHECKPOINT\n\n' + cp + '\n\n',
        )
        with self.assertRaisesRegex(ValueError, 'cannot remain the active UPSTREAM CHECKPOINT Prototype'):
            m.build(self.root)

    def test_architecture_attachment_is_non_canonical_and_rejects_memory_block(self):
        self.checkout_domain()
        arch = self.root / '00-project-status/architecture/chg-001/ARCHITECTURE.md'
        arch.parent.mkdir(parents=True, exist_ok=True)
        arch.write_text(
            '# Architecture — chg-001\n\n- Origin change: change:chg-001\n- Status: draft\n\n'
            '## Technical Interview\n| ID | Domain | Status | Question | Answer | Source |\n'
            '| --- | --- | --- | --- | --- | --- |\n'
            '| TD01 | edge | asked | Gateway timeout? | Pending | - |\n',
            encoding='utf-8',
        )
        m.reconcile(self.root, write=True)
        records, graphs, _ = m.scan_domain(self.root)
        self.assertNotIn('00-project-status/architecture/chg-001/ARCHITECTURE.md',
                         [r['path'] for r in records.values()])
        self.assertNotIn('architecture/chg-001', json.dumps(graphs))

        arch.write_text(
            '# Invalid Arch\n\n```memory\n'
            + json.dumps({'id': 'arch:chg-001', 'type': 'decision', 'scopes': ['checkout']})
            + '\n```\n',
            encoding='utf-8',
        )
        with self.assertRaisesRegex(ValueError, 'architecture attachments cannot own memory records'):
            m.read_record(self.root, arch)

    def test_testing_attachment_is_non_canonical_and_rejects_memory_block(self):
        self.checkout_domain()
        plan = self.root / '00-project-status/testing/chg-001/TEST-PLAN.md'
        plan.parent.mkdir(parents=True, exist_ok=True)
        plan.write_text(
            '# Test Plan — chg-001\n\n- Origin change: change:chg-001\n- Status: draft\n\n'
            '## Scenarios\n| ID | Surface | Priority | Scenario | Source | Status | Evidence |\n'
            '| --- | --- | --- | --- | --- | --- | --- |\n'
            '| TC01 | API | high | Checkout rejects invalid card | pbb:checkout:PBI01 | PENDING | - |\n',
            encoding='utf-8',
        )
        m.reconcile(self.root, write=True)
        records, graphs, _ = m.scan_domain(self.root)
        self.assertNotIn('00-project-status/testing/chg-001/TEST-PLAN.md',
                         [r['path'] for r in records.values()])
        self.assertNotIn('testing/chg-001', json.dumps(graphs))

        plan.write_text(
            '# Invalid Test Plan\n\n```memory\n'
            + json.dumps({'id': 'test:chg-001', 'type': 'specification', 'scopes': ['checkout']})
            + '\n```\n',
            encoding='utf-8',
        )
        with self.assertRaisesRegex(ValueError, 'testing attachments cannot own memory records'):
            m.read_record(self.root, plan)

    def test_living_product_testing_record_indexes_in_scope_graph(self):
        self.checkout_domain()
        suite = self.root / '03-product/testing/checkout.md'
        suite.parent.mkdir(parents=True, exist_ok=True)
        suite.write_text(
            '# Checkout Acceptance Scenarios\n\n```memory\n'
            + json.dumps({'id': 'test-suite:checkout', 'type': 'specification', 'scopes': ['checkout']})
            + '\n```\n\n## PURPOSE\nLiving acceptance and regression scenarios for checkout.\n\n'
            '## KNOWLEDGE\n- **TC01** `[Active]`: Should reject expired card at checkout.\n\n'
            '## EVIDENCE\n- Verified via 00-project-status/testing/chg-001/TEST-PLAN.md.\n',
            encoding='utf-8',
        )
        m.reconcile(self.root, write=True)
        _, graphs, _ = m.scan_domain(self.root)
        scope_ids = {n['ref'] for n in graphs['02-processes/checkout/.graph.json']['nodes']}
        self.assertIn('test-suite:checkout', scope_ids)

    def test_handoff_blocks_legacy_targets_for_new_handoffs(self):
        import handoff
        self.checkout_domain()
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        for legacy_target in ('scope-refinement', 'direct-development'):
            change = self.write_upstream_change(
                state='ready_for_implementation',
                checkpoint=self.checkpoint_block({
                    'Mode': 'handoff', 'Current phase': 'handoff',
                    'Baseline revision': bfp, 'Last reconciled revision': bfp,
                    'Latest milestone': 'M09', 'Checkpoint revision': '8',
                    'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                    'Consolidation': 'consolidated',
                }, {
                    'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                    'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                    'Prototyping': ('skipped', 'No UI'), 'Synthesis': 'completed', 'Handoff': 'completed',
                }, extra_bullets=[
                    f'- Handoff target: {legacy_target}',
                    '- Handoff authorization: authorized (decision:po-99)',
                ]),
            )
            m.reconcile(self.root, write=True, active_change='change:chg-001')
            packet = handoff.assess(self.root, m.read_record(self.root, change), [])
            self.assertFalse(packet['handoff_eligible'])
            self.assertTrue(any('route technical work to run-downstream' in b for b in packet['blockers']))

    def test_coverage_flags_prototype_review_status_mismatch(self):
        from graph_coverage import validate_coverage

        proto = '03-product/design/prototypes/chg-001/screen/README.md'
        proto_path = self.root / proto
        proto_path.parent.mkdir(parents=True, exist_ok=True)
        proto_path.write_text(
            '# Prototype\n\n- **review_status:** pending_review\n',
            encoding='utf-8',
        )
        cp = self.checkpoint_block(
            {
                'Mode': 'prototype', 'Scope': 'pages', 'Current phase': 'prototyping',
                'Latest milestone': 'M07', 'PBB ID': 'pages-ui',
                'Artifact': 'design-repo@abc1234:docs/pbb/pages-ui/PBB.md',
                'Artifact availability': 'shared',
                'Consolidation': 'consolidated',
            },
            {'Prototyping': ('completed', 'Reviewed')},
            [f'- Prototype: {proto} (low, static, reviewed)'],
        )
        self._write_proto_history_change(
            '00-project-status/changes/archived/chg-001.md', 'change:chg-001', 'delivered',
            [f'| {proto} | retained | - | Kept as reference |'],
            extra_sections='## UPSTREAM CHECKPOINT\n\n' + cp + '\n\n',
        )
        m.reconcile(self.root, write=True)
        report = validate_coverage(self.root)
        self.assertEqual('FAIL', report['status'])
        self.assertIn(
            {
                'code': 'PROTOTYPE_REVIEW_STATUS_MISMATCH',
                'change': 'change:chg-001',
                'path': proto,
                'expected': 'reviewed',
                'actual': 'pending_review',
            },
            report['findings'],
        )

        proto_path.write_text(
            '# Prototype\n\n- **review_status:** reviewed\n',
            encoding='utf-8',
        )
        report = validate_coverage(self.root)
        self.assertEqual('PASS', report['status'])
        self.assertEqual([], report['findings'])

    def test_coverage_flags_unconsolidated_staging_on_archived_changes(self):
        from graph_coverage import validate_coverage

        self.checkout_domain()
        cp = self.checkpoint_block({
            'Mode': 'full', 'Scope': 'checkout', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': 'abc123',
            'Latest milestone': 'M09 (partial) — Local handoff',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
            'Consolidation': 'not_applicable',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'awaiting_review',
        }, extra_bullets=['- Sync: local_only'])
        archived = self.record(
            '00-project-status/changes/archived/chg-001.md',
            {
                'id': 'change:chg-001', 'type': 'change', 'scopes': ['checkout'],
                'state': 'delivered', 'blocked': False, 'projects': [],
                'edges': [{'target': 'capability:checkout', 'relation': 'evolves'}],
            },
            ('OBJECTIVE', 'CURRENT STATE', 'TRACEABILITY', 'DELIVERY PROGRESS', 'NEXT ACTION', 'BLOCKERS', 'EVIDENCE', 'HISTORY'),
        )
        archived.write_text(
            archived.read_text(encoding='utf-8').replace(
                '## TRACEABILITY',
                '## UPSTREAM CHECKPOINT\n' + cp + '\n\n## TRACEABILITY',
            ),
            encoding='utf-8',
        )
        arch_doc = self.root / '00-project-status/architecture/chg-001/ARCHITECTURE.md'
        arch_doc.parent.mkdir(parents=True, exist_ok=True)
        arch_doc.write_text('# Architecture\n\n- Status: approved\n', encoding='utf-8')
        test_doc = self.root / '00-project-status/testing/chg-001/TEST-PLAN.md'
        test_doc.parent.mkdir(parents=True, exist_ok=True)
        test_doc.write_text('# Test Plan\n\n- Status: completed\n', encoding='utf-8')

        m.reconcile(self.root, write=True)
        report = validate_coverage(self.root)
        self.assertEqual('FAIL', report['status'])
        codes = {f['code'] for f in report['findings']}
        self.assertTrue({
            'UNCONSOLIDATED_ARCHIVED_CHANGE',
            'UNCONSOLIDATED_ARCHITECTURE_ATTACHMENT',
            'MISSING_TEST_CATALOG_PROMOTION',
        }.issubset(codes), report['findings'])

        # Resolve all three staging promotion gaps and re-check.
        archived.write_text(
            archived.read_text(encoding='utf-8').replace('- Consolidation: not_applicable', '- Consolidation: consolidated'),
            encoding='utf-8',
        )
        arch_doc.write_text('# Architecture\n\n- Status: consolidated\n', encoding='utf-8')
        self.record(
            '03-product/testing/checkout.md',
            {
                'id': 'testing:checkout', 'type': 'testing', 'scopes': ['checkout'],
                'edges': [{'target': 'capability:checkout', 'relation': 'supports'}],
            },
        )
        m.reconcile(self.root, write=True)
        clean = validate_coverage(self.root)
        self.assertEqual('PASS', clean['status'], clean['findings'])
        self.assertEqual([], clean['findings'])

    def test_publish_checkpoint_updates_m09_and_enforces_guards(self):
        import initiative_memory as im

        self.checkout_domain()
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': bfp,
            'Latest milestone': 'M08 — Synthesis reviewed',
            'PBB ID': 'checkout-fast',
            'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
            'Consolidation': 'consolidated',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'awaiting_review', 'Handoff': 'pending',
        }, extra_bullets=['- Sync: local_only', '- Selected PBIs: all']))

        args = self.root, 'change:chg-001'
        # Seed an initiative pointer via a normal phase delta first.
        delta = dict(
            phase='08', status='COMPLETED',
            changes=[dict(id='decision:q01', kind='decision', authority='human', refs=[], content=dict(answer='yes'))],
            evidence=[dict(locator='scope:chg-001#q01', affected_ids=['decision:q01'])],
            artifacts=[], affected_ids=['change:chg-001'], gaps=[], question=None, next_action='Prepare M09',
        )
        draft8 = change.read_text(encoding='utf8').replace('Checkpoint revision: 7', 'Checkpoint revision: 8')
        pub8 = im.publish(*args, draft8, delta, im.retrieve(*args)['fingerprint'])
        head_before, sem_rev_before = im.read_pointer(change.read_text(encoding='utf8'))
        self.assertIsNotNone(head_before)
        self.assertEqual(8, sem_rev_before)

        # Build an M09 (partial) local_only candidate preserving the initiative pointer.
        current = change.read_text(encoding='utf8')
        m09_draft = (
            current
            .replace('Checkpoint revision: 8', 'Checkpoint revision: 9')
            .replace('Latest milestone: M08 — Synthesis reviewed', 'Latest milestone: M09 (partial) — Local handoff authorized')
            .replace('- Selected PBIs: all', '- Selected PBIs: all\n- Handoff target: run-downstream\n- Handoff authorization: authorized (decision:m09-auth — local_only accepted)')
            .replace('| Handoff | pending |', '| Handoff | awaiting_review |')
            .replace('## HISTORY\n', '## HISTORY\n- TODAY [software-architect]: M09 (partial) — Authorized local_only handoff.\n')
        )

        # Stale expect token is rejected.
        with self.assertRaisesRegex(ValueError, 'Concurrent initiative change'):
            im.publish_checkpoint(*args, m09_draft, '0' * 64)

        # Dropping the initiative pointer is rejected.
        with self.assertRaisesRegex(ValueError, 'Preserve the initiative pointer'):
            im.publish_checkpoint(*args, im.POINTER.sub('', m09_draft), pub8['fingerprint'])

        # Silently completing a phase 01-08 without a phase delta is rejected.
        bad_phase = (
            current
            .replace('Checkpoint revision: 8', 'Checkpoint revision: 9')
            .replace('| Synthesis | awaiting_review |', '| Synthesis | completed |')
        )
        with self.assertRaisesRegex(ValueError, 'checkpoint-only cannot approve a phase.*awaiting_review'):
            im.publish_checkpoint(*args, bad_phase, pub8['fingerprint'])

        # Valid M09 checkpoint-only publish succeeds, preserves initiative pointer, and stamps history.
        res = im.publish_checkpoint(*args, m09_draft, pub8['fingerprint'])
        self.assertEqual('COMPLETED', res['status'])
        self.assertEqual(9, res['revision'])
        saved = change.read_text(encoding='utf8')
        self.assertEqual((head_before, sem_rev_before), im.read_pointer(saved))
        self.assertIn('- Handoff target: run-downstream', saved)
        self.assertIn('decision:m09-auth — local_only accepted', saved)
        self.assertNotIn('TODAY', saved)
        self.assertEqual('yes', im.retrieve(*args)['records'][0]['content']['answer'])

        # Idempotent retry with exact candidate succeeds without incrementing revision.
        retry = im.publish_checkpoint(*args, m09_draft, pub8['fingerprint'])
        self.assertEqual(9, retry['revision'])

        # Works on a change with no initiative pointer at all (e.g., fresh change).
        fresh = self.write_upstream_change(
            rel='00-project-status/changes/chg-002.md',
            cid='change:chg-002',
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Current phase': 'handoff',
                'Baseline revision': 'unpinned:local-bootstrap',
                'Last reconciled revision': bfp,
                'Latest milestone': 'M08 — Synthesis reviewed',
                'Checkpoint revision': '1',
                'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                'Consolidation': 'waived',
            }, {
                'Discovery': 'pending', 'Vision': 'pending', 'Personas': 'pending',
                'Design': 'pending', 'Assessment': 'pending', 'Sequencing': 'pending',
                'Prototyping': 'pending', 'Synthesis': 'pending', 'Handoff': 'pending',
            }, extra_bullets=['- Sync: local_only']),
        )
        m.reconcile(self.root, write=True)
        tok2 = im.retrieve(self.root, 'change:chg-002')['fingerprint']
        paused = (
            fresh.read_text(encoding='utf8')
            .replace('Checkpoint revision: 1', 'Checkpoint revision: 2')
            .replace('Latest milestone: M08 — Synthesis reviewed', 'Latest milestone: M09 — Paused for review')
            .replace('- Sync: local_only', '- Sync: local_only\n- Handoff target: pause')
            .replace('| Handoff | pending |', '| Handoff | completed |')
        )
        res2 = im.publish_checkpoint(self.root, 'change:chg-002', paused, tok2)
        self.assertEqual(2, res2['revision'])
        self.assertEqual((None, None), im.read_pointer(fresh.read_text(encoding='utf8')))


