import type { SandboxSource, SupportedCli } from '../types'
import { SandboxExecutionError, SandboxExecutionErrorCode } from '../errors'
import type { IConfigurationProposalPort } from './ConfigurationProposalPort'
import type { IProjectManifestDetector } from './ProjectManifestDetector'
import type { ISandboxConfigurationStore } from './SandboxConfigurationStore'
import { createSandboxConfigurationFingerprint } from './SandboxConfigurationFingerprint'
import { SandboxImagePlanFactory } from './SandboxImagePlanFactory'
import { isSupportedRunner, isSupportedRuntime, isSupportedRuntimeVersion, validateSandboxConfiguration } from './validateSandboxConfiguration'
import { SANDBOX_CONFIGURATION_SCHEMA_VERSION, type RequiredConfigurationField, type ResolveSandboxConfigurationOptions, type RuntimeRequirement, type SandboxConfigurationResolution, type SandboxManifestSnapshot, type SandboxProjectConfiguration, type SandboxRuntimePlan } from './types'

export interface IBaseImageIdentityResolver {
  resolveBaseImageIdentity(baseImage: string, signal?: AbortSignal): Promise<string>
}

export interface SandboxConfigurationResolverDependencies {
  readonly detector: IProjectManifestDetector
  readonly store: ISandboxConfigurationStore
  readonly proposal?: IConfigurationProposalPort
  readonly imagePlanFactory?: SandboxImagePlanFactory
  readonly defaultBaseImage: string
  readonly baseImageIdentityResolver: IBaseImageIdentityResolver
}

export class SandboxConfigurationResolver {
  private readonly imagePlanFactory: SandboxImagePlanFactory

  constructor(private readonly dependencies: SandboxConfigurationResolverDependencies) {
    this.imagePlanFactory = dependencies.imagePlanFactory ?? new SandboxImagePlanFactory()
  }

