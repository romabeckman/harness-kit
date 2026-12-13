import { isIP } from 'node:net'
import { domainToASCII } from 'node:url'
import type {
  IPhaseNetworkPolicy,
  SandboxNetworkDecision,
  SandboxNetworkDestination,
  SandboxPhase,
  SandboxProxyFailureReason,
} from './types'
import { SandboxExecutionError, SandboxExecutionErrorCode } from './errors'
import { AGENT_PHASES } from './SandboxNetworkPresets'

export type NetworkBlockReason = 'no-phase-policy' | 'destination-not-allowed' | 'invalid-destination' | 'blocked'

export interface PhaseNetworkAllowlist {
  readonly phase: SandboxPhase
  readonly destinations: readonly SandboxNetworkDestination[]
}

export interface SandboxNetworkBlockEvent {
  readonly phase: SandboxPhase
  readonly destination: SandboxNetworkDestination
  readonly reason: NetworkBlockReason
  readonly runId?: string
}

export interface PhaseNetworkPolicyOptions {
  /** Explicit phase policies only. Missing phases deny every destination. */
  readonly allowlist: readonly PhaseNetworkAllowlist[]
  /** Receives only a normalized destination tuple; credentials, paths, and queries are omitted. */
  readonly onBlock?: (event: SandboxNetworkBlockEvent) => void
  readonly onProxyFailure?: (event: SandboxProxyFailureEvent) => void
}

export interface SandboxProxyFailureEvent {
  readonly phase: string
  readonly reason: SandboxProxyFailureReason
  readonly runId?: string
}

export const PROXY_PHASES: ReadonlySet<string> = new Set([...AGENT_PHASES, 'development', 'review'])

interface NormalizedDestination {
  readonly tuple: SandboxNetworkDestination
  readonly key: string
  readonly display: string
}

const SAFE_PHASE = /^[a-zA-Z0-9:_-]{1,64}$/

/**
 * Resolves network requests against immutable, phase-specific destination allowlists.
 * This class is a policy decision port; a network proxy or equivalent adapter must
 * consume its decisions to enforce egress at the process boundary.
 */
export class PhaseNetworkPolicy implements IPhaseNetworkPolicy {
  private readonly policies = new Map<SandboxPhase, readonly NormalizedDestination[]>()
  private runId?: string

  constructor(private readonly options: PhaseNetworkPolicyOptions) {
    for (const entry of options.allowlist) {
      if (!isSafePhase(entry.phase) || this.policies.has(entry.phase)) {
        throw new TypeError('Invalid or duplicate phase network policy.')
      }

      const destinations = entry.destinations.map((destination) => {
        const normalized = normalizeDestination(destination)
        if (!normalized) {
          throw new TypeError('Invalid phase network allowlist destination.')
        }
        return normalized
      })

      this.policies.set(entry.phase, Object.freeze(destinations))
    }
  }

  resolve(phase: SandboxPhase): readonly SandboxNetworkDestination[] {
    if (!isSafePhase(phase)) return Object.freeze([])

    const destinations = this.policies.get(phase) ?? []
    return Object.freeze(destinations.map(({ tuple }) => Object.freeze({ ...tuple })))
  }

  bindRunId(runId?: string): void {
    this.runId = runId && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(runId) ? runId : undefined
  }

  authorize(phase: SandboxPhase, destination: SandboxNetworkDestination): SandboxNetworkDecision {
    const safePhase = isSafePhase(phase) ? phase : 'unknown'
    const normalized = normalizeDestination(destination)
    const phasePolicy = isSafePhase(phase) ? this.policies.get(phase) : undefined

    if (!phasePolicy) return this.deny(safePhase, normalized, 'no-phase-policy')
    if (!normalized) return this.deny(safePhase, undefined, 'invalid-destination')
    if (!phasePolicy.some((allowed) => allowed.key === normalized.key)) {
      return this.deny(safePhase, normalized, 'destination-not-allowed')
    }

    return {
      allowed: true,
      phase: safePhase,
      destination: normalized.display,
    }
  }

  /** Records a sanitized block event for callers that own the final deny decision. */
  recordBlock(phase: SandboxPhase, destination: SandboxNetworkDestination): void {
    const safePhase = isSafePhase(phase) ? phase : 'unknown'
    const normalized = normalizeDestination(destination)
    this.emitBlock({
      phase: safePhase,
      destination: normalized?.tuple ?? INVALID_DESTINATION,
      reason: normalized ? 'blocked' : 'invalid-destination',
    })
  }

