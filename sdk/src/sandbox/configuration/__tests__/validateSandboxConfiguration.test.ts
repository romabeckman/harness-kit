import { describe, expect, it } from 'vitest'
import { createSandboxConfigurationFingerprint } from '../SandboxConfigurationFingerprint'
import { validateSandboxConfiguration } from '../validateSandboxConfiguration'
import type { SandboxProjectConfiguration } from '../types'

function config(overrides: Partial<SandboxProjectConfiguration> = {}): SandboxProjectConfiguration {
  const baseImage = 'harness-kit/sandbox:latest'
  const runtimePlan = { runtimes: [{ name: 'node' as const, version: '22' }], tools: ['npm'], skills: [] }
  const manifestFingerprint = 'c'.repeat(64)
  const baseImageIdentity = `sha256:${'e'.repeat(64)}`
  const imageFingerprint = createSandboxConfigurationFingerprint({ manifestFingerprint: '0'.repeat(64), ...runtimePlan }, 'codex-cli', baseImage, baseImageIdentity)
  const fingerprint = createSandboxConfigurationFingerprint({ manifestFingerprint, ...runtimePlan }, 'codex-cli', baseImage, baseImageIdentity)
  const imagePlan = { ...runtimePlan, baseImage, baseImageIdentity, preparedImage: `harness-kit/sandbox-config:${imageFingerprint.slice(0, 32)}`, runner: 'codex-cli' as const, fingerprint: imageFingerprint }
  return {
    schemaVersion: 3,
    projectId: 'b'.repeat(32),
    fingerprint,
    manifestFingerprint,
    runner: 'codex-cli',
    runtimePlan: { runtimes: [{ name: 'node', version: '22' }], tools: ['npm'], skills: [] },
    imagePlan,
    ...overrides,
  }
}

describe('sandbox configuration contracts', () => {
  it('SC01/SC02: fingerprints normalized inputs, runner and image profile deterministically', () => {
    const snapshot = { manifestFingerprint: 'd'.repeat(64), runtimes: [{ name: 'node' as const, version: '22' }], tools: ['npm', 'vite'], skills: [] }
    const identity = `sha256:${'e'.repeat(64)}`
    const first = createSandboxConfigurationFingerprint(snapshot, 'codex-cli', 'harness-kit/sandbox:latest', identity)
    expect(createSandboxConfigurationFingerprint(snapshot, 'codex-cli', 'harness-kit/sandbox:latest', identity)).toBe(first)
    expect(createSandboxConfigurationFingerprint({ ...snapshot, runtimes: [{ name: 'node', version: '20' }] }, 'codex-cli', 'harness-kit/sandbox:latest', identity)).not.toBe(first)
    expect(createSandboxConfigurationFingerprint(snapshot, 'claude-cli', 'harness-kit/sandbox:latest', identity)).not.toBe(first)
    expect(createSandboxConfigurationFingerprint(snapshot, 'codex-cli', 'harness-kit/sandbox:latest', `sha256:${'f'.repeat(64)}`)).not.toBe(first)
    expect(first).not.toContain('synthetic')
  })

  it('SC03: rejects missing runtime, unsupported runner and invalid schema', () => {
    expect(validateSandboxConfiguration(config({ runtimePlan: { runtimes: [], tools: [], skills: [] } })).ok).toBe(false)
    expect(validateSandboxConfiguration(config({ schemaVersion: 99 as 3 })).ok).toBe(false)
    expect(validateSandboxConfiguration(config({ runner: 'cursor-cli' as any })).ok).toBe(false)
    expect(validateSandboxConfiguration(config({ runtimePlan: { runtimes: [{ name: 'python', version: '3.12' }], tools: [], skills: [] } })).ok).toBe(false)
  })

  it('SC04/SC29: rejects secret and invocation-only fields without echoing values', () => {
    const secret = 'synthetic-do-not-persist'
    const candidate = { ...config(), authGrant: { env: { OPENAI_API_KEY: secret } }, networkAllowlist: ['https://example.test'] }
    const result = validateSandboxConfiguration(candidate)
    expect(result.ok).toBe(false)
    expect(JSON.stringify(result)).not.toContain(secret)
  })
})
