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

    def test_handoff_audit_checks_traceability_pbi_and_delivery_project_parity(self):
        import handoff
        from helpers.paths import fixture_path, load_skill_module

        pbb_package = load_skill_module('pbb-design', 'pbb_package')
        self.checkout_domain()
        self.record('00-project-status/projects/cms-bff.md', {
            'id': 'project:cms-bff', 'type': 'project', 'scopes': ['checkout'], 'repository': None,
        }, ('RESPONSIBILITY', 'CURRENT STATE', 'EVIDENCE'))
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        doc = json.loads(fixture_path('pbb-design', 'course.json').read_text(encoding='utf-8'))
        pbi1 = next(r for r in doc['records'] if r['id'] == 'PBI01')
        pbi1['fields']['Refinement state'] = 'ready_for_refinement'
        pbi2 = json.loads(json.dumps(pbi1))
        pbi2['id'] = 'PBI02'
        pbi2['title'] = 'Second flow'
        pbi2['fields']['Delivery rank'] = 2
        pbi2['fields']['Decision refs'] = []
        doc['records'].insert(doc['records'].index(pbi1) + 1, pbi2)
        for q in doc['records']:
            if q['id'].startswith('Q'):
                q['fields']['Affects'] = ['PBI01']
        (package / 'PBB.md').write_text(pbb_package.render(doc, False), encoding='utf-8')

        change = self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Current phase': 'handoff',
                'Baseline revision': 'unpinned:local-bootstrap',
                'Last reconciled revision': 'unreconciled',
                'Latest milestone': 'M08 — Synthesis reviewed',
                'PBB ID': 'checkout-fast',
                'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
                'Artifact availability': 'local_only',
                'Consolidation': 'partial',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
            }, extra_bullets=['- Selected PBIs: [pbb:checkout-fast:PBI01, pbb:checkout-fast:PBI02]']),
            delivery=(
                '| Slice | Project | State | Evidence |\n'
                '| --- | --- | --- | --- |\n'
                '| pbb:checkout-fast:PBI01 | project:cms-bff | in_development | scope:test#1 |'
            ),
        )
        # TRACEABILITY lists only PBI01 (stale relative to Selected PBIs), and change.projects omits project:cms-bff.
        text = change.read_text(encoding='utf-8').replace(
            '## TRACEABILITY\n',
            '## TRACEABILITY\n- Selected: pbb:checkout-fast:PBI01\n',
        )
        change.write_text(text, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        before = handoff.audit(self.root, change)
        before_codes = {g['code'] for g in before['auto_gaps']}
        self.assertIn('traceability_pbi_mismatch', before_codes)
        self.assertIn('unlinked_delivery_project', before_codes)

        # Synchronize TRACEABILITY and change.projects -> both parity gaps clear.
        fixed = text.replace(
            '- Selected: pbb:checkout-fast:PBI01',
            '- Selected: pbb:checkout-fast:PBI01, pbb:checkout-fast:PBI02',
        ).replace('"projects": []', '"projects": ["project:cms-bff"]').replace('"projects":[]', '"projects":["project:cms-bff"]')
        change.write_text(fixed, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')

        after = handoff.audit(self.root, change)
        after_codes = {g['code'] for g in after['auto_gaps']}
        self.assertNotIn('traceability_pbi_mismatch', after_codes)
        self.assertNotIn('unlinked_delivery_project', after_codes)

    def test_handoff_audit_catches_absent_pbis_ignores_dependencies_and_checks_stale_narrative(self):
        import handoff
        from helpers.paths import fixture_path, load_skill_module

        pbb_package = load_skill_module('pbb-design', 'pbb_package')
        self.checkout_domain()
        package = self.root / '00-project-status/pbb/chg-001/checkout-fast'
        package.mkdir(parents=True)
        doc = json.loads(fixture_path('pbb-design', 'course.json').read_text(encoding='utf-8'))
        pbi1 = next(r for r in doc['records'] if r['id'] == 'PBI01')
        pbi1['fields']['Refinement state'] = 'ready_for_refinement'
        pbi2 = json.loads(json.dumps(pbi1))
        pbi2['id'] = 'PBI02'
        pbi2['title'] = 'Second flow'
        pbi2['fields']['Delivery rank'] = 2
        pbi2['fields']['Decision refs'] = []
        doc['records'].insert(doc['records'].index(pbi1) + 1, pbi2)
        for q in doc['records']:
            if q['id'].startswith('Q'):
                q['fields']['Affects'] = ['PBI01']
        (package / 'PBB.md').write_text(pbb_package.render(doc, False), encoding='utf-8')

        change = self.write_upstream_change(
            checkpoint=self.checkpoint_block({
                'Mode': 'full', 'Current phase': 'handoff',
                'Baseline revision': 'unpinned:local-bootstrap',
                'Last reconciled revision': 'unreconciled',
                'Latest milestone': 'M08 — Synthesis reviewed',
                'PBB ID': 'checkout-fast',
                'Artifact': 'unpinned:00-project-status/pbb/chg-001/checkout-fast/PBB.md',
                'Artifact availability': 'local_only',
                'Consolidation': 'partial',
            }, {
                'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
                'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
                'Prototyping': ('skipped', 'API only'), 'Synthesis': 'completed', 'Handoff': 'pending',
            }, extra_bullets=['- Selected PBIs: [pbb:checkout-fast:PBI01, pbb:checkout-fast:PBI02]']),
        )
        base = change.read_text(encoding='utf-8')

        # 1. Zero PBIs in TRACEABILITY ("PBB is not yet created") + stale CURRENT STATE + stale NEXT ACTION.
        stale = (
            base
            .replace('## CURRENT STATE\ndiscovery', '## CURRENT STATE\nPBB is not yet created; discovery in progress.')
            .replace(
                '## TRACEABILITY\n- capability:checkout, rule:checkout-eligibility',
                '## TRACEABILITY\n- PBB is not yet created.',
            )
            .replace(
                '## NEXT ACTION\nValidate payment exceptions with business owner.',
                '## NEXT ACTION\nComplete M04 design before sequencing.',
            )
        )
        change.write_text(stale, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        stale_codes = {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']}
        self.assertIn('traceability_pbi_mismatch', stale_codes)
        self.assertIn('stale_current_state', stale_codes)
        self.assertIn('stale_next_action', stale_codes)

        # 2. Valid TRACEABILITY with external prerequisite pbb:catalog:PBI07 and active-PBB dependency line must pass.
        clean = (
            base
            .replace('## CURRENT STATE\ndiscovery', '## CURRENT STATE\nUpstream synthesis complete; ready for handoff.')
            .replace(
                '## TRACEABILITY\n- capability:checkout, rule:checkout-eligibility',
                '## TRACEABILITY\n'
                '- Selected PBIs: pbb:checkout-fast:PBI01, pbb:checkout-fast:PBI02\n'
                '- Prerequisite delivered: pbb:catalog:PBI07\n'
                '- Depends on: pbb:checkout-fast:PBI99 (historical prerequisite)',
            )
            .replace(
                '## NEXT ACTION\nValidate payment exceptions with business owner.',
                '## NEXT ACTION\nProceed after M08 to run-downstream intake.',
            )
        )
        change.write_text(clean, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        clean_codes = {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']}
        self.assertNotIn('traceability_pbi_mismatch', clean_codes)
        self.assertNotIn('stale_current_state', clean_codes)
        self.assertNotIn('stale_next_action', clean_codes)

        # 3. Stale non-dependency PBI of the active PBB is still flagged.
        with_stale_active = clean.replace(
            '- Selected PBIs: pbb:checkout-fast:PBI01, pbb:checkout-fast:PBI02',
            '- Selected PBIs: pbb:checkout-fast:PBI01, pbb:checkout-fast:PBI02, pbb:checkout-fast:PBI03',
        )
        change.write_text(with_stale_active, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        stale_active_codes = {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']}
        self.assertIn('traceability_pbi_mismatch', stale_active_codes)

        # 4. Local-only "PBB pending shared publication" and downstream "Phase 02 - Design" are valid (no false positives).
        local_pending = (
            base
            .replace('## CURRENT STATE\ndiscovery', '## CURRENT STATE\nPBB pending shared publication; local_only ready.')
            .replace(
                '## TRACEABILITY\n- capability:checkout, rule:checkout-eligibility',
                '## TRACEABILITY\n'
                '- Selected: pbb:checkout-fast:PBI01, pbb:checkout-fast:PBI02; depends on pbb:checkout-fast:PBI99',
            )
            .replace(
                '## NEXT ACTION\nValidate payment exceptions with business owner.',
                '## NEXT ACTION\nStart Phase 02 - Design in run-downstream.',
            )
        )
        change.write_text(local_pending, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        local_pending_codes = {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']}
        self.assertNotIn('stale_current_state', local_pending_codes)
        self.assertNotIn('stale_next_action', local_pending_codes)
        self.assertNotIn('traceability_pbi_mismatch', local_pending_codes)

        # 5. Space-separated "Run Phase 01 discovery" is caught; dependency-only mention cannot satisfy selection.
        space_and_dep_only = (
            base
            .replace('## CURRENT STATE\ndiscovery', '## CURRENT STATE\nUpstream ready.')
            .replace(
                '## TRACEABILITY\n- capability:checkout, rule:checkout-eligibility',
                '## TRACEABILITY\n'
                '- Selected: pbb:checkout-fast:PBI01\n'
                '- Depends on: pbb:checkout-fast:PBI02',
            )
            .replace(
                '## NEXT ACTION\nValidate payment exceptions with business owner.',
                '## NEXT ACTION\nRun Phase 01 discovery to gather context.',
            )
        )
        change.write_text(space_and_dep_only, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        space_dep_codes = {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']}
        self.assertIn('stale_next_action', space_dep_codes)
        self.assertIn('traceability_pbi_mismatch', space_dep_codes)

        # 6. Downstream mention in same sentence must not mask completed upstream phase;
        #    "No PBB regeneration is required" is valid, while "No PBB exists yet." is stale.
        mixed_downstream = (
            base
            .replace('## CURRENT STATE\ndiscovery', '## CURRENT STATE\nNo PBB regeneration is required.')
            .replace(
                '## TRACEABILITY\n- capability:checkout, rule:checkout-eligibility',
                '## TRACEABILITY\n- Selected: pbb:checkout-fast:PBI01, pbb:checkout-fast:PBI02',
            )
            .replace(
                '## NEXT ACTION\nValidate payment exceptions with business owner.',
                '## NEXT ACTION\nRun Phase 01 discovery before handing off to run-downstream.',
            )
        )
        change.write_text(mixed_downstream, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        mixed_codes = {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']}
        self.assertNotIn('stale_current_state', mixed_codes)
        self.assertIn('stale_next_action', mixed_codes)

        no_pbb_exists = mixed_downstream.replace(
            'No PBB regeneration is required.', 'No PBB exists yet.',
        )
        change.write_text(no_pbb_exists, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        self.assertIn('stale_current_state', {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']})

        # 7. Valid PBB slug containing "dependency" must not be misparsed as a dependency clause.
        dep_pkg = self.root / '00-project-status/pbb/chg-001/dependency-update'
        dep_pkg.mkdir(parents=True)
        (dep_pkg / 'PBB.md').write_text(pbb_package.render(doc, False), encoding='utf-8')
        dep_change = (
            base
            .replace('PBB ID: checkout-fast', 'PBB ID: dependency-update')
            .replace('pbb/chg-001/checkout-fast/PBB.md', 'pbb/chg-001/dependency-update/PBB.md')
            .replace('pbb:checkout-fast:PBI01', 'pbb:dependency-update:PBI01')
            .replace('pbb:checkout-fast:PBI02', 'pbb:dependency-update:PBI02')
            .replace('## CURRENT STATE\ndiscovery', '## CURRENT STATE\nReady for handoff.')
            .replace(
                '## TRACEABILITY\n- capability:checkout, rule:checkout-eligibility',
                '## TRACEABILITY\n- Selected: pbb:dependency-update:PBI01, pbb:dependency-update:PBI02',
            )
        )
        change.write_text(dep_change, encoding='utf-8')
        m.reconcile(self.root, write=True, active_change='change:chg-001')
        dep_codes = {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']}
        self.assertNotIn('traceability_pbi_mismatch', dep_codes)

        # 8. Absence claims must match a complete clause in both narrative sections.
        absence_cases = (
            ('No PBB is missing.', False),
            ('No PBB is blocked.', False),
            ('PBB is missing an optional diagram.', False),
            ('No PBB regeneration is required.', False),
            ('No PBB changes are required.', False),
            ('No PBB exists yet.', True),
            ('PBB is not yet created.', True),
            ('Without a PBB.', True),
        )
        for claim, should_flag in absence_cases:
            with self.subTest(claim=claim):
                trace = f'- {claim}; Selected: pbb:dependency-update:PBI01, pbb:dependency-update:PBI02'
                candidate = (
                    dep_change
                    .replace('## CURRENT STATE\nReady for handoff.', f'## CURRENT STATE\n- {claim}')
                    .replace(
                        '## TRACEABILITY\n- Selected: pbb:dependency-update:PBI01, pbb:dependency-update:PBI02',
                        f'## TRACEABILITY\n{trace}',
                    )
                )
                change.write_text(candidate, encoding='utf-8')
                m.reconcile(self.root, write=True, active_change='change:chg-001')
                codes = {g['code'] for g in handoff.audit(self.root, change)['auto_gaps']}
                self.assertEqual(should_flag, 'stale_current_state' in codes)
                self.assertEqual(should_flag, 'traceability_pbi_mismatch' in codes)

    def test_pbb_absence_classifier_requires_complete_normalized_claim(self):
        import handoff

        cases = (
            ('- **PBB** is not yet created.', True),
            ('1) `No PBB exists yet`.', True),
            ('NO   PBB   EXISTS YET.', True),
            ('No PBB is not yet available.', False),
            ('No PBB is missing.', False),
            ('No PBB is blocked.', False),
        )
        for claim, expected in cases:
            with self.subTest(claim=claim):
                self.assertEqual(expected, handoff._claims_pbb_absent(claim))

    def test_pending_items_flags_downstream_phase_gaps_and_unlinked_delivery_projects(self):
        pending_items = load_skill_module('business-memory', 'pending_items')

        self.checkout_domain()
        self.record('00-project-status/projects/cms-backend.md', {
            'id': 'project:cms-backend', 'type': 'project', 'scopes': ['checkout'], 'repository': None,
        }, ('RESPONSIBILITY', 'CURRENT STATE', 'EVIDENCE'))
        change = self.write_upstream_change(
            rel='00-project-status/changes/chg-007.md',
            cid='change:chg-007',
            state='in_development',
            delivery=(
                '| Slice | Project | State | Evidence |\n'
                '| --- | --- | --- | --- |\n'
                '| pbb:s:PBI01 | project:cms-backend | observed_source | scope:test#1 |'
            ),
        )
        summary_gap = (
            '## DOWNSTREAM PHASE SUMMARY\n'
            '| Slice | Phase | Status | Outcome | Technical reference | Next action |\n'
            '| --- | --- | --- | --- | --- | --- |\n'
            '| cms-v1 | 05 | in_progress | Reconciling | evidence/matrix.md | Finish sync |\n\n'
        )
        raw = change.read_text(encoding='utf-8').replace('## NEXT ACTION', summary_gap + '## NEXT ACTION')
        change.write_text(raw, encoding='utf-8')
        m.reconcile(self.root, write=True)

        before = pending_items.collect_pending(self.root, change_id='change:chg-007')
        kinds = {(i['kind'], i.get('item_id')): i['detail'] for i in before['active_changes']}
        self.assertIn(('downstream_phase_gap', 'cms-v1'), kinds)
        self.assertIn('01, 02, 03', kinds[('downstream_phase_gap', 'cms-v1')])
        self.assertIn(('unlinked_project', 'project:cms-backend'), kinds)

        # Filling phases 01-03 and linking project:cms-backend clears both findings.
        filled_rows = (
            '| cms-v1 | 01 | completed | Macro approved | evidence/arch.md | Proceed to 02 |\n'
            '| cms-v1 | 02 | completed | Specs ready | evidence/design.md | Proceed to 03 |\n'
            '| cms-v1 | 03 | completed | Suite green | evidence/impl.md | Proceed to 05 |\n'
            '| cms-v1 | 05 | in_progress | Reconciling | evidence/matrix.md | Finish sync |'
        )
        fixed = raw.replace(
            '| cms-v1 | 05 | in_progress | Reconciling | evidence/matrix.md | Finish sync |',
            filled_rows,
        ).replace('"projects": []', '"projects": ["project:cms-backend"]').replace('"projects":[]', '"projects":["project:cms-backend"]')
        change.write_text(fixed, encoding='utf-8')
        m.reconcile(self.root, write=True)

        after = pending_items.collect_pending(self.root, change_id='change:chg-007')
        after_kinds = {(i['kind'], i.get('item_id')) for i in after['active_changes']}
        self.assertNotIn(('downstream_phase_gap', 'cms-v1'), after_kinds)
        self.assertNotIn(('unlinked_project', 'project:cms-backend'), after_kinds)
