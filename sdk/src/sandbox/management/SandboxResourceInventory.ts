import path from 'node:path'
import type { ISandboxResourceInventory, ISandboxRecoveryInventory, IDockerResourceInventory } from './ports'
import type { ManagedDockerResource, ManifestInspection, SandboxResourceSummary } from './types'
import { projectIdentity } from './types'

export class SandboxResourceInventory implements ISandboxResourceInventory {
  constructor(private readonly recovery: ISandboxRecoveryInventory, private readonly docker: IDockerResourceInventory) { }

  async list(projectRoot: string, signal?: AbortSignal): Promise<{
    readonly summaries: SandboxResourceSummary[]
    readonly resources: ManagedDockerResource[]
    readonly inspections: ManifestInspection[]
    readonly dockerAvailable: boolean
  }> {
    const canonicalRoot = path.resolve(projectRoot)
    const inspections = (await this.recovery.listAll(canonicalRoot, signal)).filter(item => item.kind !== 'valid'
      || path.resolve(item.manifest.sourceRoot) === canonicalRoot)
    const valid = inspections.flatMap(item => item.kind === 'valid' ? [item.manifest] : [])
    const projectIds = [...new Set([projectIdentity(canonicalRoot), ...valid.map(item => item.projectId)])]
    let resources: ManagedDockerResource[] = []
    let dockerAvailable = true
    try { resources = await this.docker.listCandidates(projectIds, signal) }
    catch {
      if (signal?.aborted) throw new Error('Sandbox management operation was cancelled.')
      dockerAvailable = false
    }
    const reconciledResources = resources.slice()
    const summaries: SandboxResourceSummary[] = []
    const correlated = new Set<string>()

    for (const inspection of inspections) {
      if (inspection.kind !== 'valid') {
        summaries.push({
          projectRoot: canonicalRoot,
          projectId: projectIdentity(canonicalRoot),
          runId: inspection.runId,
          provider: 'docker',
          state: 'unknown',
          manifestHealth: inspection.kind,
          pendingWork: true,
          reason: inspection.kind === 'invalid' ? 'manifest-invalid' : 'ownership-unverified',
        })
        continue
      }

      const manifest = inspection.manifest
      const containerIndex = reconciledResources.findIndex(item => item.kind === 'container' && item.id === manifest.sandbox.id)
      const networkIndex = reconciledResources.findIndex(item => item.kind === 'network'
        && (item.name === manifest.sandbox.networkName || item.id === manifest.sandbox.networkName))
      const rawContainer = containerIndex >= 0 ? reconciledResources[containerIndex] : undefined
      const rawNetwork = networkIndex >= 0 ? reconciledResources[networkIndex] : undefined
      const container = rawContainer ? markByManifest(rawContainer, manifest.projectId, manifest.runId) : undefined
      const network = rawNetwork ? markByManifest(rawNetwork, manifest.projectId, manifest.runId) : undefined
      if (container && containerIndex >= 0) reconciledResources[containerIndex] = container
      if (network && networkIndex >= 0) reconciledResources[networkIndex] = network
      if (container) correlated.add(`container:${container.id}`)
      if (network) correlated.add(`network:${network.id}`)
      const identityConflict = [container, network].some(item => item && (!item.verified
        || (item.projectId && item.projectId !== manifest.projectId)
        || (item.runId && item.runId !== manifest.runId)))
      const trustedContainer = container && !identityConflict ? container : undefined
      summaries.push({
        projectRoot: canonicalRoot,
        projectId: manifest.projectId,
        runId: manifest.runId,
        provider: 'docker',
        runner: manifest.runner,
        state: !dockerAvailable || identityConflict ? 'unknown' : trustedContainer ? trustedContainer.state : 'missing',
        ...(trustedContainer ? { containerState: trustedContainer.state === 'running' ? 'running' as const : 'stopped' as const } : {}),
        manifestHealth: 'valid',
        pendingWork: manifest.status === 'pending',
        containerId: manifest.sandbox.id,
        networkName: manifest.sandbox.networkName,
        ...(manifest.activeFeatureId ? { activeFeatureId: manifest.activeFeatureId } : {}),
        ...(!dockerAvailable ? { reason: 'docker-unavailable' as const } : identityConflict ? { reason: 'ownership-unverified' as const } : !container ? { reason: 'container-missing' as const } : {}),
      })
    }

    for (const resource of reconciledResources) {
      if (correlated.has(`${resource.kind}:${resource.id}`)) continue
      if (resource.verified) {
        summaries.push({
          projectRoot: canonicalRoot,
          projectId: resource.projectId!,
          runId: resource.runId,
          provider: 'docker',
          state: 'orphaned',
          manifestHealth: 'none',
          pendingWork: true,
          ...(resource.kind === 'container' ? { containerId: resource.id } : { networkName: resource.name }),
          reason: 'orphan-resource',
        })
      } else {
        summaries.push({
          projectRoot: canonicalRoot,
          projectId: projectIdentity(canonicalRoot),
          provider: 'docker',
          state: 'unknown',
          manifestHealth: 'none',
          pendingWork: true,
          ...(resource.kind === 'container' ? { containerId: resource.id } : { networkName: resource.name }),
          reason: 'ownership-unverified',
        })
      }
    }
    return { summaries, resources: reconciledResources, inspections, dockerAvailable }
  }
}

function markByManifest(resource: ManagedDockerResource, projectId: string, runId: string): ManagedDockerResource {
  if (resource.owner !== undefined || resource.projectId !== undefined || resource.runId !== undefined) return resource
  return resource.verified ? resource : {
    ...resource,
    owner: 'harness-kit',
    projectId,
    runId,
    verified: true,
    verifiedBy: 'manifest',
  }
}
