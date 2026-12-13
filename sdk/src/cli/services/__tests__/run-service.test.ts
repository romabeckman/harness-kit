import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { QaRunStore } from '../../../qa/services/QaRunStore'
import type { QaPlan, QaRun } from '../../../qa/types'
import { AgentRunnerFactory } from '../../../agent-runner/AgentRunnerFactory'
import type { IAgentRunner } from '../../../agent-runner/IAgentRunner'
import { FileStateManager } from '../../../file-state/FileStateManager'
import { resolveResetOptions, cmdRun } from '../run-service'
import { parseRunArgs } from '../../utils/run-args-parser'
import type { SandboxRunContext } from '../../../sandbox/SandboxRunCoordinator'
import type { SandboxRunRuntime } from '../run-service'
import { ProjectManifestDetector } from '../../../sandbox/configuration/ProjectManifestDetector'
import { SandboxConfigurationResolver } from '../../../sandbox/configuration/SandboxConfigurationResolver'
import { SandboxConfigurationStore } from '../../../sandbox/configuration/SandboxConfigurationStore'
import { SandboxConfigurationAiFallback } from '../../../sandbox/configuration/SandboxConfigurationAiFallback'
import { SandboxFeatureDeliverySession } from '../../../sandbox/delivery/SandboxFeatureDeliverySession'
import { SandboxRunOwnershipLock } from '../../../sandbox/delivery/SandboxRunOwnershipLock'
import { Complexity, Phase } from '../../../orchestrator/types'

const prompts = vi.hoisted(() => ({ select: vi.fn(), input: vi.fn() }))
const orchestrator = vi.hoisted(() => ({ run: vi.fn(), tokenReport: vi.fn(), getState: vi.fn(), applySteeringActions: vi.fn(), configure: vi.fn() }))

vi.mock('@inquirer/prompts', () => prompts)
vi.mock('../../../orchestrator/HarnessOrchestrator', () => ({
  HarnessOrchestrator: class {
    constructor(config: unknown) {
      orchestrator.configure(config)
      Object.assign(this, orchestrator)
    }
  },
}))

