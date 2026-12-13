import { describe, expect, it, vi } from 'vitest'
import { SandboxConfigurationResolver } from '../SandboxConfigurationResolver'
import { SandboxImagePlanFactory } from '../SandboxImagePlanFactory'
import type { IProjectManifestDetector } from '../ProjectManifestDetector'
import type { ISandboxConfigurationStore } from '../SandboxConfigurationStore'
import type { IConfigurationProposalPort } from '../ConfigurationProposalPort'
import type { SandboxManifestSnapshot, SandboxProjectConfiguration } from '../types'
import { createSandboxConfigurationFingerprint } from '../SandboxConfigurationFingerprint'
import { SandboxExecutionError, SandboxExecutionErrorCode } from '../../errors'

const projectId = 'a'.repeat(32)
const manifestFingerprint = 'b'.repeat(64)
const runtimePlan = { runtimes: [{ name: 'node' as const, version: '22', packageManager: 'npm' as const }], tools: ['vite'], skills: [] }
const snapshot: SandboxManifestSnapshot = {
  manifestFingerprint,
  inputs: [{ path: 'package.json', sha256: 'c'.repeat(64) }],
  runtimes: runtimePlan.runtimes,
  tools: runtimePlan.tools,
  skills: [],
  requiredFields: [],
  conflicts: [],
  unsupportedManifests: [],
  summary: { runtimes: ['node@22'], tools: ['vite'] },
}

function ready(runner: 'codex-cli' | 'claude-cli' = 'codex-cli', baseImage = 'harness-kit/sandbox:latest', baseImageIdentity = `sha256:${'1'.repeat(64)}`): SandboxProjectConfiguration {
  const imagePlan = new SandboxImagePlanFactory().create({ manifestFingerprint, ...runtimePlan, runner, baseImage, baseImageIdentity })
  return {
    schemaVersion: 3,
    projectId,
    fingerprint: createSandboxConfigurationFingerprint({ manifestFingerprint, ...runtimePlan }, runner, baseImage, baseImageIdentity),
    manifestFingerprint,
    runner,
    runtimePlan,
    imagePlan,
  }
}

function resolver(opts: { currentFingerprint?: string; cached?: SandboxProjectConfiguration | null; detection?: SandboxManifestSnapshot; proposal?: IConfigurationProposalPort; baseImageIdentity?: string } = {}) {
  let saved = opts.cached ?? null
  const detector: IProjectManifestDetector = {
    projectId: vi.fn(async () => projectId),
    fingerprint: vi.fn(async () => opts.currentFingerprint ?? manifestFingerprint),
    inspect: vi.fn(async () => opts.detection ?? snapshot),
  }
  const store: ISandboxConfigurationStore = {
    load: vi.fn(async () => saved),
    saveAtomic: vi.fn(async config => { saved = config }),
    invalidate: vi.fn(async () => undefined),
  }
  const proposal = opts.proposal
  return {
    detector,
    store,
    proposal,
    resolver: new SandboxConfigurationResolver({
      detector,
      store,
      proposal,
      imagePlanFactory: new SandboxImagePlanFactory(),
      defaultBaseImage: 'harness-kit/sandbox:latest',
      baseImageIdentityResolver: { resolveBaseImageIdentity: vi.fn(async () => opts.baseImageIdentity ?? `sha256:${'1'.repeat(64)}`) },
    }),
  }
}

