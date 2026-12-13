import { existsSync, readFileSync, rmSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import type { AgentSession } from '../../agent-runner/types'
import type { BootstrapConfig } from '../../file-state/types'
import { Phase } from '../types'
import { getProductDir } from '../utils/PhaseFileUtils'
import { buildScopeReviewBacklog, lastScopeReviewBatch, readScopeReviewResult } from '../services/ScopeReviewBatch'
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
    const outputPath = join(productDir, '.BACKLOG-' + randomUUID() + '.json')
    const canPropose = used < limit
    try {
      const result = await context.invokeAgent({
        agent: incremental ? 'harness-kit:harness-tech-lead' : 'harness-kit:software-architect',
        mode: 'autonomous',
        phaseKey: 'scope_review',
        workspacePath: context.workingDir,
        session: this.sessions.get(context),
        prompt: [
          incremental
            ? 'Reassess the entire product against approved scope. Reconcile the previous coverage matrix and inspect outcomes from each prior correction.'
            : 'Establish the initial coverage matrix for the entire product against approved scope.',
          'Project roots: ' + context.config.projectPaths.join(', '),
          'Read SCOPE.md, REFINEMENT.md, QUESTIONS.json, BACKLOG.md, DECISIONS.md and available project memory under ' + productDir + '.',
          'Current operator steering: ' + JSON.stringify(config.steeringRules?.user ?? []),
          'Later explicit human decisions prevail. REFINEMENT.md takes precedence over SCOPE.md. Recover clear compatible omissions from SCOPE.md. Respect exclusions, deferrals and changes. Generated features do not authorize expansion.',
          'Make an independent determination of product coverage. Evaluate every approved observable behavior against delivery evidence, including when Review returned PASS, reported no findings, or was skipped. A COMPLETED row is not evidence of delivery. Inspect the relevant code and tests when coverage is missing, partial, contradictory or uncertain.',
          'Use BACKLOG.md feature domains to locate the latest TL.json, QA.json and acceptance scenarios under docs/specs/<domain>. Use reported unmet acceptance criteria and corroborated legacy findings as leads even if the feature passed Review. Recheck against current code and the shipped runtime path before recording a gap. Passing isolated tests with injected configuration do not demonstrate that the shipped configuration works.',
          'If a proven gap from Review persists after feature reworks, link the original criterion and report in the coverage matrix. Propose a scope correction only if the gap still affects the approved product and the existing rules on evidence, recurrence and deduplication permit it.',
          'Propose an eligible correction for the SDK to add to the backlog and return to planning even if no reviewer reported the gap and the related feature passed Review. Apply the same evidence requirements and scope rework limit to independently discovered gaps.',
          'Record ambiguity for later human review. Ambiguity alone never blocks delivery or authorizes more work.',
          'Use the official backlog to identify published batches. Treat earlier unaccepted proposals as historical evidence of a review attempt.',
          'Only propose corrections to proven omissions. Preserve each gap identity across rounds. Reject improvements and duplicate or equivalent corrections. For recurrence, document concrete evidence, root cause and a materially different strategy before proposing another correction.',
          'Update ' + memoryPath + ' with the summary, coverage matrix, gaps, evidence, corrections, rejections and round history. Keep each document within 20,000 characters. Preserve pending findings and recurrences fully. Compact resolved and rejected entries with IDs, reasons and references. Archive older details alongside the review memory if needed.',
          'Scope reworks used: ' + used + ' of ' + limit + '.',
          canPropose ? 'Propose at most one batch of eligible features.' : 'Diagnostic round only. Keep features empty.',
          'Write the operational result directly to ' + outputPath + ' as JSON with status and features. COMPLETE requires no proven pending gaps and an empty features array. INCOMPLETE uses an empty array if no eligible progress is possible or the limit is exhausted.',
          'Each feature requires title, objectives (one line, 1?1000 characters), unique domain, agent (backend, frontend, qa or devops), priority (LOW, MEDIUM, HIGH or CRITICAL), dependencies (array of domains). Use @domain for contextual references. Only dependencies define execution order.',
          'Write only the review memory, its archives and the given JSON result. Keep BACKLOG.md and other project files read-only. Do not ask the operator for a decision.',
        ].join('\n'),
      })
      if (result.success === false) throw new Error('Scope review agent failed')
      if (fsm.readBacklogMarkdown() !== backlog) throw new Error('BACKLOG.md changed during scope review')
      const review = readScopeReviewResult(readFileSync(outputPath, 'utf-8'), canPropose)
      const memory = readFileSync(memoryPath, 'utf-8')
      if (!memory.trim() || Array.from(memory).length > 20_000) throw new Error('Invalid scope review memory')
      if (result.session) this.sessions.set(context, result.session)

      if (review.features.length) {
        const updated = buildScopeReviewBacklog(backlog, review.features, used + 1)
        const batch = lastScopeReviewBatch(updated)!
        fsm.publishScopeReviewBacklog(backlog, updated)
        return this.resumePlanning(context, config, batch.count, batch.firstId)
      }

      const message = 'Scope review ' + review.status + ' (' + used + '/' + limit + ' reworks). Evidence: ' + memoryPath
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
      rmSync(outputPath, { force: true })
    }
  }

  private resumePlanning(context: Reviewontext, config: BootstrapConfig, count: number, firstId: string): Phase {
    const review = config.scopeReview!
    review.appliedReworks = count
    delete review.incompleteAtLimit
    config.activeFeatureId = firstId
    config.currentPhase = Phase.PLANNING
    context.fsm.saveBootstrapConfig(config)
    console.log('Scope review published rework ' + count + '/' + review.limit + '.')
    return Phase.PLANNING
  }
}
