import { describe, expect, it, vi } from 'vitest'
import { SandboxConfigurationAiFallback } from '../SandboxConfigurationAiFallback'
import type { SandboxRunContext } from '../../SandboxRunCoordinator'
import type { IAgentRunner } from '../../../agent-runner/IAgentRunner'

function context(): SandboxRunContext {
  return {
    runner: 'codex-cli',
    workspace: { runId: 'run-1', projectId: 'project-1', hostStage: '/tmp/stage', containerRoot: '/workspace', sourceDigest: 'digest', exclusions: { files: 0, directories: 0 } },
    sandbox: { id: 'sandbox-1', projectId: 'project-1', containerRoot: '/workspace', networkName: 'net', image: 'bootstrap:test' },
    authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-one-run-grant' } },
    processExecutor: { execute: vi.fn() },
  }
}

describe('SandboxConfigurationAiFallback', () => {
  it('SC18/SC20/SC30: verifies the bootstrap image, invokes only through F001 and disposes the fresh grant context', async () => {
    const sandbox = context()
    const preflight = { execute: vi.fn(async () => ({ runner: 'codex-cli' as const, image: 'bootstrap:test' })) }
    const coordinator = { create: vi.fn(async () => sandbox), dispose: vi.fn(async () => undefined) }
    const signal = new AbortController().signal
    const run = vi.fn(async (invocation: any, options: any) => {
      expect(invocation.phaseKey).toBe('configuration')
      expect(invocation.workspacePath).toBe('/tmp/stage')
      expect(options.signal).toBe(signal)
      expect(invocation.prompt).not.toContain('synthetic-one-run-grant')
      return { raw: '{"runtimes":[{"name":"node","version":"22"}],"tools":[],"skills":[]}', stdout: '{"runtimes":[{"name":"node","version":"22"}],"tools":[],"skills":[]}' }
    })
    const adapter = new SandboxConfigurationAiFallback({
      preflight,
      coordinator,
      image: 'bootstrap:test',
      model: 'test-model',
      createRunner: vi.fn(() => ({ run } as unknown as IAgentRunner)),
    })

    const result = await adapter.propose({
      manifestSummary: { runtimes: [], tools: [] },
      missingFields: ['runtime'],
      source: { kind: 'current-tree', root: '/project' },
    }, 'codex-cli', signal)

    expect(preflight.execute).toHaveBeenCalledWith({ runner: 'codex-cli', image: 'bootstrap:test', interactive: false })
    expect(coordinator.create).toHaveBeenCalledWith(expect.objectContaining({
      runner: 'codex-cli', image: 'bootstrap:test', prepared: { runner: 'codex-cli', image: 'bootstrap:test' },
      source: { kind: 'current-tree', root: '/project' }, interactive: false,
    }))
    expect(result).toEqual({ runtimes: [{ name: 'node', version: '22' }], tools: [], skills: [] })
    expect(run).toHaveBeenCalledOnce()
    expect(coordinator.dispose).toHaveBeenCalledWith(sandbox)
  })

  it('SC18/SC28: rejects unavailable model without host execution and reports no proposal', async () => {
    const preflight = { execute: vi.fn() }
    const coordinator = { create: vi.fn(), dispose: vi.fn() }
    const adapter = new SandboxConfigurationAiFallback({ preflight, coordinator, image: 'bootstrap:test' })
    await expect(adapter.propose({ manifestSummary: {}, missingFields: ['runtime'], source: { kind: 'current-tree', root: '/project' } }, 'codex-cli'))
      .rejects.toThrow('no configured model')
    expect(preflight.execute).not.toHaveBeenCalled()
    expect(coordinator.create).not.toHaveBeenCalled()
  })

  it('SC30: aborts before Docker preparation when the caller signal is cancelled', async () => {
    const preflight = { execute: vi.fn() }
    const coordinator = { create: vi.fn(), dispose: vi.fn() }
    const adapter = new SandboxConfigurationAiFallback({ preflight, coordinator, image: 'bootstrap:test', model: 'test-model' })
    const controller = new AbortController()
    controller.abort()
    await expect(adapter.propose({ manifestSummary: {}, missingFields: ['runtime'], source: { kind: 'current-tree', root: '/project' } }, 'codex-cli', controller.signal))
      .rejects.toThrow('cancelled')
    expect(preflight.execute).not.toHaveBeenCalled()
  })
})

it('prepares the selected runner image before using AI to resolve missing inputs', async () => {
  const sandbox = context()
  const preflight = { execute: vi.fn(async () => ({ runner: 'codex-cli' as const, image: 'prepared:test' })) }
  const coordinator = { create: vi.fn(async () => sandbox), dispose: vi.fn(async () => undefined) }
  const prepareImage = vi.fn(async () => 'prepared:test')
  const run = vi.fn(async () => ({ raw: '{}', stdout: '{}' }))
  const adapter = new SandboxConfigurationAiFallback({ preflight, coordinator, image: 'base:test', model: 'test', prepareImage, createRunner: () => ({ run } as unknown as IAgentRunner) })
  await adapter.propose({ manifestSummary: {}, missingFields: ['runtime'], source: { kind: 'current-tree', root: '/project' } }, 'codex-cli')
  expect(prepareImage).toHaveBeenCalledWith('codex-cli', undefined)
  expect(preflight.execute).toHaveBeenCalledWith({ runner: 'codex-cli', image: 'prepared:test', interactive: false })
  expect(coordinator.create).toHaveBeenCalledWith(expect.objectContaining({ image: 'prepared:test' }))
})
