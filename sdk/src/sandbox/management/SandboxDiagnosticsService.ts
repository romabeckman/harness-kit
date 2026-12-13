import type { SupportedCli } from '../types'
import type { IDockerResourceInventory, IAuthHealthDiagnostics, INetworkBlockDiagnostics } from './ports'
import type { SandboxResourceSummary } from './types'
import { SandboxLogRedactor, type SanitizedSandboxLogs } from './SandboxLogRedactor'

export interface SafeDiagnostic {
  readonly category: 'docker' | 'authentication' | 'network' | 'manifest'
  readonly status: string
  readonly guidance: string
  readonly phase?: string
  readonly destination?: string
}

export class SandboxDiagnosticsService {
  constructor(
    private readonly dockerHealth: { diagnose(): Promise<import('../types').DockerPreflightResult> },
    private readonly authHealth: IAuthHealthDiagnostics,
    private readonly networkEvents: INetworkBlockDiagnostics,
    private readonly resources: IDockerResourceInventory,
  ) { }

  async diagnose(projectRoot: string, summary: SandboxResourceSummary, runner?: SupportedCli, signal?: AbortSignal): Promise<SafeDiagnostic[]> {
    const diagnostics: SafeDiagnostic[] = []
    const docker = await this.dockerHealth.diagnose()
    if (docker.state === 'ready') diagnostics.push({ category: 'docker', status: 'ready', guidance: 'Docker is available.' })
    else diagnostics.push({ category: 'docker', status: docker.state, guidance: safeDockerGuidance(docker.state) })
    if (runner) {
      const auth = await this.authHealth.inspect(runner)
      diagnostics.push({
        category: 'authentication',
        status: auth,
        guidance: auth === 'available' ? 'A runner-scoped authentication source is available.' : 'Complete isolated login or provide a temporary runner-scoped credential, then retry.',
      })
    }
    if (summary.manifestHealth !== 'valid') diagnostics.push({ category: 'manifest', status: summary.manifestHealth, guidance: 'Inspect recovery state before rebuilding or cleaning this run.' })
    const blocks = await this.networkEvents.list(projectRoot, summary.runId, signal)
    const proxyFailures = await this.networkEvents.listProxyFailures?.(projectRoot, summary.runId, signal) ?? []
    for (const block of blocks) diagnostics.push({
      category: 'network', status: 'blocked', phase: safeText(block.phase, 64), destination: safeText(block.destination, 256),
      guidance: 'Review the phase-specific network allowlist. Management does not broaden network access.',
    })
    for (const failure of proxyFailures) diagnostics.push({
      category: 'network', status: `proxy-${failure.reason}`, phase: safeText(failure.phase, 64),
      guidance: 'Inspect sandbox proxy availability and retry the run.',
    })
    if (blocks.length === 0 && proxyFailures.length === 0) diagnostics.push({ category: 'network', status: 'no-recorded-blocks', guidance: 'No persisted blocked-destination events were found; this does not change network policy.' })
    return diagnostics
  }

  async logs(summary: SandboxResourceSummary, signal?: AbortSignal): Promise<SanitizedSandboxLogs> {
    if (!summary.containerId) throw new Error('This sandbox run has no container to inspect.')
    const raw = await this.resources.logs(summary.containerId, 100, signal)
    return SandboxLogRedactor.redact(raw, 100)
  }
}

export class EnvironmentAuthHealthDiagnostics implements IAuthHealthDiagnostics {
  constructor(private readonly environment: Readonly<Record<string, string | undefined>> = process.env) { }

  async inspect(runner?: SupportedCli): Promise<'available' | 'needs-interaction' | 'unavailable'> {
    if (!runner) return 'needs-interaction'
    const { SANDBOX_AUTH_ENVIRONMENT_KEYS } = await import('../SandboxAuthBroker.js')
    const available = SANDBOX_AUTH_ENVIRONMENT_KEYS[runner].some(key => typeof this.environment[key] === 'string' && this.environment[key]!.length > 0)
    return available ? 'available' : 'needs-interaction'
  }
}

function safeDockerGuidance(state: string): string {
  switch (state) {
    case 'missing-cli': return 'Install Docker Desktop or the Docker CLI, then run diagnose again.'
    case 'permission-error': return 'Check Docker Desktop access or the current user’s Docker group permissions, then retry.'
    default: return 'Start or reconnect the Docker daemon, then run diagnose again.'
  }
}

function safeText(value: string, maxLength: number): string {
  return value.replace(/[\r\n\0]/g, '').slice(0, maxLength)
}
