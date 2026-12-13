import type { SandboxHandle } from '../types'
import type { SandboxRunManifest } from '../delivery/types'
import type { ManagementPlan, ManagedDockerResource, ManifestInspection, SandboxResourceSummary } from './types'
import type { DockerPreflightResult } from '../types'

export interface ISandboxRecoveryInventory {
  listAll(projectRoot?: string, signal?: AbortSignal): Promise<ManifestInspection[]>
  load(runId: string): Promise<SandboxRunManifest | null>
  saveAtomic(manifest: SandboxRunManifest): Promise<void>
  clear(runId: string): Promise<void>
}

export interface IDockerResourceInventory {
  listCandidates(projectIds?: readonly string[], signal?: AbortSignal): Promise<ManagedDockerResource[]>
  inspect(resource: ManagedDockerResource, signal?: AbortSignal): Promise<ManagedDockerResource | null>
  logs(containerId: string, tail: number, signal?: AbortSignal): Promise<string>
  removeOwned(resource: ManagedDockerResource, expectedManifestId?: string, signal?: AbortSignal): Promise<void>
}

export interface IWorkspaceStageManager {
  adopt(workspace: SandboxRunManifest['workspace']): Promise<void>
  isManaged(workspace: SandboxRunManifest['workspace']): Promise<boolean>
  dispose(workspace: SandboxRunManifest['workspace']): Promise<void>
}

export interface IRebuildProvider {
  reconnect(sandbox: SandboxHandle): Promise<SandboxHandle>
  start(workspace: SandboxRunManifest['workspace'], image: string): Promise<SandboxHandle>
  stop(sandbox: SandboxHandle): Promise<void>
  removeUnusedInternalNetwork?(sandbox: SandboxHandle): Promise<void>
  diagnose(): Promise<DockerPreflightResult>
}

export interface IAuthHealthDiagnostics {
  inspect(runner?: SandboxRunManifest['runner']): Promise<'available' | 'needs-interaction' | 'unavailable'>
}

export interface INetworkBlockDiagnostics {
  list(projectRoot: string, runId?: string, signal?: AbortSignal): Promise<readonly SafeNetworkBlock[]>
  listProxyFailures?(projectRoot: string, runId?: string, signal?: AbortSignal): Promise<readonly SafeProxyFailure[]>
}

export interface SafeProxyFailure {
  readonly phase: string
  readonly reason: import('../types').SandboxProxyFailureReason
  readonly occurredAt?: string
}

export interface SafeNetworkBlock {
  readonly phase: string
  readonly destination: string
  readonly reason: string
  readonly occurredAt?: string
}

export interface IManagementConfirmation {
  confirm(plan: ManagementPlan, signal?: AbortSignal): Promise<string | undefined>
}

export interface ISandboxResourceInventory {
  list(projectRoot: string, signal?: AbortSignal): Promise<{ readonly summaries: SandboxResourceSummary[]; readonly resources: ManagedDockerResource[]; readonly inspections: ManifestInspection[]; readonly dockerAvailable?: boolean }>
}

export interface SandboxManagementOutput {
  write(message: string): void
  error(message: string): void
}
