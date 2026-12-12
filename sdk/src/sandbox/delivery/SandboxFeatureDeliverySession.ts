import { chmod, mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Feature } from '../../file-state/types'
import { FileStateManager } from '../../file-state/FileStateManager'
import type { SandboxRunContext } from '../SandboxRunCoordinator'
import { AutoDeliveryService } from './AutoDeliveryService'
import { DeliveryConflictPlanner } from './DeliveryConflictPlanner'
import { FeatureDeltaCollector } from './FeatureDeltaCollector'
import { HostWorkspaceDeliveryAdapter } from './HostWorkspaceDeliveryAdapter'
import { IsomorphicGitLocalBranchRepository } from './IsomorphicGitLocalBranchRepository'
import { ManualDeliveryService } from './ManualDeliveryService'
import { PatchDeliveryAdapter } from './PatchDeliveryAdapter'
import type { IManualDeliveryApproval, ILocalBranchRepository } from './ports'
import { SandboxFeatureCheckpointService } from './SandboxFeatureCheckpointService'
import { SandboxRunRecoveryStore } from './SandboxRunRecoveryStore'
import type { DeliveryJournalEntry, FeatureDeltaOperation, SandboxDeliveryMode, SandboxRunManifest } from './types'
import { safeResolve } from './filesystem'
import { SandboxDeliveryConflictError } from './AutoDeliveryService'

export class SandboxDeliveryPendingError extends Error {
  readonly code = 'SANDBOX_DELIVERY_PENDING'
  constructor(message: string) { super(message); this.name = 'SandboxDeliveryPendingError' }
}

export interface SandboxFeatureDeliveryOptions {
  readonly projectRoot: string
  readonly sourceRoot: string
  readonly run: SandboxRunContext
  readonly mode: SandboxDeliveryMode
  readonly manualApproval: IManualDeliveryApproval
  readonly branchRepository?: ILocalBranchRepository
  readonly signal?: AbortSignal
}

/** Coordinates per-feature checkpoints, validation gating, conflict checks, journaling and cleanup. */
export class SandboxFeatureDeliverySession {
  private readonly store: SandboxRunRecoveryStore
  private readonly checkpoints: SandboxFeatureCheckpointService
  private readonly collector = new FeatureDeltaCollector()
  private readonly planner = new DeliveryConflictPlanner()
  private manifest!: SandboxRunManifest

  private constructor(private readonly options: SandboxFeatureDeliveryOptions) {
    const projectRoot = path.resolve(options.projectRoot)
    this.store = new SandboxRunRecoveryStore(new FileStateManager({ productDir: path.join(projectRoot, 'docs', 'product'), workingDir: projectRoot }))
    this.checkpoints = new SandboxFeatureCheckpointService(projectRoot)
  }

  static async create(options: SandboxFeatureDeliveryOptions): Promise<SandboxFeatureDeliverySession> {
    const session = new SandboxFeatureDeliverySession(options)
    const baseline = await session.checkpoints.captureBaseline(options.run.workspace.runId, options.run.workspace.hostStage)
    const now = new Date().toISOString()
    session.manifest = {
      schemaVersion: 1,
      projectId: options.run.workspace.projectId,
      runId: options.run.workspace.runId,
      sourceRoot: path.resolve(options.sourceRoot),
      workspace: options.run.workspace,
      sandbox: options.run.sandbox,
      image: options.run.sandbox.image,
      runner: options.run.runner,
      deliveryMode: options.mode,
      baselineRoot: baseline.path,
      status: 'pending',
      checkpoints: [],
      reviewedFeatureIds: [],
      deliveries: [],
      createdAt: now,
      updatedAt: now,
    }
    await session.store.saveAtomic(session.manifest)
    return session
  }