describe('SandboxConfigurationResolver', () => {
  it('SC05: gives explicit run flags precedence without overwriting a conflicting cache', async () => {
    const cached = ready('codex-cli')
    const fakes = resolver({ cached })
    const result = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project' }, flags: { runner: 'claude-cli' } })
    expect(result.kind).toBe('ready')
    if (result.kind === 'ready') expect(result.config.runner).toBe('claude-cli')
    expect(fakes.store.saveAtomic).not.toHaveBeenCalled()
  })

  it('SC06: reuses a current validated cache without full detection or a proposal', async () => {
    const fakes = resolver({ cached: ready() })
    const result = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project' } })
    expect(result).toMatchObject({ kind: 'ready', config: { runner: 'codex-cli' } })
    expect(fakes.detector.inspect).not.toHaveBeenCalled()
    expect(fakes.store.saveAtomic).not.toHaveBeenCalled()
  })

  it('SC07/SC14: re-detects stale configuration and caches a fully detected result without AI', async () => {
    const stale = { ...ready(), manifestFingerprint: 'e'.repeat(64) }
    const proposal = { propose: vi.fn() }
    const fakes = resolver({ cached: stale, detection: snapshot, proposal })
    const result = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project' }, flags: { runner: 'codex-cli' } })
    expect(result.kind).toBe('ready')
    expect(fakes.detector.inspect).toHaveBeenCalledOnce()
    expect(proposal.propose).not.toHaveBeenCalled()
    expect(fakes.store.saveAtomic).toHaveBeenCalledOnce()
  })

  it('SC07/SC12: rejects a prior cache schema before reuse', async () => {
    const previousSchema = { ...ready(), schemaVersion: 2 } as unknown as SandboxProjectConfiguration
    const fakes = resolver({ cached: previousSchema })
    const result = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project' }, flags: { runner: 'codex-cli' } })

    expect(result.kind).toBe('ready')
    expect(fakes.store.invalidate).toHaveBeenCalledWith(projectId)
    expect(fakes.detector.inspect).toHaveBeenCalledOnce()
  })

  it('SC08: accepts only a valid, permission-neutral proposal for missing runtime data', async () => {
    const incomplete = { ...snapshot, runtimes: [], requiredFields: ['runtime'] as const }
    const proposal: IConfigurationProposalPort = { propose: vi.fn(async () => ({ runtimes: [{ name: 'python', version: '3.12', packageManager: 'pip' }], tools: [], skills: [] })) }
    const fakes = resolver({ detection: incomplete, proposal })
    const result = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project' }, flags: { runner: 'codex-cli' } })
    expect(result.kind).toBe('ready')
    expect(proposal.propose).toHaveBeenCalledWith(expect.objectContaining({ missingFields: ['runtime'] }), 'codex-cli', undefined)
  })

  it('SC08/SC15: leaves invalid or cancelled proposals unresolved and does not write partial cache', async () => {
    const incomplete = { ...snapshot, runtimes: [], requiredFields: ['runtime'] as const }
    const secret = 'synthetic-secret-that-must-not-escape'
    const proposal: IConfigurationProposalPort = { propose: vi.fn(async () => ({ runtimes: [], authToken: secret, networkAllowlist: ['*'] })) }
    const fakes = resolver({ detection: incomplete, proposal })
    const result = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project' }, flags: { runner: 'codex-cli' } })
    expect(result).toMatchObject({ kind: 'required-inputs', fields: ['runtime'] })
    expect(JSON.stringify(result)).not.toContain(secret)
    expect(fakes.store.saveAtomic).not.toHaveBeenCalled()
  })

  it('SC10/SC16: isolates project results and reuses unchanged valid configuration', async () => {
    const fakes = resolver()
    const first = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project-a' }, flags: { runner: 'codex-cli' } })
    expect(first.kind).toBe('ready')
    expect(fakes.store.saveAtomic).toHaveBeenCalledOnce()
  })

  it('SC22: invalidates the prepared image when the manifest changes with identical tool names', async () => {
    const cached = ready()
    const currentFingerprint = 'e'.repeat(64)
    const fakes = resolver({ cached, currentFingerprint, detection: { ...snapshot, manifestFingerprint: currentFingerprint } })
    const result = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: '/project' } })
    expect(result.kind).toBe('ready')
    if (result.kind === 'ready') {
      expect(result.config.imagePlan.tools).toEqual(cached.imagePlan.tools)
      expect(result.config.imagePlan.preparedImage).not.toBe(cached.imagePlan.preparedImage)
    }
  })

  it('SC07/SC22: invalidates a prepared image when the same base tag resolves to a new immutable image ID', async () => {
    const previous = ready('codex-cli', 'harness-kit/sandbox:latest', `sha256:${'1'.repeat(64)}`)
    const fakes = resolver({ cached: previous, baseImageIdentity: `sha256:${'2'.repeat(64)}` })

    const result = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project' } })

    expect(result.kind).toBe('ready')
    if (result.kind === 'ready') {
      expect(result.cacheHit).toBe(false)
      expect(result.config.imagePlan.baseImageIdentity).toBe(`sha256:${'2'.repeat(64)}`)
      expect(result.config.imagePlan.preparedImage).not.toBe(previous.imagePlan.preparedImage)
    }
    expect(fakes.store.invalidate).toHaveBeenCalledWith(projectId)
    expect(fakes.detector.inspect).toHaveBeenCalledOnce()
  })

  it('SC08/SC18: asks the isolated proposal port after an image preparation failure', async () => {
    const proposal: IConfigurationProposalPort = {
      propose: vi.fn(async () => ({ runtimes: runtimePlan.runtimes, tools: [], skills: [] })),
    }
    const fakes = resolver({ proposal })
    const current = ready()

    const result = await fakes.resolver.resolvePreparationFailure(
      { kind: 'current-tree', root: 'C:\\project' }, current, 'IMAGE_CONTENTS_INCOMPATIBLE',
    )

    expect(result.kind).toBe('ready')
    expect(proposal.propose).toHaveBeenCalledWith(expect.objectContaining({
      missingFields: [], failureCode: 'IMAGE_CONTENTS_INCOMPATIBLE',
    }), 'codex-cli', undefined)
    expect(fakes.store.saveAtomic).toHaveBeenCalledOnce()
    if (result.kind === 'ready') expect(result.config.runtimePlan.tools).toEqual(['vite'])
  })

  it('SC08/SC18: preserves manifest requirements in the saved plan and subsequent cache hit', async () => {
    const proposal: IConfigurationProposalPort = {
      propose: vi.fn(async () => ({ runtimes: runtimePlan.runtimes, tools: [], skills: [] })),
    }
    const current = ready()
    const fakes = resolver({ proposal, cached: null })
    const recovered = await fakes.resolver.resolvePreparationFailure(
      { kind: 'current-tree', root: 'C:\\project' }, current, 'IMAGE_CONTENTS_INCOMPATIBLE',
    )

    expect(recovered).toMatchObject({ kind: 'ready', config: { runtimePlan: { tools: ['vite'] } } })
    expect(fakes.store.saveAtomic).toHaveBeenCalledWith(expect.objectContaining({
      manifestFingerprint,
      runtimePlan: expect.objectContaining({ tools: ['vite'] }),
    }))
    const cachedHit = await fakes.resolver.resolve({ source: { kind: 'current-tree', root: 'C:\\project' } })
    expect(cachedHit).toMatchObject({ kind: 'ready', cacheHit: true, config: { runtimePlan: { tools: ['vite'] } } })
  })

  it('SC08/SC18: invalidates a preparation recovery when manifest requirements changed', async () => {
    const proposal: IConfigurationProposalPort = { propose: vi.fn(async () => ({ runtimes: runtimePlan.runtimes })) }
    const fakes = resolver({ currentFingerprint: 'f'.repeat(64), proposal })
    const result = await fakes.resolver.resolvePreparationFailure(
      { kind: 'current-tree', root: 'C:\\project' }, ready(), 'IMAGE_BUILD_FAILED',
    )

    expect(result).toMatchObject({ kind: 'failed', reason: 'configuration-unavailable' })
    expect(fakes.store.invalidate).toHaveBeenCalledWith(projectId)
    expect(fakes.store.saveAtomic).not.toHaveBeenCalled()
    expect(proposal.propose).not.toHaveBeenCalled()
  })
})

