import type { DockerCommandOutput, IDockerCommandRunner } from '../DockerSandboxProvider'
import { LocalDockerCommandRunner } from '../DockerSandboxProvider'
import type { IDockerResourceInventory } from './ports'
import type { ManagedDockerResource } from './types'
import { isSafeId, validateManagedDockerResource } from './types'

const OWNER_LABEL = 'com.harnesskit.owner'
const RESOURCE_LABEL = 'com.harnesskit.resource'
const PROJECT_LABEL = 'com.harnesskit.project-id'
const RUN_LABEL = 'com.harnesskit.run-id'

export class DockerResourceInventory implements IDockerResourceInventory {
  constructor(private readonly commands: IDockerCommandRunner = new LocalDockerCommandRunner()) { }

  async listCandidates(projectIds: readonly string[] = [], signal?: AbortSignal): Promise<ManagedDockerResource[]> {
    const safeProjectIds = [...new Set(projectIds.filter(isSafeId))]
    const [containers, networks] = await Promise.all([
      this.commands.run(['ps', '-a', '--no-trunc', '--format', '{{json .}}'], { signal, timeoutMs: 20_000 }),
      this.commands.run(['network', 'ls', '--no-trunc', '--format', '{{json .}}'], { signal, timeoutMs: 20_000 }),
    ])
    assertCommandSuccess(containers, 'Docker container inventory is unavailable.')
    assertCommandSuccess(networks, 'Docker network inventory is unavailable.')

    const result: ManagedDockerResource[] = []
    for (const record of parseJsonLines(containers.stdout)) {
      const name = stringProperty(record, 'Names')
      const labels = parseLabels(record.Labels)
      const normalized = normalizeLabeledResource({
        kind: 'container',
        id: stringProperty(record, 'ID'),
        name,
        labels,
        state: /^up\b/i.test(stringProperty(record, 'Status')) ? 'running' : 'stopped',
        image: stringProperty(record, 'Image'),
      })
      if (isCandidate(normalized, safeProjectIds)) result.push(normalized)
    }

    for (const record of parseJsonLines(networks.stdout)) {
      const name = stringProperty(record, 'Name')
      const labels = parseLabels(record.Labels)
      const normalized = normalizeLabeledResource({
        kind: 'network',
        id: stringProperty(record, 'ID'),
        name,
        labels,
        state: 'stopped',
      })
      if (!isCandidate(normalized, safeProjectIds)) continue
      const inspected = await this.inspect(normalized, signal)
      if (inspected) result.push(inspected)
    }
    return result
  }

  async inspect(resource: ManagedDockerResource, signal?: AbortSignal): Promise<ManagedDockerResource | null> {
    if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')
    if (!isDockerResourceId(resource.id)) return null
    const args = resource.kind === 'container'
      ? ['inspect', '--format', '{{json .}}', resource.id]
      : ['network', 'inspect', '--format', '{{json .}}', resource.id]
    const result = await this.commands.run(args, { signal, timeoutMs: 15_000 })
    if (result.exitCode !== 0) return null
    let detail: Record<string, unknown>
    try {
      const parsed: unknown = JSON.parse(result.stdout.trim())
      detail = Array.isArray(parsed) ? parsed[0] as Record<string, unknown> : parsed as Record<string, unknown>
      if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return null
    } catch { return null }
    const config = resource.kind === 'container' && isRecord(detail.Config) ? detail.Config : undefined
    const labels = parseLabelMap(config?.Labels ?? detail.Labels)
    const stateInfo = isRecord(detail.State) ? detail.State : undefined
    return normalizeLabeledResource({
      kind: resource.kind,
      id: typeof detail.Id === 'string' ? detail.Id : resource.id,
      name: resource.kind === 'container'
        ? firstName(detail.Name, detail.Names, resource.name)
        : stringProperty(detail, 'Name') || resource.name,
      labels,
      state: resource.kind === 'container' ? stateInfo?.Running === true ? 'running' : 'stopped' : 'stopped',
      image: resource.kind === 'container' && typeof config?.Image === 'string' ? config.Image : undefined,
      internal: resource.kind === 'network' && detail.Internal === true,
      attachedCount: resource.kind === 'network' && isRecord(detail.Containers) ? Object.keys(detail.Containers).length : undefined,
    })
  }

  async logs(containerId: string, tail: number, signal?: AbortSignal): Promise<string> {
    if (!isDockerResourceId(containerId)) throw new TypeError('Sandbox container identifier is invalid.')
    const boundedTail = Math.min(200, Math.max(1, Math.floor(tail)))
    const result = await this.commands.run(['logs', '--tail', String(boundedTail), containerId], { signal, timeoutMs: 10_000 })
    assertCommandSuccess(result, 'Sandbox container logs are unavailable.')
    return result.stdout
  }

