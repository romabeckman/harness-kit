import path from 'node:path'
import type { SandboxHandle, SupportedCli, WorkspaceDescriptor } from '../types'

export type SandboxDeliveryMode = 'auto' | 'manual' | 'branch' | 'patch'
export type DeliveryChangeKind = 'added' | 'modified' | 'removed'
export type DeliveryJournalState = 'pending' | 'applied' | 'rejected' | 'conflict'

export interface FeatureDeltaOperation {
  readonly path: string
  readonly kind: DeliveryChangeKind
  readonly before?: Buffer
  readonly after?: Buffer
  readonly beforeDigest?: string
  readonly afterDigest?: string
  readonly binary: boolean
  readonly mode: number
}

export interface FeatureDelta {
  readonly operations: readonly FeatureDeltaOperation[]
  readonly baseDigest: string
  readonly resultDigest: string
  readonly digest: string
  readonly binaryPaths: readonly string[]
}

export interface DeliveryConflict {
  readonly path: string
  readonly reason: 'host-changed' | 'unsafe-path' | 'symlink' | 'host-read-failed'
}

export interface DeliveryPlan {
  readonly mode: SandboxDeliveryMode
  readonly targetRoot: string
  readonly baselineRoot: string
  readonly delta: FeatureDelta
  readonly conflicts: readonly DeliveryConflict[]
  readonly ready: boolean
  readonly observedHostDigests: Readonly<Record<string, string | null>>
  readonly alreadyAppliedPaths: readonly string[]
}

export interface DeliveryJournalEntry {
  readonly featureId: string
  readonly deltaDigest: string
  readonly mode: SandboxDeliveryMode
  readonly state: DeliveryJournalState
  readonly updatedAt: string
  readonly artifactPath?: string
  readonly conflictPaths?: readonly string[]
}

export interface FeatureCheckpoint {
  readonly featureId: string
  readonly path: string
  readonly digest: string
  readonly createdAt: string
}

export interface SandboxRunManifest {
  readonly schemaVersion: 1
  readonly projectId: string
  readonly runId: string
  readonly sourceRoot: string
  readonly workspace: WorkspaceDescriptor
  readonly sandbox: SandboxHandle
  readonly image: string
  readonly runner: SupportedCli
  readonly deliveryMode: SandboxDeliveryMode
  readonly baselineRoot: string
  readonly status: 'pending' | 'complete'
  readonly activeFeatureId?: string
  readonly checkpoints: readonly FeatureCheckpoint[]
  readonly reviewedFeatureIds?: readonly string[]
  readonly deliveries: readonly DeliveryJournalEntry[]
  readonly evidence?: readonly { readonly featureId: string; readonly digest: string; readonly message: string; readonly createdAt: string }[]
  readonly createdAt: string
  readonly updatedAt: string
}

export function resolveSandboxDeliveryMode(value: string | undefined): SandboxDeliveryMode {
  if (value === undefined) return 'auto'
  if (value === 'auto' || value === 'manual' || value === 'branch' || value === 'patch') return value
  throw new TypeError('Sandbox delivery mode must be auto, manual, branch, or patch.')
}

export function normalizeDeliveryPath(value: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.includes('\0') || value.includes('\\')
    || value.includes(':') || path.posix.isAbsolute(value) || /^[A-Za-z]:/.test(value) || value.startsWith('//')) {
    throw new TypeError('Feature delivery path must be a normalized relative project path.')
  }
  const segments = value.split('/')
  if (segments.some(segment => segment === '' || segment === '.' || segment === '..')) {
    throw new TypeError('Feature delivery path contains an unsafe path segment.')
  }
  if (segments.some(segment => segment.endsWith('.') || segment.endsWith(' ')
    || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(segment))) {
    throw new TypeError('Feature delivery path contains a reserved filesystem name.')
  }
  return segments.join('/')
}

export function assertDeliverablePath(value: string): string {
  const normalized = normalizeDeliveryPath(value)
  if (normalized.split('/').some(segment => segment.toLowerCase() === '.git' || segment.toLowerCase() === '.harness-kit')) {
    throw new TypeError('Feature delivery path targets protected SDK or Git state.')
  }
  return normalized
}

