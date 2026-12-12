import { afterEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FileStateManager } from '../../../src/file-state/FileStateManager'
import type { SandboxRunContext } from '../../../src/sandbox/SandboxRunCoordinator'
import { SandboxFeatureDeliverySession } from '../../../src/sandbox/delivery/SandboxFeatureDeliverySession'
import { SandboxRunRecoveryStore } from '../../../src/sandbox/delivery/SandboxRunRecoveryStore'
import type { Feature } from '../../../src/file-state/types'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function makeRun(stage: string, sandboxId: string): SandboxRunContext {
  return {
    runner: 'codex-cli',
    workspace: {
      runId: 'e2e-run', projectId: 'e2e-project', hostStage: stage, containerRoot: '/workspace',
      sourceDigest: 'a'.repeat(64), exclusions: { files: 0, directories: 0 },
    },
    sandbox: { id: sandboxId, projectId: 'e2e-project', containerRoot: '/workspace', networkName: 'e2e-network', image: 'fixture:latest' },
    authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-e2e-only' } },
    processExecutor: { execute: async () => ({ stdout: '', stderr: '', exitCode: 0 }) },
  }
}

describe('F003 sandbox delivery E2E', () => {
  it('delivers validated features independently, blocks conflicts, resumes without repeating prior output, then cleans recovery state', async () => {
    const root = mkdtempSync(join(tmpdir(), 'harness-sandbox-delivery-e2e-'))
    roots.push(root)
    const stage = join(root, 'stage')
    mkdirSync(stage)
    writeFileSync(join(root, 'first.txt'), 'base first\n')
    writeFileSync(join(root, 'second.txt'), 'base second\n')
    writeFileSync(join(stage, 'first.txt'), 'base first\n')
    writeFileSync(join(stage, 'second.txt'), 'base second\n')

    const options = { projectRoot: root, sourceRoot: root, mode: 'auto' as const, manualApproval: { approve: async () => false } }
    const session = await SandboxFeatureDeliverySession.create({ ...options, run: makeRun(stage, 'original-container') })
    const first = { id: 'F001', status: 'COMPLETED' } as Feature
    await session.ensureFeatureCheckpoint(first)
    writeFileSync(join(stage, 'first.txt'), 'feature one\n')
    await session.recordReviewResult(first, true)
    await session.transitionFeature(first, null, true)

    const second = { id: 'F002', status: 'COMPLETED' } as Feature
    await session.ensureFeatureCheckpoint(second)
    writeFileSync(join(stage, 'second.txt'), 'feature two\n')
    writeFileSync(join(root, 'second.txt'), 'local concurrent edit\n')
    await session.recordReviewResult(second, true)
    await expect(session.transitionFeature(second, null, true)).rejects.toMatchObject({ code: 'SANDBOX_DELIVERY_CONFLICT' })

    expect(readFileSync(join(root, 'first.txt'), 'utf8')).toBe('feature one\n')
    expect(readFileSync(join(root, 'second.txt'), 'utf8')).toBe('local concurrent edit\n')
    expect(await session.finalize(false)).toBe(false)

    writeFileSync(join(root, 'second.txt'), 'base second\n')
    const state = new FileStateManager({ productDir: join(root, 'docs', 'product'), workingDir: root })
    const store = new SandboxRunRecoveryStore(state)
    const manifest = (await store.load('e2e-run'))!
    const resumed = await SandboxFeatureDeliverySession.resume({ ...options, run: makeRun(stage, 'resumed-container') }, manifest)
    await resumed.ensureFeatureCheckpoint(second)
    await resumed.transitionFeature(second, null, true)

    expect(readFileSync(join(root, 'first.txt'), 'utf8')).toBe('feature one\n')
    expect(readFileSync(join(root, 'second.txt'), 'utf8')).toBe('feature two\n')
    expect(await resumed.finalize(true)).toBe(true)
    expect(await store.load('e2e-run')).toBeNull()
    expect(existsSync(join(root, '.harness-kit', 'sandbox-runs', 'e2e-run'))).toBe(false)
    expect(readFileSync(join(root, 'first.txt'), 'utf8')).not.toContain('synthetic-e2e-only')
  })
})
