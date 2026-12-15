import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PbbEvidenceAligner } from '../PbbEvidenceAligner'
import { validatePbbContract, type RefinementEvidence } from '../PbbContract'

const contract = readFileSync(resolve(__dirname, '../../../../../../skills/pbb-design/references/output-contract.md'), 'utf8').replace(/\r\n/g, '\n')
const example = contract.split('```markdown\n')[1].split('\n```')[0] + '\n\n## Frontend Screens & Visualization\nNone identified.\n'
const evidence: RefinementEvidence[] = [
  { id: 1, question: 'Which capability should ship first?', recommendation: 'Show levels in the list before offering the filter.', answer: 'Show levels in the list first, then add the filter.', answeredBy: 'human', status: 'Human validated' },
  { id: 2, question: 'How should the filter handle courses without a level?', recommendation: 'Include only courses with the selected level.', answer: 'Unresolved', answeredBy: 'unresolved', status: 'Deferred', humanStatement: 'We will decide that with the catalogue team later.' },
]

describe('PbbEvidenceAligner', () => {
  it('restores a paraphrased question title and rationale so the draft validates against the recorded evidence', () => {
    const recorded: RefinementEvidence[] = evidence.map(entry => entry.id === 2
      ? { ...entry, context: 'This is the narrowest interpretation of filtering by level in S02.' }
      : entry)
    const drifted = example
      .replace('### Q02 — How should the filter handle courses without a level?', '### Q02 — How should the filter treat courses without a level?')
      .replace('Rationale: This is the narrowest interpretation of filtering by level in S02.', 'Rationale: Narrowest reading of S02.')
    expect(validatePbbContract(drifted, recorded).join('\n')).toMatch(/Q02/)

    const aligned = new PbbEvidenceAligner().align(drifted, recorded)

    expect(aligned).toContain('### Q02 — How should the filter handle courses without a level?')
    expect(aligned).toContain('Rationale: This is the narrowest interpretation of filtering by level in S02.')
    expect(validatePbbContract(aligned, recorded)).toEqual([])
  })

  it('encodes restored text that contains line breaks as a JSON string', () => {
    const multiline: RefinementEvidence[] = evidence.map(entry => entry.id === 1 ? { ...entry, context: 'Line 1\nLine 2' } : entry)

    const aligned = new PbbEvidenceAligner().align(example, multiline)

    expect(aligned).toContain('Rationale: json:"Line 1\\nLine 2"')
    expect(validatePbbContract(aligned, multiline)).toEqual([])
  })

  it('removes a human statement line when the evidence has none', () => {
    const withoutStatement: RefinementEvidence[] = evidence.map(entry => entry.id === 2 ? { ...entry, humanStatement: undefined } : entry)

    const aligned = new PbbEvidenceAligner().align(example, withoutStatement)

    expect(aligned).not.toContain('Human statement:')
    expect(validatePbbContract(aligned, withoutStatement)).toEqual([])
  })

  it('leaves setup answers and records without evidence unchanged', () => {
    const document = '## 9. Open Questions\n### Q07 — Unrelated question?\nRationale: Keep this text.\n### Q05 — Framework?\nRationale: Setup text.\n'
    const setup: RefinementEvidence[] = [
      { id: 5, question: 'Framework?', answer: 'Existing', answeredBy: 'human', status: 'Human validated', category: 'setup' },
    ]

    expect(new PbbEvidenceAligner().align(document, setup)).toBe(document)
  })
})
