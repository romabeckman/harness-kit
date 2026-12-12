import path from 'node:path'
import { createHash } from 'node:crypto'

export type ManagementAction = 'rebuild' | 'clean'
export type SandboxManagementState = 'running' | 'stopped' | 'pending' | 'missing' | 'orphaned' | 'unknown'
export type ManifestHealth = 'valid' | 'missing' | 'invalid' | 'none'

export interface ManagedDockerResource {
  readonly kind: 'container' | 'network'
  readonly id: string
  readonly name: string
  readonly state: 'running' | 'stopped' | 'orphaned' | 'unknown'
  readonly owner?: string
  readonly projectId?: string
  readonly runId?: string
  readonly image?: string
  readonly internal?: boolean
  /** True only when labels prove ownership or a valid manifest names this exact ID. */
  readonly verified: boolean
  readonly verifiedBy: 'labels' | 'manifest' | 'none'
}

export interface SandboxResourceSummary {
  readonly projectRoot: string
  readonly projectId: string
  readonly runId?: string
  readonly provider: 'docker'
  readonly runner?: import('../types').SupportedCli
  readonly state: SandboxManagementState
  readonly containerState?: 'running' | 'stopped'
  readonly manifestHealth: ManifestHealth
  readonly pendingWork: boolean
  readonly containerId?: string
  readonly networkName?: string
  readonly activeFeatureId?: string
  readonly reason?: 'manifest-invalid' | 'container-missing' | 'ownership-unverified' | 'orphan-resource' | 'docker-unavailable'
}

export type ManifestInspection =
  | { readonly kind: 'valid'; readonly runId: string; readonly manifest: import('../delivery/types').SandboxRunManifest }
  | { readonly kind: 'missing'; readonly runId: string }
  | { readonly kind: 'invalid'; readonly runId: string; readonly reason: 'invalid-json' | 'invalid-schema' | 'run-id-mismatch' }

export interface ManagedResourceRef {
  readonly kind: 'container' | 'network' | 'stage'
  readonly id: string
  readonly runId: string
}

export interface ManagementPlan {
  readonly schemaVersion: 1
  readonly action: ManagementAction
  readonly projectId: string
  readonly resources: readonly ManagedResourceRef[]
  readonly pendingRunIds: readonly string[]
  readonly possibleLoss: readonly string[]
  readonly requiresConfirmation: boolean
  readonly confirmationToken: string
  readonly digest: string
}

export type ValidationResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false }

export function validateManagementPlan(value: unknown): ValidationResult<ManagementPlan> {
  if (!isRecord(value) || value.schemaVersion !== 1 || !isSafeId(value.projectId)
    || !['rebuild', 'clean'].includes(String(value.action)) || !Array.isArray(value.resources)
    || !value.resources.every(isResourceRef) || !Array.isArray(value.pendingRunIds)
    || !value.pendingRunIds.every(isSafeId) || !Array.isArray(value.possibleLoss)
    || !value.possibleLoss.every(item => typeof item === 'string' && item.length <= 200)
    || typeof value.requiresConfirmation !== 'boolean' || !isHash(value.digest)
    || typeof value.confirmationToken !== 'string' || (value.requiresConfirmation && !isHash(value.confirmationToken))) return { ok: false }
  const keySet = new Set(value.resources.map((item: ManagedResourceRef) => `${item.kind}:${item.id}`))
  if (keySet.size !== value.resources.length || value.resources.length > 0 && !value.requiresConfirmation) return { ok: false }
  const canonicalResources = [...value.resources].sort((left: ManagedResourceRef, right: ManagedResourceRef) => `${left.kind}:${left.id}`.localeCompare(`${right.kind}:${right.id}`))
  const canonicalPending = [...new Set(value.pendingRunIds)].sort()
  const canonicalLoss = [...new Set(value.possibleLoss)].sort()
  if (JSON.stringify(value.resources) !== JSON.stringify(canonicalResources)
    || JSON.stringify(value.pendingRunIds) !== JSON.stringify(canonicalPending)
    || JSON.stringify(value.possibleLoss) !== JSON.stringify(canonicalLoss)) return { ok: false }
  const expectedDigest = hash(JSON.stringify({ action: value.action, projectId: value.projectId, resources: canonicalResources, pendingRunIds: canonicalPending, possibleLoss: canonicalLoss }))
  const expectedToken = value.requiresConfirmation ? hash(`confirm\0${expectedDigest}`) : ''
  if (value.digest !== expectedDigest || value.confirmationToken !== expectedToken) return { ok: false }
  return { ok: true, value: value as unknown as ManagementPlan }
}

export function validateManagedDockerResource(value: unknown): ValidationResult<ManagedDockerResource> {
  if (!isRecord(value) || !['container', 'network'].includes(String(value.kind))
    || !isDockerResourceId(value.id) || typeof value.name !== 'string' || value.name.length > 256
    || !['running', 'stopped', 'orphaned', 'unknown'].includes(String(value.state))
    || typeof value.verified !== 'boolean' || !['labels', 'manifest', 'none'].includes(String(value.verifiedBy))) return { ok: false }
  if (value.verified) {
    if (!isSafeId(value.projectId) || !isSafeId(value.runId) || value.owner !== 'harness-kit'
      || !['labels', 'manifest'].includes(String(value.verifiedBy))) return { ok: false }
  } else if (value.verifiedBy !== 'none') return { ok: false }
  if (value.image !== undefined && (typeof value.image !== 'string' || value.image.length > 256)) return { ok: false }
  if (value.internal !== undefined && typeof value.internal !== 'boolean') return { ok: false }
  return { ok: true, value: value as unknown as ManagedDockerResource }
}

export function createManagementPlan(input: Omit<ManagementPlan, 'schemaVersion' | 'digest' | 'confirmationToken'>): ManagementPlan {
  const resources = [...input.resources].sort((left, right) => `${left.kind}:${left.id}`.localeCompare(`${right.kind}:${right.id}`))
  const pendingRunIds = [...new Set(input.pendingRunIds)].sort()
  const possibleLoss = [...new Set(input.possibleLoss)].sort()
  const body = JSON.stringify({ action: input.action, projectId: input.projectId, resources, pendingRunIds, possibleLoss })
  const digest = hash(body)
  const confirmationToken = input.requiresConfirmation ? hash(`confirm\0${digest}`) : ''
  return { schemaVersion: 1, ...input, resources, pendingRunIds, possibleLoss, digest, confirmationToken }
}

export function projectIdentity(projectRoot: string): string {
  const resolved = path.resolve(projectRoot).replace(/\\/g, '/')
  const canonical = process.platform === 'win32' ? resolved.toLocaleLowerCase('en-US') : resolved
  return `project-${hash(canonical).slice(0, 24)}`
}

export function isSafeId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
}

export function isDockerResourceId(value: unknown): value is string {
  return typeof value === 'string' && /^(?:[a-f0-9]{12,64}|[A-Za-z0-9][A-Za-z0-9_.-]{0,127})$/i.test(value)
}

export function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function isResourceRef(value: unknown): value is ManagedResourceRef {
  return isRecord(value) && ['container', 'network', 'stage'].includes(String(value.kind))
    && (value.kind === 'stage' ? isHash(value.id) : isDockerResourceId(value.id)) && isSafeId(value.runId)
}

function isHash(value: unknown): value is string { return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) }
function isRecord(value: unknown): value is Record<string, any> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
