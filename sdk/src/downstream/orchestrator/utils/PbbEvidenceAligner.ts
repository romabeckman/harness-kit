import type { RefinementEvidence } from '../../../infrastructure/file-state/types'

/**
 * Restores the fields that the refinement evidence owns in each Q record, so the agent's
 * paraphrasing cannot make a valid decision history fail validation.
 */
export class PbbEvidenceAligner {
  align(markdown: string, evidence: RefinementEvidence[]): string {
    const byId = new Map<string, RefinementEvidence>(
      evidence
        .filter(entry => entry.category !== 'setup')
        .map((entry): [string, RefinementEvidence] => [`Q${String(entry.id).padStart(2, '0')}`, entry]),
    )
    let current: RefinementEvidence | undefined
    const aligned: string[] = []

    for (const line of markdown.split(/\r?\n/)) {
      if (line.startsWith('## ')) {
        current = undefined
        aligned.push(line)
        continue
      }
      if (line.startsWith('### ')) {
        const match = line.match(/^### (Q\d{2,}) — /)
        current = match ? byId.get(match[1]) : undefined
        aligned.push(match && current ? `### ${match[1]} — ${current.question}` : line)
        continue
      }
      if (!current) {
        aligned.push(line)
        continue
      }
      const restored = this.restoreField(line, current)
      if (restored !== null) aligned.push(restored)
    }

    return aligned.join('\n')
  }

  /** Returns the field line with evidence-owned text, or null when the evidence has no such field. */
  private restoreField(line: string, entry: RefinementEvidence): string | null {
    const values: Array<[string, string | undefined, boolean]> = [
      ['Suggested answer', entry.recommendation, true],
      ['Rationale', entry.context, true],
      ['Resolved answer', entry.answer, true],
      ['Human statement', entry.humanStatement, true],
      ['Answered by', entry.answeredBy, false],
      ['Status', entry.status, false],
    ]
    for (const [key, value, isText] of values) {
      const prefix = line.match(new RegExp(`^(\\*\\*)?${key}:(\\*\\*)?`))
      if (!prefix) continue
      if (value === undefined) return key === 'Human statement' ? null : line
      const text = isText ? this.encode(value) : value
      return `${prefix[1] ?? ''}${key}:${prefix[2] ?? ''} ${text}`
    }
    return line
  }

  /** Mirrors the contract's rule: line breaks, edge whitespace, or a literal json: prefix require a JSON string. */
  private encode(value: string): string {
    return /[\r\n]/.test(value) || value !== value.trim() || value.startsWith('json:')
      ? `json:${JSON.stringify(value)}`
      : value
  }
}
