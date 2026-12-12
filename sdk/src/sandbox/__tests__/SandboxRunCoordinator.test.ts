import { describe, expect, it, vi } from 'vitest'
import type { IPhaseNetworkPolicy, ISandboxAuthBroker, SandboxAuthGrant, SandboxHandle, WorkspaceDescriptor } from '../types'
import { SandboxExecutionError, SandboxExecutionErrorCode } from '../errors'
import { SandboxRunCoordinator, type IWorkspaceSnapshotService } from '../SandboxRunCoordinator'
import type { DockerPreflight, ReadySandbox } from '../DockerPreflight'
import type { DockerSandboxProvider } from '../DockerSandboxProvider'

const workspace: WorkspaceDescriptor = {
  runId: 'recovery-run', projectId: 'project-a', hostStage: 'C:\\tmp\\retained-stage', containerRoot: '/workspace',
  sourceDigest: 'a'.repeat(64), exclusions: { files: 0, directories: 0 },
}
const previous: SandboxHandle = {
  id: 'a'.repeat(64), projectId: 'project-a', containerRoot: '/workspace',
  networkName: 'harness-project-a-12345678-net', image: 'test-image',
}
const replacement: SandboxHandle = {
  id: 'b'.repeat(64), projectId: 'project-a', containerRoot: '/workspace',
  networkName: 'harness-project-a-87654321-net', image: 'test-image',
}
const authGrant: SandboxAuthGrant = { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-recovery-grant' } }
const networkPolicy: IPhaseNetworkPolicy = { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) }
const prepared = { runner: 'codex-cli', image: 'test-image' } as ReadySandbox

describe('SandboxRunCoordinator recovery', () => {
  it('recreates a missing container only after adopting the retained stage', async () => {
    const adopt = vi.fn().mockResolvedValue(undefined)
    const snapshots = { adopt } as unknown as IWorkspaceSnapshotService
    const start = vi.fn().mockResolvedValue(replacement)
    const removeUnusedInternalNetwork = vi.fn().mockResolvedValue(undefined)
    const provider = {
      reconnect: vi.fn().mockRejectedValue(new SandboxExecutionError(
        SandboxExecutionErrorCode.SANDBOX_CONTAINER_MISSING,
        'The retained sandbox container no longer exists.',
      )),
      start,
      removeUnusedInternalNetwork,
    } as unknown as DockerSandboxProvider
    const authBroker = {} as ISandboxAuthBroker
    const coordinator = new SandboxRunCoordinator({} as DockerPreflight, snapshots, provider, authBroker, networkPolicy)

    const resumed = await coordinator.resume({
      runner: 'codex-cli', image: 'test-image', sourceRoot: 'C:\\projects\\project-a', workspace,
      prepared, authGrant, sandbox: previous,
    })

    expect(adopt).toHaveBeenCalledWith(workspace)
    expect(start).toHaveBeenCalledWith(workspace, 'test-image')
    expect(adopt.mock.invocationCallOrder[0]).toBeLessThan(start.mock.invocationCallOrder[0])
    expect(removeUnusedInternalNetwork).toHaveBeenCalledWith(previous)
    expect(start.mock.invocationCallOrder[0]).toBeLessThan(removeUnusedInternalNetwork.mock.invocationCallOrder[0])
    expect(resumed.sandbox).toBe(replacement)
    expect(resumed.workspace).toBe(workspace)
  })

  it('does not recreate when retained network or container identity is invalid', async () => {
    const snapshots = { adopt: vi.fn().mockResolvedValue(undefined) } as unknown as IWorkspaceSnapshotService
    const start = vi.fn().mockResolvedValue(replacement)
    const provider = {
      reconnect: vi.fn().mockRejectedValue(new SandboxExecutionError(
        SandboxExecutionErrorCode.INVALID_SOURCE,
        'The retained sandbox network is unavailable or not isolated.',
      )),
      start,
    } as unknown as DockerSandboxProvider
    const coordinator = new SandboxRunCoordinator({} as DockerPreflight, snapshots, provider, {} as ISandboxAuthBroker, networkPolicy)

    await expect(coordinator.resume({
      runner: 'codex-cli', image: 'test-image', sourceRoot: 'C:\\projects\\project-a', workspace,
      prepared, authGrant, sandbox: previous,
    })).rejects.toMatchObject({ code: SandboxExecutionErrorCode.INVALID_SOURCE })
    expect(start).not.toHaveBeenCalled()
  })
})
