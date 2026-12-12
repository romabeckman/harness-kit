import { SANDBOX_CONFIGURATION_SCHEMA_VERSION, type PackageManager, type RuntimeRequirement, type SandboxProjectConfiguration, type SupportedRuntime } from './types'
import type { SupportedCli } from '../types'
import { createSandboxConfigurationFingerprint } from './SandboxConfigurationFingerprint'

export type SandboxConfigurationValidation =
  | { readonly ok: true; readonly value: SandboxProjectConfiguration }
  | { readonly ok: false; readonly reason: 'invalid-configuration' }

const runners = new Set<SupportedCli>(['claude-cli', 'codex-cli', 'copilot-cli', 'antigravity-cli'])
const runtimes = new Set<SupportedRuntime>(['node', 'python', 'go', 'rust'])
const packageManagers = new Set<PackageManager>(['npm', 'pnpm', 'yarn', 'bun', 'pip', 'poetry', 'uv', 'go', 'cargo'])
const secretKey = /(?:secret|token|password|api.?key|credential|auth(?:entication)?|network.?allow)/i

export function validateSandboxConfiguration(value: unknown): SandboxConfigurationValidation {
  if (!isRecord(value) || containsForbiddenKey(value)) return invalid()
  if (!hasOnlyKeys(value, ['schemaVersion', 'projectId', 'fingerprint', 'manifestFingerprint', 'runner', 'runtimePlan', 'imagePlan'])) return invalid()
  if (value.schemaVersion !== SANDBOX_CONFIGURATION_SCHEMA_VERSION
    || typeof value.projectId !== 'string' || !/^[a-f0-9]{32}$/.test(value.projectId)
    || !isHash(value.fingerprint) || !isHash(value.manifestFingerprint)
    || typeof value.runner !== 'string' || !runners.has(value.runner as SupportedCli)
    || !isRecord(value.runtimePlan) || !isRecord(value.imagePlan)) return invalid()

  if (!hasOnlyKeys(value.runtimePlan, ['runtimes', 'tools', 'skills'])
    || !hasOnlyKeys(value.imagePlan, ['baseImage', 'baseImageIdentity', 'preparedImage', 'runner', 'runtimes', 'tools', 'skills', 'fingerprint'])) return invalid()
  if (value.imagePlan.runner !== value.runner || !isHash(value.imagePlan.fingerprint)
    || typeof value.imagePlan.baseImage !== 'string' || !isImageReference(value.imagePlan.baseImage)
    || typeof value.imagePlan.baseImageIdentity !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(value.imagePlan.baseImageIdentity)
    || typeof value.imagePlan.preparedImage !== 'string' || value.imagePlan.preparedImage !== preparedImageReference(value.imagePlan.fingerprint)) return invalid()
  const runtimePlan = validateRuntimePlan(value.runtimePlan)
  const imagePlan = validateRuntimePlan(value.imagePlan)
  if (!runtimePlan || !imagePlan || runtimePlan.runtimes.length === 0 || imagePlan.runtimes.length === 0) return invalid()
  if (JSON.stringify(runtimePlan) !== JSON.stringify(imagePlan)) return invalid()
  const imageFingerprint = createSandboxConfigurationFingerprint({ manifestFingerprint: '0'.repeat(64), ...imagePlan }, value.runner as SupportedCli, value.imagePlan.baseImage, value.imagePlan.baseImageIdentity)
  const configurationFingerprint = createSandboxConfigurationFingerprint({ manifestFingerprint: value.manifestFingerprint, ...runtimePlan }, value.runner as SupportedCli, value.imagePlan.baseImage, value.imagePlan.baseImageIdentity)
  if (imageFingerprint !== value.imagePlan.fingerprint || configurationFingerprint !== value.fingerprint) return invalid()

  const result: SandboxProjectConfiguration = Object.freeze({
    schemaVersion: SANDBOX_CONFIGURATION_SCHEMA_VERSION,
    projectId: value.projectId,
    fingerprint: value.fingerprint,
    manifestFingerprint: value.manifestFingerprint,
    runner: value.runner as SupportedCli,
    runtimePlan,
    imagePlan: Object.freeze({
      ...imagePlan,
      baseImage: value.imagePlan.baseImage,
      baseImageIdentity: value.imagePlan.baseImageIdentity,
      preparedImage: value.imagePlan.preparedImage,
      runner: value.runner as SupportedCli,
      fingerprint: value.imagePlan.fingerprint,
    }),
  })
  return { ok: true, value: result }
}

