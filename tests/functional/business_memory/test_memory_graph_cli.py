import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from helpers.business_memory import GraphTestCase, UpstreamCheckpointTestCase
from helpers.paths import (
    SKILLS_DIR,
    fixture_path,
    load_skill_module,
    skill_dir as _skill_dir,
    skill_script,
    skill_scripts_dir,
)

m = load_skill_module('business-memory', 'memory_graph')
spec = m.__spec__
for _sibling in ('graph_coverage', 'initiative_memory', 'workspace_temp', 'business_design', 'handoff'):
    load_skill_module('business-memory', _sibling)
load_skill_module('pbb-design', 'pbb_package')


class GraphCliTests(GraphTestCase):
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
        self.assertEqual([], plan['changes']['archived'])
        self.assertEqual(1, plan['changes']['archived_total'])
        self.assertEqual('hot', plan['global_guardrails'][0]['temperature'])
        self.assertEqual('hot', plan['must_read'][0]['temperature'])
        self.assertEqual('warm', plan['changes']['in_progress'][0]['temperature'])
        self.assertEqual('warm', plan['one_hop_related'][0]['temperature'])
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

    def test_history_only_scope_cli_requires_matching_context(self):
        self.rule()
        cmd = [sys.executable, '-B', spec.origin, '.', '--retrieve', '--scope', 'payment']
        def query(*args):
            return json.loads(subprocess.check_output(cmd + list(args), cwd=self.root))
        packet = query()
        token = packet['context_fingerprint']
        self.assertEqual('history', query('--history-only', token)['mode'])
        self.assertEqual(query('--history'), query('--history-only'))
        self.assertEqual(query('--history'), query('--history-only', 'invalid'))
        self.assertEqual('retrieve', query('--scope', 'order', '--history-only', token)['mode'])
        self.assertEqual(2, subprocess.run(cmd + ['--history', '--history-only', token],
                                          cwd=self.root, capture_output=True).returncode)

    def test_temperature_depends_on_selection_without_changing_indexes(self):
        self.rule()
        self.change()
        self.change_at('00-project-status/changes/peer.md', 'change:peer', state='discovery')
        self.change_at('00-project-status/changes/order-peer.md', 'change:order-peer',
                       state='discovery', scopes=['order'])
        self.record('01-business/capabilities/wallet.md', {'id': 'capability:wallet', 'type': 'capability', 'scopes': ['payment']})
        self.change_at('00-project-status/changes/later.md', 'change:later', state='deferred',
                       edges=[{'target': 'capability:wallet', 'relation': 'evolves'}])
        self.change_at('00-project-status/changes/archived/old.md', 'change:old', state='delivered')
        before = m.build(self.root)
        plan = m.change_plan(self.root, 'change:refund')
        self.assertEqual('hot', plan['change']['temperature'])
        self.assertEqual('hot', plan['impacted_records'][0]['temperature'])
        concurrent = {c['id']: c for c in plan['concurrent_changes']}
        self.assertEqual({'change:peer': 'hot', 'change:order-peer': 'hot', 'change:later': 'warm'},
                         {cid: row['temperature'] for cid, row in concurrent.items()})
        pending = plan['changes']['pending'][0]
        self.assertEqual('warm', pending['temperature'])
        self.assertEqual('change:later', pending['id'])
        self.assertEqual('Example.', pending['summary'])
        self.assertEqual('deferred', pending['state'])
        self.assertIn('fingerprint', pending)
        self.assertEqual({
            'id': 'change:later', 'temperature': 'warm', 'scopes': ['payment'],
            'shared_scopes': ['payment'], 'shared_targets': [], 'relations': [],
            'classification': 'scope_overlap',
        }, concurrent['change:later'])
        self.assertEqual('discovery', concurrent['change:peer']['state'])
        self.assertEqual('00-project-status/changes/order-peer.md', concurrent['change:order-peer']['path'])
        self.assertEqual([], plan['changes']['archived'])
        cmd = [sys.executable, '-B', str(Path(spec.origin).resolve()), '.', '--retrieve', '--history']
        cli = subprocess.run(cmd + ['--change', 'change:refund'], cwd=self.root, capture_output=True, text=True)
        self.assertEqual(0, cli.returncode, cli.stderr)
        historical = json.loads(cli.stdout)
        self.assertEqual(['change:old'], [c['id'] for c in historical['changes']['archived']])
        self.assertEqual(plan['baseline_fingerprint'], historical['baseline_fingerprint'])
        self.assertEqual(2, subprocess.run(cmd, cwd=self.root, capture_output=True).returncode)
        self.assertEqual(before, m.build(self.root))
        self.assertNotIn('temperature', json.dumps(before))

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