  recordProxyFailure(phase: SandboxPhase, reason: SandboxProxyFailureReason): void {
    if (!['start-failed', 'exited', 'audit-failed'].includes(reason)) return
    const safePhase = typeof phase === 'string' && PROXY_PHASES.has(phase.toLowerCase()) ? phase.toLowerCase() : 'unknown'
    try {
      this.options.onProxyFailure?.(Object.freeze({ phase: safePhase, reason, ...(this.runId ? { runId: this.runId } : {}) }))
    } catch { /* Diagnostics must not replace the execution failure. */ }
  }

  private emitBlock(event: SandboxNetworkBlockEvent): void {
    try {
      this.options.onBlock?.(Object.freeze({
        phase: event.phase,
        destination: Object.freeze({ ...event.destination }),
        reason: event.reason,
        ...(this.runId ? { runId: this.runId } : {}),
      }))
    } catch {
      // Do not expose an adapter's exception, which may contain request context.
      // Throwing still stops the request, so an audit failure cannot widen access.
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.NETWORK_BLOCKED,
        'The network request is blocked because its audit record could not be written.',
      )
    }
  }

  private deny(
    phase: SandboxPhase,
    destination: NormalizedDestination | undefined,
    reason: Exclude<NetworkBlockReason, 'blocked'>,
  ): SandboxNetworkDecision {
    this.emitBlock({
      phase,
      destination: destination?.tuple ?? INVALID_DESTINATION,
      reason,
    })
    return {
      allowed: false,
      phase,
      destination: destination?.display ?? '[invalid destination]',
      reason,
    }
  }
}

const INVALID_DESTINATION: SandboxNetworkDestination = Object.freeze({ host: '[invalid destination]' })

function isSafePhase(phase: string): boolean {
  return typeof phase === 'string' && SAFE_PHASE.test(phase)
}

function normalizeDestination(destination: SandboxNetworkDestination): NormalizedDestination | undefined {
  if (!destination || typeof destination.host !== 'string') return undefined

  const rawHost = destination.host.trim()
  if (!rawHost) return undefined

  let host = rawHost
  let urlPort: number | undefined
  let urlProtocol: 'tcp' | undefined

  if (/^[a-z][a-z\d+.-]*:\/\//i.test(rawHost)) {
    let url: URL
    try {
      url = new URL(rawHost)
    } catch {
      return undefined
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined

    host = url.hostname
    urlPort = url.port ? Number(url.port) : (url.protocol === 'https:' ? 443 : 80)
    urlProtocol = 'tcp'
  } else if (/[\s/@?#]/.test(rawHost) || rawHost.includes('*')) {
    return undefined
  }

  if (destination.port !== undefined && (!Number.isInteger(destination.port) || destination.port < 1 || destination.port > 65535)) {
    return undefined
  }
  if (destination.port !== undefined && urlPort !== undefined && destination.port !== urlPort) return undefined
  if (destination.protocol !== undefined && destination.protocol !== 'tcp' && destination.protocol !== 'udp') return undefined
  if (urlProtocol && destination.protocol && destination.protocol !== urlProtocol) return undefined

  const normalizedHost = normalizeHost(host)
  if (!normalizedHost) return undefined

  const port = destination.port ?? urlPort
  const protocol = destination.protocol ?? urlProtocol
  const tuple: SandboxNetworkDestination = Object.freeze({
    host: normalizedHost,
    ...(port === undefined ? {} : { port }),
    ...(protocol === undefined ? {} : { protocol }),
  })
  const key = `${tuple.host}\u0000${tuple.port ?? ''}\u0000${tuple.protocol ?? ''}`
  const displayHost = isIP(tuple.host) === 6 ? `[${tuple.host}]` : tuple.host
  const display = `${displayHost}${port === undefined ? '' : `:${port}`}${protocol === undefined ? '' : `/${protocol}`}`
  return { tuple, key, display }
}

function normalizeHost(host: string): string | undefined {
  let candidate = host
  if (candidate.startsWith('[') && candidate.endsWith(']')) {
    candidate = candidate.slice(1, -1)
  }

  if (isIP(candidate)) return candidate.toLowerCase()
  if (candidate.endsWith('.')) candidate = candidate.slice(0, -1)
  const ascii = domainToASCII(candidate)
  if (!ascii || ascii.includes('*') || ascii.length > 253) return undefined

  try {
    const parsed = new URL(`http://${ascii}`)
    if (parsed.hostname !== ascii.toLowerCase() || parsed.username || parsed.password || parsed.port) return undefined
  } catch {
    return undefined
  }

  return ascii.toLowerCase()
}