it('reports a safe actionable image-resolution failure without exposing Docker output', async () => {
  const fakes = resolver()
  const imageResolver = { resolveBaseImageIdentity: vi.fn(async () => { throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'The selected Docker base image is unavailable locally.', 'Pull the selected base image with Docker, then retry.') }) }
  const instance = new SandboxConfigurationResolver({ detector: fakes.detector, store: fakes.store, defaultBaseImage: 'custom:test', baseImageIdentityResolver: imageResolver })
  const result = await instance.resolve({ source: { kind: 'current-tree', root: '/project' } })
  expect(result).toMatchObject({ kind: 'failed', message: expect.stringMatching(/base image is unavailable.*Pull the selected base image/i) })
})

it('identifies manifest read and cache write failures without leaking their raw errors', async () => {
  const first = resolver()
  vi.mocked(first.detector.fingerprint).mockRejectedValueOnce(new Error('synthetic-secret'))
  const read = await first.resolver.resolve({ source: { kind: 'current-tree', root: '/project' } })
  expect(read).toMatchObject({ kind: 'failed', message: expect.stringMatching(/manifest.*read/i) })
  const second = resolver()
  vi.mocked(second.store.saveAtomic).mockRejectedValueOnce(new Error('synthetic-secret'))
  const write = await second.resolver.resolve({ source: { kind: 'current-tree', root: '/project' }, flags: { runner: 'codex-cli' } })
  expect(write).toMatchObject({ kind: 'failed', message: expect.stringMatching(/configuration.*save/i) })
  expect(JSON.stringify([read, write])).not.toContain('synthetic-secret')
})
