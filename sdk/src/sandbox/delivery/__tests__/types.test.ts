import { describe, expect, it } from 'vitest'
import { assertDeliverablePath, normalizeDeliveryPath, resolveSandboxDeliveryMode, validateRunManifest } from '../types'

describe('sandbox delivery contracts', () => {
  it('SC01: defaults delivery mode to auto and accepts every supported mode', () => {
    expect(resolveSandboxDeliveryMode(undefined)).toBe('auto')
    expect(['auto', 'manual', 'branch', 'patch'].map(resolveSandboxDeliveryMode)).toEqual(['auto', 'manual', 'branch', 'patch'])
    expect(() => resolveSandboxDeliveryMode('push')).toThrow(/delivery mode/i)
  })

  it('SC02/SC34: rejects absolute, traversal, drive and separator-smuggling paths', () => {
    for (const unsafe of ['/outside.txt', '../outside.txt', 'nested/../../outside', 'C:\\outside.txt', 'nested\\file', 'nested/file:stream', 'nested/CON.txt', 'foo.']) {
      expect(() => normalizeDeliveryPath(unsafe)).toThrow(/path/i)
    }
    expect(() => assertDeliverablePath('.harness-kit/sandbox-runs/run/manifest.json')).toThrow(/protected/i)
    expect(normalizeDeliveryPath('nested/file.ts')).toBe('nested/file.ts')
  })

  it('SC13/SC35: rejects secrets and runner sessions from persisted run manifests', () => {
    const manifest = {
      schemaVersion: 1,
      projectId: 'a'.repeat(32),
      runId: 'run-1',
      sourceRoot: 'C:\\project',
      workspace: { runId: 'run-1', projectId: 'a'.repeat(32), hostStage: 'C:\\tmp\\stage', containerRoot: '/workspace', sourceDigest: 'b'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'container-1', projectId: 'a'.repeat(32), containerRoot: '/workspace', networkName: 'network-1', image: 'fixture:latest' },
      image: 'fixture:latest', runner: 'codex-cli', deliveryMode: 'auto', baselineRoot: 'C:\\tmp\\baseline',
      status: 'pending', checkpoints: [], deliveries: [], createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
    }
    expect(validateRunManifest(manifest).ok).toBe(true)
    expect(validateRunManifest({ ...manifest, workspace: { ...manifest.workspace, sourceRevision: 'not-a-commit' } }).ok).toBe(false)
    expect(validateRunManifest({ ...manifest, authGrant: { token: 'synthetic-only' } }).ok).toBe(false)
    expect(validateRunManifest({ ...manifest, runnerSession: { id: 'synthetic-session' } }).ok).toBe(false)
  })
})
