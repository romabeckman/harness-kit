import { describe, expect, it } from 'vitest'
import { readScopeReviewResult, validateScopeReviewMemory } from '../ScopeReviewBatch'
import { loadPrompt } from '../../utils/PromptTemplate'

const fix = {
  title: 'Save record', objectives: 'Persist the best score', domain: 'record',
  agent: 'frontend', priority: 'HIGH', dependencies: [], gapIds: ['G01'],
}

describe('scope review gap tracking', () => {
  it('keeps all three prompt examples valid for their review rounds', () => {
    const prompt = loadPrompt('scope-review/coverage', {
      projectPaths: '[]', productDir: '.', refinementPath: 'None', specsDir: '.', steering: '[]', memoryPath: 'SCOPE_REVIEW.md',
      incremental: false, used: 0, limit: 2, canPropose: true, outputPath: 'result.json',
    })
    const examples = [...prompt.matchAll(/```json\n([\s\S]+?)\n```/g)]
    expect(examples.map(([, json], i) => readScopeReviewResult(json, i !== 2).pendingGapIds))
      .toEqual([[], ['G01'], ['G01']])
  })

  it('allows a clean initial result and an incomplete diagnostic without proposals', () => {
    expect(readScopeReviewResult('{"status":"COMPLETE","features":[]}', true).pendingGapIds).toEqual([])
    const diagnostic = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [] }
    expect(readScopeReviewResult(JSON.stringify(diagnostic), false)).toEqual(diagnostic)
  })

  it('allows one correction to address several gaps and others to remain pending', () => {
    const result = {
      status: 'INCOMPLETE', pendingGapIds: ['G01', 'G02', 'G03'],
      features: [{ ...fix, gapIds: ['G01', 'G02'] }],
    }
    expect(readScopeReviewResult(JSON.stringify(result), true)).toEqual(result)
  })

  it.each([
    { status: 'COMPLETE', pendingGapIds: ['G01'], features: [] },
    { status: 'INCOMPLETE', features: [] },
    { status: 'INCOMPLETE', pendingGapIds: [], features: [] },
    { status: 'INCOMPLETE', pendingGapIds: [' '], features: [] },
    { status: 'INCOMPLETE', pendingGapIds: ['G01', 'G01'], features: [] },
    { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [{ ...fix, gapIds: [] }] },
    { status: 'INCOMPLETE', pendingGapIds: ['G02'], features: [fix] },
    { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [fix, { ...fix, domain: 'other' }] },
  ])('rejects contradictory or untraceable gaps (%#)', result => {
    expect(() => readScopeReviewResult(JSON.stringify(result), true)).toThrow(/gap/i)
  })

  it('compares current memory with the operational result independently of ordering', () => {
    validateScopeReviewMemory(undefined, [])
    validateScopeReviewMemory('Pending-Gaps: []', [])
    expect(() => validateScopeReviewMemory('# INCOMPLETE\nG01 pending', [])).toThrow()
    validateScopeReviewMemory('# Coverage\r\nPending-Gaps: ["G02","G01"]\r\n', ['G01', 'G02'])
    expect(() => validateScopeReviewMemory('Pending-Gaps: ["G01"]', [])).toThrow()
    expect(() => validateScopeReviewMemory('No pending gaps', ['G01'])).toThrow()
    expect(() => validateScopeReviewMemory('Pending-Gaps: []\nPending-Gaps: []', [])).toThrow()
    expect(() => validateScopeReviewMemory('Pending-Gaps: ["G02"]', ['G01'])).toThrow()
  })

  it('accepts a UTF-8 BOM preceding the first pending-gaps line', () => {
    const gaps = ['G01', 'G02', 'G03', 'G04', 'G05', 'G06', 'G07']
    const memory = '\uFEFFPending-Gaps: ["G01", "G02", "G03", "G04", "G05", "G06", "G07"]\n\n# Scope review'
    expect(() => validateScopeReviewMemory(memory, gaps)).not.toThrow()
    expect(() => validateScopeReviewMemory(memory, ['G01'])).toThrow(/disagrees/)
  })
})
