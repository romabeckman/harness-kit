import json
import unittest

from helpers.business_memory import UpstreamCheckpointTestCase
from helpers.paths import load_skill_module

m = load_skill_module('business-memory', 'memory_graph')
for _sibling in ('graph_coverage', 'initiative_memory', 'workspace_temp', 'business_design', 'handoff'):
    load_skill_module('business-memory', _sibling)


class PendingSanitizeUnitTests(UpstreamCheckpointTestCase):
    def _archived_change(self, name, consolidation='not_applicable', scopes=None, edges=None, projects=None):
        scopes = ['checkout'] if scopes is None else scopes
        edges = [{'target': 'capability:checkout', 'relation': 'evolves'}] if edges is None else edges
        cp = self.checkpoint_block({
            'Mode': 'full', 'Scope': ', '.join(scopes), 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': 'abc123',
            'Latest milestone': 'M09 (partial) — Local handoff',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
            'Consolidation': consolidation,
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'awaiting_review',
        }, extra_bullets=['- Sync: local_only'])
        path = self.record(
            f'00-project-status/changes/archived/{name}.md',
            {
                'id': f'change:{name}', 'type': 'change', 'scopes': scopes,
                'state': 'delivered', 'blocked': False, 'projects': projects or [],
                'edges': edges,
            },
            ('OBJECTIVE', 'CURRENT STATE', 'TRACEABILITY', 'DELIVERY PROGRESS', 'NEXT ACTION', 'BLOCKERS', 'EVIDENCE', 'HISTORY'),
        )
        path.write_text(
            path.read_text(encoding='utf-8').replace(
                '## TRACEABILITY',
                '## UPSTREAM CHECKPOINT\n' + cp + '\n\n## TRACEABILITY',
            ).replace('## BLOCKERS\nExample.', '## BLOCKERS\nNone.'),
            encoding='utf-8',
        )
        return path

    def test_consolidation_and_attachments_waived_clear_coverage_findings(self):
        from graph_coverage import validate_coverage

        self.checkout_domain()
        archived = self._archived_change('chg-001', consolidation='not_applicable')
        arch_doc = self.root / '00-project-status/architecture/chg-001/ARCHITECTURE.md'
        arch_doc.parent.mkdir(parents=True, exist_ok=True)
        arch_doc.write_text('# Architecture\n\n- Status: approved\n', encoding='utf-8')
        test_doc = self.root / '00-project-status/testing/chg-001/TEST-PLAN.md'
        test_doc.parent.mkdir(parents=True, exist_ok=True)
        test_doc.write_text('# Test Plan\n\n- Status: completed\n', encoding='utf-8')

        m.reconcile(self.root, write=True)
        before = validate_coverage(self.root)
        self.assertEqual('FAIL', before['status'])
        self.assertEqual(
            {'UNCONSOLIDATED_ARCHIVED_CHANGE', 'UNCONSOLIDATED_ARCHITECTURE_ATTACHMENT', 'MISSING_TEST_CATALOG_PROMOTION'},
            {f['code'] for f in before['findings']},
        )

        archived.write_text(
            archived.read_text(encoding='utf-8').replace('- Consolidation: not_applicable', '- Consolidation: waived'),
            encoding='utf-8',
        )
        arch_doc.write_text('# Architecture\n\n- Status: waived\n', encoding='utf-8')
        test_doc.write_text('# Test Plan\n\n- Status: waived\n', encoding='utf-8')

        m.reconcile(self.root, write=True)
        self.assertEqual(([], []), m.reconcile(self.root))
        after = validate_coverage(self.root)
        self.assertEqual('PASS', after['status'], after['findings'])
        self.assertEqual([], after['findings'])

    def test_coverage_isolated_by_change_separates_external_findings(self):
        from graph_coverage import validate_coverage

        self.checkout_domain()
        self._archived_change('chg-001', consolidation='not_applicable')
        self._archived_change('chg-002', consolidation='pending')
        self.write_upstream_change(
            rel='00-project-status/changes/chg-005.md',
            cid='change:chg-005',
            state='delivered',
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Current phase': 'handoff',
                'Latest milestone': 'M09 (partial)',
                'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
                'Consolidation': 'consolidated',
            }, {'Handoff': 'awaiting_review'}),
            delivery='| Slice | Project | State | Evidence |\n| --- | --- | --- | --- |\n| pbb:s:PBI01 | - | delivered | scope:test#1 |',
        )
        m.reconcile(self.root, write=True)

        # Global coverage without change_id retains legacy shape and fails.
        global_report = validate_coverage(self.root)
        self.assertEqual('FAIL', global_report['status'])
        self.assertNotIn('external_findings', global_report)
        self.assertNotIn('change', global_report)
        self.assertEqual(2, len(global_report['findings']))

        # Scoped coverage for chg-005 passes while reporting legacy changes as external_findings.
        scoped_report = validate_coverage(self.root, change_id='change:chg-005')
        self.assertEqual('PASS', scoped_report['status'])
        self.assertEqual('change:chg-005', scoped_report['change'])
        self.assertEqual([], scoped_report['findings'])
        self.assertEqual(
            {'change:chg-001', 'change:chg-002'},
            {f['change'] for f in scoped_report['external_findings']},
        )

        # Stale graph still fails even when scoped to chg-005.
        (self.root / '.graph.json').unlink()
        broken_graph = validate_coverage(self.root, change_id='change:chg-005')
        self.assertEqual('FAIL', broken_graph['status'])
        self.assertIn('MISSING_GRAPH', {f['code'] for f in broken_graph['findings']})

        # Unknown change_id raises ValueError.
        with self.assertRaisesRegex(ValueError, 'Unknown change record'):
            validate_coverage(self.root, change_id='change:missing')

    def test_coverage_isolated_by_change_handles_unregistered_local_project(self):
        from graph_coverage import validate_coverage

        self.checkout_domain()
        self.record('00-project-status/projects/app.md', {
            'id': 'project:app', 'type': 'project', 'scopes': ['checkout'], 'repository': 'org/app',
        }, ('RESPONSIBILITY', 'CURRENT STATE', 'EVIDENCE'))
        self.write_upstream_change(rel='00-project-status/changes/chg-005.md', cid='change:chg-005', state='in_development')
        m.reconcile(self.root, write=True)
        cache = self.root.parent / '.local-memory.toml'
        cache.write_text(
            f'[business-memory]\npath = "{self.root.name}"\n\n[projects."project:other"]\npath = "other"\n',
            encoding='utf-8',
        )
        self.addCleanup(lambda: cache.unlink(missing_ok=True))

        report = validate_coverage(self.root, change_id='change:chg-005')
        self.assertEqual('PASS', report['status'])
        self.assertEqual([], report['findings'])
        self.assertEqual([{'code': 'UNREGISTERED_LOCAL_PROJECT', 'project': 'project:other'}], report['external_findings'])

    def test_pending_items_aggregates_hygiene_active_changes_and_domain_gaps(self):
        pending_items = load_skill_module('business-memory', 'pending_items')

        self.checkout_domain()
        # Hygiene: archived unconsolidated change.
        self._archived_change('chg-001', consolidation='not_applicable')

        # Active change with blocker, open/deferred interview rows, deferred PBI, and stale phase.
        chg6 = self.write_upstream_change(
            rel='00-project-status/changes/chg-006.md',
            cid='change:chg-006',
            state='discovery',
            blocked=True,
            blockers='Waiting on real review files.',
            checkpoint=self.checkpoint_block(
                {'Consolidation': 'pending'},
                {'Design': 'stale', 'Assessment': 'blocked'},
                extra_bullets=['- Selected PBIs: pbb:checkout-fast:PBI01', '- Deferred PBIs: pbb:checkout-fast:PBI03'],
            ),
        )
        interview = (
            '\n## INTERVIEW\n'
            '| ID | Phase | Status | Question | Answer or pending detail | Source |\n'
            '| --- | --- | --- | --- | --- | --- |\n'
            '| Q01 | 01 | answered | Done? | Yes | decision:q01 |\n'
            '| Q02 | 04 | deferred | Where is the public list URL? | Still open | scope:q02 |\n'
            '| Q03 | 04 | asked | Confirm manual file format? | Pending | - |\n'
        )
        chg6.write_text(chg6.read_text(encoding='utf-8') + interview, encoding='utf-8')

        # Domain gaps: OPEN QUESTIONS + unresolved claim; retired record must be ignored.
        cap_path = self.root / '01-business/capabilities/checkout.md'
        cap_path.write_text(
            cap_path.read_text(encoding='utf-8') + '\n## OPEN QUESTIONS\n- Which fallback applies on timeout?\n',
            encoding='utf-8',
        )
        self.record('01-business/rules/claim-gap.md', {
            'id': 'rule:claim-gap', 'type': 'rule', 'scopes': ['checkout'],
            'knowledge': {
                'schema_version': 1,
                'claims': [{
                    'id': 'claim:pending-approval', 'subject': 'rule:claim-gap',
                    'relation': None, 'object': None,
                    'statement': 'Proposed limit of 5 retries.',
                    'kind': 'hypothesis', 'status': 'unresolved',
                    'evidence': [], 'derived_from': [], 'gap': 'Needs owner sign-off.',
                }],
            },
        })
        gap_rule = self.root / '01-business/rules/claim-gap.md'
        gap_rule.write_text(
            gap_rule.read_text(encoding='utf-8').replace(
                '## KNOWLEDGE\nExample.',
                '## KNOWLEDGE\n- **R1** `[Hypothesis]` `[claim:pending-approval]`',
            ),
            encoding='utf-8',
        )
        retired = self.record('01-business/capabilities/legacy-auth.md', {
            'id': 'capability:legacy-auth', 'type': 'capability', 'scopes': ['checkout'],
            'lifecycle': {'status': 'retired', 'reason': 'Replaced by author registration'},
        })
        retired.write_text(
            retired.read_text(encoding='utf-8') + '\n## OPEN QUESTIONS\n- Should not appear.\n',
            encoding='utf-8',
        )

        # Unrelated scope record for scope-filter verification.
        other = self.record('01-business/capabilities/billing.md', {
            'id': 'capability:billing', 'type': 'capability', 'scopes': ['billing'],
        })
        other.write_text(
            other.read_text(encoding='utf-8') + '\n## OPEN QUESTIONS\n- Billing currency?\n',
            encoding='utf-8',
        )

        m.reconcile(self.root, write=True)
        full = pending_items.collect_pending(self.root)
        self.assertEqual('pending', full['mode'])
        self.assertEqual(1, full['counts']['hygiene'])
        self.assertEqual(6, full['counts']['active_changes'])  # 1 blocker + 2 interview + 1 deferred_pbi + 2 phases
        self.assertEqual(3, full['counts']['domain_gaps'])  # checkout OQ + claim-gap + billing OQ (retired excluded)
        self.assertEqual(10, full['counts']['total'])

        active_kinds = [(i['kind'], i.get('item_id')) for i in full['active_changes']]
        self.assertIn(('blocker', None), active_kinds)
        self.assertIn(('interview', 'Q02'), active_kinds)
        self.assertIn(('interview', 'Q03'), active_kinds)
        self.assertNotIn(('interview', 'Q01'), active_kinds)
        self.assertIn(('deferred_pbi', 'pbb:checkout-fast:PBI03'), active_kinds)
        self.assertIn(('phase', 'assessment'), active_kinds)
        self.assertIn(('phase', 'design'), active_kinds)

        # Filter by scope excludes billing.
        scoped = pending_items.collect_pending(self.root, scopes=['checkout'])
        self.assertEqual(2, scoped['counts']['domain_gaps'])
        self.assertNotIn('capability:billing', {i['record_id'] for i in scoped['domain_gaps']})

        # Filter by change includes only chg-006 and its direct edge targets (capability:checkout, not rule:claim-gap).
        by_change = pending_items.collect_pending(self.root, change_id='change:chg-006')
        self.assertEqual(0, by_change['counts']['hygiene'])
        self.assertEqual(6, by_change['counts']['active_changes'])
        self.assertEqual(['capability:checkout'], [i['record_id'] for i in by_change['domain_gaps']])

        # Every canonical pending item carries a 16-hex fingerprint for direct --expect verification.
        for bucket in ('hygiene', 'active_changes', 'domain_gaps'):
            for item in full[bucket]:
                self.assertRegex(item['fingerprint'], r'^[0-9a-f]{16}$')

    def test_retrieve_exposes_pending_counts_and_preserves_history_only(self):
        self.checkout_domain()
        self._archived_change('chg-001', consolidation='not_applicable')
        cap_path = self.root / '01-business/capabilities/checkout.md'
        cap_path.write_text(
            cap_path.read_text(encoding='utf-8') + '\n## OPEN QUESTIONS\n- Open checkout question?\n',
            encoding='utf-8',
        )
        self.write_upstream_change(
            rel='00-project-status/changes/chg-002.md',
            cid='change:chg-002',
            state='discovery',
            blockers='Missing fee table.',
        )

        catalog = m.retrieve_plan(self.root)
        self.assertEqual({'hygiene': 1, 'active_changes': 1, 'domain_gaps': 1}, catalog['pending_counts'])

        scoped = m.retrieve_plan(self.root, ['checkout'])
        self.assertEqual({'hygiene': 1, 'active_changes': 1, 'domain_gaps': 1}, scoped['pending_counts'])
        token = scoped['context_fingerprint']
        hist = m.retrieve_plan(self.root, ['checkout'], history_only=token)
        self.assertEqual('history', hist['mode'])

        resumed = m.change_plan(self.root, 'change:chg-002')
        self.assertEqual({'hygiene': 1, 'active_changes': 1, 'domain_gaps': 1}, resumed['pending_counts'])

    def test_handoff_audit_accepts_consolidation_waived(self):
        import handoff

        self.checkout_domain()
        change = self.write_upstream_change(checkpoint=self.checkpoint_block({
            'Mode': 'full', 'Current phase': 'handoff',
            'Baseline revision': 'unpinned:local-bootstrap',
            'Last reconciled revision': 'unreconciled',
            'Latest milestone': 'M08 — Synthesis reviewed',
            'PBB ID': 'none', 'Artifact': 'none', 'Artifact availability': 'none',
            'Consolidation': 'waived',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
        }))
        report = handoff.audit(self.root, change)
        auto_codes = {g['code'] for g in report['auto_gaps']}
        self.assertNotIn('upstream_consolidation_pending', auto_codes)
