import { Agent, type SDKAgent, type Run } from '@cursor/sdk'
import type { IAgentRunner } from '../IAgentRunner'
import { Runner, type AgentInvocation, type AgentOutput } from '../types'
import { AgentRunnerRegistry } from '../AgentRunnerRegistry'
import { AgentRunnerError, AgentRunnerErrorCode } from '../AgentRunnerError'
import { DEFAULT_PHASE_TIMEOUT_MS } from '../../settings/DefaultSettings'
import { runWithAgentNameFallback } from '../AgentNameFallback'
import { resolveTimeout } from '../timeout'
import { requireModel } from '../model'

export interface CursorSDKRunnerConfig {
  readonly model?: string
  readonly timeoutMs?: number
}

export class CursorSDKRunner implements IAgentRunner {
  readonly type = Runner.CURSOR_SDK
  readonly #model: string | undefined
  readonly timeoutMs: number

  constructor(config?: Partial<CursorSDKRunnerConfig>) {
    this.timeoutMs = config?.timeoutMs ?? DEFAULT_PHASE_TIMEOUT_MS
    this.#model = config?.model
  }

  async run(
    invocation: AgentInvocation,
    options?: { signal?: AbortSignal },
  ): Promise<AgentOutput> {
    return runWithAgentNameFallback(invocation, (attempt) => this.runAttempt(attempt, options), options?.signal)
  }

  private async runAttempt(
    invocation: AgentInvocation,
    options?: { signal?: AbortSignal },
  ): Promise<AgentOutput> {
    const modelName = requireModel(invocation, invocation.model, this.#model)
    const apiKey = process.env.CURSOR_API_KEY
    if (!apiKey) {
      throw new AgentRunnerError({
        code: AgentRunnerErrorCode.MISSING_API_KEY,
        skill: invocation.skill ?? '',
        phase: 'dispatch',
        message: 'CursorSDKRunner requires CURSOR_API_KEY environment variable to be set',
      })
    }

    const reasoningEffort = invocation.effort

    const params: { id: string; value: string }[] = []
    if (reasoningEffort) {
      params.push({ id: 'reasoning-effort', value: reasoningEffort })
    }

    const timeoutMs = resolveTimeout(invocation.timeoutMs, this.timeoutMs)!
    const signal = options?.signal
    if (signal?.aborted) throw new Error('aborted')

    let interrupted = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let interrupt: (error: Error) => void = () => {}
    const interruption = new Promise<never>((_, reject) => { interrupt = reject })
    const stop = (error: Error) => {
      interrupted = true
      interrupt(error)
    }
    const abort = () => stop(new Error('aborted'))
    signal?.addEventListener('abort', abort, { once: true })
    if (timeoutMs > 0) {
      timer = setTimeout(() => stop(new AgentRunnerError({
        code: AgentRunnerErrorCode.TIMEOUT,
        skill: invocation.skill ?? '',
        phase: 'dispatch',
        message: 'Cursor SDK runner timed out after ' + timeoutMs + 'ms',
      })), timeoutMs)
    }

    let agent: SDKAgent | undefined
    let run: Run | undefined
    const cancel = async (activeRun: Run) => {
      try { await activeRun.cancel() } catch { /* best effort */ }
    }
    const close = (activeAgent: SDKAgent) => {
      try { activeAgent.close() } catch { /* best effort */ }
    }

    try {
      agent = await Promise.race([Agent.create({
        apiKey,
        model: { id: modelName, params },
        local: { cwd: invocation.workspacePath ?? process.cwd() },
      }).then(created => {
        if (interrupted) close(created)
        return created
      }), interruption])

      const prompt = invocation.prompt ?? this.#buildPrompt(invocation)
      run = await Promise.race([agent.send(prompt).then(sent => {
        if (interrupted) void cancel(sent)
        return sent
      }), interruption])
      const result = await Promise.race([run.wait(), interruption])

      if (result.status === 'cancelled') throw new Error('aborted')
      if (result.status === 'error') {
        throw new AgentRunnerError({
          code: AgentRunnerErrorCode.UNKNOWN_ERROR,
          skill: invocation.skill ?? '',
          phase: 'dispatch',
          message: result.error?.message ?? 'Cursor SDK run ended with error',
        })
      }

      const raw = result.result ?? ''
      const tokens = result.usage
      return {
        success: true,
        stdout: raw,
        stderr: '',
        raw,
        usage: tokens && {
          inputTokens: tokens.inputTokens,
          outputTokens: tokens.outputTokens,
          cacheCreationTokens: tokens.cacheWriteTokens,
          cacheReadTokens: tokens.cacheReadTokens,
          ...(tokens.reasoningTokens === undefined ? {} : { reasoningTokens: tokens.reasoningTokens }),
          costUsd: 0,
          model: modelName,
          effort: reasoningEffort,
        },
      }
    } catch (err) {
      if (run) void cancel(run)
      if (err instanceof AgentRunnerError) throw err
      if (interrupted || (err instanceof Error && err.message === 'aborted')) throw new Error('aborted')
      throw new AgentRunnerError({
        code: AgentRunnerErrorCode.UNKNOWN_ERROR,
        skill: invocation.skill ?? '',
        phase: 'dispatch',
        message: 'Cursor SDK error: ' + (err instanceof Error ? err.message : String(err)),
        cause: err instanceof Error ? err : undefined,
      })
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      if (agent) close(agent)
    }
  }

  #buildPrompt(invocation: AgentInvocation): string {
    return [
      `Skill: ${invocation.skill ?? ''}`,
      `Mode: ${invocation.mode}`,
      '',
      JSON.stringify(invocation.payload, null, 2),
    ].join('\n')
  }
}

AgentRunnerRegistry.register({
  type: Runner.CURSOR_SDK,
  constructor: CursorSDKRunner,
  validateConfig: () => {
    if (!process.env.CURSOR_API_KEY) {
      throw new AgentRunnerError({
        code: AgentRunnerErrorCode.MISSING_API_KEY,
        skill: 'unknown',
        phase: 'validate',
        message: 'CursorSDKRunner requires CURSOR_API_KEY environment variable to be set',
      })
    }
  },
})
