import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('memory_graph', Path(__file__).parents[1] / 'scripts/memory_graph.py')
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class GraphTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name).resolve()
        for name in ('AGENTS.md', 'README.md'):
            (self.root / name).write_text('# Ecommerce\n', encoding='utf-8')
        (self.root / '.digest.md').write_text('# Ecommerce\n\nSee `.graph.json` and `00-project-status/overview.md`.\n', encoding='utf-8')
        self.record('00-project-status/overview.md', {'id': 'status:overview', 'type': 'status', 'scopes': []})

    def record(self, path, data, headings=None):
        if headings is None:
            headings = ('PURPOSE', 'KNOWLEDGE', 'EVIDENCE') if path.startswith(('01-business/', '02-processes/', '03-product/', '04-architecture/', '05-knowledge/')) else ()
        p = self.root / path
        p.parent.mkdir(parents=True, exist_ok=True)
        body = '\n'.join('## ' + h + '\n' + ('- scope:test#R1 — supported.' if h == 'EVIDENCE' else 'Example.') for h in headings)
        p.write_text('# Record\n\n```memory\n' + json.dumps(data) + '\n```\n\n' + body + '\n', encoding='utf-8')
        return p

    def symlink_or_skip(self, link, target, target_is_directory=False):
        try:
            link.symlink_to(target, target_is_directory=target_is_directory)
        except OSError as exc:
            if getattr(exc, 'winerror', None) == 1314:
                self.skipTest('Symlink creation requires elevated privileges on Windows')
            raise

    def rule(self, **extra):
        return self.record('01-business/rules/refund.md', {'id':'rule:refund','type':'rule','scopes':['payment','order'], **extra})

    def project(self):
        return self.record('00-project-status/projects/payment.md', {'id':'project:payment','type':'project','scopes':['payment'],'repository':'company/payment','memory':{'graph':'docs/.graph.json','digest':'docs/.digest.md','revision':None}}, ('RESPONSIBILITY','CURRENT STATE','EVIDENCE'))

    def default_change_edges(self):
        if (self.root / '01-business/rules/refund.md').exists():
            return [{'target': 'rule:refund', 'relation': 'implements'}]
        cap = self.root / '01-business/capabilities/payment.md'
        if not cap.exists():
            self.record('01-business/capabilities/payment.md', {'id': 'capability:payment', 'type': 'capability', 'scopes': ['payment']})
        return [{'target': 'capability:payment', 'relation': 'evolves'}]

    def change(self, state='in_development', projects=None, edges=None):
        edges = self.default_change_edges() if edges is None else edges
        return self.record('00-project-status/changes/refund.md', {'id':'change:refund','type':'change','scopes':['payment'],'state':state,'blocked':False,'projects':projects or [],'edges':edges}, ('OBJECTIVE','CURRENT STATE','TRACEABILITY','DELIVERY PROGRESS','NEXT ACTION','BLOCKERS','EVIDENCE','HISTORY'))

    def test_macro_micro_and_nano(self):
        self.rule(routing={'payment':{'read':'must'}})
        self.project(); self.change(projects=['project:payment'])
        out = m.build(self.root)
        self.assertEqual(4, len(out['.graph.json']['nodes']))
        payment = out['02-processes/payment/.graph.json']
        self.assertIn({'ref':'rule:refund','type':'rule','path':'01-business/rules/refund.md','read':'must'}, payment['nodes'])
        self.assertEqual(['order'], payment['related_scopes'])
        self.assertEqual(['project:payment'], payment['projects'])
        self.assertNotIn('docs/.digest.md', json.dumps(out))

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
        malformed = json.loads(old.read_text())
        malformed['nodes'] = [{'ref': 'rule:refund', 'read': 'optional'}]
        old.write_text(json.dumps(malformed))
        with self.assertRaisesRegex(ValueError, 'Unrecognized obsolete index'):
            m.reconcile(self.root, write=True)
        self.assertEqual(malformed, json.loads(old.read_text()))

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
                    path.write_text(path.read_text().replace(heading, wrapper.format(heading)), encoding='utf-8')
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
        path.write_text(path.read_text().replace('# Record', '# First edit'), encoding='utf-8')

        def change_after_build(*args, **kwargs):
            result = original(*args, **kwargs)
            path.write_text(path.read_text().replace('# First edit', '# Concurrent edit'), encoding='utf-8')
            return result

        with patch.object(m, 'build', side_effect=change_after_build):
            with self.assertRaisesRegex(ValueError, 'Canonical inputs changed'):
                m.reconcile(self.root, True)
        self.assertEqual(old, macro.read_bytes())

    def test_derived_graph_can_exceed_markdown_limit(self):
        for i in range(50):
            path = self.record(f'01-business/rules/rule-{i}.md', {
                'id': f'rule:rule-{i}', 'type': 'rule', 'scopes': ['order'],
            })
            path.write_text(path.read_text().replace('# Record', '# ' + 'Title ' * 100), encoding='utf-8')
        m.reconcile(self.root, write=True)
        self.assertGreater(len((self.root / '.graph.json').read_text()), 20_000)
        self.assertEqual(([], []), m.reconcile(self.root))

    def test_cli_reports_then_prunes_obsolete_indexes(self):
        path = self.rule()
        script = str(Path(spec.origin).resolve())

        def run(*flags):
            return subprocess.run([sys.executable, '-B', script, '.', *flags], cwd=self.root,
                                  capture_output=True, text=True)

        self.assertEqual(0, run('--write').returncode)
        path.unlink()
        write = run('--write')
        self.assertEqual(0, write.returncode)
        self.assertEqual([], json.loads(write.stdout)['removed'])
        self.assertIn('02-processes/payment/.graph.json', json.loads(write.stdout)['obsolete'])
        self.assertEqual(1, run('--check').returncode)
        self.assertEqual(2, run('--check', '--prune').returncode)
        prune = run('--write', '--prune')
        self.assertEqual(0, prune.returncode)
        self.assertIn('02-processes/payment/.graph.json', json.loads(prune.stdout)['removed'])
        self.assertEqual(0, run('--check').returncode)

    def test_failed_atomic_replace_preserves_old_target(self):
        p = self.rule()
        m.reconcile(self.root, True)
        macro = self.root / '.graph.json'
        old = macro.read_bytes()
        p.write_text(p.read_text().replace('# Record', '# New title'), encoding='utf-8')
        with patch('os.replace', side_effect=OSError('replace interrupted')):
            with self.assertRaisesRegex(OSError, 'replace interrupted'):
                m.reconcile(self.root, True)
        self.assertEqual(old, macro.read_bytes())
        self.assertEqual([], list(self.root.glob('.graph.json.*.tmp')))

    def test_existing_unrecognized_index_preserved(self):
        p = self.root/'.graph.json'; p.write_text('{"other": true}')
        with self.assertRaisesRegex(ValueError,'Unrecognized existing index'): m.reconcile(self.root, True)
        self.assertEqual('{"other": true}', p.read_text())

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

    def change_at(self, rel, change_id, state='in_development', blocked=False, **extra):
        headings = ('OBJECTIVE', 'CURRENT STATE', 'TRACEABILITY', 'DELIVERY PROGRESS', 'NEXT ACTION', 'BLOCKERS', 'EVIDENCE', 'HISTORY')
        if 'edges' not in extra:
            extra['edges'] = self.default_change_edges()
        return self.record(rel, {
            'id': change_id, 'type': 'change', 'scopes': ['payment'],
            'state': state, 'blocked': blocked, 'projects': [], 'priority': None, **extra,
        }, headings)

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

    def test_retrieve_cli_and_plan_resolves_guardrails_must_changes_and_neighbors(self):
        self.record('01-business/strategy/vision.md', {'id': 'business:vision', 'type': 'vision', 'scopes': []})
        self.record('01-business/glossary/terms.md', {'id': 'business:glossary', 'type': 'glossary', 'scopes': []})
        self.record('01-business/rules/global-approval.md', {'id': 'rule:approval', 'type': 'rule', 'scopes': ['order']})
        self.rule(routing={'payment': {'read': 'must'}}, edges=[{'target': 'rule:approval', 'relation': 'depends-on'}])
        self.project()
        self.change(projects=['project:payment'])
        self.change_at('00-project-status/changes/archived/mvp.md', 'change:mvp', state='delivered')

        plan = m.retrieve_plan(self.root, ['payment'])
        self.assertEqual(['payment'], plan['scopes'])
        self.assertEqual({'business:vision', 'business:glossary'}, {g['id'] for g in plan['global_guardrails']})
        self.assertEqual(['rule:refund'], [r['id'] for r in plan['must_read']])
        self.assertEqual('01-business/rules/refund.md', plan['must_read'][0]['path'])
        self.assertEqual(['change:refund'], [c['id'] for c in plan['changes']['in_progress']])
        self.assertEqual(['change:mvp'], [c['id'] for c in plan['changes']['archived']])
        self.assertEqual(['rule:approval'], [n['id'] for n in plan['one_hop_related']])
        self.assertEqual(['project:payment'], [p['id'] for p in plan['projects']])

        script = str(Path(spec.origin).resolve())
        cli = subprocess.run([sys.executable, '-B', script, '.', '--retrieve', '--scope', 'payment'],
                             cwd=self.root, capture_output=True, text=True)
        self.assertEqual(0, cli.returncode)
        self.assertEqual(plan, json.loads(cli.stdout))
        bad = subprocess.run([sys.executable, '-B', script, '.', '--retrieve', '--scope', 'missing'],
                             cwd=self.root, capture_output=True, text=True)
        self.assertEqual(2, bad.returncode)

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

    def test_archived_changes_limited_to_reopen_candidates(self):
        self.rule(routing={'payment': {'read': 'must'}})
        self.record('01-business/capabilities/wallet.md', {'id': 'capability:wallet', 'type': 'capability', 'scopes': ['payment']})
        self.change_at('00-project-status/changes/archived/a.md', 'change:a', state='delivered')
        self.change_at('00-project-status/changes/archived/b.md', 'change:b', state='delivered',
                       edges=[{'target': 'capability:wallet', 'relation': 'evolves'}])
        changes = m.retrieve_plan(self.root, ['payment'])['changes']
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

    def test_one_hop_starts_from_must_read_only_and_cli_is_compact(self):
        self.record('01-business/rules/a.md', {'id': 'rule:a', 'type': 'rule', 'scopes': ['order']})
        self.record('01-business/rules/b.md', {'id': 'rule:b', 'type': 'rule', 'scopes': ['order']})
        self.rule(routing={'payment': {'read': 'must'}}, edges=[{'target': 'rule:a', 'relation': 'depends-on'}])
        self.record('01-business/capabilities/wallet.md', {'id': 'capability:wallet', 'type': 'capability', 'scopes': ['payment'],
                                                          'edges': [{'target': 'rule:b', 'relation': 'depends-on'}]})
        plan = m.retrieve_plan(self.root, ['payment'])
        self.assertEqual(['rule:a'], [n['id'] for n in plan['one_hop_related']])
        script = str(Path(spec.origin).resolve())
        cli = subprocess.run([sys.executable, '-B', script, '.', '--find', 'wallet'], cwd=self.root, capture_output=True, text=True)
        self.assertEqual(0, cli.returncode)
        self.assertEqual(1, len(cli.stdout.strip().splitlines()))
        self.assertNotIn(': ', cli.stdout)
        self.assertEqual(['capability:wallet'], [h['id'] for h in json.loads(cli.stdout)['matches']])


class OntologyTests(unittest.TestCase):
    setUp = GraphTests.setUp
    record = GraphTests.record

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


if __name__ == '__main__': unittest.main()
