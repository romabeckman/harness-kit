import type { IFileStateManager } from '../../file-state/FileStateManager'
import type { DeliveryJournalEntry, SandboxRunManifest } from './types'
import { validateRunManifest } from './types'
import type { ISandboxRunRecoveryStore } from './ports'
import { SandboxRecoveryInventory } from '../management/SandboxRecoveryInventory'
import type { ManifestInspection } from '../management/types'

export class SandboxRunRecoveryStore implements ISandboxRunRecoveryStore {
  constructor(private readonly state: IFileStateManager) { }

  async listAllInspections(projectRoot?: string, signal?: AbortSignal): Promise<ManifestInspection[]> {
    return new SandboxRecoveryInventory(this.state).listAll(projectRoot, signal)
  }

  async load(runId: string): Promise<SandboxRunManifest | null> {
    const content = this.state.loadSandboxRunManifest?.(runId)
    if (content === undefined || content === null) return null
    try {
      const result = validateRunManifest(JSON.parse(content))
      return result.ok && result.value.runId === runId ? result.value : null
    } catch {
      return null
    }
  }

  async saveAtomic(manifest: SandboxRunManifest): Promise<void> {
    const result = validateRunManifest(manifest)
    if (!result.ok) throw new TypeError('Sandbox run recovery manifest is invalid.')
    if (!this.state.saveSandboxRunManifestAtomic) throw new Error('File state manager does not support sandbox run recovery.')
    this.state.saveSandboxRunManifestAtomic(manifest.runId, JSON.stringify(result.value, null, 2))
  }

  async listPending(projectId?: string): Promise<SandboxRunManifest[]> {
    const runIds = this.state.listSandboxRunIds?.() ?? []
    const manifests = await Promise.all(runIds.map(runId => this.load(runId)))
    return manifests.filter((manifest): manifest is SandboxRunManifest => !!manifest
      && manifest.status === 'pending'
      && (projectId === undefined || manifest.projectId === projectId))
  }

  async clear(runId: string): Promise<void> {
    this.state.clearSandboxRun?.(runId)
  }

  async updateDelivery(runId: string, entry: DeliveryJournalEntry): Promise<SandboxRunManifest> {
    const current = await this.load(runId)
    if (!current) throw new Error('Sandbox run recovery state is unavailable.')
    const deliveries = current.deliveries.filter(item => item.featureId !== entry.featureId)
    deliveries.push(entry)
    const updated: SandboxRunManifest = { ...current, deliveries, updatedAt: entry.updatedAt }
    await this.saveAtomic(updated)
    return updated
  }
}