  static async resume(options: SandboxFeatureDeliveryOptions, manifest: SandboxRunManifest): Promise<SandboxFeatureDeliverySession> {
    const session = new SandboxFeatureDeliverySession(options)
    if (manifest.status !== 'pending' || manifest.runId !== options.run.workspace.runId
      || manifest.projectId !== options.run.workspace.projectId
      || path.resolve(manifest.sourceRoot) !== path.resolve(options.sourceRoot)) {
      throw new Error('Sandbox recovery state does not match the selected project and workspace.')
    }
    session.manifest = {
      ...manifest,
      workspace: options.run.workspace,
      sandbox: options.run.sandbox,
      image: options.run.sandbox.image,
      runner: options.run.runner,
      deliveryMode: options.mode,
      updatedAt: new Date().toISOString(),
    }
    await session.store.saveAtomic(session.manifest)
    return session
  }

  async ensureFeatureCheckpoint(feature: Feature): Promise<void> {
    const checkpoint = await this.checkpoints.capture(this.manifest.runId, feature.id, this.options.run.workspace.hostStage)
    const checkpoints = this.manifest.checkpoints.filter(item => item.featureId !== feature.id).concat(checkpoint)
    this.manifest = { ...this.manifest, activeFeatureId: feature.id, checkpoints, updatedAt: new Date().toISOString() }
    await this.store.saveAtomic(this.manifest)
  }

  async recordReviewResult(feature: Feature, passed: boolean): Promise<void> {
    const ids = new Set(this.manifest.reviewedFeatureIds ?? [])
    if (passed) ids.add(feature.id)
    else ids.delete(feature.id)
    this.manifest = { ...this.manifest, reviewedFeatureIds: [...ids], updatedAt: new Date().toISOString() }
    await this.store.saveAtomic(this.manifest)
  }

  async transitionFeature(feature: Feature, _next: Feature | null, validated: boolean): Promise<void> {
    const checkpoint = this.manifest.checkpoints.find(item => item.featureId === feature.id)
    if (!checkpoint) throw new Error(`Sandbox feature checkpoint is missing for ${feature.id}.`)
    const reviewPassed = validated && this.manifest.reviewedFeatureIds?.includes(feature.id) === true
    if (!reviewPassed || feature.status !== 'COMPLETED') {
      if (feature.status === 'FAILED' || feature.status === 'BLOCKED') {
        await this.checkpoints.restore(checkpoint, this.options.run.workspace.hostStage)
        this.manifest = {
          ...this.manifest,
          evidence: [...(this.manifest.evidence ?? []), {
            featureId: feature.id,
            digest: checkpoint.digest,
            message: `Feature ended ${feature.status}; restored its last checkpoint.`,
            createdAt: new Date().toISOString(),
          }],
          updatedAt: new Date().toISOString(),
        }
        await this.store.saveAtomic(this.manifest)
        return
      }
      await this.record(feature, 'pending', 'Unvalidated feature changes remain in the retained sandbox.')
      throw new SandboxDeliveryPendingError(`Feature ${feature.id} was not validated. Its changes remain pending in sandbox run ${this.manifest.runId}.`)
    }

    const existing = this.manifest.deliveries.find(entry => entry.featureId === feature.id)
    if (existing?.state === 'applied' && existing.deltaDigest) return

    const delta = await this.collector.collect(checkpoint.path, this.options.run.workspace.hostStage)
    if (!delta.operations.length) {
      await this.persistEntry({ featureId: feature.id, deltaDigest: delta.digest, mode: this.options.mode, state: 'applied', updatedAt: new Date().toISOString() })
      return
    }
    const plan = await this.planner.plan(this.manifest.baselineRoot, this.options.sourceRoot, delta, this.options.mode)
    if (!plan.ready) {
      const paths = plan.conflicts.map(item => item.path)
      await this.persistEntry({ featureId: feature.id, deltaDigest: delta.digest, mode: this.options.mode, state: 'conflict', conflictPaths: paths, updatedAt: new Date().toISOString() })
      throw new SandboxDeliveryConflictError(paths)
    }

    await this.persistEntry({ featureId: feature.id, deltaDigest: delta.digest, mode: this.options.mode, state: 'pending', updatedAt: new Date().toISOString() })
    let artifactPath: string | undefined
    if (this.options.mode === 'auto') {
      await new AutoDeliveryService().apply(plan)
      await updateBaseline(this.manifest.baselineRoot, delta.operations)
    } else if (this.options.mode === 'manual') {
      const outcome = await new ManualDeliveryService(this.options.manualApproval).deliver(plan, feature, this.options.signal)
      if (outcome === 'pending' || outcome === 'rejected') {
        await this.persistEntry({ featureId: feature.id, deltaDigest: delta.digest, mode: this.options.mode, state: 'rejected', updatedAt: new Date().toISOString() })
        throw new SandboxDeliveryPendingError(`Manual delivery for ${feature.id} was ${outcome}. Resume sandbox run ${this.manifest.runId} to continue.`)
      }
      await updateBaseline(this.manifest.baselineRoot, delta.operations)
    } else if (this.options.mode === 'patch') {
      const result = await new PatchDeliveryAdapter().deliver(plan, feature, this.manifest.runId, this.options.signal)
      artifactPath = result.artifactPath
    } else {
      const branch = `harness-kit/sandbox/${this.manifest.runId}/${feature.id}`
      artifactPath = await (this.options.branchRepository ?? new IsomorphicGitLocalBranchRepository()).createFeatureReference({
        projectRoot: this.options.sourceRoot,
        branch,
        ...(this.options.run.workspace.sourceRevision ? { baseCommit: this.options.run.workspace.sourceRevision } : {}),
        featureId: feature.id,
        delta,
        signal: this.options.signal,
      })
    }
    await this.persistEntry({ featureId: feature.id, deltaDigest: delta.digest, mode: this.options.mode, state: 'applied', ...(artifactPath?.startsWith(path.sep) || /^[A-Za-z]:[\\/]/.test(artifactPath ?? '') ? { artifactPath } : {}), updatedAt: new Date().toISOString() })
  }