describe('run service QA correction', () => {
  const workspaces: string[] = []

  afterEach(() => {
    for (const workspace of workspaces.splice(0)) rmSync(workspace, { recursive: true, force: true })
  })

  it('rejects delivery flags outside sandbox mode before prompting or creating a runner', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-delivery-flags-'))
    workspaces.push(workspace)
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create')
    await expect(cmdRun(workspace, ['--sandbox-delivery', 'patch'])).rejects.toThrow(/require --sandbox/i)
    expect(createRunner).not.toHaveBeenCalled()
    expect(prompts.select).not.toHaveBeenCalled()
    createRunner.mockRestore()
  })

  it('SC23/SC31: selects patch delivery through the CLI and leaves its pending run recoverable', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-delivery-'))
    workspaces.push(workspace)
    const stage = join(workspace, 'stage')
    mkdirSync(stage)
    const context = {
      runner: 'codex-cli',
      workspace: { runId: 'cli-run', projectId: 'cli-project', hostStage: stage, containerRoot: '/workspace', sourceDigest: 'a'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'cli-sandbox', projectId: 'cli-project', containerRoot: '/workspace', networkName: 'cli-network', image: 'test/image:latest' },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-only-grant' } },
      processExecutor: { execute: vi.fn() },
    } as SandboxRunContext
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn().mockResolvedValue({ runner: 'codex-cli', image: 'test/image:latest' }) },
      coordinator: { create: vi.fn().mockResolvedValue(context), dispose: vi.fn() },
      authBroker: { prepare: vi.fn().mockResolvedValue(context.authGrant), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'test/image:latest',
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockImplementation(async () => {
      await expect(SandboxRunOwnershipLock.acquire(workspace, 'cli-run'))
        .rejects.toMatchObject({ code: 'SANDBOX_RUN_BUSY' })
    })
    try {
      await cmdRun(workspace, [
        '--sandbox', '--sandbox-delivery', 'patch', '--agent', 'codex-cli', '--reset', '--mode', 'quick',
        '--scope', 'delivery CLI', '--path', workspace,
      ], undefined, { sandboxRuntime: runtime })

      const manifest = JSON.parse(readFileSync(join(workspace, '.harness-kit', 'sandbox-runs', 'cli-run', 'manifest.json'), 'utf8'))
      expect(manifest.deliveryMode).toBe('patch')
      expect(orchestrator.configure).toHaveBeenLastCalledWith(expect.objectContaining({ featureDelivery: expect.any(Object) }))
      expect(runtime.coordinator.dispose).not.toHaveBeenCalledWith(context)
      expect(runtime.authBroker.revoke).toHaveBeenCalledWith(context.authGrant)
      const released = await SandboxRunOwnershipLock.acquire(workspace, 'cli-run')
      await released.release()
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('SC30: resumes a selected pending sandbox run with a fresh grant and retained stage', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-resume-'))
    workspaces.push(workspace)
    const productDir = join(workspace, 'docs', 'product')
    const fsm = new FileStateManager({ productDir, workingDir: workspace })
    fsm.ensureProductFiles({ scope: 'resume sandbox run', projectPaths: [workspace], complexity: Complexity.AUTO } as any)
    const stage = join(workspace, 'harness-kit-workspace-resume')
    mkdirSync(stage)
    writeFileSync(join(stage, 'file.txt'), 'retained feature work')
    const retainedContext = {
      runner: 'codex-cli',
      workspace: { runId: 'resume-run', projectId: 'resume-project', hostStage: stage, containerRoot: '/workspace', sourceDigest: 'a'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'original-container', projectId: 'resume-project', containerRoot: '/workspace', networkName: 'resume-network', image: 'resume/image:stable' },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'old synthetic grant' } },
      processExecutor: { execute: vi.fn() },
    } as SandboxRunContext
    await SandboxFeatureDeliverySession.create({
      projectRoot: workspace, sourceRoot: workspace, run: retainedContext, mode: 'auto', manualApproval: { approve: async () => false },
    })
    const resumedContext = { ...retainedContext, sandbox: { ...retainedContext.sandbox, id: 'new-container' }, authGrant: { runner: 'codex-cli' as const, env: { OPENAI_API_KEY: 'fresh synthetic grant' } } }
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn().mockResolvedValue({ runner: 'codex-cli', image: 'resume/image:stable' }) },
      coordinator: { create: vi.fn(), resume: vi.fn().mockResolvedValue(resumedContext), dispose: vi.fn(), preserve: vi.fn() },
      authBroker: { prepare: vi.fn().mockResolvedValue(resumedContext.authGrant), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'resume/image:stable',
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    orchestrator.getState.mockReset().mockReturnValue({ currentPhase: Phase.DEVELOPMENT, activeFeatureId: null, completedCycles: 0 })
    prompts.input.mockReset().mockResolvedValue('')
    try {
      await cmdRun(workspace, ['--sandbox', '--sandbox-run', 'resume-run', '--mode', 'quick'], undefined, { sandboxRuntime: runtime })

      expect(runtime.authBroker.prepare).toHaveBeenCalledWith('codex-cli')
      expect(runtime.coordinator.resume).toHaveBeenCalledWith(expect.objectContaining({
        workspace: retainedContext.workspace,
        sandbox: retainedContext.sandbox,
        authGrant: resumedContext.authGrant,
      }))
      expect(runtime.coordinator.create).not.toHaveBeenCalled()
      expect(runtime.coordinator.preserve).toHaveBeenCalledWith(resumedContext)
      expect(readFileSync(join(stage, 'file.txt'), 'utf8')).toBe('retained feature work')
      expect(JSON.parse(readFileSync(join(workspace, '.harness-kit', 'sandbox-runs', 'resume-run', 'manifest.json'), 'utf8')).sandbox.id).toBe('new-container')
      expect(readFileSync(join(workspace, '.harness-kit', 'sandbox-runs', 'resume-run', 'manifest.json'), 'utf8')).not.toContain('fresh synthetic grant')
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('SC32: rejects a concurrent resume while the first process owns the pending run', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-concurrent-resume-'))
    workspaces.push(workspace)
    const productDir = join(workspace, 'docs', 'product')
    const fsm = new FileStateManager({ productDir, workingDir: workspace })
    fsm.ensureProductFiles({ scope: 'concurrent resume', projectPaths: [workspace], complexity: Complexity.AUTO } as any)
    const stage = join(workspace, 'harness-kit-workspace-concurrent')
    mkdirSync(stage)
    writeFileSync(join(stage, 'file.txt'), 'retained concurrent work')
    const retainedContext = {
      runner: 'codex-cli',
      workspace: { runId: 'concurrent-run', projectId: 'concurrent-project', hostStage: stage, containerRoot: '/workspace', sourceDigest: 'a'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'original-container', projectId: 'concurrent-project', containerRoot: '/workspace', networkName: 'concurrent-network', image: 'resume/image:stable' },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic concurrent grant' } },
      processExecutor: { execute: vi.fn() },
    } as SandboxRunContext
    await SandboxFeatureDeliverySession.create({
      projectRoot: workspace, sourceRoot: workspace, run: retainedContext, mode: 'auto', manualApproval: { approve: async () => false },
    })
    const resumedContext = { ...retainedContext, sandbox: { ...retainedContext.sandbox, id: 'replacement-container' } }
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn().mockResolvedValue({ runner: 'codex-cli', image: 'resume/image:stable' }) },
      coordinator: { create: vi.fn(), resume: vi.fn().mockResolvedValue(resumedContext), dispose: vi.fn(), preserve: vi.fn() },
      authBroker: { prepare: vi.fn().mockResolvedValue(resumedContext.authGrant), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'resume/image:stable',
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    let signalStarted!: () => void
    let finishRun!: () => void
    const started = new Promise<void>(resolve => { signalStarted = resolve })
    const runGate = new Promise<void>(resolve => { finishRun = resolve })
    orchestrator.run.mockReset().mockImplementation(() => {
      signalStarted()
      return runGate
    })
    orchestrator.getState.mockReset().mockReturnValue({ currentPhase: Phase.DEVELOPMENT, activeFeatureId: null, completedCycles: 0 })
    prompts.input.mockReset().mockResolvedValue('')
    const args = ['--sandbox', '--sandbox-run', 'concurrent-run', '--mode', 'quick']
    let first: Promise<void> | undefined
    try {
      first = cmdRun(workspace, args, undefined, { sandboxRuntime: runtime })
      await started

      await expect(cmdRun(workspace, args, undefined, { sandboxRuntime: runtime }))
        .rejects.toMatchObject({ code: 'SANDBOX_RUN_BUSY' })
      expect(runtime.coordinator.resume).toHaveBeenCalledTimes(1)
      expect(runtime.authBroker.revoke).toHaveBeenCalledWith(resumedContext.authGrant)

      finishRun()
      await first
      const lock = await SandboxRunOwnershipLock.acquire(workspace, 'concurrent-run')
      await lock.release()
    } finally {
      finishRun()
      await first?.catch(() => undefined)
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('SC33: preserves the pending stage after manifest persistence fails and retries after recovery', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-persist-retry-'))
    workspaces.push(workspace)
    const productDir = join(workspace, 'docs', 'product')
    const fsm = new FileStateManager({ productDir, workingDir: workspace })
    fsm.ensureProductFiles({ scope: 'recovery persistence retry', projectPaths: [workspace], complexity: Complexity.AUTO } as any)
    const stage = join(workspace, 'harness-kit-workspace-persist-retry')
    mkdirSync(stage)
    writeFileSync(join(stage, 'file.txt'), 'pending recovery content')
    const retainedContext = {
      runner: 'codex-cli',
      workspace: { runId: 'persist-retry-run', projectId: 'persist-project', hostStage: stage, containerRoot: '/workspace', sourceDigest: 'a'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'original-container', projectId: 'persist-project', containerRoot: '/workspace', networkName: 'persist-network', image: 'resume/image:stable' },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic old grant' } },
      processExecutor: { execute: vi.fn() },
    } as SandboxRunContext
    await SandboxFeatureDeliverySession.create({
      projectRoot: workspace, sourceRoot: workspace, run: retainedContext, mode: 'auto', manualApproval: { approve: async () => false },
    })
    const resumedContext = { ...retainedContext, sandbox: { ...retainedContext.sandbox, id: 'replacement-container' } }
    const runtime: SandboxRunRuntime = {
      provider: { stop: vi.fn().mockResolvedValue(undefined), diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn().mockResolvedValue({ runner: 'codex-cli', image: 'resume/image:stable' }) },
      coordinator: { create: vi.fn(), resume: vi.fn().mockResolvedValue(resumedContext), dispose: vi.fn(), preserve: vi.fn() },
      authBroker: { prepare: vi.fn().mockResolvedValue(resumedContext.authGrant), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'resume/image:stable',
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    orchestrator.getState.mockReset().mockReturnValue({ currentPhase: Phase.DEVELOPMENT, activeFeatureId: null, completedCycles: 0 })
    prompts.input.mockReset().mockResolvedValue('')
    const args = ['--sandbox', '--sandbox-run', 'persist-retry-run', '--mode', 'quick']
    const failingSave = vi.spyOn(FileStateManager.prototype, 'saveSandboxRunManifestAtomic')
      .mockImplementationOnce(() => { throw new Error('synthetic manifest persistence failure') })
    try {
      await expect(cmdRun(workspace, args, undefined, { sandboxRuntime: runtime }))
        .rejects.toThrow('synthetic manifest persistence failure')

      expect(runtime.coordinator.dispose).not.toHaveBeenCalled()
      expect(runtime.coordinator.preserve).toHaveBeenCalledWith(resumedContext)
      expect(existsSync(stage)).toBe(true)
      const manifestPath = join(workspace, '.harness-kit', 'sandbox-runs', 'persist-retry-run', 'manifest.json')
      expect(JSON.parse(readFileSync(manifestPath, 'utf8')).sandbox.id).toBe('original-container')
      expect(runtime.provider.stop).toHaveBeenCalledExactlyOnceWith(resumedContext.sandbox)
      const releasedAfterFailure = await SandboxRunOwnershipLock.acquire(workspace, 'persist-retry-run')
      await releasedAfterFailure.release()

      failingSave.mockRestore()
      orchestrator.run.mockReset().mockRejectedValue(new Error('synthetic interruption after retry'))
      await expect(cmdRun(workspace, args, undefined, { sandboxRuntime: runtime }))
        .rejects.toThrow('synthetic interruption after retry')

      expect(runtime.coordinator.dispose).not.toHaveBeenCalled()
      expect(runtime.coordinator.preserve).toHaveBeenLastCalledWith(resumedContext)
      expect(existsSync(stage)).toBe(true)
      expect(JSON.parse(readFileSync(manifestPath, 'utf8')).sandbox.id).toBe('replacement-container')
      expect(runtime.provider.stop).toHaveBeenCalledTimes(1)
      const releasedAfterRetry = await SandboxRunOwnershipLock.acquire(workspace, 'persist-retry-run')
      await releasedAfterRetry.release()
    } finally {
      failingSave.mockRestore()
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('generates reset scope from failed and blocked results selected by --run', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-qa-'))
    workspaces.push(workspace)
    seedQaRun(workspace)

    const result = await resolveResetOptions(workspace, parseRunArgs(['--run', 'orders-run']))

    expect(result.optionsReset.projectPaths).toEqual([workspace])
    expect(result.optionsReset.scope).toContain('Renew development from QA run orders-run.')
    expect(result.optionsReset.scope).toContain('FAILED: create-order')
    expect(result.optionsReset.scope).toContain('Expected 201, received 500')
    expect(result.optionsReset.scope).toContain('BLOCKED: admin-orders')
    expect(result.optionsReset.scope).not.toContain('PASSED: list-orders')
  })

  it('rejects combining generated QA scope with an explicit scope', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-qa-'))
    workspaces.push(workspace)

    await expect(resolveResetOptions(
      workspace,
      parseRunArgs(['--run', 'orders-run', '--scope', 'conflicting scope']),
    )).rejects.toThrow('either --scope or --run')
  })

  it.each([
    ['thinking', [], false], ['deep_thinking', [], true], ['fast', [], false],
    ['quick', ['--dreaming'], true], ['thinking', ['--dreaming'], true],
  ])('passes Dreaming configuration for %s', async (mode, extra, expected) => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-mode-'))
    workspaces.push(workspace)
    orchestrator.run.mockResolvedValue(undefined)
    vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    try {
      await cmdRun(workspace, ['--reset', '--mode', mode, '--scope', 'Test', '--path', workspace, '--agent', 'codex-cli', ...extra])
      expect(orchestrator.configure).toHaveBeenLastCalledWith(expect.objectContaining({ enableDreaming: expected }))
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('prompts for an agent runner when run omits --agent', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-agent-'))
    workspaces.push(workspace)
    prompts.select.mockReset().mockResolvedValueOnce('codex-cli')
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    orchestrator.tokenReport.mockReset()
    const runner: IAgentRunner = { run: vi.fn() }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue(runner)
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])

    try {
      await cmdRun(workspace, [
        '--reset', '--mode', 'quick', '--scope', 'Run agent selection test', '--path', workspace,
      ])

      expect(prompts.select).toHaveBeenCalledWith(expect.objectContaining({
        message: 'Select agent runner:',
        default: 'claude-cli',
      }))
      expect(createRunner).toHaveBeenCalledWith(expect.objectContaining({ type: 'codex-cli' }))
      expect(orchestrator.run).toHaveBeenCalledOnce()
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('U08/F07: rejects an unavailable Docker engine before reset, prompts, or host runner creation', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-preflight-'))
    workspaces.push(workspace)
    const productDir = join(workspace, 'docs', 'product')
    const { mkdirSync, writeFileSync, readFileSync } = await import('node:fs')
    mkdirSync(productDir, { recursive: true })
    const stateFile = join(productDir, 'keep.md')
    writeFileSync(stateFile, 'keep me')

    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'daemon-unavailable', guidance: 'Start Docker.' }) },
      preflight: { execute: vi.fn() },
      coordinator: { create: vi.fn(), dispose: vi.fn() },
      authBroker: { prepare: vi.fn(), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'test-image',
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create')
    prompts.select.mockReset()
    orchestrator.run.mockReset()

    await expect(cmdRun(workspace, [
      '--sandbox', '--agent', 'codex-cli', '--reset', '--scope', 'sandbox test', '--path', workspace,
    ], undefined, { sandboxRuntime: runtime })).rejects.toMatchObject({ code: 'DOCKER_DAEMON_UNAVAILABLE' })

    expect(readFileSync(stateFile, 'utf8')).toBe('keep me')
    expect(runtime.preflight.execute).not.toHaveBeenCalled()
    expect(runtime.coordinator.create).not.toHaveBeenCalled()
    expect(createRunner).not.toHaveBeenCalled()
    expect(prompts.select).not.toHaveBeenCalled()
    expect(orchestrator.run).not.toHaveBeenCalled()
    createRunner.mockRestore()
  })

  it('F01: injects one sandbox executor into the existing host workflow and skips host delivery', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-wire-'))
    workspaces.push(workspace)
    const stage = join(workspace, 'stage')
    mkdirSync(stage)
    const processExecutor = { execute: vi.fn() }
    const context = {
      runner: 'codex-cli',
      workspace: { runId: 'run-1', projectId: 'project-1', hostStage: stage, containerRoot: '/workspace', sourceDigest: 'b'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'sandbox-1', projectId: 'project-1', containerRoot: '/workspace', networkName: 'network-1', image: 'test-image' },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'temporary' } },
      processExecutor,
    } as SandboxRunContext
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn().mockResolvedValue({ runner: 'codex-cli', image: 'test-image' }) },
      coordinator: { create: vi.fn().mockResolvedValue(context), dispose: vi.fn() },
      authBroker: { prepare: vi.fn().mockResolvedValue(context.authGrant), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'test-image',
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    orchestrator.tokenReport.mockReset()

    try {
      await cmdRun(workspace, [
        '--sandbox', '--agent', 'codex-cli', '--reset', '--mode', 'quick', '--scope', 'sandbox flow', '--path', workspace,
      ], undefined, { sandboxRuntime: runtime })

      expect(runtime.coordinator.create).toHaveBeenCalledWith(expect.objectContaining({
        runner: 'codex-cli',
        source: { kind: 'current-tree', root: workspace },
        prepared: { runner: 'codex-cli', image: 'test-image' },
      }))
      expect(createRunner).toHaveBeenCalledWith(expect.objectContaining({ processExecutor }))
      expect(orchestrator.configure).toHaveBeenLastCalledWith(expect.objectContaining({
        projectPaths: [stage],
        skipDeploy: true,
      }))
      expect(orchestrator.run).toHaveBeenCalledOnce()
      expect(runtime.coordinator.dispose).not.toHaveBeenCalledWith(context)
      expect(runtime.authBroker.revoke).toHaveBeenCalledWith(context.authGrant)
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('F06: uses separate sandbox invocations for separate projects and rejects composition', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-f06-'))
    workspaces.push(workspace)
    const projectA = join(workspace, 'project-a')
    const projectB = join(workspace, 'project-b')
    const { mkdirSync } = await import('node:fs')
    mkdirSync(projectA)
    mkdirSync(projectB)

    const contexts: SandboxRunContext[] = []
    const create = vi.fn(async ({ source }: { source: { root: string } }) => {
      const index = contexts.length + 1
      const hostStage = join(workspace, `stage-${index}`)
      mkdirSync(hostStage)
      const context = {
        runner: 'codex-cli',
        workspace: {
          runId: `run-${index}`, projectId: `project-${index}`, hostStage,
          containerRoot: '/workspace', sourceDigest: 'b'.repeat(64), exclusions: { files: 0, directories: 0 },
        },
        sandbox: {
          id: `sandbox-${index}`, projectId: `project-${index}`, containerRoot: '/workspace',
          networkName: `network-${index}`, image: 'test-image',
        },
        authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: `synthetic-grant-${index}` } },
        processExecutor: { execute: vi.fn(), sourceRoot: source.root },
      } as unknown as SandboxRunContext
      contexts.push(context)
      return context
    })
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn().mockResolvedValue({ runner: 'codex-cli', image: 'test-image' }) },
      coordinator: { create, dispose: vi.fn() },
      authBroker: { prepare: vi.fn().mockResolvedValue({ runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-grant' } }), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'test-image',
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockImplementation(config => ({ run: vi.fn(), config } as any))
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    orchestrator.tokenReport.mockReset()

    const argsFor = (project: string) => [
      '--sandbox', '--agent', 'codex-cli', '--reset', '--mode', 'quick', '--scope', 'sandbox F06', '--path', project,
    ]
    try {
      await cmdRun(workspace, argsFor(projectA), undefined, { sandboxRuntime: runtime })
      await cmdRun(workspace, argsFor(projectB), undefined, { sandboxRuntime: runtime })

      expect(create).toHaveBeenCalledTimes(2)
      expect(create).toHaveBeenNthCalledWith(1, expect.objectContaining({ source: { kind: 'current-tree', root: projectA } }))
      expect(create).toHaveBeenNthCalledWith(2, expect.objectContaining({ source: { kind: 'current-tree', root: projectB } }))
      expect(orchestrator.configure.mock.calls.slice(-2).map(([config]) => config.projectPaths)).toEqual([
        [contexts[0].workspace.hostStage], [contexts[1].workspace.hostStage],
      ])
      expect(runtime.coordinator.dispose).not.toHaveBeenCalledWith(contexts[0])
      expect(runtime.coordinator.dispose).not.toHaveBeenCalledWith(contexts[1])

      await expect(cmdRun(workspace, [
        '--sandbox', '--agent', 'codex-cli', '--reset', '--mode', 'quick', '--scope', 'sandbox F06',
        '--path', projectA, '--path', projectB,
      ], undefined, { sandboxRuntime: runtime })).rejects.toThrow('runs one project per invocation')
      expect(create).toHaveBeenCalledTimes(2)
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('SC23: resolves sandbox configuration before F001 preflight and preserves invocation overrides', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-config-'))
    workspaces.push(workspace)
    const stage = join(workspace, 'config-stage')
    mkdirSync(stage)
    const processExecutor = { execute: vi.fn() }
    const context = {
      runner: 'codex-cli',
      workspace: { runId: 'config-run', projectId: 'config-project', hostStage: stage, containerRoot: '/workspace', sourceDigest: 'd'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'config-sandbox', projectId: 'config-project', containerRoot: '/workspace', networkName: 'config-net', image: 'override/image:stable' },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-fresh-grant' } },
      processExecutor,
    } as SandboxRunContext
    const order: string[] = []
    const configuration = {
      schemaVersion: 3,
      projectId: 'a'.repeat(32),
      fingerprint: 'b'.repeat(64),
      manifestFingerprint: 'c'.repeat(64),
      runner: 'codex-cli',
      runtimePlan: { runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }], tools: [], skills: [] },
      imagePlan: { baseImage: 'override/image:stable', baseImageIdentity: `sha256:${'e'.repeat(64)}`, preparedImage: `harness-kit/sandbox-config:${'b'.repeat(32)}`, runner: 'codex-cli', runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }], tools: [], skills: [], fingerprint: 'b'.repeat(64) },
    }
    const resolver = { resolve: vi.fn(async () => { order.push('resolve'); return { kind: 'ready', config: configuration, cacheHit: false } }) }
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn(async options => { order.push('preflight'); return { runner: 'codex-cli' as const, image: options.image } }) },
      coordinator: { create: vi.fn(async () => { order.push('create'); return context }), dispose: vi.fn() },
      authBroker: { prepare: vi.fn(async () => { order.push('grant'); return context.authGrant }), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'default/image:latest',
      imageProvisioner: { provision: vi.fn(async plan => { order.push('provision'); return plan.preparedImage }) },
      configurationResolver: vi.fn((projectRoot: string) => {
        expect(projectRoot).toBe(workspace)
        return resolver as any
      }),
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    try {
      await cmdRun(workspace, [
        '--sandbox', '--agent', 'codex-cli', '--sandbox-image', 'override/image:stable', '--sandbox-ref', 'release-test',
        '--sandbox-runtime', 'node@22', '--sandbox-auth-env', 'OPENAI_API_KEY', '--sandbox-allow', 'configuration=https://api.example.test',
        '--reset', '--mode', 'quick', '--scope', 'autoconfig test', '--path', workspace,
      ], undefined, { sandboxRuntime: runtime })

      expect(runtime.configurationResolver).toHaveBeenCalledOnce()
      expect(resolver.resolve).toHaveBeenCalledWith(expect.objectContaining({
        source: { kind: 'git-ref', root: workspace, ref: 'release-test' },
        flags: expect.objectContaining({ runner: 'codex-cli', baseImage: 'override/image:stable', runtime: 'node@22' }),
      }))
      expect(order).toEqual(['resolve', 'provision', 'preflight', 'grant', 'create'])
      expect(runtime.imageProvisioner?.provision).toHaveBeenCalledWith(configuration.imagePlan, undefined)
      expect(runtime.coordinator.create).toHaveBeenCalledWith(expect.objectContaining({ runner: 'codex-cli', image: configuration.imagePlan.preparedImage }))
      expect(createRunner).toHaveBeenCalledWith(expect.objectContaining({ processExecutor }))
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('SC08/SC18: requests an isolated proposal and retries once after image preparation fails', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-recovery-'))
    workspaces.push(workspace)
    const order: string[] = []
    const config = {
      schemaVersion: 3,
      projectId: 'a'.repeat(32),
      fingerprint: 'b'.repeat(64),
      manifestFingerprint: 'c'.repeat(64),
      runner: 'codex-cli',
      runtimePlan: { runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }], tools: ['vite'], skills: [] },
      imagePlan: { baseImage: 'base/image:stable', baseImageIdentity: `sha256:${'e'.repeat(64)}`, preparedImage: `harness-kit/sandbox-config:${'b'.repeat(32)}`, runner: 'codex-cli', runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }], tools: ['vite'], skills: [], fingerprint: 'b'.repeat(64) },
    }
    const recovered = {
      ...config,
      fingerprint: 'd'.repeat(64),
      runtimePlan: { ...config.runtimePlan, tools: ['vite'] },
      imagePlan: { ...config.imagePlan, preparedImage: `harness-kit/sandbox-config:${'d'.repeat(32)}`, fingerprint: 'd'.repeat(64), tools: ['vite'] },
    }
    const resolver = {
      resolve: vi.fn(async () => { order.push('resolve'); return { kind: 'ready', config, cacheHit: false } }),
      resolvePreparationFailure: vi.fn(async (_source, _config, code) => {
        order.push(`proposal:${code}`)
        return { kind: 'ready', config: recovered, cacheHit: false }
      }),
    }
    const context = {
      runner: 'codex-cli',
      workspace: { runId: 'recovery-run', projectId: 'recovery-project', hostStage: join(workspace, 'stage'), containerRoot: '/workspace', sourceDigest: 'e'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'recovery-sandbox', projectId: 'recovery-project', containerRoot: '/workspace', networkName: 'recovery-net', image: recovered.imagePlan.preparedImage },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-recovery-grant' } },
      processExecutor: { execute: vi.fn() },
    } as SandboxRunContext
    mkdirSync(context.workspace.hostStage)
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn(async options => { order.push('preflight'); return { runner: 'codex-cli' as const, image: options.image } }) },
      coordinator: { create: vi.fn(async () => { order.push('create'); return context }), dispose: vi.fn() },
      authBroker: { prepare: vi.fn(async () => { order.push('grant'); return context.authGrant }), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'base/image:stable',
      imageProvisioner: { provision: vi.fn()
        .mockImplementationOnce(async () => { order.push('provision-initial'); throw new Error('synthetic docker failure') })
        .mockImplementationOnce(async plan => { order.push('provision-recovered'); return plan.preparedImage }) },
      configurationResolver: vi.fn(() => resolver as any),
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    try {
      await cmdRun(workspace, ['--sandbox', '--agent', 'codex-cli', '--reset', '--mode', 'quick', '--scope', 'sandbox recovery', '--path', workspace], undefined, { sandboxRuntime: runtime })

      expect(resolver.resolvePreparationFailure).toHaveBeenCalledWith(
        { kind: 'current-tree', root: workspace }, config, 'IMAGE_BUILD_FAILED', undefined,
      )
      expect(runtime.imageProvisioner?.provision).toHaveBeenCalledTimes(2)
      expect(order).toEqual(['resolve', 'provision-initial', 'proposal:IMAGE_BUILD_FAILED', 'provision-recovered', 'preflight', 'grant', 'create'])
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })

  it('SC26: reports unresolved configuration before project preflight, grant or host agent creation', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-required-'))
    workspaces.push(workspace)
    const resolver = {
      resolve: vi.fn(async () => ({ kind: 'required-inputs', fields: ['runner', 'runtime'], message: 'Supply --agent and --sandbox-runtime.' })),
    }
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn() },
      coordinator: { create: vi.fn(), dispose: vi.fn() },
      authBroker: { prepare: vi.fn(), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'default/image:latest',
      configurationResolver: vi.fn(() => resolver as any),
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create')
    try {
      await expect(cmdRun(workspace, [
        '--sandbox', '--reset', '--mode', 'quick', '--scope', 'missing configuration', '--path', workspace,
      ], undefined, { sandboxRuntime: runtime })).rejects.toThrow('Supply --agent and --sandbox-runtime.')
      expect(runtime.preflight.execute).not.toHaveBeenCalled()
      expect(runtime.authBroker.prepare).not.toHaveBeenCalled()
      expect(runtime.coordinator.create).not.toHaveBeenCalled()
      expect(createRunner).not.toHaveBeenCalled()
    } finally {
      createRunner.mockRestore()
    }
  })

  it('SC25: prompts through the run flow only for fields returned as required', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-prompt-'))
    workspaces.push(workspace)
    const configuration = {
      schemaVersion: 3,
      projectId: 'a'.repeat(32),
      fingerprint: 'b'.repeat(64),
      manifestFingerprint: 'c'.repeat(64),
      runner: 'codex-cli',
      runtimePlan: { runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }], tools: [], skills: [] },
      imagePlan: { baseImage: 'base/image:stable', baseImageIdentity: `sha256:${'e'.repeat(64)}`, preparedImage: `harness-kit/sandbox-config:${'d'.repeat(32)}`, runner: 'codex-cli', runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }], tools: [], skills: [], fingerprint: 'd'.repeat(64) },
    }
    const resolver = {
      resolve: vi.fn()
        .mockResolvedValueOnce({ kind: 'required-inputs', fields: ['runner', 'runtime'], message: 'missing values' })
        .mockResolvedValueOnce({ kind: 'required-inputs', fields: ['runtimeVersion'], message: 'missing version' })
        .mockResolvedValueOnce({ kind: 'ready', config: configuration, cacheHit: false }),
    }
    const context = {
      runner: 'codex-cli',
      workspace: { runId: 'prompt-run', projectId: 'prompt-project', hostStage: join(workspace, 'stage'), containerRoot: '/workspace', sourceDigest: '1'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'prompt-sandbox', projectId: 'prompt-project', containerRoot: '/workspace', networkName: 'prompt-net', image: configuration.imagePlan.preparedImage },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-prompt-grant' } },
      processExecutor: { execute: vi.fn() },
    } as SandboxRunContext
    mkdirSync(context.workspace.hostStage)
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight: { execute: vi.fn().mockResolvedValue({ runner: 'codex-cli', image: configuration.imagePlan.preparedImage }) },
      coordinator: { create: vi.fn().mockResolvedValue(context), dispose: vi.fn() },
      authBroker: { prepare: vi.fn().mockResolvedValue(context.authGrant), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'base/image:stable',
      imageProvisioner: { provision: vi.fn(async plan => plan.preparedImage) },
      configurationResolver: vi.fn(() => resolver as any),
    }
    const previousStdinTTY = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY')
    const previousStdoutTTY = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY')
    Object.defineProperty(process.stdin, 'isTTY', { configurable: true, value: true })
    Object.defineProperty(process.stdout, 'isTTY', { configurable: true, value: true })
    prompts.select.mockReset().mockResolvedValueOnce('codex-cli').mockResolvedValueOnce('node')
    prompts.input.mockReset().mockImplementationOnce(async ({ validate }) => {
      expect(validate('latest')).toEqual(expect.stringContaining('22'))
      expect(validate('^22')).toEqual(expect.any(String))
      expect(validate('22')).toBe(true)
      expect(validate('22.14.0')).toBe(true)
      return '22'
    })
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    try {
      await cmdRun(workspace, ['--sandbox', '--reset', '--mode', 'quick', '--scope', 'prompt config', '--path', workspace], undefined, { sandboxRuntime: runtime })

      expect(prompts.select.mock.calls.map(([options]) => options.message)).toEqual([
        'Select sandbox CLI runner:', 'Select a supported project runtime:',
      ])
      expect(resolver.resolve).toHaveBeenNthCalledWith(3, expect.objectContaining({
        provided: { runner: 'codex-cli', runtime: 'node', runtimeVersion: '22' },
      }))
      expect(runtime.preflight.execute).toHaveBeenCalledWith({ runner: 'codex-cli', image: configuration.imagePlan.preparedImage })
      expect(runtime.authBroker.prepare).toHaveBeenCalledWith('codex-cli')
      expect(runtime.coordinator.create).toHaveBeenCalledOnce()
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
      if (previousStdinTTY) Object.defineProperty(process.stdin, 'isTTY', previousStdinTTY)
      else delete (process.stdin as unknown as { isTTY?: boolean }).isTTY
      if (previousStdoutTTY) Object.defineProperty(process.stdout, 'isTTY', previousStdoutTTY)
      else delete (process.stdout as unknown as { isTTY?: boolean }).isTTY
    }
  })

  it('SC18/SC20/SC21: runs the proposal through a fresh sandbox before provisioning the project image', async () => {
    const workspace = mkdtempSync(join(tmpdir(), 'hrns-run-sandbox-proposal-'))
    workspaces.push(workspace)
    const proposalContext = {
      runner: 'codex-cli',
      workspace: { runId: 'proposal-run', projectId: 'proposal-project', hostStage: join(workspace, 'proposal-stage'), containerRoot: '/workspace', sourceDigest: 'proposal-digest', exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'proposal-sandbox', projectId: 'proposal-project', containerRoot: '/workspace', networkName: 'proposal-net', image: 'bootstrap/image:stable' },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-proposal-grant' } },
      processExecutor: { execute: vi.fn() },
    } as SandboxRunContext
    const projectContext = {
      runner: 'codex-cli',
      workspace: { runId: 'project-run', projectId: 'project-project', hostStage: join(workspace, 'project-stage'), containerRoot: '/workspace', sourceDigest: '2'.repeat(64), exclusions: { files: 0, directories: 0 } },
      sandbox: { id: 'project-sandbox', projectId: 'project-project', containerRoot: '/workspace', networkName: 'project-net', image: 'prepared/image:stable' },
      authGrant: { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-project-grant' } },
      processExecutor: { execute: vi.fn() },
    } as SandboxRunContext
    mkdirSync(proposalContext.workspace.hostStage)
    mkdirSync(projectContext.workspace.hostStage)
    const proposalRun = vi.fn(async () => ({
      raw: '{"runtimes":[{"name":"node","version":"22","packageManager":"npm"}],"tools":[],"skills":[]}',
      stdout: '{"runtimes":[{"name":"node","version":"22","packageManager":"npm"}],"tools":[],"skills":[]}',
    }))
    const coordinator = { create: vi.fn().mockResolvedValueOnce(proposalContext).mockResolvedValueOnce(projectContext), dispose: vi.fn() }
    const bootstrapPreflight = { execute: vi.fn(async options => ({ runner: 'codex-cli' as const, image: options.image })) }
    const proposal = new SandboxConfigurationAiFallback({
      preflight: bootstrapPreflight,
      coordinator,
      image: 'bootstrap/image:stable',
      model: 'synthetic-model',
      createRunner: vi.fn(() => ({ run: proposalRun } as unknown as IAgentRunner)),
    })
    const resolver = new SandboxConfigurationResolver({
      detector: new ProjectManifestDetector(),
      store: new SandboxConfigurationStore(new FileStateManager({ productDir: join(workspace, '.harness-kit'), workingDir: workspace })),
      proposal,
      defaultBaseImage: 'base/image:stable',
      baseImageIdentityResolver: { resolveBaseImageIdentity: vi.fn(async () => `sha256:${'e'.repeat(64)}`) },
    })
    const preflight = { execute: vi.fn(async options => ({ runner: 'codex-cli' as const, image: options.image })) }
    const runtime: SandboxRunRuntime = {
      provider: { diagnose: vi.fn().mockResolvedValue({ state: 'ready' }) },
      preflight,
      coordinator,
      authBroker: { prepare: vi.fn(async () => projectContext.authGrant), revoke: vi.fn() },
      networkPolicy: { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      image: 'base/image:stable',
      imageProvisioner: { provision: vi.fn(async plan => plan.preparedImage) },
      configurationResolver: vi.fn(() => resolver),
    }
    const createRunner = vi.spyOn(AgentRunnerFactory, 'create').mockReturnValue({ run: vi.fn() })
    const loadBacklog = vi.spyOn(FileStateManager.prototype, 'loadBacklog').mockReturnValue([])
    orchestrator.run.mockReset().mockResolvedValue(undefined)
    try {
      await cmdRun(workspace, ['--sandbox', '--agent', 'codex-cli', '--model', 'synthetic-model', '--reset', '--mode', 'quick', '--scope', 'isolated proposal', '--path', workspace], undefined, { sandboxRuntime: runtime })

      expect(proposalRun).toHaveBeenCalledWith(expect.objectContaining({ phaseKey: 'configuration' }), expect.any(Object))
      expect(bootstrapPreflight.execute).toHaveBeenCalledWith({ runner: 'codex-cli', image: 'bootstrap/image:stable', interactive: false })
      const projectImage = preflight.execute.mock.calls[0][0].image
      expect(projectImage).toMatch(/^harness-kit\/sandbox-config:[a-f0-9]{32}$/)
      expect(preflight.execute).toHaveBeenCalledOnce()
      expect(preflight.execute).toHaveBeenCalledWith({ runner: 'codex-cli', image: projectImage })
      expect(runtime.authBroker.prepare).toHaveBeenCalledWith('codex-cli')
      expect(coordinator.create.mock.calls[0][0]).not.toHaveProperty('authGrant')
      expect(coordinator.create.mock.calls[1][0]).toHaveProperty('authGrant', projectContext.authGrant)
      expect(coordinator.dispose).toHaveBeenCalledWith(proposalContext)
      expect(coordinator.dispose).not.toHaveBeenCalledWith(projectContext)
      expect(runtime.authBroker.revoke).toHaveBeenCalledWith(projectContext.authGrant)
    } finally {
      createRunner.mockRestore()
      loadBacklog.mockRestore()
    }
  })
})

