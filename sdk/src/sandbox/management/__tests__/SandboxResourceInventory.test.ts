import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IDockerResourceInventory, ISandboxRecoveryInventory } from '../ports'
import { SandboxResourceInventory } from '../SandboxResourceInventory'
import type { ManagedDockerResource, ManifestInspection } from '../types'
import { projectIdentity } from '../types'
import { makeManifest, ownedContainer } from './fixtures'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function makeInventory(inspections: ManifestInspection[], resources: ManagedDockerResource[]) {
  const recovery: ISandboxRecoveryInventory = {
    listAll: async () => inspections,
    load: async () => null,
    saveAtomic: async () => undefined,
    clear: async () => undefined,
  }
  const docker: IDockerResourceInventory = {
    listCandidates: async () => resources,
    inspect: async resource => resource,
    logs: async () => '',
    removeOwned: vi.fn(async () => undefined),
  }
  return { inventory: new SandboxResourceInventory(recovery, docker), recovery, docker }
}

describe('SandboxResourceInventory', () => {
  it('U01 correlates a pending manifest and matching verified container without exposing content', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'resource-inventory-pending-'))
    roots.push(root)
    const manifest = makeManifest(root)
    const { inventory } = makeInventory([{ kind: 'valid', runId: manifest.runId, manifest }], [ownedContainer()])
    const result = await inventory.list(manifest.sourceRoot)
    expect(result.summaries[0]).toMatchObject({ projectId: 'project-1', runId: 'run-1', provider: 'docker', state: 'running', manifestHealth: 'valid', pendingWork: true, activeFeatureId: 'F001' })
    expect(JSON.stringify(result.summaries)).not.toContain('sentinel')
  })

  it('U02 and U03 retain invalid manifests and distinguish a missing container from pending work', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'resource-inventory-missing-'))
    roots.push(root)
    const manifest = makeManifest(root)
    const inspection = { kind: 'valid' as const, runId: manifest.runId, manifest }
    const { inventory } = makeInventory([
      inspection,
      { kind: 'invalid', runId: 'bad-run', reason: 'invalid-json' },
    ], [])
    const result = await inventory.list(manifest.sourceRoot)
    expect(result.summaries).toContainEqual(expect.objectContaining({ runId: 'run-1', state: 'missing', pendingWork: true, reason: 'container-missing' }))
    expect(result.summaries).toContainEqual(expect.objectContaining({ runId: 'bad-run', state: 'unknown', manifestHealth: 'invalid', pendingWork: true }))
  })

  it('U04 surfaces verified orphan resources without removing them', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'resource-inventory-orphan-'))
    roots.push(root)
    const orphan = ownedContainer({ id: 'b'.repeat(64), name: 'harness-orphan-run', projectId: projectIdentity(root), runId: 'orphan-run', state: 'stopped' })
    const { inventory, docker } = makeInventory([], [orphan])
    const result = await inventory.list(root)
    expect(result.summaries).toContainEqual(expect.objectContaining({ runId: 'orphan-run', state: 'orphaned', reason: 'orphan-resource' }))
    expect(docker.removeOwned).not.toHaveBeenCalled()
  })

  it('U05 does not trust a project-prefix candidate', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'resource-inventory-unknown-'))
    roots.push(root)
    const candidate: ManagedDockerResource = { kind: 'container', id: 'c'.repeat(64), name: `harness-${projectIdentity(root)}-legacy`, state: 'stopped', verified: false, verifiedBy: 'none' }
    const { inventory } = makeInventory([], [candidate])
    const result = await inventory.list(root)
    expect(result.summaries).toContainEqual(expect.objectContaining({ state: 'unknown', reason: 'ownership-unverified' }))
    expect(result.resources[0].verified).toBe(false)
  })

  it('U06 scopes list/status data to the selected project and leaves fixtures unchanged', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'resource-inventory-projects-'))
    const other = mkdtempSync(path.join(os.tmpdir(), 'resource-inventory-other-'))
    roots.push(root, other)
    const manifest = makeManifest(root)
    const otherManifest = makeManifest(other, { runId: 'other-run', projectId: 'project-2', workspace: { ...manifest.workspace, runId: 'other-run', projectId: 'project-2' }, sandbox: { ...manifest.sandbox, projectId: 'project-2' } })
    const before = readFileSync(path.join(manifest.sourceRoot, 'sentinel.txt'), 'utf8')
    const { inventory } = makeInventory([
      { kind: 'valid', runId: manifest.runId, manifest },
      { kind: 'valid', runId: otherManifest.runId, manifest: otherManifest },
    ], [ownedContainer()])
    const result = await inventory.list(manifest.sourceRoot)
    expect(result.inspections).toHaveLength(1)
    expect(result.summaries.every(item => item.projectRoot === path.resolve(manifest.sourceRoot))).toBe(true)
    expect(readFileSync(path.join(manifest.sourceRoot, 'sentinel.txt'), 'utf8')).toBe(before)
  })
})
