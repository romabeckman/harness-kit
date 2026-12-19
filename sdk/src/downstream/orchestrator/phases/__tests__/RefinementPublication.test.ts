import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RefinementHandler } from '../RefinementHandler'
import { PlanningHandler } from '../PlanningHandler'
import { Phase } from '../../types'
import { FileStateManager } from '../../../../infrastructure/file-state/FileStateManager'
import type { AgentSession } from '../../../../infrastructure/agent-runner/types'
import * as pbbContract from '../../utils/PbbContract'
import { getPlanningSource } from '../../utils/PhaseFileUtils'
import { pbbOutputDirectoryForPrompt, refinementForPrompt, writeQuestionsForPrompt, writeRefinementForPrompt } from '../../../../../tests/fixtures/pbb-refinement'

const { input, editor } = vi.hoisted(() => ({ input: vi.fn(), editor: vi.fn() }))
vi.mock('@inquirer/prompts', () => ({ input, editor }))
const contract = readFileSync(resolve(__dirname, '../../../../../../skills/pbb-design/references/output-contract.md'), 'utf8').replace(/\r\n/g, '\n')
const example = contract.split('```markdown\n')[1].split('\n```')[0]
const directories: string[] = []
afterEach(() => {
  vi.restoreAllMocks()
  input.mockReset()
  editor.mockReset()
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true })
})

function createContext(refinement: (prompt: string) => string = refinementForPrompt, session?: AgentSession) {
  const workingDir = mkdtempSync(join(tmpdir(), 'pbb-refinement-'))
  directories.push(workingDir)
  const productDir = join(workingDir, 'product')
  const state = new FileStateManager({ productDir, workingDir })
  vi.spyOn(state, 'saveRefinement')
  const invokeAgent = vi.fn().mockImplementation(async ({ phaseKey, prompt }) => {
    if (phaseKey === 'refinement_questions') {
      writeQuestionsForPrompt(prompt, [])
    } else {
      writeRefinementForPrompt(prompt, refinement(prompt))
      return session ? { session } : undefined
    }
  })
  return {
    workingDir,
    config: { enableRefinement: true, scope: 'Scope', projectPaths: [], productDir },
    fsm: state,
    invokeAgent,
  }
}