function seedQaRun(workspace: string): void {
  const store = new QaRunStore(workspace)
  const plan: QaPlan = {
    schemaVersion: 1,
    id: 'orders-plan',
    version: 1,
    target: 'http://127.0.0.1:3000',
    profile: 'api',
    createdAt: '2026-09-12T00:00:00.000Z',
    criteria: ['Orders work'],
    scenarios: [
      { id: 'list-orders', description: 'List orders', criterionIds: ['criterion-1'], required: true, profile: 'api', category: 'functional', request: { method: 'GET', path: '/orders', expectedStatus: 200 } },
      { id: 'create-order', description: 'Create order', criterionIds: ['criterion-1'], required: true, profile: 'api', category: 'functional', request: { method: 'POST', path: '/orders', expectedStatus: 201 } },
      { id: 'admin-orders', description: 'Open admin orders', criterionIds: ['criterion-1'], required: true, profile: 'api', category: 'functional', request: { method: 'GET', path: '/admin/orders', expectedStatus: 200 } },
    ],
  }
  const run: QaRun = {
    schemaVersion: 1,
    id: 'orders-run',
    planId: plan.id,
    planVersion: plan.version,
    target: plan.target,
    createdAt: '2026-09-12T00:01:00.000Z',
    completedAt: '2026-09-12T00:02:00.000Z',
    verdict: 'FAIL',
    results: [
      { scenarioId: 'list-orders', required: true, status: 'PASSED', evidence: [] },
      { scenarioId: 'create-order', required: true, status: 'FAILED', reason: 'Expected 201, received 500', evidence: [] },
      { scenarioId: 'admin-orders', required: true, status: 'BLOCKED', reason: 'Connection refused', evidence: [] },
    ],
  }
  store.savePlan(plan)
  store.saveRun(run)
}
