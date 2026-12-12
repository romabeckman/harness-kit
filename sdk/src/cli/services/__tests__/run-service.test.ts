import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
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

const prompts = vi.hoisted(() => ({ select: vi.fn() }))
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
    const processExecutor = { execute: vi.fn() }
    const context = {
      runner: 'codex-cli',
      workspace: { runId: 'run-1', projectId: 'project-1', hostStage: stage, containerRoot: '/workspace', sourceDigest: 'digest', exclusions: { files: 0, directories: 0 } },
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
      expect(runtime.coordinator.dispose).toHaveBeenCalledWith(context)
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
      const context = {
        runner: 'codex-cli',
        workspace: {
          runId: `run-${index}`, projectId: `project-${index}`, hostStage: join(workspace, `stage-${index}`),
          containerRoot: '/workspace', sourceDigest: `digest-${index}`, exclusions: { files: 0, directories: 0 },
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
      expect(runtime.coordinator.dispose).toHaveBeenNthCalledWith(1, contexts[0])
      expect(runtime.coordinator.dispose).toHaveBeenNthCalledWith(2, contexts[1])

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
