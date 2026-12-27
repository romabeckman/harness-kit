import { RefinementDraftService } from '../services/RefinementDraftService'
import { RefinementQuestionService } from '../services/RefinementQuestionService'
import { Phase } from '../types'
import { AbstractPhaseHandler, type Reviewontext } from './AbstractPhaseHandler'

const PBB_SCOPE_PATTERN = /^## 1\. Product[ \t]*\r?$[\s\S]*?^PBB-Contract: [0-9]+\r?$[\s\S]*?^## 6\. Product Backlog[ \t]*\r?$[\s\S]*?^## 7\. Traceability[ \t]*\r?$/m

export type { RefinementQuestion } from '../services/RefinementQuestionService'

export class RefinementHandler extends AbstractPhaseHandler {
  private readonly questions = new RefinementQuestionService()
  private readonly drafts = new RefinementDraftService()

  async handle(phase: Phase, context: Reviewontext): Promise<Phase | null> {
    if (phase !== Phase.REFINEMENT) {
      return super.handle(phase, context)
    }

    if (!context.config.enableRefinement) {
      return Phase.BOOTSTRAP
    }

    if (context.fsm.existRefinement()) {
      return Phase.BOOTSTRAP
    }

    const hasScopeDocument = context.fsm.existScope()
    const scope = hasScopeDocument ? context.fsm.loadScope() : context.config.scope

    if (hasScopeDocument && PBB_SCOPE_PATTERN.test(scope)) {
      return Phase.BOOTSTRAP
    }

    const evidence = await this.questions.collectEvidence(context, scope)
    if (!context.fsm.existRefinement()) {
      context.fsm.saveRefinementEvidence(evidence)
      await this.drafts.publishRefinementDraft(context, scope, evidence)
    }

    return Phase.BOOTSTRAP
  }
}