class UpstreamCheckpointCliTests(UpstreamCheckpointTestCase):
    def test_parallel_changes_retrieve_by_change_and_impact_detection(self):
        self.checkout_domain()
        self.write_upstream_change(
            rel='00-project-status/changes/chg-001.md',
            cid='change:chg-001',
            title='Simplified checkout',
            checkpoint=self.checkpoint_block(),
        )
        self.write_upstream_change(
            rel='00-project-status/changes/chg-002.md',
            cid='change:chg-002',
            title='Multi-card payment',
            checkpoint=self.checkpoint_block({
                'Mode': 'discovery',
                'Current phase': 'discovery',
                'Latest milestone': 'M01',
                'Checkpoint revision': '2',
                'PBB ID': 'multi-card',
                'Artifact': 'product-design-repo@aaa111:docs/pbb/multi-card/PBB.md',
            }, {
                'Discovery': 'in_progress', 'Vision': 'pending', 'Personas': 'pending', 'Design': 'pending',
            }),
        )
        scoped = m.retrieve_plan(self.root, ['checkout'])
        self.assertRegex(scoped['baseline_fingerprint'], r'^[0-9a-f]{16}$')
        by_id = {c['id']: c for c in scoped['changes']['in_progress']}
        self.assertNotIn('phases', by_id['change:chg-001']['upstream'])
        self.assertEqual('checkout-fast', by_id['change:chg-001']['upstream']['pbb_id'])
        self.assertEqual('multi-card', by_id['change:chg-002']['upstream']['pbb_id'])

        # Resume by change surfaces target change, impacted records, and sibling concurrent change overlaps.
        resumed = m.change_plan(self.root, 'change:chg-001')
        self.assertIn('phases', resumed['change']['upstream'])
        self.assertEqual('change', resumed['mode'])
        self.assertEqual('change:chg-001', resumed['change']['id'])
        self.assertEqual({'capability:checkout', 'rule:checkout-eligibility'},
                         {r['id'] for r in resumed['impacted_records']})
        self.assertEqual(1, len(resumed['concurrent_changes']))
        sibling = resumed['concurrent_changes'][0]
        self.assertEqual('change:chg-002', sibling['id'])
        self.assertEqual(['checkout'], sibling['shared_scopes'])
        self.assertEqual(['capability:checkout', 'rule:checkout-eligibility'], sibling['shared_targets'])

        # Impact detection by canonical record identifies both parallel changes and CLI works.
        impact = m.impact_plan(self.root, ['rule:checkout-eligibility'])
        self.assertEqual('impact', impact['mode'])
        self.assertEqual(['checkout'], impact['affected_scopes'])
        self.assertEqual(['change:chg-001', 'change:chg-002'], [c['id'] for c in impact['impacted_changes']])

        script = str(Path(spec.origin).resolve())
        cli_chg = subprocess.run([sys.executable, '-B', script, '.', '--retrieve', '--change', 'change:chg-001'],
                                 cwd=self.root, capture_output=True, text=True)
        self.assertEqual(0, cli_chg.returncode)
        self.assertEqual(resumed, json.loads(cli_chg.stdout))

        cli_imp = subprocess.run([sys.executable, '-B', script, '.', '--retrieve', '--impact', 'rule:checkout-eligibility'],
                                 cwd=self.root, capture_output=True, text=True)
        self.assertEqual(0, cli_imp.returncode)
        self.assertEqual(impact, json.loads(cli_imp.stdout))

    def test_optimistic_concurrency_expect_fingerprint_and_crlf_normalization(self):
        self.checkout_domain()
        path = self.write_upstream_change()
        rec_lf = m.read_record(self.root, path)
        fp = rec_lf['fingerprint']
        path.write_bytes(path.read_text(encoding='utf-8').replace('\n', '\r\n').encode('utf-8'))
        self.assertEqual(fp, m.read_record(self.root, path)['fingerprint'])

        script = str(Path(spec.origin).resolve())
        ok = subprocess.run(
            [sys.executable, '-B', script, '.', '--write', '--expect', f'change:chg-001={fp}'],
            cwd=self.root, capture_output=True, text=True,
        )
        self.assertEqual(0, ok.returncode)

        # Simulate concurrent edit by second participant.
        path.write_text(path.read_text(encoding='utf-8').replace('Checkpoint revision: 7', 'Checkpoint revision: 8'), encoding='utf-8')
        stale = subprocess.run(
            [sys.executable, '-B', script, '.', '--check', '--expect', f'change:chg-001={fp}'],
            cwd=self.root, capture_output=True, text=True,
        )
        self.assertEqual(2, stale.returncode)
        self.assertIn('Revision mismatch for change:chg-001', stale.stderr)

    def test_fresh_bootstrap_with_one_planned_capability(self):
        import workspace_temp as temp
        scripts = skill_scripts_dir('business-memory')
        checkpoint = self.checkpoint_block(
            {'Current phase': 'bootstrap', 'Latest milestone': 'M00'},
            dict.fromkeys(m.UPSTREAM_PHASES, 'pending'))
        draft = self.write_upstream_change(
            checkpoint=checkpoint, history='- M00: initial scope.',
            edges=[{'target': 'capability:checkout', 'relation': 'evolves'}])
        entry_root = self.root
        self.root = self.root / 'memory'

        def run(script, *args):
            result = subprocess.run([sys.executable, '-B', scripts / script, *args],
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

        run('setup_memory.py', self.root, '--entry-root', entry_root)
        args = self.root, 'change:chg-001'
        candidate = temp.create(*args) / 'candidate.md'
        candidate.write_bytes(draft.read_bytes())
        saved = self.root / '00-project-status/changes/chg-001.md'
        # Simulate a skipped anchor. A rejected creation must remain recoverable.
        failed = subprocess.run([sys.executable, '-B', scripts / 'initiative_memory.py',
                                 'create-bootstrap', *args, '--candidate', candidate],
                                text=True, capture_output=True)
        self.assertEqual(failed.returncode, 2, failed.stdout + failed.stderr)
        self.assertIn('Unresolved edge', json.loads(failed.stdout)['reason'])
        self.assertFalse(saved.exists())
        self.assertEqual(candidate.read_bytes(), draft.read_bytes())
        self.assertEqual(m.reconcile(self.root), ([], []))
        anchor = self.record('01-business/capabilities/checkout.md', {
            'id': 'capability:checkout', 'type': 'capability', 'scopes': ['checkout'],
            'routing': {'checkout': {'read': 'must'}}})
        anchor.write_text(anchor.read_text().replace('Example.', 'Planned simplified checkout.'), encoding='utf8')
        run('memory_graph.py', self.root, '--write')
        run('memory_graph.py', self.root, '--check')
        for operation in ('prepare-bootstrap', 'create-bootstrap'):
            run('initiative_memory.py', operation, *args, '--candidate', candidate)
        self.assertFalse(candidate.parent.exists())
        verified = saved.read_bytes()
        run('setup_memory.py', self.root, '--entry-root', entry_root)
        self.assertEqual(saved.read_bytes(), verified)
        self.assertEqual(m.read_record(self.root, saved)['upstream']['milestone'], 'M00')
        self.assertEqual(m.reconcile(self.root), ([], []))

    def test_managed_bootstrap_and_semantic_cleanup(self):
        import initiative_memory as im
        import workspace_temp as temp
        self.checkout_domain()
        phases = dict.fromkeys(m.UPSTREAM_PHASES, 'pending')
        checkpoint = self.checkpoint_block({'Current phase': 'bootstrap', 'Latest milestone': 'M00'}, phases)
        change = self.write_upstream_change(checkpoint=checkpoint)
        draft = change.read_bytes()
        change.unlink()
        args = self.root, 'change:chg-001'
        script = skill_script('business-memory', 'initiative_memory.py')

        def run(operation, candidate, *options, code=0):
            result = subprocess.run([sys.executable, '-B', script, operation, *args, '--candidate', candidate, *options],
                                    text=True, capture_output=True)
            self.assertEqual(result.returncode, code, result.stdout + result.stderr)
            return json.loads(result.stdout)

        candidate = temp.create(*args) / 'candidate.md'
        candidate.write_bytes(draft)
        run('prepare-bootstrap', candidate)
        self.assertTrue(candidate.exists())
        run('create-bootstrap', candidate)
        self.assertFalse(candidate.parent.exists())
        token = im.retrieve(*args)['fingerprint']
        candidate = temp.create(*args) / 'candidate.md'
        candidate.write_text(change.read_text(encoding='utf8').replace('revision: 7', 'revision: 8'), encoding='utf8')
        delta = candidate.parent / 'delta.json'
        delta.write_text(json.dumps(dict(phase='01', status='COMPLETED', changes=[dict(
            id='Q01', kind='decision', authority='user', refs=[], content={'answer':'7 days'})],
            evidence=[], artifacts=[], affected_ids=['Q01'], gaps=[], question=None, next_action=None)))
        run('publish', candidate, '--delta', delta, '--expect', 'stale', code=2)
        self.assertTrue(delta.exists())
        run('publish', candidate, '--delta', delta, '--expect', token)
        self.assertFalse((self.root / '.temp').exists())
        self.assertEqual(im.retrieve(*args)['records'][0]['content']['answer'], '7 days')

    def test_managed_publication_and_direct_pbb_registration(self):
        import business_design as design
        import workspace_temp as temp
        self.checkout_domain()
        change = self.write_upstream_change()
        args = self.root, 'change:chg-001', 'checkout-fast'
        script = skill_script('business-memory', 'business_design.py')

        def invoke(command, *options, code=0):
            process = subprocess.run([sys.executable, '-B', script, command, *args, *options],
                                     capture_output=True, text=True)
            self.assertEqual(process.returncode, code, process.stdout + process.stderr)
            self.assertNotIn('cleanupPending', json.loads(process.stdout))
            return json.loads(process.stdout)

        operation = temp.create(*args[:2])
        package = operation / 'package'
        package.mkdir()
        (package / 'PBB.md').write_text('# Checkout\nPBB-Contract: 2\n')
        content = change.read_text(encoding='utf8').replace('docs/pbb/', '00-project-status/pbb/chg-001/')
        candidate = operation / 'candidate.md'
        candidate.write_text(content.replace('Checkpoint revision: 7', 'Checkpoint revision: 8'), encoding='utf8')
        invoke('publish', '--work', package, '--candidate', candidate, '--expect', design.snapshot(*args))
        self.assertFalse(operation.exists())
        prepared = invoke('prepare-prototype', '--variant', 'preview', '--behavior', 'static')
        operation = Path(prepared['work'])
        folder = self.root / '03-product/design/prototypes/chg-001/preview'
        pbb = self.root / '00-project-status/pbb/chg-001/checkout-fast/PBB.md'
        (folder / 'index.html').write_text('<main>Test</main>')
        link = Path(os.path.relpath(pbb, folder)).as_posix()
        self.assertEqual(prepared['backlink'], link)
        self.assertEqual(Path(prepared['destination']), folder)
        candidate = operation / 'candidate.md'
        content = change.read_text(encoding='utf8').replace('Checkpoint revision: 8', 'Checkpoint revision: 9')
        locator = folder.relative_to(self.root).as_posix() + '/README.md'
        candidate.write_text(content.replace('- Consolidation:', f'- Prototype: {locator} (high, static, pending_review)\n- Consolidation:'), encoding='utf8')
        tracked = (change, pbb, self.root / '00-project-status/.graph.json',
                   operation / 'reservation.json', candidate, folder / 'index.html')
        before = {path: path.read_bytes() for path in tracked}
        failed = invoke('finalize-prototype', '--work', operation, code=2)
        self.assertEqual(failed['status'], 'BLOCKED')
        self.assertIn('README.md', failed['reason'])
        self.assertEqual(before, {path: path.read_bytes() for path in tracked})
        (folder / 'README.md').write_text(f'Behavior: static\n[PBB]({link})\n[View](index.html)\n## Structural Specification\nScreen')
        invoke('finalize-prototype', '--work', operation)
        self.assertFalse((self.root / '.temp').exists())
        self.assertIn(locator, pbb.read_text())
        self.assertIn(locator, (self.root / '00-project-status/.graph.json').read_text())
        self.assertEqual(m.reconcile(self.root), ([], []))

    def test_business_design_blocks_dotfiles_vcs_and_sensitive_files(self):
        import business_design as design
        self.checkout_domain()
        change = self.write_upstream_change()
        args = (self.root, 'change:chg-001', 'checkout-fast')
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder) / 'package'
            work.mkdir()
            (work / 'PBB.md').write_text('# Checkout\nPBB-Contract: 2\n', encoding='utf8')
            candidate = Path(folder) / 'candidate.md'
            content = change.read_text(encoding='utf8').replace('docs/pbb/', '00-project-status/pbb/chg-001/')
            candidate.write_text(content.replace('Checkpoint revision: 7', 'Checkpoint revision: 8'), encoding='utf8')

            for bad_name, body in (
                ('.env', 'API_SECRET=fake_value\n'),
                ('.git', 'gitdir: ../elsewhere\n'),
                ('credentials.json', '{"secret": "fake"}\n'),
                ('server.key', '-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n'),
                ('notes.txt', '-----BEGIN RSA PRIVATE KEY-----\nfake\n-----END RSA PRIVATE KEY-----\n'),
            ):
                with self.subTest(publish_blocked=bad_name):
                    bad = work / bad_name
                    bad.write_text(body, encoding='utf8')
                    try:
                        with self.assertRaises(ValueError):
                            design.publish(*args, work, candidate, design.snapshot(*args))
                    finally:
                        bad.unlink()

            # Clean package publishes and exposes manifest via CLI.
            script = skill_script('business-memory', 'business_design.py')
            res = subprocess.run(
                [sys.executable, '-B', script, 'publish', *map(str, args),
                 '--work', str(work), '--candidate', str(candidate), '--expect', design.snapshot(*args)],
                capture_output=True, text=True,
            )
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
            payload = json.loads(res.stdout)
            self.assertIn('00-project-status/pbb/chg-001/checkout-fast/PBB.md', payload.get('files', []))

            # Injecting .env into canonical PBB folder fails verify().
            leaked = self.root / '00-project-status/pbb/chg-001/checkout-fast/.env'
            leaked.write_text('API_SECRET=fake_value\n', encoding='utf8')
            with self.assertRaises(ValueError):
                design.verify(self.root, 'change:chg-001')

    def test_design_cli_scoped_check_rejects_legacy_but_retrieval_allows_migration(self):
        self.checkout_domain()
        self.write_upstream_change()
        m.reconcile(self.root, write=True)
        cli = [sys.executable, '-X', 'utf8', str(Path(m.__file__)), str(self.root)]
        for operation in ('--check', '--write', '--retrieve'):
            result = subprocess.run([*cli, operation, '--change', 'change:chg-001'],
                                    capture_output=True, encoding='utf8')
            if operation == '--retrieve':
                self.assertEqual(0, result.returncode, result.stderr)
                self.assertEqual('change:chg-001', json.loads(result.stdout)['change']['id'])
            else:
                self.assertEqual(2, result.returncode)
                self.assertIn('migration', result.stderr)

    def test_generated_package_revisions_use_only_the_change_destination(self):
        import business_design as design
        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'discovery', 'Latest milestone': 'M01',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
        }, {'Vision': 'pending', 'Personas': 'pending', 'Design': 'pending'}))
        producer = _skill_dir('pbb-design')
        doc = json.loads(fixture_path('pbb-design', 'course.json').read_text(encoding='utf8'))
        args = (self.root, 'change:chg-001', 'checkout-fast')
        target = '00-project-status/pbb/chg-001/checkout-fast/PBB.md'
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            candidate = base / 'candidate.md'
            source = base / 'projection.json'
            records = doc.pop('records')
            for revision, phase, milestone, count in (
                (8, 'discovery', 'M01', 2), (9, 'personas', 'M03', 3), (10, 'design', 'M04', len(records)),
            ):
                doc['records'] = records[:count]
                token = design.snapshot(*args)
                work = base / f'package-{revision}'
                doc['title'] = f'Checkout revision {revision}'
                source.write_text(json.dumps(doc), encoding='utf8')
                subprocess.run([sys.executable, str(producer / 'scripts/pbb_package.py'),
                                'write', str(source), str(work)], cwd=base, check=True, capture_output=True)
                draft = change.read_text(encoding='utf8')
                checkpoint = self.checkpoint_block({
                    'Mode': 'full', 'Current phase': phase, 'Latest milestone': milestone,
                    'Checkpoint revision': str(revision), 'Artifact': f'unpinned:{target}',
                    'Artifact availability': 'local_only',
                }, {'Vision': 'pending' if revision == 8 else 'awaiting_review',
                    'Personas': 'pending' if revision == 8 else 'awaiting_review',
                    'Design': 'pending' if revision < 10 else 'awaiting_review'})
                start = draft.index('## UPSTREAM CHECKPOINT') + len('## UPSTREAM CHECKPOINT\n\n')
                end = draft.find('\n## ', start + 1)
                draft = draft[:start] + checkpoint + ('\n' + draft[end:] if end != -1 else '')
                candidate.write_text(draft.replace('docs/pbb/checkout-fast/PBB.md', target), encoding='utf8')
                design.publish(*args, work, candidate, token)
                self.assertEqual((work / 'PBB.md').read_bytes(), (self.root / target).read_bytes())
                canvas = (self.root / target).read_text(encoding='utf8')
                self.assertIn('### PR01 ', canvas)
                self.assertIn('### EX01 ', canvas)
                self.assertEqual('### PE01 ' in canvas, revision >= 9)
                self.assertEqual('### PBI01 ' in canvas, revision == 10)
                self.assertEqual('pending', m.read_record(self.root, change)['upstream']['phases']['handoff'])
                self.assertFalse((base / 'docs/pbb').exists())
                self.assertEqual([self.root / target], list(self.root.rglob('PBB.md')))

    def test_local_handoff_cli_validates_selected_package(self):
        import handoff
        self.checkout_domain()
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        fixture = fixture_path('pbb-design', 'course.json')
        import pbb_package
        document = json.loads(fixture.read_text(encoding='utf8'))
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
        }, extra_bullets=['- Selected PBIs: all', '- Handoff target: run-downstream']))
        for state, code in [('ready_for_refinement', 0), ('needs_clarification', 2)]:
            item = next(row for row in document['records'] if row['id'] == 'PBI01')
            item['fields']['Refinement state'] = state
            (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')
            result = subprocess.run([sys.executable, '-B', handoff.__file__, self.root, change],
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, code, result.stdout + result.stderr)
            self.assertIn('pbb:checkout-fast:PBI01', result.stdout)

    def test_orphan_prototype_detection_respects_retained_and_design_scope_docs(self):
        orphan = '03-product/design/prototypes/chg-legacy/unused/README.md'
        kept = '03-product/design/prototypes/chg-001/kept/README.md'
        linked = '03-product/design/prototypes/chg-001/linked/README.md'
        for p in (orphan, kept, linked):
            self._write_proto(p)
        self._write_proto_history_change(
            '00-project-status/changes/archived/chg-001.md', 'change:chg-001', 'delivered',
            [f'| {kept} | retained | - | Still reused as reference |'],
        )
        design_scoped = self.root / '03-product/design/DESIGN-pages.md'
        design_scoped.parent.mkdir(parents=True, exist_ok=True)
        design_scoped.write_text(
            '# Pages Design\n\n```memory\n'
            + json.dumps({'id': 'ux:design-pages', 'type': 'pattern', 'scopes': ['pages']})
            + '\n```\n\n## PURPOSE\nScoped UX.\n\n## KNOWLEDGE\n- **D1**: Uses baseline.\n\n'
            f'## EVIDENCE\n- {linked} — promoted reference.\n',
            encoding='utf-8',
        )
        m.reconcile(self.root, write=True)
        _, graphs, orphans = m.scan_domain(self.root)
        self.assertEqual([orphan], orphans)
        # DESIGN-pages.md (single scope) goes to Scope Graph, not Macro Graph.
        macro_ids = {n['id'] for n in graphs['.graph.json']['nodes']}
        pages_ids = {n['ref'] for n in graphs['02-processes/pages/.graph.json']['nodes']}
        self.assertNotIn('ux:design-pages', macro_ids)
        self.assertIn('ux:design-pages', pages_ids)

        proc = subprocess.run(
            [sys.executable, str(skill_script('business-memory', 'memory_graph.py')), str(self.root), '--check'],
            capture_output=True, text=True, check=False,
        )
        self.assertEqual(0, proc.returncode)
        payload = json.loads(proc.stdout)
        self.assertEqual([orphan], payload['orphan_prototypes'])

    def test_handoff_local_only_exception_eligibility_and_baseline_reconciliation(self):
        import handoff
        self.checkout_domain()
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        fixture = fixture_path('pbb-design', 'course.json')
        import pbb_package
        document = json.loads(fixture.read_text(encoding='utf8'))
        for row in document['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'ready_for_refinement'
        (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')

        cases = [
            (
                'reconciled_local_only_authorized',
                bfp, 'local_only', 'not_applicable',
                'authorized (decision:handoff-local-01 — local_only accepted)',
                True,
                ['Incomplete handoff. Verify any local exception separately.'],
            ),
            (
                'unreconciled_none_baseline_blocks_local_exception',
                'none', None, 'not_applicable',
                'authorized (decision:handoff-local-01 — local_only accepted)',
                False,
                ['Reconcile baseline and conflicts', 'Incomplete handoff. Verify any local exception separately.'],
            ),
            (
                'missing_local_only_in_authorization_blocks_local_exception',
                bfp, 'local_only', 'not_applicable',
                'authorized (decision:po-01)',
                False,
                ['Incomplete handoff. Verify any local exception separately.'],
            ),
            (
                'conflict_blocked_consolidation_blocks_local_exception',
                bfp, 'local_only', 'conflict_blocked',
                'authorized (decision:handoff-local-01 — local_only accepted)',
                False,
                ['Resolve consolidation conflict or failure', 'Incomplete handoff. Verify any local exception separately.'],
            ),
        ]
        for label, last_rev, sync, consolidation, auth, expected_local, expected_blockers in cases:
            with self.subTest(case=label):
                extra = [
                    '- Selected PBIs: all',
                    '- Handoff target: run-downstream',
                    f'- Handoff authorization: {auth}',
                ]
                if sync is not None:
                    extra.insert(0, f'- Sync: {sync}')
                change = self.write_upstream_change(checkpoint=self.checkpoint_block({
                    'Mode': 'full', 'Current phase': 'handoff',
                    'Baseline revision': 'unpinned:no-vcs',
                    'Last reconciled revision': last_rev,
                    'Latest milestone': 'M09 (partial) — Handoff recorded (local_only)',
                    'PBB ID': 'checkout-fast',
                    'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
                    'Artifact availability': 'local_only',
                    'Consolidation': consolidation,
                }, {'Handoff': 'awaiting_review'}, extra_bullets=extra))
                m.reconcile(self.root, write=True, active_change='change:chg-001')
                result = subprocess.run([sys.executable, '-B', handoff.__file__, self.root, change],
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                packet = json.loads(result.stdout)
                self.assertFalse(packet['handoff_eligible'])
                self.assertEqual(expected_local, packet['local_exception_eligible'])
                self.assertEqual(bfp, packet['baseline_fingerprint'])
                self.assertEqual(expected_blockers, packet['blockers'])

    def test_downstream_consolidation_does_not_stale_active_handoff(self):
        import handoff
        import pbb_package

        self.checkout_domain()
        fp_c = m.read_record(self.root, self.root / '01-business/capabilities/checkout.md')['fingerprint']
        fp_r = m.read_record(self.root, self.root / '01-business/rules/checkout-eligibility.md')['fingerprint']
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        fixture = fixture_path('pbb-design', 'course.json')
        document = json.loads(fixture.read_text(encoding='utf8'))
        for row in document['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'ready_for_refinement'
        (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')

        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:no-vcs',
            'Last reconciled revision': bfp,
            'Latest milestone': 'M09 (partial) — Handoff recorded (local_only)',
            'PBB ID': 'checkout-fast',
            'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
            'Consolidation': 'not_applicable',
        }, {'Handoff': 'awaiting_review'}, extra_bullets=[
            f'- Baseline snapshots: capability:checkout={fp_c}, rule:checkout-eligibility={fp_r}',
            '- Sync: local_only',
            '- Selected PBIs: all',
            '- Handoff target: run-downstream',
            '- Handoff authorization: authorized (decision:handoff-local-01 — local_only accepted)',
        ]))
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        # Downstream consolidates 04-architecture/ (even read: must) and 03-product/testing/ in the same scope.
        self.record('04-architecture/system-landscape/checkout-api.md', {
            'id': 'architecture:checkout-api', 'type': 'architecture', 'scopes': ['checkout'],
            'routing': {'checkout': {'read': 'must'}},
            'edges': [{'target': 'capability:checkout', 'relation': 'supports'}],
        })
        self.record('03-product/testing/checkout.md', {
            'id': 'test-suite:checkout', 'type': 'specification', 'scopes': ['checkout'],
        })
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        plan = m.change_plan(self.root, 'change:chg-001')
        self.assertEqual(bfp, plan['baseline_fingerprint'])
        self.assertFalse(plan['reconciliation']['scope_baseline_drifted'])
        self.assertFalse(plan['reconciliation']['handoff_stale'])
        self.assertFalse(plan['reconciliation']['needs_reconciliation'])
        self.assertEqual([], plan['reconciliation']['added_scope_records'])
        self.assertIn('architecture:checkout-api', {r['id'] for r in plan['must_read']})
        self.assertIn('test-suite:checkout', {r['id'] for r in plan['scope_index']})

        result = subprocess.run([sys.executable, '-B', handoff.__file__, self.root, change],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        packet = json.loads(result.stdout)
        self.assertTrue(packet['local_exception_eligible'])
        self.assertEqual(['Incomplete handoff. Verify any local exception separately.'], packet['blockers'])

        # Real upstream business rule drift still invalidates the handoff.
        rule_path = self.root / '01-business/rules/checkout-eligibility.md'
        rule_path.write_text(rule_path.read_text(encoding='utf-8') + '\n- New mandatory rule.\n', encoding='utf-8')
        m.reconcile(self.root, write=True)
        drifted = m.change_plan(self.root, 'change:chg-001')
        self.assertNotEqual(bfp, drifted['baseline_fingerprint'])
        self.assertTrue(drifted['reconciliation']['handoff_stale'])
        result = subprocess.run([sys.executable, '-B', handoff.__file__, self.root, change],
                                capture_output=True, text=True)
        packet = json.loads(result.stdout)
        self.assertFalse(packet['local_exception_eligible'])
        self.assertIn('Reconcile baseline and conflicts', packet['blockers'])

    def test_handoff_audit_accumulates_all_gaps_and_manages_checklist(self):
        import re
        import handoff
        import initiative_memory as im
        import pbb_package
        import workspace_temp as temp

        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': 'unreconciled',
            'Latest milestone': 'M08 — Synthesis reviewed',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
            'Consolidation': 'not_applicable',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
        }))
        # Seed one unpromoted partial human decision in BLOCKED history.
        args = self.root, 'change:chg-001'
        token = im.retrieve(*args)['fingerprint']
        draft = change.read_text(encoding='utf8').replace('revision: 7', 'revision: 8')
        delta = dict(
            phase='01', status='BLOCKED',
            changes=[dict(id='decision:book-fields', kind='decision', authority='human', refs=[],
                          content=dict(answer='title and ISBN'))],
            evidence=[dict(locator='scope:chg-001#q01', affected_ids=['decision:book-fields'])],
            artifacts=[], affected_ids=['change:chg-001'], gaps=['Open'], question='Next?', next_action='Continue',
        )
        im.publish(*args, draft, delta, token)

        res = subprocess.run(
            [sys.executable, '-B', handoff.__file__, self.root, change, '--audit', '--write-checklist'],
            capture_output=True, text=True,
        )
        self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
        report = json.loads(res.stdout)
        self.assertEqual('COMPLETED', report['status'])
        self.assertFalse(report['ready_for_handoff_proposal'])
        self.assertFalse(report['handoff_eligible'])
        self.assertFalse(report['local_exception_eligible'])
        auto_codes = {g['code'] for g in report['auto_gaps']}
        human_codes = {g['code'] for g in report['human_gaps']}
        self.assertTrue({'unpromoted_partial_decisions', 'missing_design_records',
                         'missing_pbb_package', 'baseline_unreconciled',
                         'upstream_consolidation_pending'}.issubset(auto_codes), auto_codes)
        self.assertTrue({'missing_handoff_target', 'missing_handoff_authorization'}.issubset(human_codes), human_codes)
        checklist_file = Path(report['checklist_path'])
        self.assertTrue(checklist_file.is_file())
        self.assertEqual(self.root / '.temp/audit/chg-001.md', checklist_file)
        text = checklist_file.read_text(encoding='utf8')
        self.assertIn('[auto] unpromoted_partial_decisions', text)
        self.assertIn('[human] missing_handoff_target', text)
        # .temp/audit/ must not interfere with workspace_temp.py inspect.
        inspect_res = subprocess.run(
            [sys.executable, '-B', temp.__file__, 'inspect', self.root, 'change:chg-001'],
            capture_output=True, text=True,
        )
        self.assertEqual(inspect_res.returncode, 0, inspect_res.stdout + inspect_res.stderr)
        self.assertEqual([], json.loads(inspect_res.stdout)['operations'])

        # Resolve all gaps and re-run --audit --write-checklist: checklist must auto-clean.
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        fixture = fixture_path('pbb-design', 'course.json')
        document = json.loads(fixture.read_text(encoding='utf8'))
        for row in document['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'ready_for_refinement'
        (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')

        promoted_token = im.retrieve(*args)['fingerprint']
        resolved_cp = self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': bfp,
            'Latest milestone': 'M09 (partial) — Handoff recorded (local_only)',
            'Checkpoint revision': '9',
            'PBB ID': 'checkout-fast',
            'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
            'Consolidation': 'consolidated',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'awaiting_review',
        }, extra_bullets=[
            '- Sync: local_only',
            '- Selected PBIs: all',
            '- Handoff target: run-downstream',
            '- Handoff authorization: authorized (decision:handoff-local-01 — local_only accepted)',
        ])
        current_text = change.read_text(encoding='utf8')
        head_line = current_text.splitlines()[-1]
        clean_draft = re.sub(r'(?ms)## UPSTREAM CHECKPOINT.*?(?=^## TRACEABILITY)',
                             '## UPSTREAM CHECKPOINT\n' + resolved_cp + '\n\n', current_text)
        self.assertIn(head_line, clean_draft)
        promote_delta = dict(
            phase='08', status='COMPLETED',
            changes=[dict(id='decision:book-fields', kind='decision', authority='human', refs=[],
                          content=dict(answer='title and ISBN'))],
            evidence=[dict(locator='scope:chg-001#q01', affected_ids=['decision:book-fields'])],
            artifacts=[], affected_ids=['change:chg-001'], gaps=[], question=None, next_action='Done',
        )
        im.publish(*args, clean_draft, promote_delta, promoted_token)

        clean_res = subprocess.run(
            [sys.executable, '-B', handoff.__file__, self.root, change, '--audit', '--write-checklist'],
            capture_output=True, text=True,
        )
        self.assertEqual(clean_res.returncode, 0, clean_res.stdout + clean_res.stderr)
        clean_report = json.loads(clean_res.stdout)
        self.assertEqual([], clean_report['auto_gaps'])
        self.assertEqual([], clean_report['human_gaps'])
        self.assertTrue(clean_report['local_exception_eligible'])
        self.assertIsNone(clean_report['checklist_path'])
        self.assertFalse(checklist_file.exists())

    def test_handoff_audit_detects_unready_pbis_before_target_set(self):
        import handoff
        import pbb_package

        self.checkout_domain()
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        fixture = fixture_path('pbb-design', 'course.json')
        document = json.loads(fixture.read_text(encoding='utf8'))
        for row in document['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'needs_clarification'
        (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')

        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': 'unreconciled',
            'Latest milestone': 'M08 — Synthesis reviewed',
            'PBB ID': 'checkout-fast',
            'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
            'Consolidation': 'not_applicable',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
        }, extra_bullets=['- Selected PBIs: all']))
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        report = handoff.audit(self.root, change)
        self.assertIn('baseline_unreconciled', {g['code'] for g in report['auto_gaps']})
        human_codes = {g['code'] for g in report['human_gaps']}
        self.assertIn('unready_selected_pbis', human_codes)
        self.assertIn('missing_handoff_target', human_codes)
        self.assertIn('missing_handoff_authorization', human_codes)
        self.assertFalse(report['ready_for_handoff_proposal'])

    def test_handoff_audit_flags_missing_decision_traceability_in_pbb(self):
        import handoff
        import pbb_package

        self.checkout_domain()
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        fixture = fixture_path('pbb-design', 'course.json')
        document = json.loads(fixture.read_text(encoding='utf8'))
        # Strip Q records and clear Decision refs (reproducing chg-002 rev 31 PBB).
        document['records'] = [r for r in document['records'] if not r['id'].startswith('Q')]
        for row in document['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'ready_for_refinement'
                row['fields']['Decision refs'] = []
        (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')

        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': 'unreconciled',
            'Latest milestone': 'M08 — Synthesis reviewed',
            'PBB ID': 'checkout-fast',
            'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
            'Consolidation': 'not_applicable',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
        }, extra_bullets=['- Selected PBIs: all']))
        # Add an answered business decision in INTERVIEW.
        interview = (
            '## INTERVIEW\n'
            '| ID | Phase | Status | Question | Answer or pending detail | Source |\n'
            '| --- | --- | --- | --- | --- | --- |\n'
            '| Q01 | 01 | answered | Unique ISBN? | sim | decision:unique-isbn |\n\n'
        )
        change.write_text(change.read_text(encoding='utf8').replace('## NEXT ACTION', interview + '## NEXT ACTION'),
                          encoding='utf8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        report = handoff.audit(self.root, change)
        self.assertIn('missing_decision_traceability', {g['code'] for g in report['auto_gaps']})

    def test_reconcile_baseline_cli_updates_checkpoint_and_preserves_initiative_pointer(self):
        import initiative_memory as im
        import handoff

        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': 'unreconciled',
            'Latest milestone': 'M08 — Synthesis reviewed',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
            'Consolidation': 'not_applicable',
        }))
        args = self.root, 'change:chg-001'
        token = im.retrieve(*args)['fingerprint']
        draft = change.read_text(encoding='utf8').replace('revision: 7', 'revision: 8')
        delta = dict(
            phase='01', status='COMPLETED',
            changes=[dict(id='decision:q01', kind='decision', authority='human', refs=[], content=dict(answer='yes'))],
            evidence=[dict(locator='scope:chg-001#q01', affected_ids=['decision:q01'])],
            artifacts=[], affected_ids=['change:chg-001'], gaps=[], question=None, next_action='Continue',
        )
        im.publish(*args, draft, delta, token)
        head_before, sem_rev_before = im.read_pointer(change.read_text(encoding='utf8'))
        expected_bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']

        script = skill_script('business-memory', 'initiative_memory.py')
        res = subprocess.run(
            [sys.executable, '-B', script, 'reconcile-baseline', self.root, 'change:chg-001', '--local-only'],
            capture_output=True, text=True,
        )
        self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
        payload = json.loads(res.stdout)
        self.assertEqual('COMPLETED', payload['status'])
        self.assertTrue(payload['updated'])
        self.assertEqual(expected_bfp, payload['baseline_fingerprint'])
        self.assertEqual(9, payload['revision'])

        saved_text = change.read_text(encoding='utf8')
        self.assertEqual((head_before, sem_rev_before), im.read_pointer(saved_text))
        self.assertIn(f'- Last reconciled revision: {expected_bfp}', saved_text)
        self.assertIn('- Sync: local_only', saved_text)
        self.assertEqual('yes', im.retrieve(*args)['records'][0]['content']['answer'])
        self.assertNotIn('baseline_unreconciled', {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']})

        # Running reconcile-baseline again when already reconciled is idempotent (no revision bump).
        res2 = subprocess.run(
            [sys.executable, '-B', script, 'reconcile-baseline', self.root, 'change:chg-001', '--local-only'],
            capture_output=True, text=True,
        )
        self.assertEqual(res2.returncode, 0, res2.stdout + res2.stderr)
        payload2 = json.loads(res2.stdout)
        self.assertFalse(payload2['updated'])
        self.assertEqual(9, payload2['revision'])

    def test_domain_model_and_exchange_contracts_index_and_do_not_stale_handoff(self):
        import handoff
        import pbb_package

        self.checkout_domain()
        fp_c = m.read_record(self.root, self.root / '01-business/capabilities/checkout.md')['fingerprint']
        fp_r = m.read_record(self.root, self.root / '01-business/rules/checkout-eligibility.md')['fingerprint']
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        fixture = fixture_path('pbb-design', 'course.json')
        document = json.loads(fixture.read_text(encoding='utf8'))
        for row in document['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'ready_for_refinement'
        (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')

        self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:no-vcs',
            'Last reconciled revision': bfp,
            'Latest milestone': 'M09 (partial) — Handoff recorded (local_only)',
            'PBB ID': 'checkout-fast',
            'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
            'Consolidation': 'not_applicable',
        }, {'Handoff': 'awaiting_review'}, extra_bullets=[
            f'- Baseline snapshots: capability:checkout={fp_c}, rule:checkout-eligibility={fp_r}',
            '- Sync: local_only',
            '- Selected PBIs: all',
            '- Handoff target: run-downstream',
            '- Handoff authorization: authorized (decision:handoff-local-01 — local_only accepted)',
        ]))
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        # Canonical entities/attributes under 04-architecture/domain-model/
        order_model = self.record(
            '04-architecture/domain-model/order.md',
            {
                'id': 'domain-model:order',
                'type': 'domain-model',
                'scopes': ['checkout'],
                'routing': {'checkout': {'read': 'must'}},
                'edges': [{'target': 'capability:checkout', 'relation': 'supports'}],
            },
        )
        order_model.write_text(
            order_model.read_text(encoding='utf-8').replace(
                '## KNOWLEDGE\nExample.',
                '## KNOWLEDGE\n'
                '| Entity.Attribute | Logical Type & Format | Required | Domain / Enum / Invariant | PII / LGPD | Owner (project:*) | Retention |\n'
                '| --- | --- | --- | --- | --- | --- | --- |\n'
                '| Order.id | UUID v4 | Yes | Unique order key | None | project:order-service | 5 years |\n'
                '| Order.totalCents | int64 (minor units) | Yes | > 0 | None | project:order-service | 5 years |',
            ),
            encoding='utf-8',
        )
        # Shared exchange contracts under 04-architecture/contracts/{apis,events,data}/
        orders_api = self.record(
            '04-architecture/contracts/apis/checkout-orders.md',
            {
                'id': 'contract:checkout-orders-api',
                'type': 'contract',
                'scopes': ['checkout'],
                'routing': {'checkout': {'read': 'must'}},
                'edges': [
                    {'target': 'domain-model:order', 'relation': 'references'},
                    {'target': 'capability:checkout', 'relation': 'supports'},
                ],
                'knowledge': {
                    'schema_version': 1,
                    'claims': [
                        {
                            'id': 'claim:exposes-orders-api',
                            'subject': 'capability:checkout',
                            'relation': 'exposes',
                            'object': 'contract:checkout-orders-api',
                            'statement': 'Checkout capability exposes the orders intake API.',
                            'kind': 'requirement',
                            'status': 'supported',
                            'evidence': [{'kind': 'decision', 'source': 'decision:api-01', 'locator': 'TD01', 'snapshot': None}],
                            'derived_from': [],
                            'gap': None,
                        },
                        {
                            'id': 'claim:api-constrained-by-eligibility',
                            'subject': 'contract:checkout-orders-api',
                            'relation': 'constrained_by',
                            'object': 'rule:checkout-eligibility',
                            'statement': 'Orders API enforces checkout eligibility rules.',
                            'kind': 'requirement',
                            'status': 'supported',
                            'evidence': [{'kind': 'decision', 'source': 'decision:api-01', 'locator': 'TD02', 'snapshot': None}],
                            'derived_from': [],
                            'gap': None,
                        },
                    ],
                },
            },
        )
        orders_api.write_text(
            orders_api.read_text(encoding='utf-8').replace(
                '## KNOWLEDGE\nExample.',
                '## KNOWLEDGE\n'
                '- **R1** `[Effective]` `[claim:exposes-orders-api]`\n'
                '- **R2** `[Effective]` `[claim:api-constrained-by-eligibility]`',
            ),
            encoding='utf-8',
        )
        self.record(
            '04-architecture/contracts/events/order-confirmed.md',
            {
                'id': 'contract:order-confirmed-event',
                'type': 'contract',
                'scopes': ['checkout'],
                'edges': [{'target': 'domain-model:order', 'relation': 'references'}],
            },
        )
        self.record(
            '04-architecture/contracts/data/order-export.md',
            {
                'id': 'contract:order-export-data',
                'type': 'contract',
                'scopes': ['checkout'],
                'edges': [{'target': 'domain-model:order', 'relation': 'references'}],
            },
        )

        m.reconcile(self.root, write=True, active_change='change:chg-001')
        plan = m.change_plan(self.root, 'change:chg-001')
        self.assertEqual(bfp, plan['baseline_fingerprint'])
        self.assertFalse(plan['reconciliation']['handoff_stale'])
        self.assertFalse(plan['reconciliation']['scope_baseline_drifted'])
        must_ids = {r['id'] for r in plan['must_read']}
        scope_ids = {r['id'] for r in plan['scope_index']}
        self.assertTrue({'domain-model:order', 'contract:checkout-orders-api'}.issubset(must_ids))
        self.assertTrue({'contract:order-confirmed-event', 'contract:order-export-data'}.issubset(scope_ids))

    def test_handoff_audit_flags_unconsolidated_upstream_phases(self):
        import handoff
        import pbb_package

        self.checkout_domain()
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        fixture = fixture_path('pbb-design', 'course.json')
        document = json.loads(fixture.read_text(encoding='utf8'))
        for row in document['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'ready_for_refinement'
        (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')

        for bad_consolidation in ('not_applicable', 'pending'):
            with self.subTest(consolidation=bad_consolidation):
                change = self.write_upstream_change(checkpoint=self.checkpoint_block({
                    'Mode': 'full', 'Current phase': 'handoff',
                    'Baseline revision': 'unpinned:local-bootstrap',
                    'Last reconciled revision': bfp,
                    'Latest milestone': 'M08 — Synthesis reviewed',
                    'PBB ID': 'checkout-fast',
                    'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
                    'Artifact availability': 'local_only',
                    'Consolidation': bad_consolidation,
                }, {
                    'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                    'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                    'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
                }, extra_bullets=['- Sync: local_only', '- Selected PBIs: all']))
                m.reconcile(self.root, write=True, active_change='change:chg-001')
                report = handoff.audit(self.root, change)
                self.assertIn('upstream_consolidation_pending', {g['code'] for g in report['auto_gaps']})
                self.assertFalse(report['ready_for_handoff_proposal'])

        for good_consolidation in ('partial', 'consolidated'):
            with self.subTest(consolidation=good_consolidation):
                change = self.write_upstream_change(checkpoint=self.checkpoint_block({
                    'Mode': 'full', 'Current phase': 'handoff',
                    'Baseline revision': 'unpinned:local-bootstrap',
                    'Last reconciled revision': bfp,
                    'Latest milestone': 'M08 — Synthesis reviewed',
                    'PBB ID': 'checkout-fast',
                    'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
                    'Artifact availability': 'local_only',
                    'Consolidation': good_consolidation,
                }, {
                    'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                    'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                    'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
                }, extra_bullets=['- Sync: local_only', '- Selected PBIs: all']))
                m.reconcile(self.root, write=True, active_change='change:chg-001')
                report = handoff.audit(self.root, change)
                self.assertNotIn('upstream_consolidation_pending', {g['code'] for g in report['auto_gaps']})
                self.assertTrue(report['ready_for_handoff_proposal'])

        # Early discovery-only change without completed Vision/Personas/Design/Synthesis does not trigger.
        early = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'discovery', 'Current phase': 'discovery',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': bfp,
            'Latest milestone': 'M01 — Discovery reviewed',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
            'Consolidation': 'not_applicable',
        }, {
            'Discovery': 'completed', 'Vision': 'pending', 'Personas': 'pending',
            'Design': 'pending', 'Assessment': 'pending', 'Sequencing': 'pending',
            'Prototyping': 'pending', 'Synthesis': 'pending', 'Handoff': 'pending',
        }, extra_bullets=['- Sync: local_only']))
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        early_report = handoff.audit(self.root, early)
        self.assertNotIn('upstream_consolidation_pending', {g['code'] for g in early_report['auto_gaps']})

    def test_publish_checkpoint_cli_records_m09_and_cleans_managed_temp(self):
        import handoff
        import initiative_memory as im
        import pbb_package
        import workspace_temp as temp

        self.checkout_domain()
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        document = json.loads(fixture_path('pbb-design', 'course.json').read_text(encoding='utf8'))
        for row in document['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'ready_for_refinement'
        (package / 'PBB.md').write_text(pbb_package.render(document, False), encoding='utf8')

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
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
        }, extra_bullets=['- Sync: local_only', '- Selected PBIs: all']))
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        script = skill_script('business-memory', 'initiative_memory.py')
        snap = subprocess.run(
            [sys.executable, '-B', script, 'snapshot', self.root, 'change:chg-001'],
            capture_output=True, text=True,
        )
        self.assertEqual(snap.returncode, 0, snap.stdout + snap.stderr)
        token = json.loads(snap.stdout)['fingerprint']

        op_res = subprocess.run(
            [sys.executable, '-B', temp.__file__, 'create', self.root, 'change:chg-001'],
            capture_output=True, text=True,
        )
        self.assertEqual(op_res.returncode, 0, op_res.stdout + op_res.stderr)
        work = Path(json.loads(op_res.stdout)['work'])
        candidate = work / 'candidate.md'
        candidate.write_text(
            change.read_text(encoding='utf8')
            .replace('Checkpoint revision: 7', 'Checkpoint revision: 8')
            .replace('Latest milestone: M08 — Synthesis reviewed', 'Latest milestone: M09 (partial) — Local handoff authorized')
            .replace('- Selected PBIs: all', '- Selected PBIs: all\n- Handoff target: run-downstream\n- Handoff authorization: authorized (decision:m09-local — local_only accepted)')
            .replace('| Handoff | pending |', '| Handoff | awaiting_review |')
            .replace('## HISTORY\n', '## HISTORY\n- TODAY [software-architect]: M09 (partial) — Recorded handoff via publish-checkpoint.\n'),
            encoding='utf8',
        )

        pub = subprocess.run(
            [sys.executable, '-B', script, 'publish-checkpoint', self.root, 'change:chg-001',
             '--candidate', candidate, '--expect', token],
            capture_output=True, text=True,
        )
        self.assertEqual(pub.returncode, 0, pub.stdout + pub.stderr)
        payload = json.loads(pub.stdout)
        self.assertEqual('COMPLETED', payload['status'])
        self.assertEqual(8, payload['revision'])
        self.assertFalse(candidate.exists())
        self.assertFalse(work.exists())

        audit_res = subprocess.run(
            [sys.executable, '-B', handoff.__file__, self.root, change, '--audit'],
            capture_output=True, text=True,
        )
        self.assertEqual(audit_res.returncode, 0, audit_res.stdout + audit_res.stderr)
        report = json.loads(audit_res.stdout)
        self.assertTrue(report['local_exception_eligible'], report)
        self.assertEqual([], report['auto_gaps'])
        self.assertEqual([], report['human_gaps'])

    def test_handoff_preserves_selected_pbis_and_flags_missing_pbb_when_pbb_none(self):
        import handoff

        self.checkout_domain()
        bfp = m.retrieve_plan(self.root, ['checkout'])['baseline_fingerprint']
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'resume', 'Current phase': 'bootstrap',
            'Baseline revision': 'unpinned:initial-bootstrap',
            'Last reconciled revision': bfp,
            'Latest milestone': 'M00 — Context loaded',
            'Checkpoint revision': '2',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
            'Consolidation': 'not_applicable',
        }, dict.fromkeys(m.UPSTREAM_PHASES, 'pending'), extra_bullets=[
            '- Sync: local_only',
            '- Selected PBIs: pbb:cms-mvp:PBI05, pbb:cms-mvp:PBI06',
            '- Handoff target: none',
            '- Handoff authorization: none',
        ]))
        m.reconcile(self.root, write=True)

        audit_report = handoff.audit(self.root, change)
        self.assertEqual(['pbb:cms-mvp:PBI05', 'pbb:cms-mvp:PBI06'], audit_report['selected_pbis'])
        self.assertIn('missing_pbb_package', {g['code'] for g in audit_report['auto_gaps']})

        cli = subprocess.run(
            [sys.executable, '-B', handoff.__file__, self.root, change],
            capture_output=True, text=True,
        )
        self.assertEqual(cli.returncode, 0, cli.stdout + cli.stderr)
        packet = json.loads(cli.stdout)
        self.assertEqual(['pbb:cms-mvp:PBI05', 'pbb:cms-mvp:PBI06'], packet['selected_pbis'])
        self.assertNotIn('No selected PBIs', packet['blockers'])


