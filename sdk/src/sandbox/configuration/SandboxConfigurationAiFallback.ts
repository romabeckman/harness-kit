import { randomUUID } from 'node:crypto'
import { AgentRunnerFactory } from '../../agent-runner/AgentRunnerFactory'
import type { IAgentRunner } from '../../agent-runner/IAgentRunner'
import type { AgentOutput } from '../../agent-runner/types'
import type { DockerPreflight, ReadySandbox } from '../DockerPreflight'
import type { SandboxRunContext } from '../SandboxRunCoordinator'
import type { SandboxSource, SupportedCli } from '../types'
import type { IConfigurationProposalPort, ConfigurationProposalRequest } from './ConfigurationProposalPort'

export interface ConfigurationProposalRuntime {
  readonly preflight: Pick<DockerPreflight, 'execute'>
  readonly coordinator: {
    create(options: {
      runner: string
      image: string
      source: SandboxSource
      prepared: ReadySandbox
      runId: string
      projectId: string
      interactive: false
    }): Promise<SandboxRunContext>
    dispose(context: SandboxRunContext): Promise<void>
  }
  readonly image: string
  readonly prepareImage?: (runner: SupportedCli, signal?: AbortSignal) => Promise<string>
  readonly model?: string
  readonly timeoutMs?: number
  readonly createRunner?: (runner: SupportedCli, processExecutor: SandboxRunContext['processExecutor'], model?: string) => IAgentRunner
}

/** Runs configuration proposals only through an F001-prepared sandbox context. */
export class SandboxConfigurationAiFallback implements IConfigurationProposalPort {
  constructor(private readonly runtime: ConfigurationProposalRuntime) { }

  async propose(request: ConfigurationProposalRequest, runner: SupportedCli, signal?: AbortSignal): Promise<unknown> {
    if (signal?.aborted) throw new Error('Configuration proposal cancelled.')
    if (!this.runtime.model) throw new Error('Configuration proposal has no configured model.')
    const image = this.runtime.prepareImage ? await this.runtime.prepareImage(runner, signal) : this.runtime.image
    const prepared = await this.runtime.preflight.execute({ runner, image, interactive: false })
    let context: SandboxRunContext | undefined
    try {
      context = await this.runtime.coordinator.create({
        runner,
        image,
        source: request.source,
        prepared,
        runId: randomUUID(),
        projectId: randomUUID().replace(/-/g, '').slice(0, 32),
        interactive: false,
      })
      const createRunner = this.runtime.createRunner ?? ((type, processExecutor, model) => AgentRunnerFactory.create({ type, processExecutor, model }))
      const agent = createRunner(runner, context.processExecutor, this.runtime.model)
      const output: AgentOutput = await agent.run({
        agent: 'sandbox-configuration-assistant',
        mode: 'autonomous',
        skill: 'sandbox-configuration',
        phaseKey: 'configuration',
        prompt: buildPrompt(request),
        workspacePath: context.workspace.hostStage,
        model: this.runtime.model,
        timeoutMs: this.runtime.timeoutMs ?? 60_000,
      }, { signal })
      return parseProposalOutput(output)
    } finally {
      if (context) await this.runtime.coordinator.dispose(context)
    }
  }
}

function buildPrompt(request: ConfigurationProposalRequest): string {
  return [
    'Propose only missing, non-secret sandbox project configuration fields.',
    'Return one JSON object with optional keys runtimes, tools, and skills only.',
    'Never include credentials, tokens, network allowlists, image privileges, or commands to execute.',
    'The proposal cannot change the selected runner, project boundary, or network policy.',
    `Missing fields: ${JSON.stringify(request.missingFields)}`,
    ...(request.failureCode ? [`Image preparation failure code: ${request.failureCode}`] : []),
    `Sanitized manifest summary: ${JSON.stringify(request.manifestSummary)}`,
  ].join('\n')
}

function parseProposalOutput(output: AgentOutput): unknown {
  const text = output.stdout ?? output.raw
  if (typeof text !== 'string' || text.length === 0 || text.length > 65_536) return undefined
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) return undefined
  try { return JSON.parse(text.slice(start, end + 1)) as unknown } catch { return undefined }
}
