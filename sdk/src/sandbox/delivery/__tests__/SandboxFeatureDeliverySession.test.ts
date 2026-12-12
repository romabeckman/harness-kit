import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FileStateManager } from '../../../file-state/FileStateManager'
import type { SandboxRunContext } from '../../SandboxRunCoordinator'
import { HostWorkspaceDeliveryAdapter } from '../HostWorkspaceDeliveryAdapter'
import { SandboxFeatureDeliverySession } from '../SandboxFeatureDeliverySession'
import { SandboxRunRecoveryStore } from '../SandboxRunRecoveryStore'
import type { Feature } from '../../../file-state/types'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function createRun(root: string, stage: string): SandboxRunContext {
  return {
    runner: 'codex-cli',
    workspace: {
      runId: 'run-1', projectId: 'project-1', hostStage: stage, containerRoot: '/workspace',
      sourceDigest: 'a'.repeat(64), exclusions: { files: 0, directories: 0 },
    },
    sandbox: { id: 'container-1', projectId: 'project-1', containerRoot: '/workspace', networkName: 'network-1', image: 'test:latest' },
    authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-only-secret' } },
    processExecutor: { execute: async () => ({ stdout: '', stderr: '', exitCode: 0 }) },
  }
}

describe('SandboxFeatureDeliverySession', () => {
  it('SC24: a local edit after apply is not part of the next feature baseline', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-late-edit-'))
    roots.push(root)
    const stage = join(root, 'stage')
    mkdirSync(stage)
    const session = await SandboxFeatureDeliverySession.create({
      projectRoot: root, sourceRoot: root, run: createRun(root, stage), mode: 'auto',
      manualApproval: { approve: async () => false },
    })
    const first = { id: 'F001', status: 'COMPLETED' } as Feature
    const second = { ...first, id: 'F002' }
    await session.ensureFeatureCheckpoint(first)
    writeFileSync(join(stage, 'file.txt'), 'validated')
    await session.recordReviewResult(first, true)
    const apply = HostWorkspaceDeliveryAdapter.prototype.applyAtomic
    const spy = vi.spyOn(HostWorkspaceDeliveryAdapter.prototype, 'applyAtomic')
      .mockImplementationOnce(async function (this: HostWorkspaceDeliveryAdapter, plan) {
        await apply.call(this, plan)
        writeFileSync(join(root, 'file.txt'), 'local edit')
      })
    try { await session.transitionFeature(first, second, true) }
    finally { spy.mockRestore() }

    await session.ensureFeatureCheckpoint(second)
    writeFileSync(join(stage, 'file.txt'), 'next')
    await session.recordReviewResult(second, true)
    await expect(session.transitionFeature(second, null, true)).rejects.toMatchObject({ code: 'SANDBOX_DELIVERY_CONFLICT' })
    expect(readFileSync(join(root, 'file.txt'), 'utf8')).toBe('local edit')
  })

  it('SC22/SC31: applies a reviewed feature delta and cleans recovery state only after completion', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-delivery-session-'))
    roots.push(root)
    const stage = join(root, 'stage')
    mkdirSync(stage)
    writeFileSync(join(root, 'file.txt'), 'before\n')
    writeFileSync(join(stage, 'file.txt'), 'before\n')
    const run = createRun(root, stage)
    const session = await SandboxFeatureDeliverySession.create({
      projectRoot: root, sourceRoot: root, run, mode: 'auto', manualApproval: { approve: async () => false },
    })
    const feature = { id: 'F001', status: 'COMPLETED' } as Feature
    await session.ensureFeatureCheckpoint(feature)
    writeFileSync(join(stage, 'file.txt'), 'after\n')
    writeFileSync(join(stage, 'new.txt'), 'feature\n')
    await session.recordReviewResult(feature, true)
    await session.transitionFeature(feature, null, true)

    expect(readFileSync(join(root, 'file.txt'), 'utf8')).toBe('after\n')
    expect(readFileSync(join(root, 'new.txt'), 'utf8')).toBe('feature\n')
    expect(await session.finalize(true)).toBe(true)
    const store = new SandboxRunRecoveryStore(new FileStateManager({ productDir: join(root, 'docs', 'product'), workingDir: root }))
    expect(await store.load('run-1')).toBeNull()
    expect(existsSync(join(root, '.harness-kit', 'sandbox-runs', 'run-1'))).toBe(false)
  })

  it('SC33/SC35: withholds unreviewed output, persists recovery state without auth, and keeps the host unchanged', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-delivery-pending-'))
    roots.push(root)
    const stage = join(root, 'stage')
    mkdirSync(stage)
    writeFileSync(join(root, 'file.txt'), 'host\n')
    writeFileSync(join(stage, 'file.txt'), 'host\n')
    writeFileSync(join(stage, '.env'), 'SYNTHETIC_SECRET=not-persisted')
    const run = createRun(root, stage)
    const session = await SandboxFeatureDeliverySession.create({
      projectRoot: root, sourceRoot: root, run, mode: 'auto', manualApproval: { approve: async () => false },
    })
    const feature = { id: 'F002', status: 'COMPLETED' } as Feature
    await session.ensureFeatureCheckpoint(feature)
    writeFileSync(join(stage, 'file.txt'), 'unreviewed\n')
    await session.recordReviewResult(feature, false)

    await expect(session.transitionFeature(feature, null, false)).rejects.toMatchObject({ code: 'SANDBOX_DELIVERY_PENDING' })

    expect(readFileSync(join(root, 'file.txt'), 'utf8')).toBe('host\n')
    expect(await session.finalize(true)).toBe(false)
    const manifestText = readFileSync(join(root, '.harness-kit', 'sandbox-runs', 'run-1', 'manifest.json'), 'utf8')
    expect(manifestText).not.toContain('synthetic-only-secret')
    expect(manifestText).not.toContain('OPENAI_API_KEY')
    expect(manifestText).not.toContain('not-persisted')
    expect(existsSync(join(root, '.harness-kit', 'sandbox-runs', 'run-1', 'checkpoints', 'F002', '.env'))).toBe(false)
  })

  it('SC29: restores only an exhausted failed feature to its checkpoint and retains evidence', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-delivery-failure-'))
    roots.push(root)
    const stage = join(root, 'stage')
    mkdirSync(stage)
    const stageIdentity = statSync(stage)
    writeFileSync(join(root, 'file.txt'), 'host baseline\n')
    writeFileSync(join(stage, 'file.txt'), 'checkpoint\n')
    const run = createRun(root, stage)
    const session = await SandboxFeatureDeliverySession.create({
      projectRoot: root, sourceRoot: root, run, mode: 'auto', manualApproval: { approve: async () => false },
    })
    const feature = { id: 'F003', status: 'FAILED' } as Feature
    await session.ensureFeatureCheckpoint(feature)
    writeFileSync(join(stage, 'file.txt'), 'failed attempt\n')
    await session.transitionFeature(feature, null, false)

    expect(readFileSync(join(stage, 'file.txt'), 'utf8')).toBe('checkpoint\n')
    expect(statSync(stage).ino).toBe(stageIdentity.ino)
    expect(readFileSync(join(root, 'file.txt'), 'utf8')).toBe('host baseline\n')
    const manifest = JSON.parse(readFileSync(join(root, '.harness-kit', 'sandbox-runs', 'run-1', 'manifest.json'), 'utf8'))
    expect(manifest.evidence).toHaveLength(1)
    expect(manifest.evidence[0].message).toMatch(/restored/i)
    expect(await session.finalize(false)).toBe(false)
  })

  it('SC30: resumes pending state with fresh in-memory auth and skips an already delivered feature', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-delivery-resume-'))
    roots.push(root)
    const stage = join(root, 'stage')
    mkdirSync(stage)
    writeFileSync(join(root, 'file.txt'), 'host\n')
    writeFileSync(join(stage, 'file.txt'), 'host\n')
    const firstRun = createRun(root, stage)
    const first = await SandboxFeatureDeliverySession.create({
      projectRoot: root, sourceRoot: root, run: firstRun, mode: 'auto', manualApproval: { approve: async () => false },
    })
    const feature = { id: 'F004', status: 'COMPLETED' } as Feature
    await first.ensureFeatureCheckpoint(feature)
    writeFileSync(join(stage, 'file.txt'), 'delivered\n')
    await first.recordReviewResult(feature, true)
    await first.transitionFeature(feature, null, true)

    writeFileSync(join(root, 'file.txt'), 'later host edit\n')
    const resumedRun = { ...firstRun, sandbox: { ...firstRun.sandbox, id: 'new-container' }, authGrant: { runner: 'codex-cli' as const, env: { OPENAI_API_KEY: 'fresh synthetic grant' } } }
    const store = new SandboxRunRecoveryStore(new FileStateManager({ productDir: join(root, 'docs', 'product'), workingDir: root }))
    const manifest = (await store.load('run-1'))!
    const resumed = await SandboxFeatureDeliverySession.resume({
      projectRoot: root, sourceRoot: root, run: resumedRun, mode: 'auto', manualApproval: { approve: async () => false },
    }, manifest)
    await resumed.ensureFeatureCheckpoint(feature)
    await resumed.transitionFeature(feature, null, true)

    expect(readFileSync(join(root, 'file.txt'), 'utf8')).toBe('later host edit\n')
    expect((await store.load('run-1'))?.deliveries[0].state).toBe('applied')
    expect((await store.load('run-1'))?.sandbox.id).toBe('new-container')
    expect(readFileSync(join(root, '.harness-kit', 'sandbox-runs', 'run-1', 'manifest.json'), 'utf8')).not.toContain('fresh synthetic grant')
  })
})
