import { afterEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FileStateManager } from '../../../file-state/FileStateManager'
import { SandboxRunRecoveryStore } from '../SandboxRunRecoveryStore'
import type { SandboxRunManifest } from '../types'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function createManifest(): SandboxRunManifest {
  const root = roots[0]
  return {
    schemaVersion: 1,
    projectId: 'a'.repeat(32),
    runId: 'run-1',
    sourceRoot: root,
    workspace: { runId: 'run-1', projectId: 'a'.repeat(32), hostStage: join(root, 'stage'), containerRoot: '/workspace', sourceDigest: 'b'.repeat(64), exclusions: { files: 0, directories: 0 } },
    sandbox: { id: 'container-1', projectId: 'a'.repeat(32), containerRoot: '/workspace', networkName: 'network-1', image: 'fixture:latest' },
    image: 'fixture:latest', runner: 'codex-cli', deliveryMode: 'auto', baselineRoot: join(root, 'baseline'),
    status: 'pending', checkpoints: [], deliveries: [], createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
  }
}

describe('SandboxRunRecoveryStore', () => {
  it('SC12/SC13/SC21: atomically persists resumable state without grants or sessions', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-recovery-store-'))
    roots.push(root)
    const store = new SandboxRunRecoveryStore(new FileStateManager({ productDir: join(root, 'docs', 'product'), workingDir: root }))
    const manifest = createManifest()

    await store.saveAtomic(manifest)

    expect(await store.load('run-1')).toEqual(manifest)
    expect(await store.listPending()).toEqual([manifest])
    expect(existsSync(join(root, '.harness-kit', 'sandbox-runs', 'run-1', 'manifest.json'))).toBe(true)
    await expect(store.saveAtomic({ ...manifest, authGrant: { token: 'synthetic' } } as any)).rejects.toThrow(/invalid/i)
  })
})
