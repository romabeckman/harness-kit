import path from 'node:path'
import { access } from 'node:fs/promises'
import { SandboxRunOwnershipLock } from '../delivery/SandboxRunOwnershipLock'
import type { ISandboxRecoveryInventory, IDockerResourceInventory, IWorkspaceStageManager, ISandboxResourceInventory } from './ports'
import type { ManagementPlan } from './types'
import { projectIdentity, validateManagementPlan, hash } from './types'
import { SandboxManagementService } from './SandboxManagementService'

export interface SandboxCleanResult {
  readonly status: 'cleaned' | 'preserved' | 'cancelled'
  readonly removedResourceIds: readonly string[]
  readonly preservedRunIds: readonly string[]
}

export class SandboxCleanService {
  constructor(
    private readonly management: SandboxManagementService,
    private readonly recovery: ISandboxRecoveryInventory,
    private readonly inventory: ISandboxResourceInventory,
    private readonly docker: IDockerResourceInventory,
    private readonly stages: IWorkspaceStageManager,
    private readonly acquireLock: typeof SandboxRunOwnershipLock.acquire = SandboxRunOwnershipLock.acquire,
  ) { }

  preview(projectRoot: string, runId?: string, signal?: AbortSignal): Promise<ManagementPlan> {
    return this.management.previewClean(projectRoot, runId, signal)
  }

  async execute(projectRoot: string, plan: ManagementPlan, confirmationToken?: string, signal?: AbortSignal): Promise<SandboxCleanResult> {
    const validation = validateManagementPlan(plan)
    if (!validation.ok || plan.action !== 'clean' || plan.projectId !== projectIdentity(projectRoot)) {
      throw new Error('Sandbox clean plan is invalid or belongs to a different project.')
    }
    if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')
    if (!plan.requiresConfirmation || confirmationToken !== plan.confirmationToken) {
      return { status: 'cancelled', removedResourceIds: [], preservedRunIds: plan.pendingRunIds }
    }

    const runIds = [...new Set(plan.resources.map(item => item.runId))].sort()
    const locks: Awaited<ReturnType<typeof this.acquireLock>>[] = []
    try {
      for (const runId of runIds) locks.push(await this.acquireLock(projectRoot, runId))
      if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')

      const scopeRunIds = [...new Set(plan.resources.map(item => item.runId))]
      const currentPlan = await this.management.previewClean(projectRoot, scopeRunIds.length === 1 ? scopeRunIds[0] : undefined, signal)
      if (currentPlan.digest !== plan.digest || currentPlan.confirmationToken !== plan.confirmationToken) {
        throw new Error('Sandbox clean preview is stale; review the current exact resource list before retrying.')
      }
      const current = await this.inventory.list(projectRoot, signal)
      const stageTargets = new Map<string, string>()
      const dockerTargets = plan.resources.filter(resource => resource.kind !== 'stage')
      for (const ref of plan.resources.filter(resource => resource.kind === 'stage')) {
        const inspection = current.inspections.find(item => item.kind === 'valid' && item.runId === ref.runId)
        if (!inspection || inspection.kind !== 'valid'
          || hash(path.resolve(inspection.manifest.workspace.hostStage)) !== ref.id
          || !await this.stages.isManaged(inspection.manifest.workspace)) {
          throw new Error('Sandbox stage ownership changed after preview; no cleanup was performed.')
        }
        stageTargets.set(ref.runId, inspection.manifest.workspace.hostStage)
      }

      const removalTargets = dockerTargets.map(ref => {
        const resource = current.resources.find(item => item.kind === ref.kind && item.id === ref.id)
        if (!resource || !resource.verified || resource.runId !== ref.runId) {
          throw new Error('Docker resource ownership changed after preview; no cleanup was performed.')
        }
        return { ref, resource }
      }).sort((left, right) => left.ref.kind === right.ref.kind ? 0 : left.ref.kind === 'container' ? -1 : 1)

      const removedResourceIds: string[] = []
      for (const { ref, resource } of removalTargets) {
        if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')
        const manifest = await this.recovery.load(ref.runId)
        const expectedManifestId = manifest
          ? ref.kind === 'container' ? manifest.sandbox.id : manifest.sandbox.networkName
          : undefined
        await this.docker.removeOwned(resource, expectedManifestId, signal)
        removedResourceIds.push(ref.id)
      }

      const preservedRunIds: string[] = []
      const handledRuns = new Set(runIds)
      for (const runId of handledRuns) {
        if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')
        const manifest = await this.recovery.load(runId)
        if (!manifest) continue
        const stagePath = stageTargets.get(runId)
        if (stagePath) {
          await this.stages.adopt(manifest.workspace)
          await this.stages.dispose(manifest.workspace)
          removedResourceIds.push(hash(path.resolve(stagePath)))
          await this.recovery.clear(runId)
          continue
        }
        const stageExists = await access(manifest.workspace.hostStage).then(() => true, () => false)
        if (!stageExists) {
          await this.recovery.clear(runId)
          continue
        }
        // Unmarked or otherwise unverified stages stay recoverable even after their container is removed.
        preservedRunIds.push(runId)
      }
      return {
        status: preservedRunIds.length > 0 ? 'preserved' : 'cleaned',
        removedResourceIds,
        preservedRunIds,
      }
    } finally {
      for (const lock of locks.reverse()) await lock.release()
    }
  }

}
