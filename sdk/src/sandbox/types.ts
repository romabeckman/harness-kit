export type SupportedCli = 'claude-cli' | 'codex-cli' | 'copilot-cli' | 'antigravity-cli'

export type SandboxPhase = string

export type SandboxSource =
  | { readonly kind: 'current-tree'; readonly root: string }
  | { readonly kind: 'git-ref'; readonly root: string; readonly ref: string }

export interface WorkspaceExclusionSummary {
  readonly files: number
  readonly directories: number
}

export interface WorkspaceDescriptor {
  readonly runId: string
  readonly projectId: string
  readonly hostStage: string
  readonly containerRoot: string
  readonly sourceDigest: string
  /** Resolved local commit OID for an explicit Git source, when present. */
  readonly sourceRevision?: string
  readonly exclusions: WorkspaceExclusionSummary
}

export type DockerState =
  | 'missing-cli'
  | 'daemon-unavailable'
  | 'permission-error'
  | 'ready'

export type DockerPreflightResult =
  | { readonly state: 'ready' }
  | { readonly state: Exclude<DockerState, 'ready'>; readonly guidance?: string; readonly message?: string }

export interface SandboxAuthGrant {
  readonly runner: SupportedCli
  /** Explicit runner-specific environment only. Never populated from process.env implicitly. */
  readonly env: Readonly<Record<string, string>>
  readonly expiresAt?: string
}

export interface SandboxNetworkDestination {
  readonly host: string
  readonly port?: number
  readonly protocol?: 'tcp' | 'udp'
}

export interface SandboxNetworkDecision {
  readonly allowed: boolean
  readonly phase: SandboxPhase
  readonly destination: string
  readonly reason?: string
}

export interface IPhaseNetworkPolicy {
  resolve(phase: SandboxPhase): readonly SandboxNetworkDestination[]
  authorize(phase: SandboxPhase, destination: SandboxNetworkDestination): SandboxNetworkDecision
  recordBlock?(phase: SandboxPhase, destination: SandboxNetworkDestination): void
  recordProxyFailure?(phase: SandboxPhase, reason: SandboxProxyFailureReason): void
  bindRunId?(runId?: string): void
}

export type SandboxProxyFailureReason = 'start-failed' | 'exited' | 'audit-failed'

export interface ISandboxAuthBroker {
  prepare(runner: SupportedCli): Promise<SandboxAuthGrant>
  revoke?(grant: SandboxAuthGrant): Promise<void>
}

export interface SandboxHandle {
  readonly id: string
  readonly projectId: string
  readonly containerRoot: string
  readonly networkName: string
  readonly image: string
}
