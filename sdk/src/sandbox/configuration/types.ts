import type { SandboxSource, SupportedCli } from '../types'

export const SANDBOX_CONFIGURATION_SCHEMA_VERSION = 3 as const

export type SupportedRuntime = 'node' | 'python' | 'go' | 'rust'
export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun' | 'pip' | 'poetry' | 'uv' | 'go' | 'cargo'
export type RequiredConfigurationField = 'runner' | 'runtime' | 'runtimeVersion' | 'packageManager'

export interface RuntimeRequirement {
  readonly name: SupportedRuntime
  readonly version: string
  readonly packageManager?: PackageManager
}

export interface SandboxManifestInput {
  readonly path: string
  readonly sha256: string
}

export interface SandboxRuntimePlan {
  readonly runtimes: readonly RuntimeRequirement[]
  readonly tools: readonly string[]
  readonly skills: readonly string[]
}

export interface SandboxManifestSnapshot extends SandboxRuntimePlan {
  readonly manifestFingerprint: string
  readonly inputs: readonly SandboxManifestInput[]
  readonly requiredFields: readonly RequiredConfigurationField[]
  readonly conflicts: readonly string[]
  readonly unsupportedManifests: readonly string[]
  /** Sanitized data only; never includes manifest contents or command values. */
  readonly summary: Readonly<Record<string, unknown>>
}

export interface SandboxImagePlan extends SandboxRuntimePlan {
  readonly baseImage: string
  /** Immutable Docker image ID resolved for baseImage when this plan was created. */
  readonly baseImageIdentity: string
  /** Fingerprinted local image built from the base with the requested runtime layers. */
  readonly preparedImage: string
  readonly runner: SupportedCli
  /** Stable key for reusing compatible Docker build layers. */
  readonly fingerprint: string
}

export interface SandboxProjectConfiguration {
  readonly schemaVersion: typeof SANDBOX_CONFIGURATION_SCHEMA_VERSION
  readonly projectId: string
  readonly fingerprint: string
  readonly manifestFingerprint: string
  readonly runner: SupportedCli
  readonly runtimePlan: SandboxRuntimePlan
  readonly imagePlan: SandboxImagePlan
}

export interface SandboxConfigurationFlags {
  readonly runner?: string
  readonly baseImage?: string
  /** Explicit runtime selector in the form `name@version`. */
  readonly runtime?: string
  readonly packageManager?: string
}

export type SandboxConfigurationResolution =
  | { readonly kind: 'ready'; readonly config: SandboxProjectConfiguration; readonly cacheHit: boolean }
  | { readonly kind: 'required-inputs'; readonly fields: readonly RequiredConfigurationField[]; readonly message: string }
  | { readonly kind: 'failed'; readonly reason: 'invalid-configuration' | 'configuration-unavailable' | 'cancelled'; readonly message: string }

export interface ResolveSandboxConfigurationOptions {
  readonly source: SandboxSource
  readonly flags?: SandboxConfigurationFlags
  readonly signal?: AbortSignal
  readonly provided?: Partial<Record<RequiredConfigurationField, string>>
}
