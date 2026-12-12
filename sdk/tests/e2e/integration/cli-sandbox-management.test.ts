import { afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import type { DockerCommandOptions, DockerCommandOutput, IDockerCommandRunner } from '../../../src/sandbox/DockerSandboxProvider'
import { FileStateManager } from '../../../src/file-state/FileStateManager'
import { SandboxRunRecoveryStore } from '../../../src/sandbox/delivery/SandboxRunRecoveryStore'
import { SandboxNetworkEventStore } from '../../../src/sandbox/management/SandboxNetworkEventStore'
import { DockerResourceInventory } from '../../../src/sandbox/management/DockerResourceInventory'
import { SandboxRecoveryInventory } from '../../../src/sandbox/management/SandboxRecoveryInventory'
import { SandboxResourceInventory } from '../../../src/sandbox/management/SandboxResourceInventory'
import { SandboxManagementService } from '../../../src/sandbox/management/SandboxManagementService'
import { SandboxDiagnosticsService, EnvironmentAuthHealthDiagnostics } from '../../../src/sandbox/management/SandboxDiagnosticsService'
import { SandboxRebuildService } from '../../../src/sandbox/management/SandboxRebuildService'
import { SandboxCleanService } from '../../../src/sandbox/management/SandboxCleanService'
import type { SandboxRunManifest } from '../../../src/sandbox/delivery/types'
import type { IRebuildProvider } from '../../../src/sandbox/management/ports'
import type { SandboxHandle } from '../../../src/sandbox/types'
import { WorkspaceSnapshotService } from '../../../src/sandbox/WorkspaceSnapshotService'
import { SandboxEnvironment } from '../helpers/SandboxEnvironment'
import { dispatchSandboxCommand, type SandboxManagementCliDependencies } from '../../../src/cli/services/sandbox-management-service'
import { projectIdentity } from '../../../src/sandbox/management/types'

class FixtureDocker implements IDockerCommandRunner {
  readonly calls: string[][] = []
  containerId = 'a'.repeat(64)
  containerName = 'harness-project-1-run-1'
  readonly image = 'alpine:3.20'

  async run(args: readonly string[], _options?: DockerCommandOptions): Promise<DockerCommandOutput> {
    const argv = [...args]
    this.calls.push(argv)
    if (argv[0] === 'ps') return { exitCode: 0, stdout: JSON.stringify(this.containerRow()), stderr: '' }
    if (argv[0] === 'network' && argv[1] === 'ls') return { exitCode: 0, stdout: '', stderr: '' }
    if (argv[0] === 'inspect') {
      const id = argv.at(-1)!
      if (id !== this.containerId) return { exitCode: 1, stdout: '', stderr: 'No such container' }
      return { exitCode: 0, stdout: JSON.stringify({
        Id: this.containerId,
        Name: `/${this.containerName}`,
        Config: { Image: this.image, Labels: this.labels() },
        State: { Running: true },
      }), stderr: '' }
    }
    if (argv[0] === 'rm') {
      this.containerId = ''
      return { exitCode: 0, stdout: '', stderr: '' }
    }
    return { exitCode: 0, stdout: '', stderr: '' }
  }

  setReplacement(id: string): void {
    this.containerId = id
    this.containerName = 'harness-project-1-run-1-rebuilt'
  }

  private containerRow() {
    if (!this.containerId) return ''
    return { ID: this.containerId, Names: this.containerName, Image: this.image, Status: 'Up 5 minutes', Labels: Object.entries(this.labels()).map(([key, value]) => `${key}=${value}`).join(',') }
  }

  private labels() {
    return {
      'com.harnesskit.owner': 'harness-kit',
      'com.harnesskit.resource': 'sandbox',
      'com.harnesskit.project-id': 'project-1',
      'com.harnesskit.run-id': 'run-1',
    }
  }
}

describe('F004 sandbox management E2E with isolated resources', () => {
  let environment: SandboxEnvironment | undefined

  afterEach(async () => {
    if (environment) {
      await environment.cleanup()
      environment = undefined
    }
  })

  it('I01-I04/I07 lists failed recovery, rebuilds the same pending stage, and cleans only after exact confirmation', async () => {
    environment = new SandboxEnvironment({ prefix: 'hrns-sandbox-management-e2e-' })
    const root = await environment.create()
    const projectRoot = path.join(root, 'project')
    environment.writeProjectFile('project/host-sentinel.txt', 'host project must remain unchanged')
    const stageParent = path.join(root, 'stages')
    const snapshots = new WorkspaceSnapshotService({ stageParent })
    const workspace = await snapshots.create({ kind: 'current-tree', root: projectRoot }, { runId: 'run-1', projectId: 'project-1' })
    await import('node:fs/promises').then(fs => fs.writeFile(path.join(workspace.hostStage, 'pending.txt'), 'F003 pending work'))
    const manifest: SandboxRunManifest = {
      schemaVersion: 1,
      projectId: 'project-1',
      runId: 'run-1',
      sourceRoot: projectRoot,
      workspace,
      sandbox: { id: 'a'.repeat(64), projectId: 'project-1', containerRoot: '/workspace', networkName: 'harness-project-1-run-1-net', image: 'alpine:3.20' },
      image: 'alpine:3.20',
      runner: 'claude-cli',
      deliveryMode: 'auto',
      baselineRoot: workspace.hostStage,
      status: 'pending',
      activeFeatureId: 'F003',
      checkpoints: [{ featureId: 'F003', path: path.join(workspace.hostStage, '.harness-kit-checkpoints', 'F003'), digest: 'b'.repeat(64), createdAt: '2026-12-12T00:00:00.000Z' }],
      deliveries: [],
      createdAt: '2026-12-12T00:00:00.000Z',
      updatedAt: '2026-12-12T00:00:00.000Z',
    }
    const state = new FileStateManager({ productDir: path.join(projectRoot, 'docs', 'product'), workingDir: projectRoot })
    const recovery = new SandboxRunRecoveryStore(state)
    await recovery.saveAtomic(manifest)
    const recoveryInventory = new SandboxRecoveryInventory(state)
    const dockerCommands = new FixtureDocker()
    const docker = new DockerResourceInventory(dockerCommands)
    const inventory = new SandboxResourceInventory(recoveryInventory, docker)
    const management = new SandboxManagementService(inventory, recoveryInventory, snapshots)
    let missing = true
    const replacement: SandboxHandle = { ...manifest.sandbox, id: 'b'.repeat(64), networkName: 'harness-project-1-run-1-rebuilt-net' }
    const rebuildProvider: IRebuildProvider = {
      diagnose: async () => ({ state: 'ready' }),
      reconnect: async sandbox => {
        if (missing) throw Object.assign(new Error('synthetic missing container'), { code: 'SANDBOX_CONTAINER_MISSING' })
        return sandbox
      },
      start: async (nextWorkspace, image) => {
        expect(nextWorkspace.hostStage).toBe(workspace.hostStage)
        expect(image).toBe(manifest.image)
        missing = false
        dockerCommands.setReplacement(replacement.id)
        return replacement
      },
      stop: vi.fn(async () => undefined),
      removeUnusedInternalNetwork: vi.fn(async () => undefined),
    }
    const diagnostics = new SandboxDiagnosticsService(rebuildProvider, new EnvironmentAuthHealthDiagnostics(), new SandboxNetworkEventStore(projectRoot), docker)
    const rebuild = new SandboxRebuildService(recoveryInventory, snapshots, rebuildProvider)
    const clean = new SandboxCleanService(management, recoveryInventory, inventory, docker, snapshots)
    const output: string[] = []
    const dependencies: SandboxManagementCliDependencies = {
      management, diagnostics, rebuild, clean,
      output: { write: value => output.push(value), error: value => output.push(`ERROR: ${value}`) },
    }

    await dispatchSandboxCommand(projectRoot, ['list'], dependencies)
    expect(output.join('\n')).toContain('"pendingWork": true')
    expect(output.join('\n')).toContain('F003')
    const stageBytes = await readFile(path.join(workspace.hostStage, 'pending.txt'), 'utf8')
    const hostBytes = await readFile(path.join(projectRoot, 'host-sentinel.txt'), 'utf8')

    await dispatchSandboxCommand(projectRoot, ['rebuild', '--run', 'run-1'], dependencies)
    const rebuildPlan = JSON.parse([...output].reverse().find(value => value.startsWith('{'))!) as { confirmationToken: string }
    expect((await recovery.load('run-1'))?.sandbox.id).toBe(manifest.sandbox.id)
    await dispatchSandboxCommand(projectRoot, ['rebuild', '--run', 'run-1', '--confirm', rebuildPlan.confirmationToken], dependencies)
    expect((await recovery.load('run-1'))?.sandbox.id).toBe(replacement.id)
    expect(await readFile(path.join(workspace.hostStage, 'pending.txt'), 'utf8')).toBe(stageBytes)

    await dispatchSandboxCommand(projectRoot, ['clean', '--run', 'run-1'], dependencies)
    const cleanPlan = JSON.parse([...output].reverse().find(value => value.startsWith('{'))!) as { confirmationToken: string }
    expect((await recovery.load('run-1'))?.status).toBe('pending')
    await dispatchSandboxCommand(projectRoot, ['clean', '--run', 'run-1', '--confirm', cleanPlan.confirmationToken], dependencies)
    expect(await recovery.load('run-1')).toBeNull()
    await expect(readFile(workspace.hostStage)).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readFile(path.join(projectRoot, 'host-sentinel.txt'), 'utf8')).toBe(hostBytes)
    expect(dockerCommands.calls.some(args => args[0] === 'rm' && args.at(-1) === replacement.id)).toBe(true)
  })

  it('I05/I06 shows labeled orphans but never plans prefix-only candidates for deletion', async () => {
    environment = new SandboxEnvironment({ prefix: 'hrns-sandbox-management-orphans-' })
    const root = await environment.create()
    const projectRoot = path.join(root, 'project')
    environment.writeProjectFile('project/sentinel.txt', 'unchanged')
    const state = new FileStateManager({ productDir: path.join(projectRoot, 'docs', 'product'), workingDir: projectRoot })
    const recoveryInventory = new SandboxRecoveryInventory(state)
    const commandRunner: IDockerCommandRunner = {
      run: async args => {
        if (args[0] === 'ps') return { exitCode: 0, stdout: [
          JSON.stringify({ ID: 'c'.repeat(64), Names: 'harness-owned-orphan', Image: 'alpine', Status: 'Exited', Labels: `com.harnesskit.owner=harness-kit,com.harnesskit.resource=sandbox,com.harnesskit.project-id=${projectIdentity(projectRoot)},com.harnesskit.run-id=orphan-run` }),
          JSON.stringify({ ID: 'd'.repeat(64), Names: `harness-${projectIdentity(projectRoot)}-legacy-user`, Image: 'alpine', Status: 'Exited', Labels: '' }),
        ].join('\n'), stderr: '' }
        if (args[0] === 'network' && args[1] === 'ls') return { exitCode: 0, stdout: '', stderr: '' }
        return { exitCode: 0, stdout: '', stderr: '' }
      },
    }
    const docker = new DockerResourceInventory(commandRunner)
    const inventory = new SandboxResourceInventory(recoveryInventory, docker)
    const service = new SandboxManagementService(inventory, recoveryInventory)
    const result = await service.list(projectRoot)
    expect(result).toContainEqual(expect.objectContaining({ state: 'orphaned', runId: 'orphan-run' }))
    expect(result).toContainEqual(expect.objectContaining({ state: 'unknown', reason: 'ownership-unverified' }))
    const plan = await service.previewClean(projectRoot)
    expect(plan.resources.map(resource => resource.id)).toEqual(['c'.repeat(64)])
  })
})
