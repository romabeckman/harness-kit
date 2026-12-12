import { describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FileStateManager } from '../../../src/file-state/FileStateManager'
import { DockerSandboxProvider, LocalDockerCommandRunner } from '../../../src/sandbox/DockerSandboxProvider'
import { SandboxRunCoordinator } from '../../../src/sandbox/SandboxRunCoordinator'
import { WorkspaceSnapshotService } from '../../../src/sandbox/WorkspaceSnapshotService'
import { SandboxFeatureCheckpointService } from '../../../src/sandbox/delivery/SandboxFeatureCheckpointService'
import { SandboxFeatureDeliverySession } from '../../../src/sandbox/delivery/SandboxFeatureDeliverySession'
import { SandboxRunRecoveryStore } from '../../../src/sandbox/delivery/SandboxRunRecoveryStore'
import type { SandboxAuthGrant, WorkspaceDescriptor } from '../../../src/sandbox/types'

const image = process.env.HRNS_DOCKER_SMOKE_IMAGE?.trim()
const dockerDescribe = image ? describe : describe.skip

dockerDescribe('Docker-backed sandbox delivery recovery', () => {
  it('restores checkpoint files in place so a live bind mount sees them', async () => {
    const root = mkdtempSync(join(tmpdir(), 'harness-delivery-live-mount-'))
    const stage = join(root, 'stage')
    mkdirSync(stage)
    writeFileSync(join(stage, 'state.txt'), 'checkpoint state\n')
    const workspace: WorkspaceDescriptor = {
      runId: 'live-mount-run', projectId: 'livemount1234567890abcdef12345678', hostStage: stage,
      containerRoot: '/workspace', sourceDigest: 'a'.repeat(64), exclusions: { files: 0, directories: 0 },
    }
    const docker = new LocalDockerCommandRunner()
    const provider = new DockerSandboxProvider(docker)
    let sandbox: Awaited<ReturnType<DockerSandboxProvider['start']>> | undefined
    try {
      sandbox = await provider.start(workspace, image!)
      const originalIdentity = statSync(stage).ino
      const visibleBefore = await docker.run(['exec', sandbox.id, 'cat', '/workspace/state.txt'])
      expect(visibleBefore).toMatchObject({ exitCode: 0, stdout: 'checkpoint state\n' })

      const checkpoints = new SandboxFeatureCheckpointService(root)
      const checkpoint = await checkpoints.capture(workspace.runId, 'F001', stage)
      writeFileSync(join(stage, 'state.txt'), 'failed feature state\n')
      const visibleAttempt = await docker.run(['exec', sandbox.id, 'cat', '/workspace/state.txt'])
      expect(visibleAttempt.stdout).toBe('failed feature state\n')

      await checkpoints.restore(checkpoint, stage)
      const visibleRestored = await docker.run(['exec', sandbox.id, 'cat', '/workspace/state.txt'])
      expect(visibleRestored).toMatchObject({ exitCode: 0, stdout: 'checkpoint state\n' })
      expect(statSync(stage).ino).toBe(originalIdentity)
    } finally {
      if (sandbox) await provider.stop(sandbox)
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('recreates a removed container from the saved stage and persists the replacement identity', async () => {
    const root = mkdtempSync(join(tmpdir(), 'harness-delivery-live-resume-'))
    const project = join(root, 'project')
    mkdirSync(project)
    writeFileSync(join(project, 'retained.txt'), 'saved stage content\n')
    const snapshots = new WorkspaceSnapshotService()
    const docker = new LocalDockerCommandRunner()
    const provider = new DockerSandboxProvider(docker)
    const workspace = await snapshots.create({ kind: 'current-tree', root: project }, { runId: 'live-resume-run' })
    const authGrant: SandboxAuthGrant = { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-live-resume-grant' } }
    const firstSandbox = await provider.start(workspace, image!)
    const firstContext = {
      runner: 'codex-cli' as const,
      workspace,
      sandbox: firstSandbox,
      authGrant,
      processExecutor: { execute: async () => ({ stdout: '', stderr: '', exitCode: 0 }) },
    }
    let resumedContext: Awaited<ReturnType<SandboxRunCoordinator['resume']>> | undefined
    const oldNetwork = firstSandbox.networkName
    try {
      await SandboxFeatureDeliverySession.create({
        projectRoot: project, sourceRoot: project, run: firstContext, mode: 'auto',
        manualApproval: { approve: async () => false },
      })
      const removed = await docker.run(['rm', '--force', firstSandbox.id])
      expect(removed.exitCode).toBe(0)

      const coordinator = new SandboxRunCoordinator(
        {} as never,
        snapshots,
        provider,
        { prepare: async () => authGrant },
        { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      )
      resumedContext = await coordinator.resume({
        runner: 'codex-cli', image: firstSandbox.image, sourceRoot: project,
        workspace, prepared: { runner: 'codex-cli', image: firstSandbox.image } as never,
        authGrant, sandbox: firstSandbox,
      })
      expect(resumedContext.sandbox.id).not.toBe(firstSandbox.id)

      const state = new FileStateManager({ productDir: join(project, 'docs', 'product'), workingDir: project })
      const store = new SandboxRunRecoveryStore(state)
      const manifest = await store.load(workspace.runId)
      expect(manifest?.sandbox.id).toBe(firstSandbox.id)
      await SandboxFeatureDeliverySession.resume({
        projectRoot: project, sourceRoot: project, run: resumedContext, mode: 'auto',
        manualApproval: { approve: async () => false },
      }, manifest!)
      expect((await store.load(workspace.runId))?.sandbox.id).toBe(resumedContext.sandbox.id)

      const visible = await docker.run(['exec', resumedContext.sandbox.id, 'cat', '/workspace/retained.txt'])
      expect(visible).toMatchObject({ exitCode: 0, stdout: 'saved stage content\n' })
      expect(readFileSync(join(workspace.hostStage, 'retained.txt'), 'utf8')).toBe('saved stage content\n')
      expect((await docker.run(['network', 'inspect', oldNetwork])).exitCode).not.toBe(0)
    } finally {
      if (resumedContext) await provider.stop(resumedContext.sandbox)
      else await provider.stop(firstSandbox)
      await docker.run(['network', 'rm', oldNetwork]).catch(() => undefined)
      await snapshots.dispose(workspace).catch(() => undefined)
      rmSync(root, { recursive: true, force: true })
    }
  })
})
