import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RefinementHandler } from '../RefinementHandler'
import { Phase } from '../../types'
import { ChainBuilder } from '../../ChainBuilder'
import { FORCE_INLINE_MAX } from '../../utils/PromptHelpers'
import { writeQuestionsForPrompt, writeRefinementForPrompt } from '../../../../../tests/fixtures/pbb-refinement'
import { FileStateManager } from '../../../../infrastructure/file-state/FileStateManager'

vi.mock('@inquirer/prompts', () => ({
  input: vi.fn().mockImplementation(async ({ default: defVal }) => defVal ?? 'User specified answer'),
  editor: vi.fn(),
}))

describe('RefinementHandler', () => {
  let handler: RefinementHandler
  let mockContext: any
  let mockFsm: any
  let workspace: string

  beforeEach(() => {
    workspace = mkdtempSync(join(tmpdir(), 'refinement-handler-'))
    const packages = new FileStateManager({ productDir: join(workspace, 'docs', 'product'), workingDir: workspace })
    mockFsm = {
      existScope: vi.fn().mockReturnValue(true),
      loadScope: vi.fn().mockReturnValue('Test scope text'),
      existRefinement: vi.fn().mockReturnValue(false),
      saveRefinement: vi.fn(),
      saveRefinementEvidence: vi.fn(),
      reservePbbPackage: vi.fn(() => packages.reservePbbPackage()),
      discardPbbPackage: vi.fn(pbbPackage => packages.discardPbbPackage(pbbPackage)),
    }

    mockContext = {
      workingDir: workspace,
      fsm: mockFsm,
      config: {
        enableRefinement: true,
        projectPaths: ['/test/project'],
        scope: 'Test scope text',
        productDir: join(workspace, 'docs', 'product'),
      },
      invokeAgent: vi.fn().mockImplementation(async ({ phaseKey, prompt }) => {
        if (phaseKey === 'refinement_questions') {
          const questions = prompt.includes('<follow_up>') ? [] : [
            { id: 1, question: 'Q1', recommendation: 'R1', context: 'C1' },
          ]
          writeQuestionsForPrompt(prompt, questions)
        } else {
          writeRefinementForPrompt(prompt)
        }
      }),
    }
    mockFsm.loadRefinement = () => new FileStateManager({ productDir: mockContext.config.productDir }).loadRefinement()

    handler = new RefinementHandler()
  })

  afterEach(() => rmSync(workspace, { recursive: true, force: true }))

  it('passes through to Phase.BOOTSTRAP when enableRefinement is false', async () => {
    mockContext.config.enableRefinement = false
    const next = await handler.handle(Phase.REFINEMENT, mockContext)
    expect(next).toBe(Phase.BOOTSTRAP)
    expect(mockContext.invokeAgent).not.toHaveBeenCalled()
  })

  it('passes through to Phase.BOOTSTRAP when REFINEMENT.md already exists', async () => {
    mockFsm.existRefinement.mockReturnValue(true)
    const next = await handler.handle(Phase.REFINEMENT, mockContext)
    expect(next).toBe(Phase.BOOTSTRAP)
    expect(mockContext.invokeAgent).not.toHaveBeenCalled()
  })

  it('passes through to Phase.BOOTSTRAP when SCOPE.md has the four PBB signature characteristics', async () => {
    mockFsm.loadScope.mockReturnValue([
      '## 1. Product',
      'PBB-Contract: 2',
      'Intent: Test product',
      '## 6. Product Backlog',
      '## 7. Traceability',
    ].join('\n'))

    const next = await handler.handle(Phase.REFINEMENT, mockContext)

    expect(next).toBe(Phase.BOOTSTRAP)
    expect(mockContext.invokeAgent).not.toHaveBeenCalled()
  })

  it('does not skip refinement when SCOPE.md is missing one of the PBB signature headings', async () => {
    mockFsm.loadScope.mockReturnValue([
      '## 1. Product',
      'PBB-Contract: 2',
      'Intent: Test product',
      '## 6. Product Backlog',
    ].join('\n'))

    await handler.handle(Phase.REFINEMENT, mockContext)

    expect(mockContext.invokeAgent).toHaveBeenCalled()
  })

  it('executes Q&A flow and saves refinement and QUESTIONS.json when enabled and not already existing', async () => {
    const { mkdtempSync, rmSync, existsSync, readFileSync } = await import('fs')
    const { tmpdir } = await import('os')
    const { join } = await import('path')

    const tmpDir = mkdtempSync(join(tmpdir(), 'refinement-test-'))
    const productDir = join(tmpDir, 'docs', 'product')
    mockContext.workingDir = tmpDir
    mockContext.config.productDir = productDir

    const state = new FileStateManager({ productDir })
    mockFsm.saveRefinementEvidence = state.saveRefinementEvidence.bind(state)

    const next = await handler.handle(Phase.REFINEMENT, mockContext)
    expect(next).toBe(Phase.BOOTSTRAP)
    expect(mockContext.invokeAgent).toHaveBeenCalledTimes(3)
    expect(mockContext.invokeAgent.mock.calls[0][0].agent).toBe('harness-kit:cto')
    expect(mockContext.invokeAgent.mock.calls[0][0].skill).toBe('harness-kit:pbb-design')
    expect(mockContext.invokeAgent.mock.calls[2][0].agent).toBe('harness-kit:cto')
    expect(mockContext.invokeAgent.mock.calls[2][0].skill).toBe('harness-kit:pbb-design')
    expect(mockContext.invokeAgent.mock.calls[0][0].phaseKey).toBe('refinement_questions')
    expect(mockContext.invokeAgent.mock.calls[2][0].phaseKey).toBe('refinement_consolidation')

    const questionsPrompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string
    expect(questionsPrompt).toContain('Create `QUESTIONS.json` at the exact path in <output_path>')
    expect(questionsPrompt).toContain('Ask 0-12 questions')
    expect(questionsPrompt).toContain('The SDK question array is the final output contract')
    expect(questionsPrompt).toContain('<skill_context>')
    expect(questionsPrompt).toContain('harness-kit:pbb-design')
    expect(questionsPrompt).toContain('CRITICAL: Do not narrate progress or emit interim status updates.')

    const consolidationPrompt = mockContext.invokeAgent.mock.calls[2][0].prompt as string
    const reservedPackage = mockFsm.reservePbbPackage.mock.results[0].value
    expect(consolidationPrompt).toContain(`<output_directory>\n${reservedPackage.directory}\n</output_directory>`)
    expect(consolidationPrompt).not.toContain('<output_file>')
    expect(consolidationPrompt).not.toContain(reservedPackage.entryPath)
    expect(consolidationPrompt).toContain('Use the reserved directory unchanged')
    expect(consolidationPrompt).toContain('Validate the complete package before returning')
    expect(consolidationPrompt).toContain('companion documents')
    expect(consolidationPrompt).toContain('`ui-prototype/`')
    expect(consolidationPrompt).toContain('<skill_context>')
    expect(consolidationPrompt).toContain('harness-kit:pbb-design')
    expect(consolidationPrompt).toContain('CRITICAL: Do not narrate progress or emit interim status updates.')
    expect(consolidationPrompt).toContain('<refinement_evidence>')
    expect(consolidationPrompt).toContain('"recommendation": "R1"')
    expect(consolidationPrompt).toContain('"context": "C1"')
    expect(consolidationPrompt).toContain('"answer": "R1"')
    expect(consolidationPrompt).toContain('references/output-contract.md')
    expect(consolidationPrompt).not.toContain('<output_format>')
    expect(consolidationPrompt).not.toMatch(/^## \d+\. /m)
    expect(consolidationPrompt).toContain('Provisional model assumption')
    expect(consolidationPrompt).not.toContain('## Frontend Screens & Visualization')
    expect(consolidationPrompt).not.toContain('None identified.')
    expect(consolidationPrompt).toContain('harness-kit:read-ui-prototype')
    expect(consolidationPrompt).toContain('relevant flow or functionality detail')
    expect(consolidationPrompt).toContain('If no prototype, screen, frame, image, or link is available, skip the skill')

    const questionsPath = join(productDir, 'QUESTIONS.json')
    expect(existsSync(questionsPath)).toBe(true)
    const questionsJson = JSON.parse(readFileSync(questionsPath, 'utf-8'))
    expect(questionsJson).toHaveLength(1)
    expect(questionsJson[0].question).toBe('Q1')

    rmSync(tmpDir, { recursive: true, force: true })
  })

  it('asks the LLM to decide whether setup questions apply from project evidence', async () => {
    const { mkdtempSync, rmSync } = await import('fs')
    const { tmpdir } = await import('os')
    const { join } = await import('path')
    const tempDir = mkdtempSync(join(tmpdir(), 'refinement-questions-test-'))
    mockContext.workingDir = tempDir
    mockContext.config.productDir = join(tempDir, 'docs', 'product')
    mockContext.config.projectPaths = ['/projects/frontend', '/projects/backend']

    try {
      await handler.handle(Phase.REFINEMENT, mockContext)

      const prompt = mockContext.invokeAgent.mock.calls[0][0].prompt as string
      expect(prompt).toContain('<project_setup_questions>')
      expect(prompt).toContain('<project_paths_to_inspect>')
      expect(prompt).toContain('- /projects/frontend')
      expect(prompt).toContain('- /projects/backend')
      expect(prompt).toContain('Inspect actual files in the paths listed in <project_paths_to_inspect>')
      expect(prompt).toContain('initial or has no working implementation')
      expect(prompt).toContain('up to 4 additional setup questions')
      expect(prompt).toContain('ask no setup questions')
      expect(prompt).toContain('missing docs directory alone')
      expect(prompt).toContain('explicit exception to the PBB restriction')
    } finally {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('includes RefinementHandler in ChainBuilder.buildDefault()', () => {
    const chain = ChainBuilder.buildDefault()
    expect(chain).toBeDefined()
  })

  it('references SCOPE.md in both prompts when an always-inline scope exceeds FORCE_INLINE_MAX', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const workingDir = mkdtempSync(join(tmpdir(), 'refinement-scope-test-'))
    mockContext.workingDir = workingDir
    mockContext.config.productDir = join(workingDir, 'docs', 'product')
    const scope = 'a'.repeat(FORCE_INLINE_MAX + 1)
    mockFsm.loadScope.mockReturnValue(scope)

    await handler.handle(Phase.REFINEMENT, mockContext)

    const prompts = mockContext.invokeAgent.mock.calls.map((call: any[]) => call[0].prompt as string)
    expect(prompts).toHaveLength(3)
    for (const prompt of prompts) {
      expect(prompt).toContain('<scope_ref>')
      expect(prompt).toContain(`Read file: \`${join(mockContext.config.productDir, 'SCOPE.md')}\``)
      expect(prompt).not.toContain('<scope>')
    }

    rmSync(workingDir, { recursive: true, force: true })
  })
})