export function isSupportedRunner(value: string): value is SupportedCli {
  return runners.has(value as SupportedCli)
}

export function isSupportedRuntime(value: string): value is SupportedRuntime {
  return runtimes.has(value as SupportedRuntime)
}

export function isSupportedRuntimeVersion(value: string): boolean {
  const normalized = value.trim()
  return normalized.length <= 48 && /^(?:\d+)(?:\.\d+){0,2}(?:-[A-Za-z0-9.-]+)?$/.test(normalized)
}

export function preparedImageReference(fingerprint: string): string {
  return `harness-kit/sandbox-config:${fingerprint.slice(0, 32)}`
}

function validateRuntimePlan(value: Record<string, unknown>): { readonly runtimes: readonly RuntimeRequirement[]; readonly tools: readonly string[]; readonly skills: readonly string[] } | null {
  if (!Array.isArray(value.runtimes) || !Array.isArray(value.tools) || !Array.isArray(value.skills)) return null
  const runtimeRequirements: RuntimeRequirement[] = []
  for (const runtime of value.runtimes) {
    if (!isRecord(runtime) || !hasOnlyKeys(runtime, ['name', 'version', 'packageManager'])
      || typeof runtime.name !== 'string' || !isSupportedRuntime(runtime.name)
      || typeof runtime.version !== 'string' || !isSupportedRuntimeVersion(runtime.version)) return null
    if (runtime.packageManager !== undefined && (typeof runtime.packageManager !== 'string' || !packageManagers.has(runtime.packageManager as PackageManager))) return null
    runtimeRequirements.push(Object.freeze({
      name: runtime.name,
      version: runtime.version.trim(),
      ...(runtime.packageManager === undefined ? {} : { packageManager: runtime.packageManager as PackageManager }),
    }))
  }
  const tools = validateNames(value.tools, isSafeToolName)
  const skills = validateNames(value.skills, isSafeSkillName)
  if (!tools || !skills) return null
  return Object.freeze({ runtimes: Object.freeze(runtimeRequirements), tools, skills })
}

function validateNames(value: unknown, isValidName: (value: string) => boolean): readonly string[] | null {
  if (!Array.isArray(value) || value.length > 128) return null
  const names: string[] = []
  for (const item of value) {
    if (typeof item !== 'string' || !isValidName(item)) return null
    names.push(item)
  }
  return Object.freeze([...new Set(names)].sort())
}

function isSafeToolName(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
    || /^@[A-Za-z0-9][A-Za-z0-9._-]{0,63}\/[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(value)
}

function isSafeSkillName(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
}

function containsForbiddenKey(value: unknown, depth = 0): boolean {
  if (depth > 8 || Array.isArray(value)) return Array.isArray(value) && value.some(item => containsForbiddenKey(item, depth + 1))
  if (!isRecord(value)) return false
  for (const [key, nested] of Object.entries(value)) {
    if (secretKey.test(key) || containsForbiddenKey(nested, depth + 1)) return true
  }
  return false
}

function isImageReference(value: string): boolean {
  return value.length <= 256 && /^[A-Za-z0-9][A-Za-z0-9._:/@-]*$/.test(value) && !value.includes('://')
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function invalid(): SandboxConfigurationValidation {
  return { ok: false, reason: 'invalid-configuration' }
}