  async finalize(allFeaturesCompleted: boolean): Promise<boolean> {
    if (!allFeaturesCompleted || this.manifest.deliveries.some(entry => entry.state !== 'applied')) return false
    this.manifest = { ...this.manifest, status: 'complete', updatedAt: new Date().toISOString() }
    await this.store.saveAtomic(this.manifest)
    await this.checkpoints.dispose(this.manifest.runId)
    return true
  }

  private async record(feature: Feature, state: 'pending' | 'rejected' | 'conflict', message: string): Promise<void> {
    const checkpoint = this.manifest.checkpoints.find(item => item.featureId === feature.id)
    await this.persistEntry({
      featureId: feature.id,
      deltaDigest: checkpoint?.digest ?? '0'.repeat(64),
      mode: this.options.mode,
      state,
      updatedAt: new Date().toISOString(),
    })
    this.manifest = {
      ...this.manifest,
      evidence: [...(this.manifest.evidence ?? []), {
        featureId: feature.id,
        digest: checkpoint?.digest ?? '0'.repeat(64),
        message: message.slice(0, 200),
        createdAt: new Date().toISOString(),
      }],
      updatedAt: new Date().toISOString(),
    }
    await this.store.saveAtomic(this.manifest)
  }

  private async persistEntry(entry: DeliveryJournalEntry): Promise<void> {
    this.manifest = await this.store.updateDelivery(this.manifest.runId, entry)
  }
}

// Only the reviewed bytes belong to the baseline. An editor may already have changed the host.
async function updateBaseline(baselineRoot: string, operations: readonly FeatureDeltaOperation[]): Promise<void> {
  for (const operation of operations) {
    const baseline = await safeResolve(baselineRoot, operation.path)
    if (operation.kind === 'removed') {
      await rm(baseline, { force: true })
      continue
    }
    await mkdir(path.dirname(baseline), { recursive: true })
    if (!operation.after) throw new Error('Missing reviewed file content for ' + operation.path)
    await writeFile(baseline, operation.after, { mode: operation.mode })
    await chmod(baseline, operation.mode)
  }
}
