import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IRebuildProvider, IWorkspaceStageManager, ISandboxRecoveryInventory } from '../ports'
import { SandboxRebuildService } from '../SandboxRebuildService'
import type { SandboxRunManifest } from '../../delivery/types'
import type { SandboxHandle } from '../../types'
import { makeManifest } from './fixtures'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function fixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'sandbox-rebuild-test-'))
  roots.push(root)
  const manifest = makeManifest(root)
  writeFileSync(path.join(manifest.workspace.hostStage, 'pending-work.txt'), 'preserve this')
  let current: SandboxRunManifest | null = manifest
  const recovery: ISandboxRecoveryInventory = {
    listAll: async () => [],
    load: async () => current,
    saveAtomic: async next => { current = next },
    clear: async () => { current = null },
  }
  const stages: IWorkspaceStageManager = { adopt: vi.fn(async () => undefined), isManaged: vi.fn(async () => true), dispose: vi.fn(async () => undefined) }
  const replacement: SandboxHandle = { ...manifest.sandbox, id: 'fedcba9876543210fedcba9876543210', networkName: 'harness-replacement-net' }
  const provider: IRebuildProvider = {
    reconnect: vi.fn(async () => { throw Object.assign(new Error('missing'), { code: 'SANDBOX_CONTAINER_MISSING' }) }),
    start: vi.fn(async () => replacement),
    stop: vi.fn(async () => undefined),
    removeUnusedInternalNetwork: vi.fn(async () => undefined),
    diagnose: vi.fn(async () => ({ state: 'ready' as const })),
  }
  return { root, manifest, get current() { return current }, recovery, stages, provider, service: new SandboxRebuildService(recovery, stages, provider) }
}

describe('SandboxRebuildService', () => {
  it('U10 reconnects a compatible live container without changing manifest, stage, or checkpoints', async () => {
    const f = fixture()
    const bytes = readFileSync(path.join(f.manifest.workspace.hostStage, 'pending-work.txt'), 'utf8')
    const reconnectProvider = { ...f.provider, reconnect: vi.fn(async (sandbox: SandboxHandle) => sandbox) }
    const service = new SandboxRebuildService(f.recovery, f.stages, reconnectProvider)
    const result = await service.rebuild(f.manifest.sourceRoot, f.manifest.runId)
    expect(result.status).toBe('reconnected')
    expect(reconnectProvider.start).not.toHaveBeenCalled()
    expect(f.current).toEqual(f.manifest)
    expect(readFileSync(path.join(f.manifest.workspace.hostStage, 'pending-work.txt'), 'utf8')).toBe(bytes)
  })

  it('U11 requires confirmation, then recreates on the same stage and persists the new container identity', async () => {
    const f = fixture()
    const preview = await f.service.rebuild(f.manifest.sourceRoot, f.manifest.runId)
    expect(preview.status).toBe('confirmation-required')
    expect(f.provider.start).not.toHaveBeenCalled()
    if (preview.status !== 'confirmation-required') throw new Error('expected preview')
    const result = await f.service.rebuild(f.manifest.sourceRoot, f.manifest.runId, preview.plan.confirmationToken)
    expect(result.status).toBe('recreated')
    expect(f.current?.sandbox.id).toBe('fedcba9876543210fedcba9876543210')
    expect(f.current?.workspace.hostStage).toBe(f.manifest.workspace.hostStage)
    expect(f.current?.checkpoints).toEqual(f.manifest.checkpoints)
    expect(readFileSync(path.join(f.manifest.workspace.hostStage, 'pending-work.txt'), 'utf8')).toBe('preserve this')
    expect(f.stages.dispose).not.toHaveBeenCalled()
  })

  it('U12: warns about pending work when the saved stage cannot be adopted', async () => {
    const f = fixture()
    vi.mocked(f.stages.adopt).mockRejectedValue(new Error('unavailable'))
    await expect(f.service.rebuild(f.manifest.sourceRoot, f.manifest.runId, 'old-token'))
      .rejects.toThrow(/pending work.*stage.*restore/i)
    expect(f.provider.start).not.toHaveBeenCalled()
    expect(f.provider.stop).not.toHaveBeenCalled()
    expect(f.stages.dispose).not.toHaveBeenCalled()
    expect(f.current).toEqual(f.manifest)
  })

  it('U12 rejects a stale or absent confirmation and leaves pending data intact', async () => {
    const f = fixture()
    const result = await f.service.rebuild(f.manifest.sourceRoot, f.manifest.runId, 'wrong-token')
    expect(result.status).toBe('confirmation-required')
    expect(f.provider.start).not.toHaveBeenCalled()
    expect(f.current).toEqual(f.manifest)
  })

  it('U16 serializes concurrent rebuild attempts for one run', async () => {
    const f = fixture()
    let release!: () => void
    let started!: () => void
    const startedPromise = new Promise<void>(resolve => { started = resolve })
    const wait = new Promise<void>(resolve => { release = resolve })
    const provider = {
      ...f.provider,
      reconnect: vi.fn(async () => { started(); await wait; return f.manifest.sandbox }),
    }
    const service = new SandboxRebuildService(f.recovery, f.stages, provider)
    const first = service.rebuild(f.manifest.sourceRoot, f.manifest.runId)
    await startedPromise
    await expect(service.rebuild(f.manifest.sourceRoot, f.manifest.runId)).rejects.toMatchObject({ code: 'SANDBOX_RUN_BUSY' })
    release()
    expect((await first).status).toBe('reconnected')
  })

  it('U17 abort before mutation leaves recovery state and stage unchanged', async () => {
    const f = fixture()
    const controller = new AbortController()
    controller.abort()
    await expect(f.service.rebuild(f.manifest.sourceRoot, f.manifest.runId, undefined, controller.signal)).rejects.toThrow(/cancelled/i)
    expect(f.provider.reconnect).not.toHaveBeenCalled()
    expect(f.current).toEqual(f.manifest)
    expect(f.stages.dispose).not.toHaveBeenCalled()
  })

  it('preserves stage and old manifest when saving a replacement identity fails', async () => {
    const f = fixture()
    const originalSave = f.recovery.saveAtomic
    const save = vi.fn(async (_manifest: SandboxRunManifest) => { throw new Error('disk failure') })
    const recovery = { ...f.recovery, saveAtomic: save }
    const service = new SandboxRebuildService(recovery, f.stages, f.provider)
    const preview = await service.rebuild(f.manifest.sourceRoot, f.manifest.runId)
    if (preview.status !== 'confirmation-required') throw new Error('expected preview')
    await expect(service.rebuild(f.manifest.sourceRoot, f.manifest.runId, preview.plan.confirmationToken)).rejects.toThrow(/stage and manifest were preserved/i)
    expect(f.current).toEqual(f.manifest)
    expect(f.provider.stop).toHaveBeenCalled()
    expect(readFileSync(path.join(f.manifest.workspace.hostStage, 'pending-work.txt'), 'utf8')).toBe('preserve this')
    expect(originalSave).toBeDefined()
  })
})
