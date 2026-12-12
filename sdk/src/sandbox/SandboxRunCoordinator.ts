import type { IAgentProcessExecutor } from '../agent-runner/IAgentProcessExecutor'
import type { SandboxAuthGrant, SandboxHandle, SandboxSource, SupportedCli, WorkspaceDescriptor } from './types'
import type { IPhaseNetworkPolicy, ISandboxAuthBroker } from './types'
import { DockerPreflight, type ReadySandbox } from './DockerPreflight'
import { DockerExecProcessExecutor, DockerSandboxProvider } from './DockerSandboxProvider'
import { SandboxExecutionError, SandboxExecutionErrorCode } from './errors'

export interface IWorkspaceSnapshotService {
  create(source: SandboxSource, ids?: { runId?: string; projectId?: string }): Promise<WorkspaceDescriptor>
  dispose(workspace: WorkspaceDescriptor): Promise<void>
  adopt?(workspace: WorkspaceDescriptor): Promise<void>
}

export interface CreateSandboxRunOptions {
  readonly runner: string
  readonly image: string
  readonly source: SandboxSource
  readonly runId?: string
  readonly projectId?: string
  readonly interactive?: boolean
  readonly prepared?: ReadySandbox
  readonly authGrant?: SandboxAuthGrant
  readonly recoverDocker?: Parameters<DockerPreflight['execute']>[0]['recover']
}

export interface SandboxRunContext {
  readonly runner: SupportedCli
  readonly workspace: WorkspaceDescriptor
  readonly sandbox: SandboxHandle
  readonly authGrant: SandboxAuthGrant
  readonly processExecutor: IAgentProcessExecutor
}

/** Composes a single project's verified workspace and Docker context; it never retries on the host. */
export class SandboxRunCoordinator {
  constructor(
    private readonly preflight: DockerPreflight,
    private readonly snapshots: IWorkspaceSnapshotService,
    private readonly provider: DockerSandboxProvider,
    private readonly authBroker: ISandboxAuthBroker,
    private readonly networkPolicy: IPhaseNetworkPolicy,
  ) { }

  async create(options: CreateSandboxRunOptions): Promise<SandboxRunContext> {
    const ready = options.prepared ?? await this.preflight.execute({
      runner: options.runner,
      image: options.image,
      interactive: options.interactive,
      recover: options.recoverDocker,
    })

    const authGrant = options.authGrant ?? await this.authBroker.prepare(ready.runner)
    const workspace = await this.snapshots.create(options.source, {
      runId: options.runId,
      projectId: options.projectId,
    })

    let sandbox: SandboxHandle
    try {
      sandbox = await this.provider.start(workspace, ready.image)
    } catch (error) {
      await this.snapshots.dispose(workspace).catch(() => undefined)
      if (error instanceof SandboxExecutionError) throw error
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.SANDBOX_START_FAILED,
        'Docker could not start the project sandbox.',
        'Check the Docker engine and selected image, then retry.',
        { cause: error },
      )
    }

    const processExecutor = new DockerExecProcessExecutor(
      this.provider,
      sandbox,
      workspace.hostStage,
      options.source.root,
      authGrant,
      this.networkPolicy,
    )
    this.networkPolicy.bindRunId?.(workspace.runId)
    return { runner: ready.runner, workspace, sandbox, authGrant, processExecutor }
  }

  async resume(options: {
    readonly runner: SupportedCli
    readonly image: string
    readonly sourceRoot: string
    readonly workspace: WorkspaceDescriptor
    readonly prepared: ReadySandbox
    readonly authGrant: SandboxAuthGrant
    readonly sandbox: SandboxHandle
  }): Promise<SandboxRunContext> {
    if (!this.snapshots.adopt) throw new Error('Workspace snapshot provider does not support sandbox recovery.')
    if (options.workspace.projectId !== options.sandbox.projectId || options.workspace.containerRoot !== options.sandbox.containerRoot
      || options.image !== options.sandbox.image || options.prepared.runner !== options.runner || options.prepared.image !== options.image) {
      throw new Error('Sandbox recovery state does not match its workspace.')
    }
    await this.snapshots.adopt(options.workspace)
    let sandbox: SandboxHandle
    try {
      sandbox = await this.provider.reconnect(options.sandbox)
    } catch (error) {
      if (!(error instanceof SandboxExecutionError)
        || error.code !== SandboxExecutionErrorCode.SANDBOX_CONTAINER_MISSING) throw error
      sandbox = await this.provider.start(options.workspace, options.image)
      await this.provider.removeUnusedInternalNetwork(options.sandbox).catch(() => undefined)
    }
    const processExecutor = new DockerExecProcessExecutor(
      this.provider,
      sandbox,
      options.workspace.hostStage,
      options.sourceRoot,
      options.authGrant,
      this.networkPolicy,
    )
    this.networkPolicy.bindRunId?.(options.workspace.runId)
    return { runner: options.runner, workspace: options.workspace, sandbox, authGrant: options.authGrant, processExecutor }
  }

  async dispose(context: SandboxRunContext): Promise<void> {
    try {
      await this.provider.stop(context.sandbox)
      await this.snapshots.dispose(context.workspace)
      await this.authBroker.revoke?.(context.authGrant)
    } finally {
      this.networkPolicy.bindRunId?.(undefined)
    }
  }

  /** Revoke the current runner grant while retaining the stage and container for recovery. */
  async preserve(context: SandboxRunContext): Promise<void> {
    try { await this.authBroker.revoke?.(context.authGrant) }
    finally { this.networkPolicy.bindRunId?.(undefined) }
  }
}
