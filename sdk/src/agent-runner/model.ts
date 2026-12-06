import { AgentRunnerError, AgentRunnerErrorCode } from './AgentRunnerError'
import type { AgentInvocation } from './types'

export function requireModel(invocation: AgentInvocation, ...candidates: (string | undefined)[]): string {
  const model = candidates.find(value => typeof value === 'string' && value.trim().length > 0)
  if (model) return model.trim()
  throw new AgentRunnerError({
    code: AgentRunnerErrorCode.MISSING_MODEL,
    skill: invocation.skill ?? '',
    phase: 'dispatch',
    message: 'A model is required. Set --model or configure a model for this phase in settings.json.',
  })
}