export function validateRunManifest(value: unknown): { readonly ok: true; readonly value: SandboxRunManifest } | { readonly ok: false } {
  if (!isRecord(value) || containsSensitiveKey(value)) return { ok: false }
  if (value.schemaVersion !== 1 || !isProjectId(value.projectId) || !isSafeId(value.runId)
    || !isAbsolutePathString(value.sourceRoot) || !isAbsolutePathString(value.baselineRoot)
    || !isRecord(value.workspace) || !isRecord(value.sandbox)
    || !isSafeId(String(value.workspace.runId)) || !isProjectId(value.workspace.projectId)
    || !isAbsolutePathString(value.workspace.hostStage) || value.workspace.containerRoot !== '/workspace'
    || !isHash(value.workspace.sourceDigest) || !isRecord(value.workspace.exclusions)
    || (value.workspace.sourceRevision !== undefined && !isGitObjectId(value.workspace.sourceRevision))
    || typeof value.workspace.exclusions.files !== 'number' || typeof value.workspace.exclusions.directories !== 'number'
    || !isSafeId(String(value.sandbox.id)) || !isProjectId(value.sandbox.projectId)
    || !isSafeId(String(value.sandbox.networkName)) || typeof value.sandbox.image !== 'string'
    || typeof value.image !== 'string' || value.sandbox.image !== value.image
    || !['claude-cli', 'codex-cli', 'copilot-cli', 'antigravity-cli'].includes(String(value.runner))
    || !['auto', 'manual', 'branch', 'patch'].includes(String(value.deliveryMode))
    || !['pending', 'complete'].includes(String(value.status))
    || !Array.isArray(value.checkpoints) || !Array.isArray(value.deliveries)
    || (value.reviewedFeatureIds !== undefined && (!Array.isArray(value.reviewedFeatureIds) || !value.reviewedFeatureIds.every(item => isSafeId(String(item)))))
    || !isIsoDate(value.createdAt) || !isIsoDate(value.updatedAt)
    || (value.activeFeatureId !== undefined && !isSafeId(String(value.activeFeatureId)))) return { ok: false }
  if (!value.checkpoints.every(isCheckpoint) || !value.deliveries.every(isDeliveryEntry)) return { ok: false }
  if (value.evidence !== undefined && (!Array.isArray(value.evidence) || !value.evidence.every(isEvidence))) return { ok: false }
  return { ok: true, value: value as unknown as SandboxRunManifest }
}

function isCheckpoint(value: unknown): boolean {
  return isRecord(value) && isSafeId(String(value.featureId)) && isAbsolutePathString(value.path)
    && isHash(value.digest) && isIsoDate(value.createdAt)
}

function isDeliveryEntry(value: unknown): boolean {
  return isRecord(value) && isSafeId(String(value.featureId)) && isHash(value.deltaDigest)
    && ['auto', 'manual', 'branch', 'patch'].includes(String(value.mode))
    && ['pending', 'applied', 'rejected', 'conflict'].includes(String(value.state))
    && isIsoDate(value.updatedAt)
    && (value.artifactPath === undefined || isAbsolutePathString(value.artifactPath))
    && (value.conflictPaths === undefined || (Array.isArray(value.conflictPaths) && value.conflictPaths.every(item => typeof item === 'string' && isSafeRelativePath(item))))
}

function isEvidence(value: unknown): boolean {
  return isRecord(value) && isSafeId(String(value.featureId)) && isHash(value.digest)
    && typeof value.message === 'string' && value.message.length <= 200
    && !/(?:token|secret|password|api.?key)=/i.test(value.message) && isIsoDate(value.createdAt)
}

function isSafeRelativePath(value: string): boolean {
  try { normalizeDeliveryPath(value); return true } catch { return false }
}

function isAbsolutePathString(value: unknown): value is string {
  return typeof value === 'string' && (path.isAbsolute(value) || /^[A-Za-z]:[\\/]/.test(value))
}

function isSafeId(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function isProjectId(value: unknown): value is string {
  return typeof value === 'string' && isSafeId(value)
}

export function isValidLocalRef(value: string): boolean {
  if (!value || value.length > 255 || value.startsWith('-') || /[\\\s~^:?*\[\x00-\x1f\x7f]/.test(value)
    || value.includes('..') || value.includes('@{') || value.endsWith('/') || value.endsWith('.')) return false
  return value.split('/').every(segment => segment.length > 0 && !segment.startsWith('.') && !segment.endsWith('.lock'))
}

function isGitObjectId(value: unknown): boolean {
  return typeof value === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(value)
}

function isIsoDate(value: unknown): boolean {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
}

function containsSensitiveKey(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsSensitiveKey)
  if (!isRecord(value)) return false
  return Object.entries(value).some(([key, nested]) => /(?:token|secret|password|credential|auth.?grant|runner.?session|native.?session)/i.test(key) || containsSensitiveKey(nested))
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
