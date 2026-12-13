import { describe, expect, it, vi } from 'vitest'
import type { IDockerResourceInventory, INetworkBlockDiagnostics } from '../ports'
import { EnvironmentAuthHealthDiagnostics, SandboxDiagnosticsService } from '../SandboxDiagnosticsService'
import { SandboxLogRedactor } from '../SandboxLogRedactor'

describe('SandboxDiagnosticsService', () => {
  const summary = { projectRoot: '/tmp/project', projectId: 'project-1', runId: 'run-1', provider: 'docker' as const, state: 'pending' as const, manifestHealth: 'valid' as const, pendingWork: true, containerId: 'a'.repeat(64) }

  it('reports proxy failures distinctly from blocked destinations', async () => {
    const docker = { diagnose: async () => ({ state: 'ready' as const }) }
    const auth = { inspect: async () => 'available' as const }
    const network: INetworkBlockDiagnostics = {
      list: async () => [],
      listProxyFailures: async (_root, runId) => runId === 'run-1' ? [{ phase: 'development', reason: 'start-failed' }] : [],
    }
    const resources: IDockerResourceInventory = { listCandidates: async () => [], inspect: async () => null, logs: async () => '', removeOwned: async () => undefined }
    const result = await new SandboxDiagnosticsService(docker, auth, network, resources).diagnose('/tmp/project', summary)
    expect(result).toContainEqual(expect.objectContaining({ category: 'network', status: 'proxy-start-failed', phase: 'development' }))
    expect(result).not.toContainEqual(expect.objectContaining({ status: 'no-recorded-blocks' }))
  })

  it('U07 distinguishes missing Docker CLI, daemon and permissions without installing software', async () => {
    for (const state of ['missing-cli', 'daemon-unavailable', 'permission-error'] as const) {
      const dockerHealth = { diagnose: vi.fn(async () => ({ state })) }
      const auth = { inspect: vi.fn(async () => 'needs-interaction' as const) }
      const network: INetworkBlockDiagnostics = { list: async () => [] }
      const resources: IDockerResourceInventory = { listCandidates: async () => [], inspect: async () => null, logs: async () => '', removeOwned: async () => undefined }
      const result = await new SandboxDiagnosticsService(dockerHealth, auth, network, resources).diagnose('/tmp/project', summary, 'claude-cli')
      expect(result[0].status).toBe(state)
      expect(result[0].guidance).not.toMatch(/install automatically|credential|token/i)
    }
  })

  it('U08 reports interaction and phase-specific blocked destination without widening policy', async () => {
    const dockerHealth = { diagnose: async () => ({ state: 'ready' as const }) }
    const auth = { inspect: async () => 'needs-interaction' as const }
    const network: INetworkBlockDiagnostics = { list: async () => [{ phase: 'development', destination: 'api.example:443', reason: 'destination-not-allowed' }] }
    const resources: IDockerResourceInventory = { listCandidates: async () => [], inspect: async () => null, logs: async () => '', removeOwned: async () => undefined }
    const result = await new SandboxDiagnosticsService(dockerHealth, auth, network, resources).diagnose('/tmp/project', summary, 'claude-cli')
    expect(result).toContainEqual(expect.objectContaining({ category: 'authentication', status: 'needs-interaction' }))
    expect(result).toContainEqual(expect.objectContaining({ category: 'network', phase: 'development', destination: 'api.example:443', status: 'blocked' }))
    expect(JSON.stringify(result)).not.toContain('api-key-value')
  })

  it('U09 bounds, redacts and omits unsafe log lines', () => {
    const result = SandboxLogRedactor.redact([
      'ordinary output',
      ...Array.from({ length: 120 }, (_, index) => `line-${index}`),
      'Authorization: Bearer synthetic-token-value-123456789',
      'api_key=synthetic-secret-value-123456789',
      '-----BEGIN PRIVATE KEY-----synthetic-material',
    ].join('\n'), 100)
    expect(result.lines.length).toBeLessThanOrEqual(100)
    expect(result.omitted).toBeGreaterThan(20)
    expect(result.lines.join('\n')).not.toContain('synthetic-token-value')
    expect(result.lines.join('\n')).not.toContain('synthetic-secret-value')
    expect(result.lines.join('\n')).not.toContain('PRIVATE KEY')
  })

  it('auth health only checks whether an explicitly supported variable is present', async () => {
    expect(await new EnvironmentAuthHealthDiagnostics({}).inspect('claude-cli')).toBe('needs-interaction')
    expect(await new EnvironmentAuthHealthDiagnostics({ ANTHROPIC_API_KEY: 'synthetic-test-value' }).inspect('claude-cli')).toBe('available')
  })
})
