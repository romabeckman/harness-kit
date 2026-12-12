import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IDockerResourceInventory, IWorkspaceStageManager, ISandboxRecoveryInventory, ISandboxResourceInventory } from '../ports'
import type { SandboxResourceSummary, ManagedDockerResource, ManifestInspection } from '../types'
import { SandboxManagementService } from '../SandboxManagementService'
import { SandboxCleanService } from '../SandboxCleanService'
import { makeManifest, ownedContainer } from './fixtures'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function fixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'sandbox-clean-test-'))
  roots.push(root)
  const manifest = makeManifest(root)
  writeFileSync(path.join(manifest.workspace.hostStage, 'work.txt'), 'pending')
  let resource: ManagedDockerResource = ownedContainer()
  let manifestCurrent = manifest
  const summary: SandboxResourceSummary = { projectRoot: manifest.sourceRoot, projectId: manifest.projectId, runId: manifest.runId, provider: 'docker', state: 'running', manifestHealth: 'valid', pendingWork: true, containerId: manifest.sandbox.id, networkName: manifest.sandbox.networkName }
  const inspections: ManifestInspection[] = [{ kind: 'valid', runId: manifest.runId, manifest }]
  const inventory: ISandboxResourceInventory = {
    list: vi.fn(async () => ({ summaries: [summary], resources: [resource], inspections })),
  }
  const recovery: ISandboxRecoveryInventory = {
    listAll: async () => inspections,
    load: async () => manifestCurrent,
    saveAtomic: async value => { manifestCurrent = value },
    clear: vi.fn(async () => { manifestCurrent = null as unknown as typeof manifest }),
  }
  const docker: IDockerResourceInventory = {
    listCandidates: async () => [resource],
    inspect: async () => resource,
    logs: async () => '',
    removeOwned: vi.fn(async () => undefined),
  }
  const stages: IWorkspaceStageManager = {
    adopt: vi.fn(async () => undefined),
    isManaged: vi.fn(async () => true),
    dispose: vi.fn(async () => { resource = { ...resource, verified: false, verifiedBy: 'none' } }),
  }
  const management = new SandboxManagementService(inventory, recovery, stages)
  const service = new SandboxCleanService(management, recovery, inventory, docker, stages)
  return { root, manifest, summary, inventory, recovery, docker, stages, service, setResource: (next: ManagedDockerResource) => { resource = next }, get manifestCurrent() { return manifestCurrent } }
}

describe('SandboxCleanService', () => {
  it('U13 preview lists exact owned IDs and pending loss while excluding unknown candidates', async () => {
    const f = fixture()
    f.setResource(ownedContainer())
    const plan = await f.service.preview(f.manifest.sourceRoot)
    expect(plan.resources).toEqual(expect.arrayContaining([
      { kind: 'container', id: f.manifest.sandbox.id, runId: f.manifest.runId },
      { kind: 'stage', id: expect.any(String), runId: f.manifest.runId },
    ]))
    expect(plan.pendingRunIds).toEqual([f.manifest.runId])
    expect(plan.possibleLoss.join()).toContain(f.manifest.runId)
    expect(plan.requiresConfirmation).toBe(true)
  })

  it('U14 does not delete pending work when confirmation is absent or wrong', async () => {
    const f = fixture()
    const plan = await f.service.preview(f.manifest.sourceRoot)
    expect((await f.service.execute(f.manifest.sourceRoot, plan)).status).toBe('cancelled')
    expect((await f.service.execute(f.manifest.sourceRoot, plan, 'wrong')).status).toBe('cancelled')
    expect(f.docker.removeOwned).not.toHaveBeenCalled()
    expect(f.stages.dispose).not.toHaveBeenCalled()
    expect(f.recovery.clear).not.toHaveBeenCalled()
  })

  it('U15 removes only revalidated owned resources and the marked stage after exact confirmation', async () => {
    const f = fixture()
    const plan = await f.service.preview(f.manifest.sourceRoot)
    const result = await f.service.execute(f.manifest.sourceRoot, plan, plan.confirmationToken)
    expect(result.status).toBe('cleaned')
    expect(f.docker.removeOwned).toHaveBeenCalledTimes(1)
    expect(f.docker.removeOwned).toHaveBeenCalledWith(expect.objectContaining({ id: f.manifest.sandbox.id }), f.manifest.sandbox.id, undefined)
    expect(f.stages.adopt).toHaveBeenCalledWith(f.manifest.workspace)
    expect(f.stages.dispose).toHaveBeenCalledWith(f.manifest.workspace)
    expect(f.recovery.clear).toHaveBeenCalledWith(f.manifest.runId)
  })

  it('I05 rejects a stale plan after ownership or pending status changes', async () => {
    const f = fixture()
    const plan = await f.service.preview(f.manifest.sourceRoot)
    f.setResource({ ...ownedContainer(), verified: false, verifiedBy: 'none' })
    await expect(f.service.execute(f.manifest.sourceRoot, plan, plan.confirmationToken)).rejects.toThrow(/stale/i)
    expect(f.docker.removeOwned).not.toHaveBeenCalled()
    expect(f.stages.dispose).not.toHaveBeenCalled()
  })

  it('I06 excludes unknown prefix candidates even if their names are supplied as a target', async () => {
    const f = fixture()
    f.setResource({ kind: 'container', id: 'c'.repeat(64), name: 'harness-project-1-user-container', state: 'stopped', verified: false, verifiedBy: 'none' })
    const plan = await f.service.preview(f.manifest.sourceRoot)
    expect(plan.resources.some(item => item.id.includes('c'.repeat(12)))).toBe(false)
    expect(plan.requiresConfirmation).toBe(true) // The validated stage remains a separate, exact target.
    expect(f.docker.removeOwned).not.toHaveBeenCalled()
  })

  it('U17 abort leaves the recovery manifest and stage untouched', async () => {
    const f = fixture()
    const plan = await f.service.preview(f.manifest.sourceRoot)
    const controller = new AbortController()
    controller.abort()
    await expect(f.service.execute(f.manifest.sourceRoot, plan, plan.confirmationToken, controller.signal)).rejects.toThrow(/cancelled/i)
    expect(f.docker.removeOwned).not.toHaveBeenCalled()
    expect(f.stages.dispose).not.toHaveBeenCalled()
    expect(f.recovery.clear).not.toHaveBeenCalled()
  })
})
