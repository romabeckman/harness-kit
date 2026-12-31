import json
import subprocess
import sys
import unittest
from pathlib import Path

from helpers.business_memory import UpstreamCheckpointTestCase
from helpers.paths import fixture_path, load_skill_module, skill_script

m = load_skill_module('business-memory', 'memory_graph')


class BmCliFacadeTests(UpstreamCheckpointTestCase):
    def _run_bm(self, *args):
        script = skill_script('business-memory', 'bm.py')
        return subprocess.run(
            [sys.executable, '-B', script, *[str(a) for a in args]],
            capture_output=True,
            text=True,
        )

    def test_bm_help_lists_all_subcommands(self):
        res = self._run_bm('--help')
        self.assertEqual(0, res.returncode, res.stderr)
        for cmd in (
            'retrieve', 'find', 'check', 'write', 'coverage', 'pending',
            'snapshot', 'checkpoint', 'reconcile-baseline', 'initiative',
            'handoff', 'design', 'temp', 'delete', 'setup',
        ):
            self.assertIn(cmd, res.stdout)

    def test_bm_routes_graph_initiative_checkpoint_handoff_and_temp(self):
        pbb_package = load_skill_module('pbb-design', 'pbb_package')
        self.checkout_domain()
        # Write and check indexes via bm.py
        w = self._run_bm('write', self.root)
        self.assertEqual(0, w.returncode, w.stdout + w.stderr)
        self.assertEqual('write', json.loads(w.stdout)['mode'])

        c = self._run_bm('check', self.root)
        self.assertEqual(0, c.returncode, c.stdout + c.stderr)
        self.assertEqual('check', json.loads(c.stdout)['mode'])

        cov = self._run_bm('coverage', self.root)
        self.assertEqual(0, cov.returncode, cov.stdout + cov.stderr)
        self.assertEqual('PASS', json.loads(cov.stdout)['status'])

        pend = self._run_bm('pending', self.root)
        self.assertEqual(0, pend.returncode, pend.stdout + pend.stderr)
        self.assertIn('counts', json.loads(pend.stdout))

        found = self._run_bm('find', self.root, 'checkout')
        self.assertEqual(0, found.returncode, found.stdout + found.stderr)
        self.assertEqual('find', json.loads(found.stdout)['mode'])

        # Prepare a change + PBB to exercise retrieve, reconcile-baseline, temp, snapshot, checkpoint, handoff, design
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        doc = json.loads(fixture_path('pbb-design', 'course.json').read_text(encoding='utf8'))
        for row in doc['records']:
            if row['id'].startswith('PBI'):
                row['fields']['Refinement state'] = 'ready_for_refinement'
        (package / 'PBB.md').write_text(pbb_package.render(doc, False), encoding='utf8')

        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': 'unreconciled',
            'Latest milestone': 'M08 — Synthesis reviewed',
            'PBB ID': 'checkout-fast',
            'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
            'Artifact availability': 'local_only',
            'Consolidation': 'consolidated',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
        }, extra_bullets=['- Selected PBIs: all']))
        self.assertEqual(0, self._run_bm('write', self.root).returncode)

        ret = self._run_bm('retrieve', self.root, '--change', 'change:chg-001')
        self.assertEqual(0, ret.returncode, ret.stdout + ret.stderr)
        self.assertEqual('change', json.loads(ret.stdout)['mode'])

        rec = self._run_bm('reconcile-baseline', self.root, 'change:chg-001', '--local-only')
        self.assertEqual(0, rec.returncode, rec.stdout + rec.stderr)
        self.assertEqual('COMPLETED', json.loads(rec.stdout)['status'])

        snap = self._run_bm('snapshot', self.root, 'change:chg-001')
        self.assertEqual(0, snap.returncode, snap.stdout + snap.stderr)
        token = json.loads(snap.stdout)['fingerprint']

        op = self._run_bm('temp', 'create', self.root, 'change:chg-001')
        self.assertEqual(0, op.returncode, op.stdout + op.stderr)
        work = Path(json.loads(op.stdout)['work'])
        candidate = work / 'candidate.md'
        candidate.write_text(
            change.read_text(encoding='utf8')
            .replace('Checkpoint revision: 8', 'Checkpoint revision: 9')
            .replace('Latest milestone: M08 — Synthesis reviewed', 'Latest milestone: M09 (partial) — Local handoff')
            .replace('- Selected PBIs: all', '- Selected PBIs: all\n- Handoff target: run-downstream\n- Handoff authorization: authorized (decision:m09-bm — local_only accepted)')
            .replace('| Handoff | pending |', '| Handoff | awaiting_review |'),
            encoding='utf8',
        )

        cp = self._run_bm('checkpoint', self.root, 'change:chg-001', '--candidate', candidate, '--expect', token)
        self.assertEqual(0, cp.returncode, cp.stdout + cp.stderr)
        self.assertEqual(9, json.loads(cp.stdout)['revision'])
        self.assertFalse(work.exists())

        aud = self._run_bm('handoff', self.root, change, '--audit')
        self.assertEqual(0, aud.returncode, aud.stdout + aud.stderr)
        self.assertTrue(json.loads(aud.stdout)['local_exception_eligible'])

        des = self._run_bm('design', 'verify', self.root, 'change:chg-001', 'checkout-fast')
        self.assertEqual(0, des.returncode, des.stdout + des.stderr)
        self.assertEqual('COMPLETED', json.loads(des.stdout)['status'])

        init_ret = self._run_bm('initiative', 'retrieve', self.root, 'change:chg-001')
        self.assertEqual(0, init_ret.returncode, init_ret.stdout + init_ret.stderr)
        self.assertEqual(9, json.loads(init_ret.stdout)['revision'])

        plan_del = self._run_bm('delete', 'plan-delete', self.root, 'change:chg-001')
        self.assertEqual(0, plan_del.returncode, plan_del.stdout + plan_del.stderr)
        self.assertEqual('COMPLETED', json.loads(plan_del.stdout)['status'])

    def test_bm_setup_initializes_workspace(self):
        entry = self.root / 'workspace'
        bm_root = entry / 'memory'
        bm_root.mkdir(parents=True)
        res = self._run_bm('setup', bm_root, '--entry-root', entry)
        self.assertEqual(0, res.returncode, res.stdout + res.stderr)
        payload = json.loads(res.stdout)
        self.assertEqual('COMPLETED', payload['status'])
        self.assertTrue((bm_root / '.graph.json').is_file())


if __name__ == '__main__':
    unittest.main()
