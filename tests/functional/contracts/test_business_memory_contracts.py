import unittest

from helpers.paths import SKILLS_DIR, TESTS_DIR, load_skill_module, skill_dir as _skill_dir

m = load_skill_module('business-memory', 'memory_graph')


class BusinessMemoryContractTests(unittest.TestCase):
    def test_run_upstream_skill_tree_links_and_character_budgets(self):
        import re as _re

        skill_dir = _skill_dir('run-upstream')
        self.assertTrue(skill_dir.is_dir(), 'skills/run-upstream directory must exist')
        expected_files = {
            'SKILL.md',
            'references/discovery.md',
            'references/integrated.md',
            'references/interactive.md',
            'references/execution-modes.md',
            'references/lifecycle.md',
            'references/phase-contract.md',
            'references/milestone-contract.md',
            'references/memory-integration.md',
            'references/concurrency.md',
            'references/handoff-contract.md',
            'references/phases/00-bootstrap.md',
            'references/phases/01-discovery.md',
            'references/phases/02-vision.md',
            'references/phases/03-personas.md',
            'references/phases/04-design.md',
            'references/phases/05-assessment.md',
            'references/phases/06-sequencing.md',
            'references/phases/07-prototyping.md',
            'references/phases/08-synthesis.md',
            'references/phases/09-handoff.md',
            'templates/participant-messages.md',
        }
        actual_files = {p.relative_to(skill_dir).as_posix() for p in skill_dir.rglob('*') if p.is_file()}
        self.assertEqual(expected_files, actual_files)
        self.assertTrue((TESTS_DIR / 'manual/run_upstream/bootstrap-dialogue.md').is_file())

        link_re = _re.compile(r'\[[^\]]+\]\(([^)#]+)(?:#[^)]+)?\)')
        for rel in sorted(actual_files):
            doc = skill_dir / rel
            content = doc.read_text(encoding='utf-8').replace('\r\n', '\n').replace('\r', '\n')
            self.assertLessEqual(len(content), 20_000, f'{rel} exceeds 20,000 LF character budget')
            for target in link_re.findall(content):
                if '://' in target:
                    continue
                resolved = (doc.parent / target).resolve()
                self.assertTrue(resolved.is_file(), f'{rel}: broken relative link -> {target}')

    def test_resumed_upstream_handoff_routes_to_downstream_intake(self):
        path = _skill_dir('run-upstream') / 'references/handoff-contract.md'
        contract = path.read_text(encoding='utf-8')
        terminal = contract.split('## Terminal handoff', 1)[1]
        self.assertIn('never transfer an existing authorization across targets', contract)
        self.assertIn('saved `scope-refinement` or `direct-development` target as historical evidence', terminal)
        self.assertIn('offer `run-downstream` intake even for partial M09', terminal)
        self.assertIn('an explicit standalone request in the current invocation', terminal)
        self.assertNotIn('an explicit pause, a standalone destination', terminal)

    def test_orchestrator_routing_and_gate_order(self):
        skills = SKILLS_DIR
        def ordered(path, *markers):
            content = (skills / path).read_text(encoding='utf-8')
            positions = [content.index(marker) for marker in markers]
            self.assertEqual(positions, sorted(positions), path)

        ordered('run-upstream/SKILL.md', 'Guardrails for every route', 'Route before bootstrap',
                'Isolated.', 'references/integrated.md', '00-bootstrap.md#session-entry',
                'references/interactive.md')
        ordered('run-upstream/references/integrated.md', '1. Request the', '2. Execute 01-08',
                '3. Identify outcomes', '4. Set proposed phase status', 'milestone-contract.md',
                '5. After semantic confirmation', '#progressive-pbb-canvas',
                '#terminal-handoff', '#autonomous-continuation')
        ordered('run-downstream/SKILL.md', 'references/bootstrap.md', 'references/architecture.md',
                '#analysis-handback', 'references/design.md', 'references/selection.md',
                'references/execution.md)', 'references/testing.md)',
                'references/execution.md#reconciliation')

    def test_pbb_design_and_ui_prototype_relative_links_valid(self):
        import re as _re

        link_re = _re.compile(r'\[[^\]]+\]\(([^)#]+)(?:#[^)]+)?\)')
        skills_root = SKILLS_DIR
        for skill_name in ('pbb-design', 'ui-prototype'):
            sdir = skills_root / skill_name
            self.assertTrue(sdir.is_dir(), f'missing {skill_name}')
            for doc in sorted(sdir.rglob('*.md')):
                opened = None
                outside_fences = []
                for line in doc.read_text(encoding='utf-8').splitlines():
                    fence = m.FENCE.fullmatch(line)
                    if opened is not None:
                        if fence and fence[1][0] == opened[0] and len(fence[1]) >= len(opened) and not fence[2].strip():
                            opened = None
                        continue
                    if fence:
                        opened = fence[1]
                        continue
                    outside_fences.append(_re.sub(r'`[^`]*`', '', line))
                for target in link_re.findall('\n'.join(outside_fences)):
                    if '://' in target:
                        continue
                    resolved = (doc.parent / target).resolve()
                    self.assertTrue(resolved.is_file(), f'{doc.relative_to(skills_root).as_posix()}: broken link -> {target}')

    def test_downstream_partial_closeout_routes_to_slice_progress(self):
        downstream = _skill_dir('run-downstream')
        messages = (downstream / 'templates/participant-messages.md').read_text(encoding='utf8')
        phase = next(line for line in messages.splitlines() if '[Phase 05 - Reconciliation]' in line)
        self.assertIn('../references/execution.md#reconciliation', phase)
        design_msg = next(line for line in messages.splitlines() if '[Phase 02 - Design]' in line)
        self.assertIn('code-design.md', design_msg)
        execution = (downstream / 'references/execution.md').read_text(encoding='utf8')
        closeout = execution.split('## Reconciliation')[1].split('## Delivery feedback')[0]
        for term in ('Deferred PBIs', 'discovery', 'DELIVERY PROGRESS', 'validated', 'delivered'):
            self.assertIn(term, closeout)
        self.assertIn('**ALWAYS** present one explicit choice unless already answered and **STOP**', closeout)
        partial, complete = closeout.split('**No deferred PBIs', 1)
        for branch in (partial, complete, phase):
            self.assertEqual(branch.count('**A.**'), 1)
            self.assertEqual(branch.count('**B.**'), 1)
            self.assertLess(branch.index('**A.**'), branch.index('**B.**'))

        skills_root = SKILLS_DIR
        shared = (skills_root / 'shared/workflow-boundaries.md').read_text(encoding='utf8')
        self.assertIn('## Multiple-choice prompts', shared)
        for needle in ('`A.`', '`B.`', '`C.`', 'on its own line', 'Other'):
            self.assertIn(needle, shared)
        for rel in (
            'run-downstream/templates/participant-messages.md',
            'run-upstream/templates/participant-messages.md',
            'scope-refinement/SKILL.md',
        ):
            self.assertIn('workflow-boundaries.md#multiple-choice-prompts',
                          (skills_root / rel).read_text(encoding='utf8'))
        for rel in (
            'run-downstream/templates/architecture-decisions.md',
            'run-downstream/templates/code-design.md',
            'run-upstream/templates/participant-messages.md',
        ):
            self.assertIn('Other —', (skills_root / rel).read_text(encoding='utf8'))
        synth = (skills_root / 'run-upstream/references/phases/08-synthesis.md').read_text(encoding='utf8')
        self.assertIn('**A.', synth)
        self.assertIn('**B.', synth)
        handoff_doc = (skills_root / 'run-upstream/references/handoff-contract.md').read_text(encoding='utf8')
        self.assertIn('workflow-boundaries.md#multiple-choice-prompts', handoff_doc)

    def test_consumer_skills_declare_upstream_handoff_intake(self):
        skills_root = SKILLS_DIR
        sr = (skills_root / 'scope-refinement/SKILL.md').read_text(encoding='utf-8')
        downstream = skills_root / 'run-downstream'
        entry = (downstream / 'SKILL.md').read_text(encoding='utf-8')
        self.assertIn('(references/bootstrap.md)', entry)
        self.assertIn('(references/design.md)', entry)
        self.assertIn('(references/execution.md#reconciliation)', entry)
        intake = (downstream / 'references/bootstrap.md').read_text(encoding='utf-8')
        self.assertLess(intake.index('`link`'), intake.index('[handoff eligibility]'))
        self.assertLess(intake.index('`check`'), intake.index('[handoff eligibility]'))
        design = (downstream / 'references/design.md').read_text(encoding='utf-8')
        selection = (downstream / 'references/selection.md').read_text(encoding='utf-8')
        execution = (downstream / 'references/execution.md').read_text(encoding='utf-8')
        phase_records = (downstream / 'references/phase-records.md').read_text(encoding='utf-8')
        testing = (downstream / 'references/testing.md').read_text(encoding='utf-8')
        for text_, required in (
            (sr, ('references/frontend-ux-traceability.md',)),
            (intake, ('Upstream handoff intake', '--retrieve --change', 'PBB-Contract: 2',
                      'ready_for_refinement', 'handoff_stale', 'Import only Selected PBIs',
                      'Exclude Deferred PBIs', 'origin change ID and PBI IDs',
                      'Do not copy or mirror `UPSTREAM CHECKPOINT`',
                      'Follow `run-upstream`', 'Continue directly in `run-downstream`',
                      '02-processes/<scope>/')),
            (design, ('Fast-pass (Inherit)', 'Full Code Design', 'Hexagonal', 'Clean Architecture',
                      'Feature-Sliced Design', 'docs/adr/ARCHITECTURE.md', 'docs/adr/TESTS.md',
                      'selection.md', 'scope-refinement', 'Design Exit Gate')),
            (selection, ('02 Design', 'explicitly deferred as a settled scope boundary',
                         'NEVER** mark `Direct` `Unavailable` solely because a repository is greenfield',
                         'PROHIBITED:** mention internal skill or prompt rules')),
            (execution, ('## Reconciliation', '#sync-and-slice-continuity', 'linked memory sync',
                         '02-processes/<scope>/<process>.md',
                         'docs/product/DECISIONS.md', 'COMPLETED', 'BLOCKED', 'FAILED', 'pending')),
            (phase_records, ('## Linked memory sync', 'automatically authorizes', '03-product/testing/<scope>.md',
                             'Process-scoped mode', '02-processes/<scope>/<process>.md',
                             'Separate explicit operator authority', 'NEVER', '02 Design', '05 Reconciliation')),
            (testing, ('linked memory sync', '03-product/testing/<scope>.md', 'delivery checkpoint', '04 Testing')),
        ):
            for needle in required:
                self.assertIn(needle, text_)

    def test_split_contract_m09_publisher_and_downstream_return_boundaries(self):
        import re as _re

        skills_root = SKILLS_DIR
        bm_dir = _skill_dir('business-memory')
        link_re = _re.compile(r'\[[^\]]+\]\(([^)#]+)(?:#[^)]+)?\)')
        for doc in sorted(bm_dir.rglob('*.md')):
            content = doc.read_text(encoding='utf-8').replace('\r\n', '\n').replace('\r', '\n')
            rel = doc.relative_to(bm_dir).as_posix()
            self.assertLessEqual(len(content), 20_000, f'business-memory/{rel} exceeds 20,000 LF character budget')
            opened = None
            outside = []
            for line in content.splitlines():
                fence = m.FENCE.fullmatch(line)
                if opened is not None:
                    if fence and fence[1][0] == opened[0] and len(fence[1]) >= len(opened) and not fence[2].strip():
                        opened = None
                    continue
                if fence:
                    opened = fence[1]
                    continue
                outside.append(_re.sub(r'`[^`]*`', '', line))
            for target in link_re.findall('\n'.join(outside)):
                if '://' in target:
                    continue
                resolved = (doc.parent / target).resolve()
                self.assertTrue(resolved.is_file(), f'business-memory/{rel}: broken link -> {target}')

        change_lifecycle = (bm_dir / 'references/CHANGE-LIFECYCLE.md').read_text(encoding='utf-8')
        downstream_sync = (bm_dir / 'references/DOWNSTREAM-SYNC.md').read_text(encoding='utf-8')
        upstream_cp = (bm_dir / 'references/UPSTREAM-CHECKPOINT.md').read_text(encoding='utf-8')
        init_mem = (bm_dir / 'references/INITIATIVE-MEMORY.md').read_text(encoding='utf-8')
        integrated = (skills_root / 'run-upstream/references/integrated.md').read_text(encoding='utf-8')
        handoff_phase = (skills_root / 'run-upstream/references/phases/09-handoff.md').read_text(encoding='utf-8')
        lifecycle = (skills_root / 'run-upstream/references/lifecycle.md').read_text(encoding='utf-8')
        bootstrap = (skills_root / 'run-downstream/references/bootstrap.md').read_text(encoding='utf-8')
        phase_records = (skills_root / 'run-downstream/references/phase-records.md').read_text(encoding='utf-8')

        for needle in (
            '### Splitting a change',
            'umbrella',
            'self-contained',
            'depends-on',
            'Post-split execution order',
        ):
            self.assertIn(needle, change_lifecycle)

        self.assertIn('memory.projects', downstream_sync)
        self.assertIn('publish-checkpoint', upstream_cp)
        self.assertIn('publish-checkpoint', init_mem)
        self.assertIn('local skill', integrated)
        self.assertIn('publish-checkpoint', handoff_phase)
        self.assertIn('#splitting-a-change', lifecycle)
        self.assertIn('STOP', bootstrap.split('### Incomplete upstream decision', 1)[1])
        self.assertIn('change.projects', phase_records)

        upstream_skill = (skills_root / 'run-upstream/SKILL.md').read_text(encoding='utf-8')
        interactive = (skills_root / 'run-upstream/references/interactive.md').read_text(encoding='utf-8')
        participant_tpl = (skills_root / 'run-upstream/templates/participant-messages.md').read_text(encoding='utf-8')
        self.assertIn('MUST end with one concrete question connecting to the next step or phase', upstream_skill)
        self.assertIn('ends with one concrete question (`?`) connecting directly to the next step or phase', interactive)
        self.assertIn('**PROHIBITED** as the final message of an ongoing interactive turn', participant_tpl)


