import { constants } from 'node:fs'
import { closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, writeSync } from 'node:fs'
import path from 'node:path'
import type { SandboxNetworkBlockEvent, SandboxProxyFailureEvent } from '../PhaseNetworkPolicy'
import { PROXY_PHASES } from '../PhaseNetworkPolicy'
import type { INetworkBlockDiagnostics, SafeNetworkBlock, SafeProxyFailure } from './ports'

const EVENT_FILE = 'sandbox-network-events.jsonl'
const MAX_FILE_BYTES = 1_000_000
const MAX_LISTED_EVENTS = 200

export class SandboxNetworkEventStore implements INetworkBlockDiagnostics {
  constructor(private readonly projectRoot: string) { }

  record(event: SandboxNetworkBlockEvent): void {
    const safe = normalizeEvent(event)
    if (!safe) return
    this.append(safe)
  }

  recordProxyFailure(event: SandboxProxyFailureEvent): void {
    if (!isSafeProxyEvent({ ...event, schemaVersion: 1, kind: 'proxy-failure', occurredAt: new Date().toISOString() })) return
    this.append({ schemaVersion: 1, kind: 'proxy-failure', phase: event.phase, reason: event.reason, ...(event.runId ? { runId: event.runId } : {}), occurredAt: new Date().toISOString() })
  }

  private append(safe: StoredNetworkEvent | StoredProxyFailure): void {
    try {
      const file = this.safeFilePath(true)
      try {
        const info = lstatSync(file)
        if (info.isSymbolicLink() || !info.isFile() || info.size >= MAX_FILE_BYTES) return
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return
      }
      const noFollow = (constants as typeof constants & { O_NOFOLLOW?: number }).O_NOFOLLOW ?? 0
      const descriptor = openSync(file, constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | noFollow, 0o600)
      try {
        if (!fstatSync(descriptor).isFile()) return
        writeSync(descriptor, `${JSON.stringify(safe)}\n`, undefined, 'utf8')
      } finally { closeSync(descriptor) }
    } catch { /* Diagnostics must not change the network decision. */ }
  }

  async listProxyFailures(projectRoot: string, runId?: string): Promise<readonly SafeProxyFailure[]> {
    if (path.resolve(projectRoot) !== path.resolve(this.projectRoot)) return []
    try {
      const lines = readFileSync(this.safeFilePath(false), 'utf8').split(/\r?\n/).filter(Boolean).slice(-MAX_LISTED_EVENTS)
      const result: SafeProxyFailure[] = []
      for (const line of lines) {
        try {
          const value: unknown = JSON.parse(line)
          if (!isSafeProxyEvent(value) || runId && value.runId !== runId) continue
          result.push({ phase: value.phase, reason: value.reason, occurredAt: value.occurredAt })
        } catch { /* Invalid local event rows are ignored. */ }
      }
      return result
    } catch { return [] }
  }

  async list(projectRoot: string, runId?: string): Promise<readonly SafeNetworkBlock[]> {
    if (path.resolve(projectRoot) !== path.resolve(this.projectRoot)) return []
    try {
      const file = this.safeFilePath(false)
      const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).slice(-MAX_LISTED_EVENTS)
      const result: SafeNetworkBlock[] = []
      for (const line of lines) {
        try {
          const value: unknown = JSON.parse(line)
          if (!isSafeEvent(value) || runId && value.runId !== runId) continue
          result.push({
            phase: value.phase,
            destination: `${value.destination.host}${value.destination.port ? `:${value.destination.port}` : ''}`,
            reason: value.reason,
            occurredAt: value.occurredAt,
          })
        } catch { /* Invalid local event rows are ignored. */ }
      }
      return result
    } catch { return [] }
  }

  private safeFilePath(createDirectory: boolean): string {
    const root = realpathSync(this.projectRoot)
    const directory = path.join(root, '.harness-kit')
    try {
      lstatSync(directory)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT' || !createDirectory) throw error
      mkdirSync(directory)
    }
    const info = lstatSync(directory)
    if (!info.isDirectory() || info.isSymbolicLink() || realpathSync(directory) !== directory) {
      throw new Error('Sandbox diagnostic storage path is unsafe.')
    }
    return path.join(directory, EVENT_FILE)
  }
}

interface StoredNetworkEvent {
  readonly schemaVersion: 1
  readonly runId?: string
  readonly phase: string
  readonly destination: { readonly host: string; readonly port?: number; readonly protocol?: 'tcp' | 'udp' }
  readonly reason: string
  readonly occurredAt: string
}

interface StoredProxyFailure {
  readonly schemaVersion: 1
  readonly kind: 'proxy-failure'
  readonly runId?: string
  readonly phase: string
  readonly reason: import('../types').SandboxProxyFailureReason
  readonly occurredAt: string
}

function isSafeProxyEvent(value: unknown): value is StoredProxyFailure {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const item = value as Partial<StoredProxyFailure>
  return item.schemaVersion === 1 && item.kind === 'proxy-failure'
    && typeof item.phase === 'string' && (PROXY_PHASES.has(item.phase) || item.phase === 'unknown')
    && typeof item.reason === 'string' && ['start-failed', 'exited', 'audit-failed'].includes(item.reason)
    && typeof item.occurredAt === 'string' && Number.isFinite(Date.parse(item.occurredAt))
    && (item.runId === undefined || typeof item.runId === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(item.runId))
}

function normalizeEvent(event: SandboxNetworkBlockEvent): StoredNetworkEvent | null {
  const host = event.destination.host
  if (!/^[A-Za-z0-9.:[\]-]{1,253}$/.test(host) || !/^[A-Za-z0-9:_-]{1,64}$/.test(event.phase)) return null
  if (event.destination.port !== undefined && (!Number.isInteger(event.destination.port) || event.destination.port < 1 || event.destination.port > 65535)) return null
  if (event.runId !== undefined && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(event.runId)) return null
  return {
    schemaVersion: 1,
    ...(event.runId ? { runId: event.runId } : {}),
    phase: event.phase,
    destination: {
      host: host.toLowerCase(),
      ...(event.destination.port === undefined ? {} : { port: event.destination.port }),
      ...(event.destination.protocol ? { protocol: event.destination.protocol } : {}),
    },
    reason: ['no-phase-policy', 'destination-not-allowed', 'invalid-destination', 'blocked'].includes(event.reason) ? event.reason : 'blocked',
    occurredAt: new Date().toISOString(),
  }
}

function isSafeEvent(value: unknown): value is StoredNetworkEvent {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const item = value as Partial<StoredNetworkEvent>
  if (item.schemaVersion !== 1 || typeof item.phase !== 'string' || !/^[A-Za-z0-9:_-]{1,64}$/.test(item.phase)
    || typeof item.reason !== 'string' || !['no-phase-policy', 'destination-not-allowed', 'invalid-destination', 'blocked'].includes(item.reason)
    || typeof item.occurredAt !== 'string' || !Number.isFinite(Date.parse(item.occurredAt))
    || item.runId !== undefined && (typeof item.runId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(item.runId))) return false
  const destination = item.destination
  return typeof destination === 'object' && destination !== null && typeof destination.host === 'string'
    && /^[A-Za-z0-9.:[\]-]{1,253}$/.test(destination.host)
    && (destination.port === undefined || Number.isInteger(destination.port) && destination.port >= 1 && destination.port <= 65535)
}