describe('refinement publication', () => {
  it('rejects a package with a missing companion and keeps the fallback after correction', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext(prompt => refinementForPrompt(prompt).replace(
      '## 2. Problems', '**Index**\n- [Context](context.md)\n\n## 2. Problems',
    ))
    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
    expect(context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')).toHaveLength(2)
    expect(context.fsm.existBootstrapConfig()).toBe(false)
    expect(context.fsm.loadRefinement()).toContain('## Business answers')
  })

  it('publishes the PBB at a generated unique-id path (max 20 chars) and resolves it from persisted bootstrap state on resume', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext()
    context.config.scope = '# Crie um jogo de tetris com html, css e js\n\nBuild a Tetris game.'

    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)

    const resumed = new FileStateManager({ productDir: context.config.productDir, workingDir: context.workingDir })
    const pbbPath = resumed.loadBootstrapConfig().pbbPath
    expect(pbbPath).toMatch(/^docs\/pbb\/[a-z0-9]+(?:-[a-z0-9]+)*\/PBB\.md$/)
    const uniqueId = pbbPath!.split('/')[2]
    expect(uniqueId.length).toBeLessThanOrEqual(20)
    expect(uniqueId).not.toContain('tetris')
    expect(resumed.loadRefinement()).toContain('PBB-Contract: 2')
    expect(resumed.loadRefinement()).not.toContain('## Frontend Screens & Visualization')
    expect(context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')).toHaveLength(1)
    expect(getPlanningSource({ ...context, fsm: resumed })).toMatchObject({
      path: join(context.workingDir, ...pbbPath!.split('/')),
      fileName: 'PBB.md',
      isRefinement: true,
    })
    expect(existsSync(join(context.config.productDir, 'REFINEMENT.md'))).toBe(false)
    context.invokeAgent.mockClear()
    await expect(new RefinementHandler().handle(Phase.REFINEMENT, { ...context, fsm: resumed } as never)).resolves.toBe(Phase.BOOTSTRAP)
    expect(context.invokeAgent).not.toHaveBeenCalled()

    const second = new FileStateManager({ productDir: join(context.workingDir, 'product-2'), workingDir: context.workingDir })
    second.saveRefinement('Another backlog', { scope: context.config.scope, config: context.config as never, pbbPackage: second.reservePbbPackage() })
    const secondPbbPath = second.loadBootstrapConfig().pbbPath
    expect(secondPbbPath).toMatch(/^docs\/pbb\/[a-z0-9]+(?:-[a-z0-9]+)*\/PBB\.md$/)
    expect(secondPbbPath!.split('/')[2].length).toBeLessThanOrEqual(20)
    expect(secondPbbPath).not.toBe(pbbPath)
    expect(resumed.loadRefinement()).toContain('PBB-Contract: 2')
    expect(second.loadRefinement()).toBe('Another backlog')
  })

  it('publishes an existing-format draft with the legacy frontend section intact', async () => {
    vi.mocked(input).mockResolvedValue('')
    const legacySection = '## Frontend Screens & Visualization\n### Course Catalogue\nThe catalogue lists courses.\n'
    const context = createContext(prompt => `${refinementForPrompt(prompt)}\n${legacySection}`)

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)

    expect(context.fsm.loadBootstrapConfig().pbbPath).toBeDefined()
    expect(context.fsm.loadRefinement()).toContain(legacySection.trim())
    expect(context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')).toHaveLength(1)
  })

  it('omits the PBB path when refinement is disabled or the draft cannot be published', async () => {
    vi.mocked(input).mockResolvedValue('')
    for (const enabled of [false, true]) {
      const context = createContext(() => '# Invalid draft')
      context.config.enableRefinement = enabled
      await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
      context.fsm.ensureProductFiles()

      const config = readFileSync(join(context.config.productDir, 'BOOTSTRAP-CONFIG.json'), 'utf-8')
      expect(JSON.parse(config)).not.toHaveProperty('pbbPath')
      expect(existsSync(join(context.workingDir, 'docs', 'pbb'))).toBe(false)
    }
  })

  it('injects the original scope into the agent placeholder when publishing', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext(prompt => {
      expect(prompt).toContain('<!-- ORIGINAL_SCOPE -->')
      return refinementForPrompt(prompt)
    })
    context.config.scope = 'Original scope with $& and {{value}}'
    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
    const output = context.fsm.loadRefinement()
    expect(output).toContain(context.config.scope)
    expect(output).not.toContain('<!-- ORIGINAL_SCOPE -->')
  })

  it('publishes a draft with a UTF-8 BOM and an indented placeholder after its title', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext(prompt =>
      '\uFEFF' + refinementForPrompt(prompt).replace('<!-- ORIGINAL_SCOPE -->', '  <!-- ORIGINAL_SCOPE -->  '),
    )
    context.fsm.ensureProductFiles()

    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)

    expect(context.fsm.loadBootstrapConfig().pbbPath).toBeDefined()
    expect(context.fsm.loadRefinement()).toMatch(/^# [^\n]+\n+Original scope:\n\n```\nScope\n```\n/)
  })

  it('rejects a scope placeholder under a later H1 and falls back to the original scope', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext(prompt => '# Preamble\n\n' + refinementForPrompt(prompt))
    context.fsm.ensureProductFiles()

    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)

    expect(context.fsm.loadBootstrapConfig().pbbPath).toBeUndefined()
    expect(context.fsm.loadRefinement()).toContain('## Scope\n\nScope')
  })

  it('rejects missing or duplicated scope placeholders and falls back to the original scope', async () => {
    vi.mocked(input).mockResolvedValue('')
    for (const replacement of ['', '<!-- ORIGINAL_SCOPE -->\n<!-- ORIGINAL_SCOPE -->']) {
      const context = createContext(prompt => refinementForPrompt(prompt).replace('<!-- ORIGINAL_SCOPE -->', replacement))
      await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
      expect(context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')).toHaveLength(2)
      expect(context.fsm.loadRefinement()).toContain('## Scope\n\nScope')
    }
  })

  it('advances to Bootstrap without publishing an invented approval', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext(() => example)
    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)
    const refinement = readFileSync(join(context.config.productDir, 'REFINEMENT.md'), 'utf8')
    expect(refinement).toContain('Scope')
    expect(refinement).not.toContain('Human validated')
  })

  it('saves the scope and collected answers when the generated document is invalid', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.mocked(input).mockResolvedValue('').mockResolvedValueOnce('Keep both course views')
    const context = createContext(prompt => refinementForPrompt(prompt)
      .replaceAll('Priority status: confirmed', 'Priority status: proposed'))
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [
      { id: 1, question: 'Which views are in scope?', recommendation: 'Show one view', context: 'Scope' },
    ]))

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)

    expect(input).toHaveBeenCalledTimes(2)
    expect(context.invokeAgent.mock.calls.filter(([invocation]) => invocation.phaseKey === 'refinement_consolidation')).toHaveLength(2)
    const refinement = readFileSync(join(context.config.productDir, 'REFINEMENT.md'), 'utf8')
    expect(refinement).toContain('Scope')
    expect(refinement).toContain('Which views are in scope?')
    expect(refinement).toContain('Keep both course views')
    expect(refinement).not.toContain('Priority status: proposed')
  })

  it.each([
    { session: { id: 'consolidation-session' } },
    { session: undefined },
  ])('repairs an incomplete draft and preserves decisions with consolidation session $session', async ({ session }) => {
    vi.mocked(input).mockResolvedValue('').mockResolvedValueOnce('Keep both views')
    let corrected = ''
    const context = createContext(prompt => {
      expect(context.fsm.existRefinement()).toBe(false)
      const candidate = refinementForPrompt(prompt)
      if (prompt.includes('<validation_issues>')) {
        expect(prompt).toContain('Q01: missing Impact')
        expect(prompt).toContain('"answer": "Keep both views"')
        corrected = candidate
        return candidate
      }
      return candidate.replace(/^Impact: .*\n/m, '')
    }, session)
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => {
      writeQuestionsForPrompt(prompt, [
        { id: 1, question: 'Which views are in scope?', recommendation: 'Use one view', context: 'Scope' },
      ])
      return { session: { id: 'discovery-session' } }
    })

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)

    const consolidation = context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')
    expect(consolidation).toHaveLength(2)
    expect(pbbOutputDirectoryForPrompt(consolidation[1][0].prompt)).toBe(pbbOutputDirectoryForPrompt(consolidation[0][0].prompt))
    expect(consolidation[1][0].prompt).toContain('Open `PBB.md` inside <output_directory>')
    expect(consolidation[1][0].prompt).not.toContain('<output_file>')
    for (const [invocation] of context.invokeAgent.mock.calls.slice(0, -1)) {
      expect(invocation).not.toHaveProperty('session')
    }
    if (session) {
      expect(consolidation[1][0].session).toEqual(session)
    } else {
      expect(consolidation[1][0]).not.toHaveProperty('session')
    }
    expect(corrected).toContain('Resolved answer: Keep both views')
    expect(context.fsm.loadRefinement()).toBe(corrected.replace('<!-- ORIGINAL_SCOPE -->', '\nOriginal scope:\n\n```\nScope\n```').trim())
  })

  it('preserves the recorded scope and continues when the correction agent fails', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext(prompt => {
      if (prompt.includes('<validation_issues>')) throw new Error('Correction failed')
      return '# Incomplete refinement'
    })

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)
    expect(context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')).toHaveLength(2)
    expect(context.fsm.loadRefinement()).toContain('## Business answers')
  })

  it('continues with the recorded scope when the validator throws', async () => {
    vi.mocked(input).mockResolvedValue('')
    vi.spyOn(pbbContract, 'validatePbbContract').mockImplementation(() => {
      throw new Error('Validation failed')
    })
    const context = createContext()

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)
    const consolidation = context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')
    expect(consolidation).toHaveLength(2)
    expect(consolidation[1][0].prompt).toContain('Check the full draft against the PBB contract and recorded evidence.')
    expect(context.fsm.loadRefinement()).toContain('## Business answers')
  })

  it.each([
    ['Use A320 for this model.', 'Use A320 for this model.'],
    ['Keep the original order.\r\nInclude the two variants.\n', 'json:"Keep the original order.\\r\\nInclude the two variants.\\n"'],
  ])('publishes the original answer %j', async (answer, serialized) => {
    const multiline = answer.includes('\n')
    vi.mocked(input).mockResolvedValue('').mockResolvedValueOnce(multiline ? '/edit' : answer)
    vi.mocked(editor).mockResolvedValue(answer)
    const context = createContext(prompt => refinementForPrompt(prompt)
      .replace(/^Resolved answer: .*$/m, () => `Resolved answer: ${serialized}`))
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [
      { id: 1, question: 'What applies?', recommendation: 'Default', context: 'Scope' },
    ]))
    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
    expect(editor).toHaveBeenCalledTimes(multiline ? 1 : 0)
    expect(context.fsm.loadRefinement()).toContain(`Resolved answer: ${serialized}`)
  })

  it('records a question without a category as business evidence', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext()
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [
      { id: 1, question: 'What applies?', recommendation: 'Default', context: 'Scope' },
    ]))

    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)

    const evidence = JSON.parse(readFileSync(join(context.config.productDir, 'QUESTIONS.json'), 'utf8'))
    expect(evidence).toEqual([expect.objectContaining({ id: 1, category: 'business' })])
  })

  it('asks for a single follow-up question again when the agent returns several, and keeps the rest pending', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext()
    const question = (id: number, text: string) => ({ id, question: text, recommendation: `R${id}`, context: `C${id}` })
    context.invokeAgent
      .mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [question(1, 'First?')]))
      .mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [question(2, 'Second?'), question(3, 'Third?')]))
      .mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [question(2, 'Second?')]))
      .mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, []))

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)

    const discovery = context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_questions')
    expect(discovery).toHaveLength(4)
    expect(discovery[2][0].prompt).toContain('with exactly one question')
    expect(discovery[2][0].prompt).toContain(discovery[1][0].prompt)
    expect(input).toHaveBeenCalledWith(expect.objectContaining({ default: 'R2' }))
  })

  it('accepts only the first follow-up question when the correction still returns several, and keeps the others pending', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext()
    const question = (id: number, text: string) => ({ id, question: text, recommendation: `R${id}`, context: `C${id}` })
    context.invokeAgent
      .mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [question(1, 'First?')]))
      .mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [question(2, 'Second?'), question(3, 'Third?')]))
      .mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [question(2, 'Second?'), question(3, 'Third?')]))
      .mockImplementationOnce(async ({ prompt }) => {
        expect(prompt).toContain('"id": 3')
        writeQuestionsForPrompt(prompt, [])
      })

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)

    expect(input).toHaveBeenCalledWith(expect.objectContaining({ default: 'R2' }))
    expect(input).not.toHaveBeenCalledWith(expect.objectContaining({ default: 'R3' }))
  })

  it('publishes a draft whose recorded question fields the agent paraphrased, without a correction pass', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext(prompt => refinementForPrompt(prompt)
      .replace(/^Rationale: .*$/m, 'Rationale: Paraphrased by the agent.'))
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [
      { id: 1, question: 'What applies?', recommendation: 'Default', context: 'Scope' },
    ]))

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)

    expect(context.fsm.loadBootstrapConfig().pbbPath).toMatch(/^docs\/pbb\/[a-f0-9]{20}\/PBB\.md$/)
    expect(context.fsm.loadRefinement()).toContain('Rationale: Scope')
    expect(context.fsm.loadRefinement()).not.toContain('Paraphrased by the agent.')
    expect(context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')).toHaveLength(1)
  })

  it('recomputes pending questions and publishes the refinement before advancing directly to Bootstrap', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const context = createContext(prompt =>
      refinementForPrompt(prompt)
        .replace(/### PBI02 — [\s\S]*?(?=## 7\. Traceability)/, '')
        .replace(/^\| PBI02 .*\n/m, '')
    )
    const questions = [
      { id: 1, question: 'Keep filtering?', recommendation: 'Yes', context: 'Scope' },
      { id: 2, question: 'Which filters should be supported?', recommendation: 'Level', context: 'Behavior' },
    ]
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => {
      writeQuestionsForPrompt(prompt, questions)
      return { raw: '[]' }
    })
      .mockImplementationOnce(async ({ prompt }) => {
        expect(prompt).toContain('Remove filtering')
        expect(prompt).toContain(questions[1].question)
        writeQuestionsForPrompt(prompt, [])
      })
    vi.mocked(input).mockRejectedValue(new Error('Unexpected prompt after refinement questions'))
      .mockResolvedValueOnce('Remove filtering')
      .mockResolvedValueOnce('')

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)

    expect(input).toHaveBeenCalledTimes(2)
    expect(log.mock.calls.map(args => args.join(' ')).join('\n')).not.toContain(questions[1].question)
    expect(context.invokeAgent.mock.calls.filter(([args]) => args.phaseKey === 'refinement_consolidation')).toHaveLength(1)
    const refinement = context.fsm.loadRefinement()
    expect(refinement).toContain('Resolved answer: Remove filtering')
    expect(refinement).not.toContain('### PBI02')
  })

  it.each([false, true])('carries the recorded setup choice into Planning after re-entry (session=%s)', async reuseSession => {
    vi.mocked(input).mockResolvedValue('').mockResolvedValueOnce('Use Fastify')
    const context = createContext()
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [
      { id: 5, question: 'Which web framework?', recommendation: 'Express', context: 'Setup', category: 'setup' },
    ]))
    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
    expect(context.fsm.loadRefinement()).not.toContain('Use Fastify')

    const resumedState = new FileStateManager({ productDir: context.config.productDir, workingDir: context.workingDir })
    const feature = { id: 'F001', title: 'Levels', domain: 'courses', dependencies: [], status: 'IN_PROGRESS' }
    vi.spyOn(resumedState, 'loadBacklog').mockReturnValue([feature] as never)
    vi.spyOn(resumedState, 'saveBootstrapConfig').mockImplementation(() => {})
    vi.spyOn(resumedState, 'loadDevelopmentState').mockReturnValue([])
    vi.spyOn(resumedState, 'appendTasks').mockImplementation(() => {})
    vi.spyOn(resumedState, 'appendDecision').mockImplementation(() => {})
    const invokeAgent = vi.fn().mockResolvedValue({ raw: '' })
    await new PlanningHandler().handle(Phase.PLANNING, {
      workingDir: context.workingDir,
      config: { ...context.config, scope: '', enableRefinement: false },
      fsm: resumedState,
      invokeAgent,
      getActiveFeature: () => feature,
      checkSpecFilesPresent: () => false,
      extractTasksFromTacticalDesign: () => [{ taskId: 'T001', description: 'Task', file: 'project' }],
      getDeveloperSession: () => reuseSession ? { id: 'session' } : undefined,
    } as never)
    const prompt = invokeAgent.mock.calls[0][0].prompt as string
    const pbbPath = resumedState.loadBootstrapConfig().pbbPath!
    expect(pbbPath).toMatch(/^docs\/pbb\/[a-z0-9]+(?:-[a-z0-9]+)*\/PBB\.md$/)
    expect(pbbPath.split('/')[2].length).toBeLessThanOrEqual(20)
    expect(prompt).toContain(join(...pbbPath.split('/')))
    const decisions = JSON.parse(prompt.match(/^<setup_decisions>\s*([\s\S]*?)\s*<\/setup_decisions>/m)![1])
    expect(decisions).toMatchObject([{
      id: 5, recommendation: 'Express', answer: 'Use Fastify', answeredBy: 'human', status: 'Human validated',
    }])
  })

  it('preserves accepted, replaced, deferred and unknown answers with numeric question IDs', async () => {
    vi.mocked(input).mockResolvedValueOnce('').mockResolvedValueOnce('Different rule')
      .mockResolvedValueOnce('/defer').mockResolvedValueOnce('/unknown').mockResolvedValueOnce('Additional context')
      .mockResolvedValue('')
    const context = createContext()
    const questions = [1, 2, 3, 4].map(id => ({
      id, question: `Question ${id}?`, recommendation: `Recommendation ${id}`, context: `Context ${id}`,
    }))
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, questions))
    for (const question of questions.slice(1)) {
      context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [question]))
    }
    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
    const prompt = context.invokeAgent.mock.calls.find(([args]) => args.phaseKey === 'refinement_consolidation')![0].prompt as string
    const evidence = JSON.parse(prompt.match(/^<refinement_evidence>\s*([\s\S]*?)\s*<\/refinement_evidence>/m)![1])
    expect(evidence).toMatchObject([
      { id: 1, answer: 'Recommendation 1', answeredBy: 'human', status: 'Human validated' },
      { id: 2, answer: 'Different rule', answeredBy: 'human', status: 'Human validated' },
      { id: 3, answer: 'Unresolved', answeredBy: 'unresolved', status: 'Deferred' },
      { id: 4, answer: 'Unresolved', answeredBy: 'unresolved', status: 'Unknown' },
      { id: 5, answer: 'Additional context', answeredBy: 'human', status: 'Human validated' },
    ])
    expect(context.fsm.loadRefinement()).toBe(refinementForPrompt(prompt).replace('<!-- ORIGINAL_SCOPE -->', '\nOriginal scope:\n\n```\nScope\n```').trim())
  })

  it('writes the PBB directly into its reserved package directory and publishes it there', async () => {
    vi.mocked(input).mockResolvedValue('')
    let candidate = ''
    let entryPath = ''
    const context = createContext(prompt => {
      const packageDir = pbbOutputDirectoryForPrompt(prompt)
      expect(packageDir).toMatch(/[\\/]docs[\\/]pbb[\\/][a-f0-9]{20}$/)
      expect(existsSync(packageDir)).toBe(true)
      entryPath = join(packageDir, 'PBB.md')
      expect(readFileSync(join(context.config.productDir, 'QUESTIONS.json'), 'utf8')).toBe('[]')
      candidate = refinementForPrompt(prompt)
      return candidate
    })
    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
    const expected = candidate.replace('<!-- ORIGINAL_SCOPE -->', '\nOriginal scope:\n\n```\nScope\n```')
    expect(context.fsm.getRefinementPath()).toBe(entryPath)
    expect(readFileSync(entryPath, 'utf8')).toBe(expected)
    expect(readdirSync(context.config.productDir).filter(name => name.startsWith('.refinement-draft-'))).toEqual([])
  })

  it('reserves a unique package directory and discards it without leaving docs/pbb behind', () => {
    const workingDir = mkdtempSync(join(tmpdir(), 'pbb-reserve-'))
    directories.push(workingDir)
    const state = new FileStateManager({ productDir: join(workingDir, 'product'), workingDir })
    const pbbPackage = state.reservePbbPackage()
    expect(pbbPackage.entryPath).toBe(join(pbbPackage.directory, 'PBB.md'))
    expect(pbbPackage.directory.startsWith(join(workingDir, 'docs', 'pbb') + sep)).toBe(true)
    expect(existsSync(pbbPackage.directory)).toBe(true)
    expect(pbbPackage.relativeEntryPath).toMatch(/^docs\/pbb\/[a-f0-9]{20}\/PBB\.md$/)
    state.discardPbbPackage(pbbPackage)
    expect(existsSync(join(workingDir, 'docs', 'pbb'))).toBe(false)
  })

  it('publishes a reserved package by writing its entry and recording the entry path in bootstrap state', () => {
    const workingDir = mkdtempSync(join(tmpdir(), 'pbb-publish-'))
    directories.push(workingDir)
    const state = new FileStateManager({ productDir: join(workingDir, 'product'), workingDir })
    const pbbPackage = state.reservePbbPackage()
    writeFileSync(join(pbbPackage.directory, 'context.md'), '# Context', 'utf8')
    state.saveRefinement('# PBB', { scope: 'Scope', config: { projectPaths: [] } as never, pbbPackage })
    expect(state.loadBootstrapConfig().pbbPath).toBe(pbbPackage.relativeEntryPath)
    expect(readFileSync(pbbPackage.entryPath, 'utf8')).toBe('# PBB')
    expect(readFileSync(join(pbbPackage.directory, 'context.md'), 'utf8')).toBe('# Context')
  })

  it('rejects duplicate numeric question IDs instead of conflating decisions', async () => {
    const context = createContext()
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [
      { id: 1, question: 'First?', recommendation: 'A', context: 'C' },
      { id: 1, question: 'Second?', recommendation: 'B', context: 'C' },
    ]))
    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).rejects.toThrow(/question.*id/i)
    expect(context.fsm.saveRefinement).not.toHaveBeenCalled()
  })

  it('keeps setup responses outside business question records', async () => {
    vi.mocked(input).mockResolvedValue('').mockResolvedValueOnce('Use the current framework')
    const context = createContext()
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, [
      { id: 5, question: 'Framework?', recommendation: 'Existing', context: 'Setup', category: 'setup' },
    ]))
    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
    const prompt = context.invokeAgent.mock.calls.find(([args]) => args.phaseKey === 'refinement_consolidation')![0].prompt as string
    expect(prompt).toContain('numeric setup IDs when assigning new Q IDs: [5]')
    expect(prompt).not.toContain('Use the current framework')
    expect(context.fsm.loadRefinement()).not.toContain('### Q05')
  })

  it('replaces a stale questions file when discovery returns an empty array', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext()
    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)
    expect(JSON.parse(readFileSync(join(context.config.productDir, 'QUESTIONS.json'), 'utf8'))).toEqual([])
  })

  it('leaves the canonical refinement unpublished if the user exits during discovery', async () => {
    vi.mocked(input).mockRejectedValueOnce(new Error('Discovery cancelled'))
    const context = createContext()
    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).rejects.toThrow('Discovery cancelled')
    expect(context.fsm.saveRefinement).not.toHaveBeenCalled()
  })

  it.each(['', '{}', example.replace('Functionality: FN01', 'Functionality: FN99')])(
    'continues with the scope when the agent writes an invalid document', async content => {
      vi.mocked(input).mockResolvedValue('')
      const context = createContext(() => content)
      await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)
      expect(context.fsm.saveRefinement).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('Scope'))
    },
  )

  it('ignores returned Markdown when the agent does not write the staged PBB', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext()
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, []))
      .mockImplementationOnce(async ({ prompt }) => ({ raw: refinementForPrompt(prompt) }))
    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).resolves.toBe(Phase.BOOTSTRAP)
    expect(context.fsm.saveRefinement).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('## Scope'))
  })

  it('keeps incomplete Markdown out of the final file when consolidation fails after writing', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext()
    const failure = new Error('Agent stopped')
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, []))
      .mockImplementationOnce(async ({ prompt }) => {
        writeRefinementForPrompt(prompt, '# Incomplete refinement')
        throw failure
      })

    await expect(new RefinementHandler().handle(Phase.REFINEMENT, context as never)).rejects.toBe(failure)

    expect(context.fsm.loadRefinement()).toContain('## Business answers')
  })

  it('keeps agent-selected companion documents and multiple prototypes in the published package', async () => {
    vi.mocked(input).mockResolvedValue('')
    const context = createContext()
    const prototypes = ['catalog-layout', 'catalog-empty-state']
    context.invokeAgent.mockImplementationOnce(async ({ prompt }) => writeQuestionsForPrompt(prompt, []))
      .mockImplementationOnce(async ({ prompt }) => {
        const packageDir = pbbOutputDirectoryForPrompt(prompt)
        const index = ['- [Context](context.md)', '- [Flow](flows/FL01.md)', ...prototypes.map(slug => `- [${slug}](ui-prototype/${slug}/README.md)`)]
        writeRefinementForPrompt(prompt, refinementForPrompt(prompt).replace('## 2. Problems', `**Index**\n${index.join('\n')}\n\n## 2. Problems`))
        writeFileSync(join(packageDir, 'context.md'), '# Context\n[Back to PBB](PBB.md)', 'utf8')
        mkdirSync(join(packageDir, 'flows'))
        writeFileSync(join(packageDir, 'flows', 'FL01.md'), '# Flow FL01\n[Back to PBB](../PBB.md)', 'utf8')
        for (const slug of prototypes) {
          const prototypeDir = join(packageDir, 'ui-prototype', slug)
          mkdirSync(prototypeDir, { recursive: true })
          writeFileSync(join(prototypeDir, 'README.md'), '[Prototype](index.html) · [Back to PBB](../../PBB.md)', 'utf8')
          writeFileSync(join(prototypeDir, 'index.html'), `<h1>${slug}</h1>`, 'utf8')
        }
        return undefined
      })

    await new RefinementHandler().handle(Phase.REFINEMENT, context as never)

    const pbbPath = context.fsm.loadBootstrapConfig().pbbPath!
    const packageDir = dirname(join(context.workingDir, ...pbbPath.split('/')))
    expect(context.fsm.getRefinementPath()).toBe(join(packageDir, 'PBB.md'))
    expect(readFileSync(join(packageDir, 'context.md'), 'utf8')).toContain('# Context')
    expect(readFileSync(join(packageDir, 'flows', 'FL01.md'), 'utf8')).toContain('# Flow FL01')
    for (const slug of prototypes) {
      const path = join(packageDir, 'ui-prototype', slug)
      expect(context.fsm.loadRefinement()).toContain(`ui-prototype/${slug}/README.md`)
      expect(readFileSync(join(path, 'README.md'), 'utf8')).toContain('[Back to PBB](../../PBB.md)')
      expect(readFileSync(join(path, 'index.html'), 'utf8')).toBe(`<h1>${slug}</h1>`)
    }
  })

})
