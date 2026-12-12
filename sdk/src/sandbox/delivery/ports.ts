import type { Feature } from '../../file-state/types'
import type { SandboxDeliveryMode, SandboxRunManifest, DeliveryPlan, FeatureDelta } from './types'

export interface ISandboxRunRecoveryStore {
  load(runId: string): Promise<SandboxRunManifest | null>
  saveAtomic(manifest: SandboxRunManifest): Promise<void>
  listPending(projectId?: string): Promise<SandboxRunManifest[]>
  clear(runId: string): Promise<void>
}

export interface IManualDeliveryApproval {
  approve(feature: Feature, delta: FeatureDelta, diff: string, signal?: AbortSignal): Promise<boolean | undefined>
}

export interface ILocalBranchRepository {
  createFeatureReference(options: {
    readonly projectRoot: string
    readonly branch: string
    readonly baseRef?: string
    readonly baseCommit?: string
    readonly featureId: string
    readonly delta: FeatureDelta
    readonly signal?: AbortSignal
  }): Promise<string>
}

export interface IFeatureDeliveryPort {
  ensureFeatureCheckpoint(feature: Feature): Promise<void>
  recordReviewResult?(feature: Feature, passed: boolean): Promise<void>
  transitionFeature(feature: Feature, next: Feature | null, validated: boolean): Promise<void>
  finalize(allFeaturesCompleted: boolean): Promise<boolean>
}

export interface IDeliveryModeAdapter {
  deliver(plan: DeliveryPlan, feature: Feature, runId: string, signal?: AbortSignal): Promise<{ artifactPath?: string }>
}

export interface SandboxDeliveryOptions {
  readonly projectRoot: string
  readonly sourceRoot: string
  readonly runId: string
  readonly deliveryMode: SandboxDeliveryMode
  readonly interactive: boolean
  readonly signal?: AbortSignal
}
