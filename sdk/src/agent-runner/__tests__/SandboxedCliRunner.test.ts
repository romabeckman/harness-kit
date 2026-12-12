import { describe, expect, it, vi } from 'vitest'
import type { IAgentProcessExecutor } from '../IAgentProcessExecutor'
import type { AgentInvocation } from '../types'
import { AgentRunnerFactory } from '../AgentRunnerFactory'

const hostSpawn = vi.hoisted(() => vi.fn())
vi.mock('cross-spawn', () => ({ default: hostSpawn }))

const supportedRunners = [
  ['claude-cli', 'claude'],
  ['codex-cli', 'codex'],
  ['copilot-cli', 'copilot'],
  ['antigravity-cli', 'agy'],
] as const

describe('sandboxed CLI runners', () => {
  it.each(supportedRunners)('F05/I02: executes %s through the injected container process port', async (runnerType, binary) => {
    hostSpawn.mockReset()
    const execute = vi.fn(async (_command: string, _args: readonly string[], context: any) => {
      context.onStdoutLine?.('{"type":"result","exitCode":0}')
      const stdout = runnerType === 'antigravity-cli'
        ? JSON.stringify({ conversation_id: 'session-sandbox', response: 'sandbox response', status: 'SUCCESS' })
        : '{"type":"result","result":"sandbox response","session_id":"session-sandbox","exitCode":0}\n'
      return { exitCode: 0, stdout, stderr: '' }
    })
    const executor: IAgentProcessExecutor = {
      prepareInvocation(invocation: AgentInvocation): AgentInvocation {
        return {
          ...invocation,
          workspacePath: '/workspace',
          additionalDirs: ['/workspace/docs'],
          env: { RUNNER_GRANT: 'explicit' },
        }
      },
      execute,
    }
    const runner = AgentRunnerFactory.create({ type: runnerType, model: 'test-model', processExecutor: executor })

    const output = await runner.run({
      agent: 'test-agent',
      mode: 'autonomous',
      skill: 'sandbox-skill',
      prompt: 'sandbox prompt',
      model: 'test-model',
      workspacePath: 'C:\\project\\stage',
      additionalDirs: ['C:\\project\\stage\\docs'],
      session: { id: 'session-before' },
      timeoutMs: 9876,
      phaseKey: 'development',
    })

    expect(hostSpawn).not.toHaveBeenCalled()
    expect(execute).toHaveBeenCalledOnce()
    const [command, args, context] = execute.mock.calls[0]
    expect(command).toBe(binary)
    expect(context).toMatchObject({ cwd: '/workspace', env: { RUNNER_GRANT: 'explicit' }, timeoutMs: 9876, phase: 'development' })
    expect(context.stdin).toBe(runner.writePromptToStdin ? 'sandbox prompt' : undefined)
    expect(args.join(' ')).not.toContain('C:\\project')
    expect(args.join(' ')).toContain('/workspace/docs')
    expect(output.success).toBe(true)
    expect(output.session?.id).toBe('session-sandbox')
  })
})
