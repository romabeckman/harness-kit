import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FileStateManager } from '../../../../infrastructure/file-state/FileStateManager'
import type { AgentInvocation } from '../../../../infrastructure/agent-runner/types'
import { DebugContext } from '../../../../shared/DebugContext'
import { ScopeReviewHandler } from '../ScopeReviewHandler'
import type { Reviewontext } from '../AbstractPhaseHandler'
import { Complexity, Phase } from '../../types'

const supplement = {
  title: 'Export', objectives: 'Preserve filters from @reports', domain: 'export',
  agent: 'backend', priority: 'HIGH', dependencies: [], gapIds: ['G01'],
}

describe('ScopeReviewHandler', () => {
  let productDir: string
  let fsm: FileStateManager
  let handler: ScopeReviewHandler
  let context: Reviewontext
  let result: unknown
  let writeResult: boolean
  let writeMemory: boolean
  const invokeAgent = vi.fn(async (invocation: AgentInvocation) => {
    const output = invocation.prompt?.match(/^Write the operational result directly to (.+?) as JSON/m)?.[1]
    if (output && writeResult) writeFileSync(output, JSON.stringify(result))
    if (writeMemory) writeFileSync(join(productDir, 'SCOPE_REVIEW.md'), '# Coverage evidence\nPending-Gaps: ' +
      JSON.stringify((result as { pendingGapIds?: string[] }).pendingGapIds ?? []))
    return { success: true, tokensUsed: 0, raw: '{"status":"COMPLETE","features":[]}', session: { id: 'shared' } }
  })

  beforeEach(() => {
    productDir = mkdtempSync(join(tmpdir(), 'scope-review-'))
    fsm = new FileStateManager({ productDir, workingDir: productDir })
    fsm.ensureProductFiles()
    const config = fsm.loadBootstrapConfig()
    config.currentPhase = Phase.SCOPE_REVIEW
    fsm.saveBootstrapConfig(config)
    writeFileSync(join(productDir, 'BACKLOG.md'), fsm.readBacklogMarkdown() +
      '| F001 | Reports | Show report totals | reports | backend | 1 | - | 0 | 0.9 | 0.9 | COMPLETED |\n')
    handler = new ScopeReviewHandler()
    context = { config: { scope: '', complexity: Complexity.LOW, projectPaths: ['.'], productDir }, workingDir: productDir, fsm, invokeAgent,
      getActiveFeature: () => null, checkSpecFilesPresent: () => false, extractTasksFromTacticalDesign: () => [],
    }
    invokeAgent.mockClear()
    writeResult = true
    writeMemory = true
  })

  afterEach(() => {
    DebugContext.reset()
    rmSync(productDir, { recursive: true, force: true })
  })

  it('completes a clean review without creating memory or changing the backlog', async () => {
    writeMemory = false
    result = { status: 'COMPLETE', features: [] }
    const starting = fsm.readBacklogMarkdown()

    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.DEPLOY)

    expect(fsm.readBacklogMarkdown()).toBe(starting)
    expect(readdirSync(productDir)).not.toContain('SCOPE_REVIEW.md')
  })

  it('passes the registered PBB to scope review and preserves its path in bootstrap state', async () => {
    writeMemory = false
    result = { status: 'COMPLETE', features: [] }
    fsm.saveRefinement('# Approved backlog', { scope: '# Reports', config: context.config, pbbPackage: fsm.reservePbbPackage() })

    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.DEPLOY)

    const pbbPath = fsm.loadBootstrapConfig().pbbPath
    expect(pbbPath).toMatch(/^docs\/pbb\/[a-z0-9]+(?:-[a-z0-9]+)*\/PBB\.md$/)
    expect(pbbPath!.split('/')[2].length).toBeLessThanOrEqual(20)
    expect(invokeAgent.mock.calls[0][0].prompt).toContain(`Active refinement: ${join(productDir, ...pbbPath!.split('/'))}`)
  })

  it('requires review memory to record a proven gap before publishing corrections', async () => {
    writeMemory = false
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [supplement] }
    const starting = fsm.readBacklogMarkdown()

    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).rejects.toThrow('Invalid scope review memory')

    expect(fsm.readBacklogMarkdown()).toBe(starting)
    expect(fsm.loadBootstrapConfig().currentPhase).toBe(Phase.SCOPE_REVIEW)
  })

  it('rejects removal of existing memory even when the review is complete', async () => {
    writeFileSync(join(productDir, 'SCOPE_REVIEW.md'), '# Existing evidence')
    writeMemory = false
    result = { status: 'COMPLETE', features: [] }
    invokeAgent.mockImplementationOnce(async invocation => {
      const output = invocation.prompt!.match(/^Write the operational result directly to (.+?) as JSON/m)![1]
      writeFileSync(output, JSON.stringify(result))
      rmSync(join(productDir, 'SCOPE_REVIEW.md'))
      return { success: true, tokensUsed: 0, raw: '', session: { id: 'shared' } }
    })
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).rejects.toThrow('Invalid scope review memory')
    expect(fsm.loadBootstrapConfig().currentPhase).toBe(Phase.SCOPE_REVIEW)
    expect(readFileSync(join(productDir, 'SCOPE_REVIEW.md'), 'utf8')).toBe('# Existing evidence')
  })

  it('rejects stale pending gaps when the review reports complete', async () => {
    result = { status: 'COMPLETE', features: [] }
    invokeAgent.mockImplementationOnce(async invocation => {
      const output = invocation.prompt!.match(/^Write the operational result directly to (.+?) as JSON/m)![1]
      writeFileSync(output, JSON.stringify(result))
      writeFileSync(join(productDir, 'SCOPE_REVIEW.md'), '# Coverage evidence\nPending-Gaps: ["G01"]')
      return { success: true, tokensUsed: 0, raw: '', session: { id: 'shared' } }
    })
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).rejects.toThrow()
    expect(fsm.loadBootstrapConfig().currentPhase).toBe(Phase.SCOPE_REVIEW)
  })

  it('does not record publication if the backlog publication fails', async () => {
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [supplement] }
    vi.spyOn(fsm, 'publishScopeReviewBacklog').mockImplementation(() => { throw new Error('publish failed') })
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).rejects.toThrow('publish failed')
    expect(fsm.loadRecentDecisions(Number.MAX_SAFE_INTEGER).join('\n')).not.toContain('Scope review batch 1:')
    expect(fsm.loadBootstrapConfig().currentPhase).toBe(Phase.SCOPE_REVIEW)
  })

  it('publishes one ordered batch and reuses the session on the next review', async () => {
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01', 'G02'], features: [
      { ...supplement, domain: 'export_ui', dependencies: ['export'], gapIds: ['G02'] }, supplement,
    ] }
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.PLANNING)
    expect(fsm.loadBacklog()).toMatchObject([
      { id: 'F001', status: 'COMPLETED', scoreTL: 0.9 },
      { id: 'F002', domain: 'export', dependencies: [], objectives: supplement.objectives },
      { id: 'F003', domain: 'export_ui', dependencies: ['F002'], status: 'NOT_STARTED' },
    ])
    expect(fsm.loadBootstrapConfig()).toMatchObject({ activeFeatureId: 'F002', scopeReview: { appliedReworks: 1 } })
    expect(fsm.loadRecentDecisions(100).filter(row => row.includes('Scope review batch 1: F002 -> PLANNING'))).toHaveLength(1)
    fsm.incrementReworks('F002')
    fsm.updateFeatureStatus('F002', 'COMPLETED', { tl: 0.8, adv: 0.85 })
    fsm.updateFeatureStatus('F003', 'COMPLETED')
    expect(fsm.loadBacklog()[1]).toMatchObject({ objectives: supplement.objectives, reworks: 1, scoreTL: 0.8 })
    result = { status: 'COMPLETE', features: [] }
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.DEPLOY)
    expect(invokeAgent.mock.calls[0][0]).toMatchObject({ agent: 'harness-kit:software-architect', phaseKey: 'scope_review' })
    expect(invokeAgent.mock.calls[1][0]).toMatchObject({ agent: 'harness-kit:harness-tech-lead', session: { id: 'shared' } })
    const [initialPrompt, followUpPrompt] = invokeAgent.mock.calls.map(([invocation]) => invocation.prompt!)
    const [initialPrefix, initialInputs] = initialPrompt.split('\n<inputs>\n')
    const [followUpPrefix, followUpInputs] = followUpPrompt.split('\n<inputs>\n')
    expect(initialPrefix).toBe(followUpPrefix)
    expect(initialPrefix).toContain('</expected_output>')
    expect(initialPrefix).not.toContain(productDir)
    expect(initialInputs).toContain('Review memory exists: false')
    expect(followUpInputs).toContain('Review memory exists: true')
    expect(readdirSync(productDir).some(file => file.startsWith('.BACKLOG-'))).toBe(false)
  })

  it('recovers a published batch after interruption before saving the phase', async () => {
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [supplement] }
    const save = fsm.saveBootstrapConfig.bind(fsm)
    const spy = vi.spyOn(fsm, 'saveBootstrapConfig').mockImplementation(config => {
      if (config.currentPhase === Phase.PLANNING) throw new Error('interrupted')
      save(config)
    })
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).rejects.toThrow('interrupted')
    const published = fsm.readBacklogMarkdown()
    spy.mockRestore()
    await expect(new ScopeReviewHandler().handle(Phase.SCOPE_REVIEW, { ...context })).resolves.toBe(Phase.PLANNING)
    expect(invokeAgent).toHaveBeenCalledTimes(1)
    expect(fsm.readBacklogMarkdown()).toBe(published)
    expect(fsm.loadBootstrapConfig().scopeReview?.appliedReworks).toBe(1)
    expect(fsm.loadRecentDecisions(100).filter(row => row.includes('Scope review batch 1: F002 -> PLANNING'))).toHaveLength(1)
  })

  it('runs the final diagnostic and resumes only with a raised limit', async () => {
    context.config.scopeReviewReworks = 0
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [] }
    const starting = fsm.readBacklogMarkdown()
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.HALTED)
    await expect(new ScopeReviewHandler().handle(Phase.SCOPE_REVIEW, { ...context })).resolves.toBe(Phase.HALTED)
    expect(invokeAgent).toHaveBeenCalledTimes(1)
    expect(fsm.readBacklogMarkdown()).toBe(starting)
    context.config.scopeReviewReworks = 1
    result = { status: 'COMPLETE', features: [] }
    await expect(new ScopeReviewHandler().handle(Phase.SCOPE_REVIEW, { ...context })).resolves.toBe(Phase.DEPLOY)
    expect(invokeAgent.mock.calls[1][0].session).toBeUndefined()
  })

  it('requires the result file even when the runner returns valid JSON in its text', async () => {
    writeResult = false
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).rejects.toThrow('ENOENT')
    expect(fsm.loadBootstrapConfig()).toMatchObject({ currentPhase: Phase.SCOPE_REVIEW, scopeReview: { appliedReworks: 0 } })
  })

  it('preserves each debug result and ignores earlier files when retrying', async () => {
    DebugContext.enable()
    const invalid = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [{ ...supplement, domain: 'reports' }] }
    const starting = fsm.readBacklogMarkdown()
    result = invalid

    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).rejects.toThrow('Duplicate scope review domain')

    expect(fsm.readBacklogMarkdown()).toBe(starting)
    const [rejectedFile] = readdirSync(productDir).filter(file => file.startsWith('.BACKLOG-'))
    expect(readFileSync(join(productDir, rejectedFile), 'utf-8')).toBe(JSON.stringify(invalid))

    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [supplement] }
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.PLANNING)

    const files = readdirSync(productDir).filter(file => file.startsWith('.BACKLOG-'))
    expect(files).toHaveLength(2)
    expect(files.map(file => readFileSync(join(productDir, file), 'utf-8')))
      .toEqual(expect.arrayContaining([JSON.stringify(invalid), JSON.stringify(result)]))
    expect(fsm.loadBacklog()[1]).toMatchObject({ domain: supplement.domain, status: 'NOT_STARTED' })
  })

  it('accepts an operational result written with a UTF-8 BOM', async () => {
    invokeAgent.mockImplementationOnce(async invocation => {
      const output = invocation.prompt!.match(/^Write the operational result directly to (.+?) as JSON/m)![1]
      writeFileSync(output, '\uFEFF' + JSON.stringify({ status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [supplement] }), 'utf8')
      writeFileSync(join(productDir, 'SCOPE_REVIEW.md'), '# Coverage evidence\nPending-Gaps: ["G01"]')
      return { success: true, tokensUsed: 0, raw: '', session: { id: 'shared' } }
    })

    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.PLANNING)
    expect(fsm.loadBacklog()[1]).toMatchObject({ domain: supplement.domain })
    expect(fsm.loadBootstrapConfig().scopeReview?.appliedReworks).toBe(1)
  })

  it('publishes a validated batch when review memory starts with a UTF-8 BOM', async () => {
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [supplement] }
    invokeAgent.mockImplementationOnce(async invocation => {
      const output = invocation.prompt!.match(/^Write the operational result directly to (.+?) as JSON/m)![1]
      writeFileSync(output, JSON.stringify(result), 'utf8')
      writeFileSync(join(productDir, 'SCOPE_REVIEW.md'), '\uFEFFPending-Gaps: ["G01"]\n\n# Scope review', 'utf8')
      return { success: true, tokensUsed: 0, raw: '', session: { id: 'shared' } }
    })
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.PLANNING)
    expect(fsm.loadBacklog()[1]).toMatchObject({ domain: 'export', status: 'NOT_STARTED' })
  })

  it.each([
    { ...supplement, domain: 'reports' },
    { ...supplement, objectives: 'x'.repeat(1001) },
    { ...supplement, objectives: 'Investigate @unknown' },
    { ...supplement, dependencies: ['export'] },
  ])('rejects an invalid batch before touching the backlog', async feature => {
    const starting = fsm.readBacklogMarkdown()
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [feature] }
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).rejects.toThrow()
    expect(fsm.readBacklogMarkdown()).toBe(starting)
    expect(fsm.loadBootstrapConfig().scopeReview?.appliedReworks).toBe(0)
  })

  it('accepts a 1,000-character objective and handles an incomplete round without candidates', async () => {
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [{ ...supplement, objectives: 'x'.repeat(1000) }] }
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.PLANNING)
    expect(fsm.loadBacklog()[1].objectives).toHaveLength(1000)
    fsm.updateFeatureStatus('F002', 'COMPLETED')
    result = { status: 'INCOMPLETE', pendingGapIds: ['G01'], features: [] }
    await expect(handler.handle(Phase.SCOPE_REVIEW, context)).resolves.toBe(Phase.HALTED)
    expect(fsm.loadBootstrapConfig().scopeReview?.appliedReworks).toBe(1)
  })
})
