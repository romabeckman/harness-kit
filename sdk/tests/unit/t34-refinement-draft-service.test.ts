import { describe, expect, it } from 'vitest'
import { RefinementDraftService } from '../../src/downstream/orchestrator/services/RefinementDraftService'

describe('RefinementDraftService.insertScope', () => {
  const service = new RefinementDraftService()
  const callInsertScope = (content: string, scope: string): string =>
    (service as unknown as { insertScope(content: string, scope: string): string }).insertScope(content, scope)

  it('wraps Original scope in 3 markdown backticks', () => {
    const content = '# Refinement\n<!-- ORIGINAL_SCOPE -->\n\n## Details'
    const result = callInsertScope(content, 'Build feature X')

    expect(result).toBe('# Refinement\n\nOriginal scope:\n\n```\nBuild feature X\n```\n\n## Details')
  })

  it('uses a longer backtick fence when scope contains triple backticks', () => {
    const content = '# Refinement\n<!-- ORIGINAL_SCOPE -->\n'
    const scope = 'Example:\n```ts\nconst x = 1\n```'
    const result = callInsertScope(content, scope)

    expect(result).toBe('# Refinement\n\nOriginal scope:\n\n````\nExample:\n```ts\nconst x = 1\n```\n````\n')
  })
})
