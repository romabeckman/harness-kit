import path from 'node:path'
import type { IFileStateManager } from '../../file-state/FileStateManager'
import { validateRunManifest, type SandboxRunManifest } from '../delivery/types'
import type { ISandboxRecoveryInventory } from './ports'
import type { ManifestInspection } from './types'

export class SandboxRecoveryInventory implements ISandboxRecoveryInventory {
  constructor(private readonly state: Pick<IFileStateManager, 'listSandboxRunIds' | 'loadSandboxRunManifest' | 'saveSandboxRunManifestAtomic' | 'clearSandboxRun'>) { }

  async listAll(projectRoot?: string, signal?: AbortSignal): Promise<ManifestInspection[]> {
    const runIds = this.state.listSandboxRunIds?.() ?? []
    const results: ManifestInspection[] = []
    for (const runId of runIds) {
      if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')
      const inspection = await this.inspect(runId)
      if (projectRoot && inspection.kind === 'valid'
        && path.resolve(inspection.manifest.sourceRoot) !== path.resolve(projectRoot)) continue
      results.push(inspection)
    }
    return results
  }

  async inspect(runId: string): Promise<ManifestInspection> {
    const raw = this.state.loadSandboxRunManifest?.(runId)
    if (raw === undefined || raw === null) return { kind: 'missing', runId }
    let parsed: unknown
    try { parsed = JSON.parse(raw) as unknown }
    catch { return { kind: 'invalid', runId, reason: 'invalid-json' } }
    const result = validateRunManifest(parsed)
    if (!result.ok) return { kind: 'invalid', runId, reason: 'invalid-schema' }
    if (result.value.runId !== runId) return { kind: 'invalid', runId, reason: 'run-id-mismatch' }
    return { kind: 'valid', runId, manifest: result.value }
  }

  async load(runId: string): Promise<SandboxRunManifest | null> {
    const inspection = await this.inspect(runId)
    return inspection.kind === 'valid' ? inspection.manifest : null
  }

  async saveAtomic(manifest: SandboxRunManifest): Promise<void> {
    if (!this.state.saveSandboxRunManifestAtomic) throw new Error('Sandbox recovery storage is unavailable.')
    const validation = validateRunManifest(manifest)
    if (!validation.ok) throw new TypeError('Sandbox recovery manifest is invalid.')
    this.state.saveSandboxRunManifestAtomic(manifest.runId, JSON.stringify(validation.value, null, 2))
  }

  async clear(runId: string): Promise<void> { this.state.clearSandboxRun?.(runId) }
}