  async resolve(options: ResolveSandboxConfigurationOptions): Promise<SandboxConfigurationResolution> {
    if (options.signal?.aborted) return cancelled()
    let stage: 'manifest' | 'cache-read' | 'cache-write' | 'other' = 'manifest'
    try {
      const projectId = await this.dependencies.detector.projectId(options.source)
      stage = 'cache-read'
      const stored = await this.dependencies.store.load(projectId)
      const cachedValidation = stored ? validateSandboxConfiguration(stored) : undefined
      const cached = cachedValidation?.ok ? cachedValidation.value : null
      if (stored && !cached) await this.dependencies.store.invalidate(projectId)
      stage = 'manifest'
      const currentManifestFingerprint = await this.dependencies.detector.fingerprint(options.source)
      stage = 'other'
      const flags = options.flags ?? {}
      const explicitRunner = flags.runner
      const provided = options.provided ?? {}
      const runnerValue = explicitRunner ?? provided.runner ?? cached?.runner
      if (runnerValue !== undefined && !isSupportedRunner(runnerValue)) return invalidConfiguration()
      const runner = runnerValue as SupportedCli | undefined
      const baseImage = flags.baseImage ?? this.dependencies.defaultBaseImage
      let baseImageIdentity: string
      try {
        baseImageIdentity = await this.dependencies.baseImageIdentityResolver.resolveBaseImageIdentity(baseImage, options.signal)
      } catch (error) {
        if (options.signal?.aborted) return cancelled()
        if (error instanceof SandboxExecutionError && error.code === SandboxExecutionErrorCode.IMAGE_BUILD_FAILED) {
          return { kind: 'failed', reason: 'configuration-unavailable', message: 'The selected Docker base image is unavailable or could not be prepared. Pull the selected base image with Docker and check registry access, then retry.' }
        }
        throw error
      }
      if (!/^sha256:[a-f0-9]{64}$/.test(baseImageIdentity)) return invalidConfiguration()
      const cacheCurrent = !!cached
        && cached.manifestFingerprint === currentManifestFingerprint
        && cached.imagePlan.baseImage === baseImage
        && cached.imagePlan.baseImageIdentity === baseImageIdentity
      const invalidateCache = !!cached && (
        cached.manifestFingerprint !== currentManifestFingerprint
        || (flags.baseImage === undefined && (cached.imagePlan.baseImage !== baseImage || cached.imagePlan.baseImageIdentity !== baseImageIdentity))
      )

      const explicitRuntime = parseRuntime(flags.runtime ?? provided.runtime, provided.runtimeVersion)
      if ((flags.runtime ?? provided.runtime) !== undefined && !explicitRuntime) return requiredInputs(['runtime', 'runtimeVersion'])

      const cacheCompatible = cacheCurrent
        && (runner === undefined || runner === cached!.runner)
        && (flags.baseImage === undefined || flags.baseImage === cached!.imagePlan.baseImage)
        && (flags.packageManager === undefined || cached!.runtimePlan.runtimes.every(runtime => runtime.packageManager === flags.packageManager))
        && explicitRuntime === undefined
        && provided.runtimeVersion === undefined
        && provided.packageManager === undefined
      if (cacheCompatible) {
        return { kind: 'ready', config: cached!, cacheHit: true }
      }

      stage = 'manifest'
      const snapshot = cacheCurrent ? snapshotFromCache(cached!) : await this.dependencies.detector.inspect(options.source)
      stage = 'other'
      if (invalidateCache) await this.dependencies.store.invalidate(projectId)
      let selectedRunner = runner
      let runtimePlan = runtimePlanFrom(snapshot)
      const required = new Set<RequiredConfigurationField>(snapshot.requiredFields)

      if (explicitRuntime) {
        runtimePlan = replaceRuntime(runtimePlan, explicitRuntime)
        required.delete('runtime')
        required.delete('runtimeVersion')
      } else if (provided.runtimeVersion && runtimePlan.runtimes.length === 1) {
        runtimePlan = replaceRuntime(runtimePlan, { ...runtimePlan.runtimes[0], version: provided.runtimeVersion.trim() })
        required.delete('runtimeVersion')
      }
      const packageManager = flags.packageManager ?? provided.packageManager
      if (packageManager && runtimePlan.runtimes.length === 1) {
        const [runtime] = runtimePlan.runtimes
        runtimePlan = replaceRuntime(runtimePlan, { ...runtime, packageManager: packageManager as RuntimeRequirement['packageManager'] })
        required.delete('packageManager')
      }

      if (!selectedRunner) required.add('runner')
      if (runtimePlan.runtimes.length === 0) required.add('runtime')
      if (runtimePlan.runtimes.some(runtime => !runtime.version)) required.add('runtimeVersion')

      const needsProposal = required.has('runtime') || required.has('runtimeVersion') || required.has('packageManager')
      if (needsProposal && selectedRunner && this.dependencies.proposal && !options.signal?.aborted) {
        const proposal = await this.propose(snapshot, [...required], selectedRunner, options.source, options.signal)
        if (options.signal?.aborted) return cancelled()
        if (proposal) {
          const merged = mergeProposal(runtimePlan, proposal)
          if (merged) {
            runtimePlan = merged
            if (runtimePlan.runtimes.length > 0) required.delete('runtime')
            if (runtimePlan.runtimes.every(runtime => runtime.version)) required.delete('runtimeVersion')
            if (runtimePlan.runtimes.every(runtime => runtime.packageManager)) required.delete('packageManager')
          }
        }
      }

      if (required.size > 0 || !selectedRunner || runtimePlan.runtimes.length === 0) {
        const missing = new Set(required)
        if (!selectedRunner) missing.add('runner')
        if (runtimePlan.runtimes.length === 0) missing.add('runtime')
        return requiredInputs([...missing])
      }

      let imagePlan
      try {
        imagePlan = this.imagePlanFactory.create({ ...runtimePlan, manifestFingerprint: snapshot.manifestFingerprint, runner: selectedRunner, baseImage, baseImageIdentity })
      } catch {
        return invalidConfiguration()
      }
      const fingerprint = createSandboxConfigurationFingerprint({
        manifestFingerprint: snapshot.manifestFingerprint,
        ...runtimePlan,
      }, selectedRunner, baseImage, baseImageIdentity)
      const candidate: SandboxProjectConfiguration = {
        schemaVersion: SANDBOX_CONFIGURATION_SCHEMA_VERSION,
        projectId,
        fingerprint,
        manifestFingerprint: snapshot.manifestFingerprint,
        runner: selectedRunner,
        runtimePlan,
        imagePlan,
      }
      const validated = validateSandboxConfiguration(candidate)
      if (!validated.ok) return invalidConfiguration()
      const invocationOverrides = flags.baseImage !== undefined || flags.runtime !== undefined || flags.packageManager !== undefined
        || (flags.runner !== undefined && cached !== null && flags.runner !== cached.runner)
      if (!invocationOverrides) {
        stage = 'cache-write'
        await this.dependencies.store.saveAtomic(validated.value)
      }
      return { kind: 'ready', config: validated.value, cacheHit: false }
    } catch {
      if (options.signal?.aborted) return cancelled()
      if (stage === 'manifest') return { kind: 'failed', reason: 'configuration-unavailable', message: 'Project manifest inputs could not be read. Check that the project path and files are accessible, then retry.' }
      if (stage === 'cache-read') return { kind: 'failed', reason: 'configuration-unavailable', message: 'Sandbox configuration cache could not be read. Check project permissions, then retry.' }
      if (stage === 'cache-write') return { kind: 'failed', reason: 'configuration-unavailable', message: 'Sandbox configuration could not be saved. Check project permissions and free space, then retry.' }
      return { kind: 'failed', reason: 'configuration-unavailable', message: 'Sandbox configuration could not be resolved safely.' }
    }
  }

