import path from 'node:path'
import { SandboxRunOwnershipLock } from '../delivery/SandboxRunOwnershipLock'
import type { ISandboxRecoveryInventory, IWorkspaceStageManager, IRebuildProvider } from './ports'
import type { ManagementPlan } from './types'
import { createManagementPlan, hash } from './types'

export type SandboxRebuildResult =
  | { readonly status: 'reconnected'; readonly manifest: import('../delivery/types').SandboxRunManifest }
  | { readonly status: 'recreated'; readonly manifest: import('../delivery/types').SandboxRunManifest }
  | { readonly status: 'confirmation-required'; readonly plan: ManagementPlan }

export class SandboxRebuildService {
  constructor(
    private readonly recovery: ISandboxRecoveryInventory,
    private readonly stages: IWorkspaceStageManager,
    private readonly provider: IRebuildProvider,
    private readonly acquireLock: typeof SandboxRunOwnershipLock.acquire = SandboxRunOwnershipLock.acquire,
  ) { }

  async rebuild(projectRoot: string, runId: string, confirmationToken?: string, signal?: AbortSignal): Promise<SandboxRebuildResult> {
    throwIfAborted(signal)
    const initial = await this.recovery.load(runId)
    if (!initial || initial.status !== 'pending' || path.resolve(initial.sourceRoot) !== path.resolve(projectRoot)) {
      throw new Error('A valid pending sandbox run for this project is required to rebuild.')
    }
    const lock = await this.acquireLock(projectRoot, runId)
    try {
      throwIfAborted(signal)
      const manifest = await this.recovery.load(runId)
      if (!manifest || manifest.status !== 'pending' || path.resolve(manifest.sourceRoot) !== path.resolve(projectRoot)
        || hash(JSON.stringify(manifest)) !== hash(JSON.stringify(initial))) {
        throw new Error('Sandbox recovery state changed before rebuild; inspect the run and retry.')
      }
      try {
        await this.stages.adopt(manifest.workspace)
      } catch (cause) {
        throw new Error('Pending work may be lost if rebuilt without the saved stage. Restore the stage and retry. No resources were replaced.', { cause })
      }
      throwIfAborted(signal)
      let connected
      try { connected = await this.provider.reconnect(manifest.sandbox) }
      catch (error) {
        if (!isMissingContainer(error)) throw error
        const plan = createRebuildPlan(manifest)
        if (confirmationToken !== plan.confirmationToken) return { status: 'confirmation-required', plan }
        throwIfAborted(signal)
        const replacement = await this.provider.start(manifest.workspace, manifest.image)
        if (signal?.aborted) {
          await this.provider.stop(replacement).catch(() => undefined)
          throw new Error('Sandbox management operation was cancelled; pending data was preserved.')
        }
        if (replacement.projectId !== manifest.projectId || replacement.containerRoot !== manifest.workspace.containerRoot
          || replacement.image !== manifest.image) {
          await this.provider.stop(replacement).catch(() => undefined)
          throw new Error('Docker created a replacement that does not match the pending run.')
        }
        const updated = { ...manifest, sandbox: replacement, updatedAt: new Date().toISOString() }
        try { await this.recovery.saveAtomic(updated) }
        catch {
          await this.provider.stop(replacement).catch(() => undefined)
          throw new Error('The replacement container could not be recorded; the pending stage and manifest were preserved.')
        }
        await this.provider.removeUnusedInternalNetwork?.(manifest.sandbox).catch(() => undefined)
        return { status: 'recreated', manifest: updated }
      }
      if (connected.id !== manifest.sandbox.id || connected.projectId !== manifest.projectId
        || connected.containerRoot !== manifest.workspace.containerRoot || connected.image !== manifest.image) {
        throw new Error('Docker returned a container that does not match the pending run.')
      }
      return { status: 'reconnected', manifest }
    } finally {
      await lock.release()
    }
  }
}

function createRebuildPlan(manifest: import('../delivery/types').SandboxRunManifest): ManagementPlan {
  return createManagementPlan({
    action: 'rebuild',
    projectId: manifest.projectId,
    resources: [{ kind: 'container', id: manifest.sandbox.id, runId: manifest.runId }],
    pendingRunIds: [manifest.runId],
    possibleLoss: [`Ephemeral container state for ${manifest.runId}; manifest ${hash(JSON.stringify(manifest))}`],
    requiresConfirmation: true,
  })
}

function isMissingContainer(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'SANDBOX_CONTAINER_MISSING'
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')
}
