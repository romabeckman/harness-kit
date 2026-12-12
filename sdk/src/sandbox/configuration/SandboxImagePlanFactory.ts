import type { SupportedCli } from '../types'
import { createSandboxConfigurationFingerprint } from './SandboxConfigurationFingerprint'
import { isSupportedRunner, isSupportedRuntime, isSupportedRuntimeVersion, preparedImageReference } from './validateSandboxConfiguration'
import type { RuntimeRequirement, SandboxImagePlan, SandboxRuntimePlan } from './types'

export interface CreateSandboxImagePlanOptions extends SandboxRuntimePlan {
  readonly manifestFingerprint?: string
  readonly runner: string
  readonly baseImage: string
  readonly baseImageIdentity: string
}

export class SandboxImagePlanFactory {
  create(options: CreateSandboxImagePlanOptions): SandboxImagePlan {
    if (!isSupportedRunner(options.runner)) throw new TypeError('The selected runner is not supported by sandbox mode.')
    if (typeof options.baseImage !== 'string' || options.baseImage.length > 256
      || !/^[A-Za-z0-9][A-Za-z0-9._:/@-]*$/.test(options.baseImage) || options.baseImage.includes('://')) {
      throw new TypeError('The sandbox base image reference is invalid.')
    }
    if (!/^sha256:[a-f0-9]{64}$/.test(options.baseImageIdentity)) {
      throw new TypeError('The sandbox base image identity must be an immutable Docker image ID.')
    }
    if (!Array.isArray(options.runtimes) || options.runtimes.length === 0
      || options.runtimes.some(runtime => !isRuntimeRequirement(runtime))) {
      throw new TypeError('The sandbox runtime plan is incomplete or unsupported.')
    }
    const runtimes = normalizeRuntimes(options.runtimes)
    const tools = normalizeNames(options.tools, isSafeToolName)
    const skills = normalizeNames(options.skills, isSafeSkillName)
    const fingerprint = createSandboxConfigurationFingerprint({
      manifestFingerprint: options.manifestFingerprint ?? '0'.repeat(64), runtimes, tools, skills,
    }, options.runner as SupportedCli, options.baseImage, options.baseImageIdentity)
    return Object.freeze({
      baseImage: options.baseImage,
      baseImageIdentity: options.baseImageIdentity,
      preparedImage: preparedImageReference(fingerprint),
      runner: options.runner as SupportedCli,
      runtimes: Object.freeze(runtimes),
      tools: Object.freeze(tools),
      skills: Object.freeze(skills),
      fingerprint,
    })
  }
}

function normalizeRuntimes(runtimes: readonly RuntimeRequirement[]): RuntimeRequirement[] {
  return [...runtimes]
    .map(runtime => Object.freeze({ ...runtime, version: runtime.version.trim() }))
    .sort((left, right) => left.name.localeCompare(right.name))
}

function normalizeNames(names: readonly string[], isValidName: (name: string) => boolean): string[] {
  if (!Array.isArray(names) || names.length > 128 || names.some(name => !isValidName(name))) {
    throw new TypeError('The sandbox image plan contains an invalid tool or skill name.')
  }
  return [...new Set(names)].sort((left, right) => left.localeCompare(right))
}

function isSafeToolName(value: string): boolean {
  return typeof value === 'string' && (/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
    || /^@[A-Za-z0-9][A-Za-z0-9._-]{0,63}\/[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(value))
}

function isSafeSkillName(value: string): boolean {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
}


function isRuntimeRequirement(value: RuntimeRequirement): boolean {
  return typeof value === 'object' && value !== null
    && isSupportedRuntime(value.name)
    && typeof value.version === 'string' && isSupportedRuntimeVersion(value.version)
}
