import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { FileStateManager } from '../../../file-state/FileStateManager'
import { SandboxRunRecoveryStore } from '../../delivery/SandboxRunRecoveryStore'
import { SandboxRecoveryInventory } from '../SandboxRecoveryInventory'
import { makeManifest } from './fixtures'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('SandboxRecoveryInventory', () => {
  it('keeps a corrupt manifest visible as invalid without rewriting it', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'recovery-inventory-invalid-'))
    roots.push(root)
    const state = new FileStateManager({ productDir: path.join(root, 'docs', 'product'), workingDir: root })
    state.saveSandboxRunManifestAtomic('bad-run', '{broken')
    const before = state.loadSandboxRunManifest('bad-run')
    const result = await new SandboxRecoveryInventory(state).listAll(root)
    expect(result).toMatchObject([{ kind: 'invalid', runId: 'bad-run', reason: 'invalid-json' }])
    expect(state.loadSandboxRunManifest('bad-run')).toBe(before)
  })

  it('distinguishes missing records and preserves pending manifest and stage bytes', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'recovery-inventory-pending-'))
    roots.push(root)
    const manifest = makeManifest(root)
    const state = new FileStateManager({ productDir: path.join(root, 'docs', 'product'), workingDir: root })
    await new SandboxRunRecoveryStore(state).saveAtomic(manifest)
    state.listSandboxRunIds = () => ['run-1', 'missing-run']
    const bytes = state.loadSandboxRunManifest('run-1')
    const stageBytes = 'pending-stage'
    writeFileSync(path.join(manifest.workspace.hostStage, 'work.txt'), stageBytes)
    const result = await new SandboxRecoveryInventory(state).listAll(manifest.sourceRoot)
    expect(result.map(item => item.kind)).toEqual(['valid', 'missing'])
    expect(state.loadSandboxRunManifest('run-1')).toBe(bytes)
    expect(await import('node:fs/promises').then(fs => fs.readFile(path.join(manifest.workspace.hostStage, 'work.txt'), 'utf8'))).toBe(stageBytes)
  })
})