  async resolvePreparationFailure(
    source: import('../types').SandboxSource,
    config: SandboxProjectConfiguration,
    failureCode: string,
    signal?: AbortSignal,
  ): Promise<SandboxConfigurationResolution> {
    if (signal?.aborted) return cancelled()
    if (!this.dependencies.proposal || !['IMAGE_BUILD_FAILED', 'IMAGE_CONTENTS_INCOMPATIBLE', 'IMAGE_BASE_CHANGED'].includes(failureCode)) {
      return { kind: 'failed', reason: 'configuration-unavailable', message: 'Sandbox image preparation could not be recovered safely.' }
    }
    try {
      const currentManifestFingerprint = await this.dependencies.detector.fingerprint(source)
      if (currentManifestFingerprint !== config.manifestFingerprint) {
        await this.dependencies.store.invalidate(config.projectId)
        return { kind: 'failed', reason: 'configuration-unavailable', message: 'Project requirements changed during sandbox image preparation; rerun sandbox configuration.' }
      }
      const snapshot = await this.dependencies.detector.inspect(source)
      if (snapshot.manifestFingerprint !== config.manifestFingerprint) {
        await this.dependencies.store.invalidate(config.projectId)
        return { kind: 'failed', reason: 'configuration-unavailable', message: 'Project requirements changed during sandbox image preparation; rerun sandbox configuration.' }
      }
      const proposal = await this.dependencies.proposal.propose({
        manifestSummary: snapshot.summary,
        missingFields: [],
        source,
        failureCode,
      }, config.runner, signal)
      if (signal?.aborted) return cancelled()
      const detectedPlan = runtimePlanFrom(snapshot)
      const preservedPlan = mergeProposal(detectedPlan, config.runtimePlan)
      const runtimePlan = preservedPlan && mergeProposal(preservedPlan, proposal)
      if (!runtimePlan || runtimePlan.runtimes.length === 0) {
        return { kind: 'failed', reason: 'configuration-unavailable', message: 'Sandbox configuration proposal was invalid.' }
      }
      const baseImageIdentity = await this.dependencies.baseImageIdentityResolver.resolveBaseImageIdentity(config.imagePlan.baseImage, signal)
      if (!/^sha256:[a-f0-9]{64}$/.test(baseImageIdentity)) return invalidConfiguration()
      const imagePlan = this.imagePlanFactory.create({
        ...runtimePlan,
        manifestFingerprint: snapshot.manifestFingerprint,
        runner: config.runner,
        baseImage: config.imagePlan.baseImage,
        baseImageIdentity,
      })
      const candidate: SandboxProjectConfiguration = {
        schemaVersion: SANDBOX_CONFIGURATION_SCHEMA_VERSION,
        projectId: config.projectId,
        fingerprint: createSandboxConfigurationFingerprint({ manifestFingerprint: config.manifestFingerprint, ...runtimePlan }, config.runner, config.imagePlan.baseImage, baseImageIdentity),
        manifestFingerprint: config.manifestFingerprint,
        runner: config.runner,
        runtimePlan,
        imagePlan,
      }
      const validated = validateSandboxConfiguration(candidate)
      if (!validated.ok) return invalidConfiguration()
      await this.dependencies.store.saveAtomic(validated.value)
      return { kind: 'ready', config: validated.value, cacheHit: false }
    } catch {
      if (signal?.aborted) return cancelled()
      return { kind: 'failed', reason: 'configuration-unavailable', message: 'Sandbox configuration proposal was unavailable.' }
    }
  }

  private async propose(
    snapshot: SandboxManifestSnapshot,
    missingFields: readonly RequiredConfigurationField[],
    runner: SupportedCli,
    source: SandboxSource,
    signal?: AbortSignal,
  ): Promise<unknown | undefined> {
    try {
      return await this.dependencies.proposal!.propose({
        manifestSummary: snapshot.summary,
        missingFields,
        source,
      }, runner, signal)
    } catch {
      return undefined
    }
  }
}

function snapshotFromCache(config: SandboxProjectConfiguration): SandboxManifestSnapshot {
  return {
    manifestFingerprint: config.manifestFingerprint,
    inputs: [],
    runtimes: config.runtimePlan.runtimes,
    tools: config.runtimePlan.tools,
    skills: config.runtimePlan.skills,
    requiredFields: [],
    conflicts: [],
    unsupportedManifests: [],
    summary: { runtimes: config.runtimePlan.runtimes.map(runtime => `${runtime.name}@${runtime.version}`), tools: config.runtimePlan.tools },
  }
}

