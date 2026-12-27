import json
import subprocess
import sys

from helpers.business_memory import UpstreamCheckpointTestCase
from helpers.paths import load_skill_module, skill_script

m = load_skill_module('business-memory', 'memory_graph')
for _sibling in ('graph_coverage', 'initiative_memory', 'workspace_temp', 'business_design', 'handoff'):
    load_skill_module('business-memory', _sibling)


class PendingSanitizeCliTests(UpstreamCheckpointTestCase):
    def _cli(self, *flags):
        script = str(skill_script('business-memory', 'memory_graph.py'))
        return subprocess.run(
            [sys.executable, '-B', script, str(self.root), *flags],
            capture_output=True, text=True,
        )

    def _seed_admin_like_domain(self):
        import initiative_memory as im

        self.record('01-business/capabilities/author-registration.md', {
            'id': 'capability:author-registration', 'type': 'capability', 'scopes': ['auth'],
        })
        auth = self.record('01-business/capabilities/user-authentication.md', {
            'id': 'capability:user-authentication', 'type': 'capability', 'scopes': ['auth'],
        })
        auth.write_text(
            auth.read_text(encoding='utf-8')
            + '\n## OPEN QUESTIONS\n- Quais fluxos de autenticação compõem o MVP?\n',
            encoding='utf-8',
        )

        # Archived chg-001 with initiative pointer and Consolidation: not_applicable.
        chg1 = self.write_upstream_change(
            rel='00-project-status/changes/chg-001.md',
            cid='change:chg-001',
            title='API de Autores',
            state='discovery',
            scopes=['auth'],
            edges=[{'target': 'capability:author-registration', 'relation': 'evolves'}],
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Scope': 'auth', 'Current phase': 'handoff',
                'Baseline revision': 'unpinned:local-bootstrap',
                'Last reconciled revision': 'abc123',
                'Latest milestone': 'M09 (partial)',
                'Checkpoint revision': '1',
                'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                'Consolidation': 'not_applicable',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'awaiting_review',
            }),
        )
        token = im.retrieve(self.root, 'change:chg-001')['fingerprint']
        draft = chg1.read_text(encoding='utf-8').replace('Checkpoint revision: 1', 'Checkpoint revision: 2')
        delta = dict(
            phase='01', status='COMPLETED',
            changes=[dict(id='decision:q01', kind='decision', authority='human', refs=[], content={'answer': 'CRUD sem senha'})],
            evidence=[dict(locator='scope:chg-001#q01', affected_ids=['decision:q01'])],
            artifacts=[], affected_ids=['decision:q01'], gaps=[], question=None, next_action=None,
        )
        im.publish(self.root, 'change:chg-001', draft, delta, token)
        # Archive chg-001 leaving Consolidation: not_applicable.
        archived_dir = self.root / '00-project-status/changes/archived'
        archived_dir.mkdir(parents=True, exist_ok=True)
        chg1_archived = archived_dir / 'chg-001.md'
        chg1_text = chg1.read_text(encoding='utf-8').replace('"state": "discovery"', '"state": "delivered"')
        chg1_archived.write_text(chg1_text, encoding='utf-8')
        chg1.unlink()

        # Archived chg-002 with Consolidation: not_applicable.
        chg2 = self.write_upstream_change(
            rel='00-project-status/changes/archived/chg-002.md',
            cid='change:chg-002',
            title='Livros vinculados a autores',
            state='delivered',
            scopes=['auth'],
            edges=[{'target': 'capability:author-registration', 'relation': 'evolves'}],
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Scope': 'auth', 'Current phase': 'handoff',
                'Latest milestone': 'M08',
                'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                'Consolidation': 'not_applicable',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'deferred',
            }),
        )

        # Active chg-005 ready for archival (consolidated).
        self.write_upstream_change(
            rel='00-project-status/changes/chg-005.md',
            cid='change:chg-005',
            title='Landing de resenhas',
            state='delivered',
            scopes=['auth'],
            edges=[{'target': 'capability:author-registration', 'relation': 'evolves'}],
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Scope': 'auth', 'Current phase': 'handoff',
                'Latest milestone': 'M09 (partial)',
                'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                'Consolidation': 'consolidated',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'Static demo'), 'Synthesis': 'completed', 'Handoff': 'awaiting_review',
            }),
            delivery='| Slice | Project | State | Evidence |\n| --- | --- | --- | --- |\n| pbb:landing:PBI01 | - | delivered | scope:demo#1 |',
        )

        # Active chg-006 with blocker and deferred interview.
        chg6 = self.write_upstream_change(
            rel='00-project-status/changes/chg-006.md',
            cid='change:chg-006',
            title='Resenhas reais estáticas',
            state='discovery',
            scopes=['auth'],
            edges=[{'target': 'capability:author-registration', 'relation': 'evolves'}],
            blockers='Conteúdo real e método de medição ainda não definidos.',
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Scope': 'auth', 'Current phase': 'bootstrap',
                'Latest milestone': 'M00',
                'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                'Consolidation': 'not_applicable',
            }, dict.fromkeys(m.UPSTREAM_PHASES, 'pending')),
        )
        chg6.write_text(
            chg6.read_text(encoding='utf-8')
            + '\n## INTERVIEW\n| ID | Phase | Status | Question | Answer or pending detail | Source |\n'
            + '| --- | --- | --- | --- | --- | --- |\n'
            + '| Q01 | 04 | deferred | Qual o endereço público? | Em aberto | scope:chg-006#q01 |\n',
            encoding='utf-8',
        )
        m.reconcile(self.root, write=True)
        return chg1_archived, chg2, auth

    def test_cli_coverage_isolation_pending_and_sanitize_flow(self):
        chg1, chg2, auth = self._seed_admin_like_domain()

        # Global coverage fails due to chg-001 and chg-002.
        cov_global = self._cli('--coverage')
        self.assertEqual(1, cov_global.returncode)
        global_data = json.loads(cov_global.stdout)
        self.assertEqual({'change:chg-001', 'change:chg-002'}, {f['change'] for f in global_data['findings']})

        # Scoped coverage for chg-005 passes and isolates chg-001/chg-002 into external_findings.
        cov_chg5 = self._cli('--coverage', '--change', 'change:chg-005')
        self.assertEqual(0, cov_chg5.returncode, cov_chg5.stderr)
        chg5_data = json.loads(cov_chg5.stdout)
        self.assertEqual('PASS', chg5_data['status'])
        self.assertEqual([], chg5_data['findings'])
        self.assertEqual({'change:chg-001', 'change:chg-002'}, {f['change'] for f in chg5_data['external_findings']})

        # --pending surfaces hygiene (2), active_changes (2: blocker + Q01 on chg-006), domain_gaps (1: auth OQ).
        pend = self._cli('--pending', '--scope', 'auth')
        self.assertEqual(0, pend.returncode, pend.stderr)
        pend_data = json.loads(pend.stdout)
        self.assertEqual({'hygiene': 2, 'active_changes': 2, 'domain_gaps': 1, 'total': 5}, pend_data['counts'])

        # Surgical sanitize: consolidate chg-001, waive chg-002 (preserving initiative pointer), retire legacy auth.
        chg1.write_text(
            chg1.read_text(encoding='utf-8').replace('- Consolidation: not_applicable', '- Consolidation: consolidated'),
            encoding='utf-8',
        )
        chg2.write_text(
            chg2.read_text(encoding='utf-8').replace('- Consolidation: not_applicable', '- Consolidation: waived'),
            encoding='utf-8',
        )
        auth.write_text(
            auth.read_text(encoding='utf-8').replace(
                '"scopes": ["auth"]',
                '"scopes": ["auth"], "lifecycle": {"status": "retired", "reason": "Replaced by author registration"}',
            ),
            encoding='utf-8',
        )
        self.assertEqual(0, self._cli('--write').returncode)
        self.assertEqual(0, self._cli('--check').returncode)
        # Verify initiative pointer on chg-001 stayed intact and readable.
        import initiative_memory as im
        self.assertEqual('CRUD sem senha', im.retrieve(self.root, 'change:chg-001')['records'][0]['content']['answer'])

        # Global coverage now passes and pending only retains chg-006 active items.
        self.assertEqual(0, self._cli('--coverage').returncode)
        after = json.loads(self._cli('--pending').stdout)
        self.assertEqual({'hygiene': 0, 'active_changes': 2, 'domain_gaps': 0, 'total': 2}, after['counts'])

    def test_cli_pending_and_coverage_reject_invalid_flag_combinations(self):
        self._seed_admin_like_domain()
        for bad_flags in (
            ('--pending', '--prune'),
            ('--pending', '--history'),
            ('--pending', '--impact', 'capability:author-registration'),
            ('--pending', '--expect', 'change:chg-005=0123456789abcdef'),
            ('--pending', '--project-docs', 'project:x=.'),
            ('--pending', '--scope', 'unknown-scope'),
            ('--pending', '--change', 'change:missing'),
            ('--coverage', '--change', 'change:missing'),
        ):
            with self.subTest(flags=bad_flags):
                proc = self._cli(*bad_flags)
                self.assertEqual(2, proc.returncode, proc.stdout + proc.stderr)
