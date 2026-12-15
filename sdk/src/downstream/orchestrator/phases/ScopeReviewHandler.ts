import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import type { AgentSession } from '../../../infrastructure/agent-runner/types'
import { DebugContext } from '../../../shared/DebugContext'
import type { BootstrapConfig } from '../../../infrastructure/file-state/types'
import { Phase } from '../types'
import { getProductDir } from '../utils/PhaseFileUtils'
import { loadPrompt } from '../utils/PromptTemplate'
import { buildScopeReviewBacklog, lastScopeReviewBatch, readScopeReviewResult, validateScopeReviewMemory } from '../services/ScopeReviewBatch'
import { AbstractPhaseHandler, type Reviewontext } from './AbstractPhaseHandler'

export class ScopeReviewHandler extends AbstractPhaseHandler {
  private readonly sessions = new WeakMap<Reviewontext, AgentSession>()

  async handle(phase: Phase, context: Reviewontext): Promise<Phase | null> {
    if (phase !== Phase.SCOPE_REVIEW) return super.handle(phase, context)

    const { fsm } = context
    const config = fsm.loadBootstrapConfig()
    const limit = context.config.scopeReviewReworks ??
      config.scopeReview?.limit ?? context.config.reworks ?? config.completionCriteria.maxReworks ?? 2
    if (!Number.isSafeInteger(limit) || limit < 0) throw new Error('Invalid scope review rework limit')

    const backlog = fsm.readBacklogMarkdown()
    const published = lastScopeReviewBatch(backlog)
    const used = published?.count ?? 0
    const applied = config.scopeReview?.appliedReworks ?? 0
    config.scopeReview = { ...config.scopeReview, appliedReworks: applied, limit }
    if (published && published.count > applied) {
      return this.resumePlanning(context, config, published.count, published.firstId)
    }

    const productDir = getProductDir(context)
    const memoryPath = join(productDir, 'SCOPE_REVIEW.md')
    const incompleteAtLimit = config.scopeReview.incompleteAtLimit
    if (incompleteAtLimit !== undefined && limit <= incompleteAtLimit) {
      console.warn('Scope incomplete. See ' + memoryPath + ' and resume with a higher --scope-review-reworks limit.')
      return Phase.HALTED
    }
    fsm.saveBootstrapConfig(config)

    const incremental = existsSync(memoryPath)
    const previousMemory = incremental ? readFileSync(memoryPath, 'utf-8') : undefined
    const outputPath = join(productDir, '.BACKLOG-' + randomUUID() + '.json')
    const canPropose = used < limit
    try {
      const result = await context.invokeAgent({
        agent: incremental ? 'harness-kit:harness-tech-lead' : 'harness-kit:software-architect',
        mode: 'autonomous',
        phaseKey: 'scope_review',
        workspacePath: context.workingDir,
        session: this.sessions.get(context),
        prompt: loadPrompt('scope-review/coverage', {
          projectPaths: JSON.stringify(context.config.projectPaths),
          productDir,
          refinementPath: fsm.existRefinement()
            ? (fsm.getRefinementPaths?.() ?? [fsm.getRefinementPath?.() ?? join(productDir, 'REFINEMENT.md')]).join(', ')
            : 'None',
          specsDir: join(context.workingDir, 'docs', 'specs'),
          steering: JSON.stringify(config.steeringRules?.user ?? []),
          memoryPath,
          incremental,
          outputPath,
          used,
          limit,
          canPropose,
        }),
      })
      if (result.success === false) throw new Error('Scope review agent failed')
      if (fsm.readBacklogMarkdown() !== backlog) throw new Error('BACKLOG.md changed during scope review')
      const review = readScopeReviewResult(readFileSync(outputPath, 'utf-8'), canPropose)
      const memory = existsSync(memoryPath) ? readFileSync(memoryPath, 'utf-8') : undefined
      if (memory === undefined ? incremental || review.status === 'INCOMPLETE' : !memory.trim() || Array.from(memory).length > 20_000) {
        throw new Error('Invalid scope review memory')
      }
      validateScopeReviewMemory(memory, review.pendingGapIds)
      if (result.session) this.sessions.set(context, result.session)

      if (review.features.length) {
        const updated = buildScopeReviewBacklog(backlog, review.features, used + 1)
        const batch = lastScopeReviewBatch(updated)!
        fsm.publishScopeReviewBacklog(backlog, updated)
        return this.resumePlanning(context, config, batch.count, batch.firstId)
      }

      const evidence = memory === undefined ? '' : ' Evidence: ' + memoryPath
      const message = 'Scope review ' + review.status + ' (' + used + '/' + limit + ' reworks).' + evidence
      fsm.appendDecision({ featureId: null, decision: message })
      console.log(message)
      if (review.status === 'COMPLETE') {
        delete config.scopeReview.incompleteAtLimit
        config.currentPhase = Phase.DEPLOY
        fsm.saveBootstrapConfig(config)
        return Phase.DEPLOY
      }
      if (!canPropose) {
        config.scopeReview.incompleteAtLimit = limit
        fsm.saveBootstrapConfig(config)
      }
      return Phase.HALTED
    } finally {
      if (previousMemory !== undefined && !existsSync(memoryPath)) {
        try {
          writeFileSync(memoryPath, previousMemory, { flag: 'wx' })
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        }
      }
      if (!DebugContext.enabled) rmSync(outputPath, { force: true })
    }
  }

  private resumePlanning(context: Reviewontext, config: BootstrapConfig, count: number, firstId: string): Phase {
    const review = config.scopeReview!
    const decision = 'Scope review batch ' + count + ': ' + firstId + ' -> PLANNING'
    if (!context.fsm.loadRecentDecisions(Number.MAX_SAFE_INTEGER).some(row => row.includes('| ' + decision + ' |'))) {
      context.fsm.appendDecision({ featureId: firstId, decision })
    }
    review.appliedReworks = count
    delete review.incompleteAtLimit
    config.activeFeatureId = firstId
    config.currentPhase = Phase.PLANNING
    context.fsm.saveBootstrapConfig(config)
    console.log('Scope review published rework ' + count + '/' + review.limit + '.')
    return Phase.PLANNING
  }
}
