import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FileStateManager } from '../../../../infrastructure/file-state/FileStateManager'
import { Phase } from '../../types'
import { BootstrapHandler } from '../../phases/BootstrapHandler'
import { PlanningHandler } from '../../phases/PlanningHandler'
import { ScopeReviewHandler } from '../../phases/ScopeReviewHandler'
import { DevelopmentPromptService } from '../DevelopmentPromptService'
import { PlanningPromptService } from '../PlanningPromptService'
import { getPlanningSource } from '../../utils/PhaseFileUtils'

const directories: string[] = []
afterEach(() => {
  vi.restoreAllMocks()
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function setupMultiDocPbb() {
  const workingDir = mkdtempSync(join(tmpdir(), 'multi-doc-pbb-'))
  directories.push(workingDir)
  const productDir = join(workingDir, 'docs', 'product')
  const projectDir = join(workingDir, 'app')
  mkdirSync(projectDir, { recursive: true })

  const fsm = new FileStateManager({ productDir, workingDir })
  fsm.ensureProductFiles({ projectPaths: [projectDir], scope: 'Initial scope' } as never)
  const pbbPackage = fsm.reservePbbPackage()
  writeFileSync(join(pbbPackage.directory, 'context.md'), '# Context\nCOMPANION_CONTEXT_BODY_DO_NOT_INLINE', 'utf8')
  mkdirSync(join(pbbPackage.directory, 'flows'))
  writeFileSync(join(pbbPackage.directory, 'flows', 'FL01.md'), '# Flow\nCOMPANION_FLOW_BODY_DO_NOT_INLINE', 'utf8')
  fsm.saveRefinement('# PBB Entry\n\n## 1. Product\nPBB-Contract: 2\n', {
    scope: 'Initial scope',
    config: { projectPaths: [projectDir] } as never,
    pbbPackage,
  })

  const entry = fsm.getRefinementPath()
  const packageDir = dirname(entry)
  const companions = [join(packageDir, 'context.md'), join(packageDir, 'flows', 'FL01.md')]
  return { workingDir, productDir, projectDir, fsm, entry, companions }
}

/** The prompt must carry or indicate the PBB entry only; companion paths and bodies stay out. */
function expectEntryOnly(prompt: string, entry: string, companions: string[]) {
  expect(prompt.includes(entry) || prompt.includes('# PBB Entry')).toBe(true)
  for (const companion of companions) expect(prompt).not.toContain(companion)
  expect(prompt).not.toContain('COMPANION_CONTEXT_BODY_DO_NOT_INLINE')
  expect(prompt).not.toContain('COMPANION_FLOW_BODY_DO_NOT_INLINE')
}

describe('PBB entry point in prompts', () => {
  it('passes only the PBB entry to BootstrapHandler prompts', async () => {
    const { workingDir, productDir, projectDir, fsm, entry, companions } = setupMultiDocPbb()
    const prompts: string[] = []
    const context = {
      workingDir,
      config: { projectPaths: [projectDir], productDir, scope: 'Initial scope' },
      fsm,
      invokeAgent: vi.fn().mockImplementation(async ({ phaseKey, prompt }) => {
        prompts.push(`${phaseKey}::${prompt}`)
        if (phaseKey === 'bootstrap') {
          writeFileSync(
            join(productDir, 'BACKLOG.md'),
            '| ID | Title | Objectives | Domain | Agent | Priority | Dependencies | Reworks | Score (TL) | Score (Adv) | Status |\n|---|---|---|---|---|---|---|---|---|---|---|\n| F001 | Feature | Obj | core | backend | HIGH | None | 0 | - | - | NOT_STARTED |\n',
            'utf8',
          )
        }
        return { success: true }
      }),
    }

    await new BootstrapHandler().handle(Phase.BOOTSTRAP, context as never)

    expect(prompts).toHaveLength(2)
    for (const prompt of prompts) expectEntryOnly(prompt, entry, companions)
  })

  it('passes only the PBB entry to PlanningPromptService and PlanningHandler', async () => {
    const { workingDir, productDir, projectDir, fsm, entry, companions } = setupMultiDocPbb()
    const feature = {
      id: 'F001',
      title: 'Feature',
      objectives: 'Obj',
      domain: 'core',
      agent: 'backend',
      priority: 'HIGH',
      dependencies: [],
      reworks: 0,
      status: 'NOT_STARTED',
    } as never

    const planningContext = { workingDir, config: { projectPaths: [projectDir], productDir }, fsm } as never
    const planningPrompt = new PlanningPromptService().buildPlanningPrompt(
      {
        featureId: 'F001',
        featureTitle: 'Feature',
        domain: 'core',
        workingDir: join(workingDir, 'docs', 'specs', 'core'),
        projectPaths: [projectDir],
        scope: fsm.loadRefinement(),
        steeringRules: { user: [] },
      } as never,
      feature,
      planningContext,
      getPlanningSource(planningContext),
    )

    expectEntryOnly(planningPrompt, entry, companions)

    const invokeAgent = vi.fn().mockResolvedValue({ success: true })
    await (new PlanningHandler() as any).recoverTasksViaAgent(feature, {
      workingDir,
      config: { projectPaths: [projectDir], productDir },
      fsm,
      invokeAgent,
    })
    const recoverPrompt = invokeAgent.mock.calls[0][0].prompt as string
    expect(recoverPrompt).toContain(entry)
    for (const companion of companions) expect(recoverPrompt).not.toContain(companion)
  })

  it('passes only the PBB entry to the ScopeReviewHandler prompt', async () => {
    const { workingDir, productDir, projectDir, fsm, entry, companions } = setupMultiDocPbb()
    writeFileSync(
      join(productDir, 'BACKLOG.md'),
      '| ID | Title | Objectives | Domain | Agent | Priority | Dependencies | Reworks | Score (TL) | Score (Adv) | Status |\n|---|---|---|---|---|---|---|---|---|---|---|\n| F001 | Feature | Obj | core | backend | HIGH | None | 0 | 90 | 90 | COMPLETED |\n',
      'utf8',
    )

    let capturedPrompt = ''
    const context = {
      workingDir,
      config: { projectPaths: [projectDir], productDir, scope: 'Initial scope' },
      fsm,
      invokeAgent: vi.fn().mockImplementation(async ({ prompt }) => {
        capturedPrompt = prompt
        const outputPath = prompt.match(/Write the operational result directly to ([^\r\n]+) as JSON\./)![1].trim()
        writeFileSync(outputPath, JSON.stringify({ status: 'COMPLETE', pendingGapIds: [], features: [] }), 'utf8')
        return { success: true }
      }),
    }

    await new ScopeReviewHandler().handle(Phase.SCOPE_REVIEW, context as never)

    expect(capturedPrompt).toContain(entry)
    for (const companion of companions) expect(capturedPrompt).not.toContain(companion)
    expect(capturedPrompt).not.toContain('COMPANION_CONTEXT_BODY_DO_NOT_INLINE')
    expect(capturedPrompt).not.toContain('COMPANION_FLOW_BODY_DO_NOT_INLINE')
  })

  it('passes only the PBB entry to DevelopmentPromptService prompts', () => {
    const { workingDir, productDir, projectDir, fsm, entry, companions } = setupMultiDocPbb()
    const service = new DevelopmentPromptService()
    const payload = {
      featureId: 'F001',
      featureTitle: 'Feature',
      domain: 'core',
      reworks: 0,
      projectPaths: [projectDir],
      steeringRules: { user: [] },
      tasks: [{ taskId: 'T01', project: projectDir, description: 'Do thing', status: 'NOT_STARTED' }],
    } as never
    const context = {
      workingDir,
      config: { projectPaths: [projectDir], productDir },
      fsm,
    } as never

    for (const prompt of [
      service.buildDevelopmentPrompt(payload, context),
      service.buildStandaloneReworkPrompt(payload, context),
      service.buildContinuationReworkPrompt(payload, context),
    ]) {
      expect(prompt).toContain(entry)
      for (const companion of companions) expect(prompt).not.toContain(companion)
      expect(prompt).not.toContain('COMPANION_CONTEXT_BODY_DO_NOT_INLINE')
      expect(prompt).not.toContain('COMPANION_FLOW_BODY_DO_NOT_INLINE')
    }
  })
})
