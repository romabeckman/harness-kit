import path from 'node:path'
import type { ISandboxRecoveryInventory, ISandboxResourceInventory, IWorkspaceStageManager } from './ports'
import type { ManagementPlan, SandboxResourceSummary } from './types'
import { createManagementPlan, hash, projectIdentity } from './types'

export class SandboxManagementService {
  constructor(
    private readonly inventory: ISandboxResourceInventory,
    private readonly recovery: ISandboxRecoveryInventory,
    private readonly stages?: IWorkspaceStageManager,
  ) { }

  async list(projectRoot: string, signal?: AbortSignal): Promise<SandboxResourceSummary[]> {
    return (await this.inventory.list(projectRoot, signal)).summaries
  }

  async status(projectRoot: string, runId: string, signal?: AbortSignal): Promise<SandboxResourceSummary> {
    const result = await this.list(projectRoot, signal)
    const summary = result.find(item => item.runId === runId)
    if (!summary) throw new Error(`Sandbox run ${runId} was not found in the selected project.`)
    return summary
  }

  async previewClean(projectRoot: string, runId?: string, signal?: AbortSignal): Promise<ManagementPlan> {
    const inventory = await this.inventory.list(projectRoot, signal)
    if (inventory.dockerAvailable === false) {
      return createManagementPlan({ action: 'clean', projectId: projectIdentity(projectRoot), resources: [], pendingRunIds: [], possibleLoss: [], requiresConfirmation: false })
    }
    const summaries = inventory.summaries.filter(item => !runId || item.runId === runId)
    const allowedRuns = new Set(summaries.flatMap(item => item.runId ? [item.runId] : []))
    const projectIds = new Set([projectIdentity(projectRoot), ...summaries.map(item => item.projectId)])
    const refs: { kind: 'container' | 'network' | 'stage'; id: string; runId: string }[] = inventory.resources
      .filter(resource => resource.verified && resource.runId && allowedRuns.has(resource.runId)
        && resource.projectId && projectIds.has(resource.projectId))
      .map(resource => ({ kind: resource.kind, id: resource.id, runId: resource.runId! }))
    const pendingRunIds = summaries.filter(item => item.pendingWork && item.runId).map(item => item.runId!)
    const possibleLoss: string[] = []
    for (const pendingId of pendingRunIds) {
      const manifest = await this.recovery.load(pendingId)
      possibleLoss.push(manifest ? `Pending stage and checkpoints for ${pendingId}; manifest ${hash(JSON.stringify(manifest))}` : `Recovery data for ${pendingId} may be incomplete`)
    }
    if (this.stages) {
      for (const inspection of inventory.inspections) {
        if (inspection.kind !== 'valid' || runId && inspection.runId !== runId) continue
        if (await this.stages.isManaged(inspection.manifest.workspace)) {
          refs.push({ kind: 'stage', id: hash(path.resolve(inspection.manifest.workspace.hostStage)), runId: inspection.runId })
        }
      }
    }
    const projectId = projectIdentity(projectRoot)
    return createManagementPlan({
      action: 'clean',
      projectId,
      resources: refs,
      pendingRunIds,
      possibleLoss,
      requiresConfirmation: refs.length > 0,
    })
  }
}