  async removeOwned(resource: ManagedDockerResource, expectedManifestId?: string, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')
    if (!validateManagedDockerResource(resource).ok || !resource.verified || resource.verifiedBy === 'none') {
      throw new Error('Docker resource ownership is unverified; it cannot be removed.')
    }
    const current = await this.inspect(resource, signal)
    if (!current || current.id !== resource.id || current.name !== resource.name) {
      throw new Error('The selected Docker resource changed or is no longer available.')
    }
    const exactLegacyIdentity = expectedManifestId !== undefined
      && (resource.kind === 'container' ? current.id === expectedManifestId : current.name === expectedManifestId)
    const labelsPresent = current.owner !== undefined || current.projectId !== undefined || current.runId !== undefined
    if (current.verifiedBy !== 'labels' && !(exactLegacyIdentity && !labelsPresent)) {
      throw new Error('Docker resource ownership is unverified; it cannot be removed.')
    }
    if (current.verifiedBy === 'labels'
      && (current.owner !== resource.owner || current.projectId !== resource.projectId || current.runId !== resource.runId)) {
      throw new Error('Docker resource ownership changed; it cannot be removed.')
    }
    if (resource.kind === 'network') {
      const details = await this.inspectNetworkSafety(resource.id, signal)
      if (!details.internal || details.attachedCount !== 0) throw new Error('Only empty internal sandbox networks can be removed.')
    }
    const command = resource.kind === 'container' ? ['rm', '--force', current.id] : ['network', 'rm', current.id]
    const result = await this.commands.run(command, { signal, timeoutMs: 20_000 })
    assertCommandSuccess(result, 'Docker could not remove the selected owned resource.')
  }

  private async inspectNetworkSafety(id: string, signal?: AbortSignal): Promise<{ internal: boolean; attachedCount: number }> {
    const result = await this.commands.run(['network', 'inspect', '--format', '{{json .}}', id], { signal, timeoutMs: 15_000 })
    assertCommandSuccess(result, 'Docker network state is unavailable.')
    let value: Record<string, unknown>
    try { value = JSON.parse(result.stdout.trim()) as Record<string, unknown> }
    catch { throw new Error('Docker network state is invalid.') }
    return {
      internal: value.Internal === true,
      attachedCount: isRecord(value.Containers) ? Object.keys(value.Containers).length : 0,
    }
  }
}

function normalizeLabeledResource(input: {
  kind: ManagedDockerResource['kind']; id: string; name: string; labels: Record<string, string>
  state: ManagedDockerResource['state']; image?: string; internal?: boolean; attachedCount?: number
}): ManagedDockerResource {
  const owner = input.labels[OWNER_LABEL]
  const projectId = input.labels[PROJECT_LABEL]
  const runId = input.labels[RUN_LABEL]
  const expectedResource = input.kind === 'container' ? 'sandbox' : 'sandbox-network'
  const verified = owner === 'harness-kit' && input.labels[RESOURCE_LABEL] === expectedResource
    && isSafeId(projectId) && isSafeId(runId)
  return {
    kind: input.kind,
    id: input.id,
    name: input.name,
    state: input.state,
    ...(owner ? { owner } : {}),
    ...(isSafeId(projectId) ? { projectId } : {}),
    ...(isSafeId(runId) ? { runId } : {}),
    ...(input.image ? { image: input.image } : {}),
    ...(input.internal !== undefined ? { internal: input.internal } : {}),
    verified,
    verifiedBy: verified ? 'labels' : 'none',
  }
}

function isCandidate(resource: ManagedDockerResource, projectIds: readonly string[]): boolean {
  if (resource.verified) return projectIds.length === 0 || projectIds.includes(resource.projectId!)
  return projectIds.some(projectId => resource.projectId === projectId
    || resource.name.startsWith(`harness-${projectId}-`))
}

function parseJsonLines(output: string): Record<string, unknown>[] {
  const result: Record<string, unknown>[] = []
  for (const line of output.split(/\r?\n/)) {
    if (!line.trim()) continue
    try {
      const value: unknown = JSON.parse(line)
      if (isRecord(value)) result.push(value)
    } catch { /* An invalid Docker row is omitted from management actions. */ }
  }
  return result
}

function parseLabels(value: unknown): Record<string, string> {
  if (isRecord(value)) return parseLabelMap(value)
  if (typeof value !== 'string' || !value) return {}
  const labels: Record<string, string> = {}
  for (const item of value.split(',')) {
    const separator = item.indexOf('=')
    if (separator <= 0) continue
    labels[item.slice(0, separator)] = item.slice(separator + 1)
  }
  return labels
}

function parseLabelMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {}
  const labels: Record<string, string> = {}
  for (const [key, label] of Object.entries(value)) if (typeof label === 'string') labels[key] = label
  return labels
}

function stringProperty(value: Record<string, unknown>, key: string): string {
  const candidate = value[key]
  return typeof candidate === 'string' ? candidate : ''
}

function firstName(name: unknown, names: unknown, fallback: string): string {
  if (typeof name === 'string' && name) return name.replace(/^\//, '')
  if (Array.isArray(names) && typeof names[0] === 'string') return names[0].replace(/^\//, '')
  return fallback
}

function assertCommandSuccess(result: DockerCommandOutput, message: string): void {
  if (result.exitCode !== 0) throw new Error(message)
}

function isRecord(value: unknown): value is Record<string, any> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
function isDockerResourceId(value: string): boolean { return /^(?:[a-f0-9]{12,64}|[A-Za-z0-9][A-Za-z0-9_.-]{0,127})$/i.test(value) }
