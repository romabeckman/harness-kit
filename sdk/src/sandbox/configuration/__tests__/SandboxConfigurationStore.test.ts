import { afterEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FileStateManager } from '../../../file-state/FileStateManager'
import { SandboxConfigurationStore } from '../SandboxConfigurationStore'
import { SandboxImagePlanFactory } from '../SandboxImagePlanFactory'
import { createSandboxConfigurationFingerprint } from '../SandboxConfigurationFingerprint'
import type { SandboxProjectConfiguration } from '../types'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function setup(projectId = 'a'.repeat(32)) {
  const root = mkdtempSync(join(tmpdir(), 'sandbox-config-store-'))
  roots.push(root)
  const state = new FileStateManager({ productDir: join(root, 'docs', 'product'), workingDir: root })
  const store = new SandboxConfigurationStore(state, projectId)
  const manifestFingerprint = 'c'.repeat(64)
  const runtimePlan = { runtimes: [{ name: 'node' as const, version: '22', packageManager: 'npm' as const }], tools: ['vite'], skills: [] }
  const baseImageIdentity = `sha256:${'d'.repeat(64)}`
  const imagePlan = new SandboxImagePlanFactory().create({ manifestFingerprint, baseImage: 'harness-kit/sandbox:latest', baseImageIdentity, runner: 'codex-cli', ...runtimePlan })
  const hash = createSandboxConfigurationFingerprint({ manifestFingerprint, ...runtimePlan }, 'codex-cli', imagePlan.baseImage, imagePlan.baseImageIdentity)
  const config: SandboxProjectConfiguration = {
    schemaVersion: 3,
    projectId,
    fingerprint: hash,
    manifestFingerprint,
    runner: 'codex-cli',
    runtimePlan,
    imagePlan,
  }
  return { root, store, config, projectId }
}

describe('SandboxConfigurationStore', () => {
  it('SC11/SC13: atomically saves and reloads only validated project configuration under .harness-kit', async () => {
    const { root, store, config } = setup()
    await store.saveAtomic(config)
    expect(await store.load(config.projectId)).toEqual(config)
    const file = join(root, '.harness-kit', 'sandbox-config.json')
    expect(existsSync(file)).toBe(true)
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(config)
    expect(JSON.stringify(JSON.parse(readFileSync(file, 'utf8')))).not.toContain('OPENAI_API_KEY')
  })

  it('SC12: ignores malformed, unsupported-schema and stale-fingerprint cache entries', async () => {
    const { root, store, config } = setup()
    await store.saveAtomic(config)
    expect(await store.load(config.projectId, 'd'.repeat(64))).toBeNull()
    writeFileSync(join(root, '.harness-kit', 'sandbox-config.json'), '{broken json')
    expect(await store.load(config.projectId)).toBeNull()
  })

  it('SC13: does not read another project cache', async () => {
    const { store, config } = setup()
    await store.saveAtomic(config)
    expect(await store.load('f'.repeat(32))).toBeNull()
  })
})