function runtimePlanFrom(snapshot: SandboxManifestSnapshot): SandboxRuntimePlan {
  return Object.freeze({
    runtimes: Object.freeze([...snapshot.runtimes]),
    tools: Object.freeze([...snapshot.tools]),
    skills: Object.freeze([...snapshot.skills]),
  })
}

function parseRuntime(value: string | undefined, version?: string): RuntimeRequirement | undefined {
  if (!value) return undefined
  const match = value.trim().match(/^([a-z]+)@([0-9]+(?:\.[0-9]+){0,2}(?:-[A-Za-z0-9.-]+)?(?:\+[A-Za-z0-9.-]+)?)$/)
  if (match && match[2].trim()) {
    const name = match[1]
    if (isSupportedRuntime(name)) return { name, version: match[2].trim() }
  }
  const name = value.trim()
  if (isSupportedRuntime(name) && version?.trim() && isSupportedRuntimeVersion(version)) return { name, version: version.trim() }
  return undefined
}

function replaceRuntime(plan: SandboxRuntimePlan, replacement: RuntimeRequirement): SandboxRuntimePlan {
  return Object.freeze({
    runtimes: Object.freeze([replacement]),
    tools: plan.tools,
    skills: plan.skills,
  })
}

function mergeProposal(plan: SandboxRuntimePlan, proposal: unknown): SandboxRuntimePlan | undefined {
  if (!isRecord(proposal) || Object.keys(proposal).some(key => !['runtimes', 'tools', 'skills'].includes(key))) return undefined
  const proposedRuntimes = Array.isArray(proposal.runtimes) ? proposal.runtimes : []
  const proposedTools = Array.isArray(proposal.tools) ? proposal.tools : []
  const proposedSkills = Array.isArray(proposal.skills) ? proposal.skills : []
  if (plan.runtimes.length + proposedRuntimes.length > 8 || plan.tools.length + proposedTools.length > 128 || plan.skills.length + proposedSkills.length > 128) return undefined
  if (proposedRuntimes.some(runtime => !isRecord(runtime) || !isSupportedRuntime(String(runtime.name))
    || typeof runtime.version !== 'string' || !isSupportedRuntimeVersion(runtime.version)
    || (runtime.packageManager !== undefined && typeof runtime.packageManager !== 'string'))) return undefined
  if (proposedTools.some(name => typeof name !== 'string' || !isSafeToolName(name))
    || proposedSkills.some(name => typeof name !== 'string' || !isSafeSkillName(name))) return undefined
  const runtimes = new Map(plan.runtimes.map(runtime => [runtime.name, runtime]))
  for (const proposed of proposedRuntimes as RuntimeRequirement[]) {
    const existing = runtimes.get(proposed.name)
    if (existing && (existing.version !== proposed.version
      || (existing.packageManager && proposed.packageManager && existing.packageManager !== proposed.packageManager))) return undefined
    runtimes.set(proposed.name, existing
      ? { ...existing, ...(existing.packageManager ? {} : proposed.packageManager ? { packageManager: proposed.packageManager } : {}) }
      : proposed)
  }
  return Object.freeze({
    runtimes: Object.freeze([...runtimes.values()].sort((left, right) => left.name.localeCompare(right.name))),
    tools: Object.freeze([...new Set([...plan.tools, ...proposedTools as string[]])].sort()),
    skills: Object.freeze([...new Set([...plan.skills, ...proposedSkills as string[]])].sort()),
  })
}

function isSafeToolName(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
    || /^@[A-Za-z0-9][A-Za-z0-9._-]{0,63}\/[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(value)
}

function isSafeSkillName(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
}

function requiredInputs(fields: readonly RequiredConfigurationField[]): SandboxConfigurationResolution {
  const accepted: Record<RequiredConfigurationField, string> = {
    runner: '--agent <claude-cli|codex-cli|copilot-cli|antigravity-cli>',
    runtime: '--sandbox-runtime <node|python|go|rust>@<version>',
    runtimeVersion: '--sandbox-runtime <node|python|go|rust>@<version>',
    packageManager: '--sandbox-package-manager <npm|pnpm|yarn|bun|pip|poetry|uv|go|cargo>',
  }
  const normalized = [...new Set(fields)].sort()
  const missing = normalized.map(field => field === 'runtimeVersion' ? 'runtime version' : field).join(', ')
  const flags = [...new Set(normalized.map(field => accepted[field]))].join(', ')
  return { kind: 'required-inputs', fields: normalized, message: `Sandbox configuration requires ${missing}. Supply ${flags} or rerun in an interactive terminal.` }
}

function invalidConfiguration(): SandboxConfigurationResolution {
  return { kind: 'failed', reason: 'invalid-configuration', message: 'Sandbox configuration is incomplete or incompatible.' }
}

function cancelled(): SandboxConfigurationResolution {
  return { kind: 'failed', reason: 'cancelled', message: 'Sandbox configuration was cancelled.' }
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
