from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path


class MemoryGraphTestCase(unittest.TestCase):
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


class GraphTestCase(MemoryGraphTestCase):
    def change_at(self, rel, change_id, state='in_development', blocked=False, **extra):
        headings = ('OBJECTIVE', 'CURRENT STATE', 'TRACEABILITY', 'DELIVERY PROGRESS', 'NEXT ACTION', 'BLOCKERS', 'EVIDENCE', 'HISTORY')
        if 'edges' not in extra:
            extra['edges'] = self.default_change_edges()
        return self.record(rel, {
            'id': change_id, 'type': 'change', 'scopes': ['payment'],
            'state': state, 'blocked': blocked, 'projects': [], 'priority': None, **extra,
        }, headings)


class UpstreamCheckpointTestCase(MemoryGraphTestCase):
    def checkout_domain(self):
        self.record('01-business/capabilities/checkout.md', {
            'id': 'capability:checkout', 'type': 'capability', 'scopes': ['checkout'],
            'routing': {'checkout': {'read': 'must'}},
        })
        self.record('01-business/rules/checkout-eligibility.md', {
            'id': 'rule:checkout-eligibility', 'type': 'rule', 'scopes': ['checkout'],
            'edges': [{'target': 'capability:checkout', 'relation': 'governs'}],
            'routing': {'checkout': {'read': 'must'}},
        })

    def checkpoint_block(self, overrides=None, phases=None, extra_bullets=(), include_notes=False):
        fields = {
            'Mode': 'design',
            'Scope': 'checkout',
            'Current phase': 'design',
            'Baseline revision': 'abc123',
            'Last reconciled revision': 'abc456',
            'Latest milestone': 'M03',
            'Checkpoint revision': '7',
            'PBB ID': 'checkout-fast',
            'Artifact': 'product-design-repo@def789:docs/pbb/checkout-fast/PBB.md',
            'Artifact availability': 'shared',
            'Consolidation': 'pending',
        }
        if overrides:
            for k, v in overrides.items():
                if v is None:
                    fields.pop(k, None)
                else:
                    fields[k] = v
        phase_map = {
            'Discovery': 'completed',
            'Vision': 'completed',
            'Personas': 'completed',
            'Design': 'in_progress',
            'Assessment': 'pending',
            'Sequencing': 'pending',
            'Prototyping': 'pending',
            'Synthesis': 'pending',
            'Handoff': 'pending',
        }
        notes_map = {}
        if phases:
            for k, v in phases.items():
                if isinstance(v, tuple):
                    phase_map[k], notes_map[k] = v
                else:
                    phase_map[k] = v
        lines = [f'- {k}: {v}' for k, v in fields.items()]
        lines.extend(extra_bullets)
        lines.append('')
        if include_notes or notes_map:
            lines.append('| Phase | Status | Notes |')
            lines.append('| --- | --- | --- |')
            for name, status in phase_map.items():
                lines.append(f'| {name} | {status} | {notes_map.get(name, "")} |')
        else:
            lines.append('| Phase | Status |')
            lines.append('| --- | --- |')
            for name, status in phase_map.items():
                lines.append(f'| {name} | {status} |')
        return '\n'.join(lines)

    def write_upstream_change(self, rel='00-project-status/changes/chg-001.md', cid='change:chg-001',
                              title='Simplified checkout', state='discovery', blocked=False,
                              scopes=None, edges=None, checkpoint=None, blockers='None observed.',
                              delivery='- No implementation started.', history='- M01: discovery reviewed.\n- M03: personas reviewed.'):
        scopes = ['checkout'] if scopes is None else scopes
        if edges is None:
            edges = [
                {'target': 'capability:checkout', 'relation': 'evolves'},
                {'target': 'rule:checkout-eligibility', 'relation': 'updates'},
            ]
        meta = {
            'id': cid, 'type': 'change', 'scopes': scopes,
            'state': state, 'blocked': blocked, 'projects': [], 'priority': None, 'edges': edges,
        }
        cp = self.checkpoint_block() if checkpoint is None else checkpoint
        p = self.root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        sections = [
            f'# {title}',
            '',
            '```memory',
            json.dumps(meta),
            '```',
            '',
            '## OBJECTIVE',
            'Simplify checkout flow.',
            '',
            '## CURRENT STATE',
            state,
        ]
        if cp != '':
            sections.extend(['', '## UPSTREAM CHECKPOINT', '', cp])
        sections.extend([
            '',
            '## TRACEABILITY',
            '- capability:checkout, rule:checkout-eligibility',
            '',
            '## DELIVERY PROGRESS',
            delivery,
            '',
            '## NEXT ACTION',
            'Validate payment exceptions with business owner.',
            '',
            '## BLOCKERS',
            blockers,
            '',
            '## EVIDENCE',
            '- repo:product-design-repo@def789:docs/pbb/checkout-fast/PBB.md — working PBB package.',
            '',
            '## HISTORY',
            history,
            '',
        ])
        p.write_text('\n'.join(sections), encoding='utf-8')
        return p

    def handoff_checkpoint(self, bfp, selected, deferred=None, cp_rev='9', target='run-downstream'):
        extra = [f'- Selected PBIs: {selected}']
        if deferred:
            extra.append(f'- Deferred PBIs: {deferred}')
        extra += [f'- Handoff target: {target}', '- Handoff authorization: authorized (decision:po-30)']
        return self.checkpoint_block({
            'Mode': 'handoff', 'Current phase': 'handoff',
            'Baseline revision': bfp, 'Last reconciled revision': bfp,
            'Latest milestone': 'M09', 'Checkpoint revision': cp_rev, 'Consolidation': 'consolidated',
        }, {
            'Discovery': 'completed', 'Vision': 'completed', 'Personas': 'completed',
            'Design': 'completed', 'Assessment': 'completed', 'Sequencing': 'completed',
            'Prototyping': ('skipped', 'No UI change'), 'Synthesis': 'completed', 'Handoff': 'completed',
        }, extra_bullets=extra)

    def _write_proto(self, rel='03-product/design/prototypes/chg-001/editor/README.md'):
        p = self.root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text('# Prototype spec\n\nNon-production.\n', encoding='utf-8')
        return p

    def _write_proto_history_change(self, rel, cid, state, history_rows, evidence_lines=None, extra_sections=''):
        cap = self.root / '01-business/capabilities/pages.md'
        if not cap.exists():
            self.record('01-business/capabilities/pages.md', {'id': 'capability:pages', 'type': 'capability', 'scopes': ['pages']})
        meta = {
            'id': cid, 'type': 'change', 'scopes': ['pages'], 'state': state,
            'blocked': False, 'projects': [], 'edges': [{'target': 'capability:pages', 'relation': 'evolves'}],
        }
        ev = '\n'.join(evidence_lines or ['- scope:test#R1 — baseline.'])
        table = '\n'.join([
            '| Prototype | Lifecycle | Revision | Reason |',
            '| --- | --- | --- | --- |',
            *history_rows,
        ])
        text = (
            f'# Proto change\n\n```memory\n{json.dumps(meta)}\n```\n\n'
            f'## OBJECTIVE\nObj.\n\n## CURRENT STATE\nState.\n\n{extra_sections}'
            f'## TRACEABILITY\n- capability:pages\n\n## DELIVERY PROGRESS\n'
            f'| Slice | Project | State | Evidence |\n| --- | --- | --- | --- |\n'
            f'| pbb:pages:PBI01 | - | {state} | scope:test#R1 |\n\n'
            f'## NEXT ACTION\nNext.\n\n## BLOCKERS\nNone.\n\n'
            f'## EVIDENCE\n{ev}\n\n## HISTORY\n- 2026-12-18 [product-owner]: Recorded.\n\n'
            f'## PROTOTYPE HISTORY\n{table}\n'
        )
        p = self.root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding='utf-8')
        return p
