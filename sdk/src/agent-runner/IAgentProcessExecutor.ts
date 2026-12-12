import type { AgentInvocation } from './types'

export interface AgentProcessContext {
  readonly cwd: string
  readonly env: Readonly<Record<string, string | undefined>>
  /** Explicit runner-scoped grant, kept separate from the filtered process environment. */
  readonly runnerAuthEnv?: Readonly<Record<string, string | undefined>>
  readonly timeoutMs: number
  readonly phase?: string
  readonly signal?: AbortSignal
  readonly stdin?: string
  readonly onStdoutLine?: (line: string) => void
}

export interface AgentProcessOutput {
  readonly exitCode: number | null
  readonly stdout: string
  readonly stderr: string
}

/** Executes a CLI command behind the host or sandbox process boundary. */
export interface IAgentProcessExecutor {
  /** May translate host paths before the CLI adapter constructs its arguments. */
  prepareInvocation?(invocation: AgentInvocation): AgentInvocation
  /** Returns only credentials already approved for the selected runner and sandbox. */
  runnerAuthenticationEnvironment?(invocation: AgentInvocation): Readonly<Record<string, string | undefined>>
  execute(command: string, args: readonly string[], context: AgentProcessContext): Promise<AgentProcessOutput>
}
