import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ISandboxRecoveryInventory, ISandboxResourceInventory, IWorkspaceStageManager } from '../ports'
import type { SandboxResourceSummary } from '../types'
import { SandboxManagementService } from '../SandboxManagementService'
import { makeManifest } from './fixtures'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('SandboxManagementService', () => {
  it('does not plan destructive cleanup when Docker inventory is unavailable', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'sandbox-management-docker-unavailable-'))
    roots.push(root)
    const manifest = makeManifest(root)
    const summary: SandboxResourceSummary = {
      projectRoot: manifest.sourceRoot, projectId: manifest.projectId, runId: manifest.runId, provider: 'docker',
      state: 'unknown', manifestHealth: 'valid', pendingWork: true, reason: 'docker-unavailable',
    }
    const inventory: ISandboxResourceInventory = { list: async () => ({ summaries: [summary], resources: [], inspections: [{ kind: 'valid', runId: manifest.runId, manifest }], dockerAvailable: false }) }
    const recovery: ISandboxRecoveryInventory = { listAll: async () => [], load: async () => manifest, saveAtomic: async () => undefined, clear: async () => undefined }
    const stages: IWorkspaceStageManager = { adopt: vi.fn(async () => undefined), isManaged: vi.fn(async () => true), dispose: vi.fn(async () => undefined) }
    const management = new SandboxManagementService(inventory, recovery, stages)
    const plan = await management.previewClean(manifest.sourceRoot)
    expect(plan.resources).toEqual([])
    expect(plan.requiresConfirmation).toBe(false)
    expect(stages.isManaged).not.toHaveBeenCalled()
  })

  it('reports only the requested run status and rejects unknown run identifiers', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'sandbox-management-status-'))
    roots.push(root)
    const manifest = makeManifest(root)
    const summary: SandboxResourceSummary = { projectRoot: manifest.sourceRoot, projectId: manifest.projectId, runId: manifest.runId, provider: 'docker', state: 'pending', manifestHealth: 'valid', pendingWork: true }
    const inventory: ISandboxResourceInventory = { list: async () => ({ summaries: [summary], resources: [], inspections: [] }) }
    const recovery: ISandboxRecoveryInventory = { listAll: async () => [], load: async () => null, saveAtomic: async () => undefined, clear: async () => undefined }
    const service = new SandboxManagementService(inventory, recovery)
    await expect(service.status(manifest.sourceRoot, manifest.runId)).resolves.toEqual(summary)
    await expect(service.status(manifest.sourceRoot, 'unknown-run')).rejects.toThrow(/not found/i)
  })
})
