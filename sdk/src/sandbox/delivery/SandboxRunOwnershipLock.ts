import { randomUUID } from 'node:crypto'
import { open, lstat, mkdir, readFile, realpath, rm, stat, utimes } from 'node:fs/promises'
import { hostname } from 'node:os'
import path from 'node:path'

const DEFAULT_STALE_AFTER_MS = 5 * 60_000
const DEFAULT_HEARTBEAT_MS = 30_000

export interface SandboxRunOwnershipRecord {
  readonly schemaVersion: 1
  readonly runId: string
  readonly pid: number
  readonly hostname: string
  readonly token: string
  readonly createdAt: string
}

export interface SandboxRunOwnershipLockOptions {
  readonly staleAfterMs?: number
  readonly heartbeatIntervalMs?: number
}

export class SandboxRunOwnershipBusyError extends Error {
  readonly code = 'SANDBOX_RUN_BUSY'

  constructor(runId: string) {
    super(`Sandbox run ${runId} is already owned by another process.`)
    this.name = 'SandboxRunOwnershipBusyError'
  }
}

/** A project-local exclusive lease for one pending sandbox run. */
export class SandboxRunOwnershipLock {
  private heartbeat?: NodeJS.Timeout
  private released = false

  private constructor(
    private readonly lockPath: string,
    private readonly record: SandboxRunOwnershipRecord,
    options: SandboxRunOwnershipLockOptions,
  ) {
    const interval = options.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_MS
    this.heartbeat = setInterval(() => { void this.refreshLease() }, interval)
    this.heartbeat.unref()
  }

  static async acquire(
    projectRoot: string,
    runId: string,
    options: SandboxRunOwnershipLockOptions = {},
  ): Promise<SandboxRunOwnershipLock> {
    if (!isSafeRunId(runId)) throw new TypeError('Sandbox run ownership identifier is invalid.')
    const staleAfterMs = positiveMilliseconds(options.staleAfterMs, DEFAULT_STALE_AFTER_MS)
    const lockPath = await prepareLockPath(projectRoot, runId)

    for (let attempt = 0; attempt < 3; attempt++) {
      const record: SandboxRunOwnershipRecord = {
        schemaVersion: 1,
        runId,
        pid: process.pid,
        hostname: hostname(),
        token: randomUUID(),
        createdAt: new Date().toISOString(),
      }
      try {
        const handle = await open(lockPath, 'wx', 0o600)
        try {
          await handle.writeFile(JSON.stringify(record))
          await handle.sync()
        } finally {
          await handle.close()
        }
        return new SandboxRunOwnershipLock(lockPath, record, options)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      }

      const existing = await readLock(lockPath)
      if (!existing || (existing.record && existing.record.runId !== runId)
        || !await isStale(existing.record, existing.modifiedAt, staleAfterMs)) {
        throw new SandboxRunOwnershipBusyError(runId)
      }
      if (!await removeStaleLock(lockPath, runId, existing.record, staleAfterMs)) {
        throw new SandboxRunOwnershipBusyError(runId)
      }
    }

    throw new SandboxRunOwnershipBusyError(runId)
  }

  async release(): Promise<void> {
    if (this.released) return
    this.released = true
    if (this.heartbeat) clearInterval(this.heartbeat)
    const existing = await readLock(this.lockPath)
    if (existing?.record?.token === this.record.token) {
      await rm(this.lockPath, { force: true })
    }
  }

  private async refreshLease(): Promise<void> {
    if (this.released) return
    const existing = await readLock(this.lockPath)
    if (existing?.record?.token !== this.record.token) {
      if (this.heartbeat) clearInterval(this.heartbeat)
      return
    }
    const now = new Date()
    await utimes(this.lockPath, now, now).catch(() => undefined)
  }
}

export function sandboxRunOwnershipLockPath(projectRoot: string, runId: string): string {
  if (!isSafeRunId(runId)) throw new TypeError('Sandbox run ownership identifier is invalid.')
  return path.join(path.resolve(projectRoot), '.harness-kit', 'sandbox-runs', '.ownership', `${runId}.lock`)
}

async function prepareLockPath(projectRoot: string, runId: string): Promise<string> {
  const canonicalProjectRoot = await realpath(projectRoot)
  const harnessRoot = path.join(canonicalProjectRoot, '.harness-kit')
  const runsRoot = path.join(harnessRoot, 'sandbox-runs')
  const ownershipRoot = path.join(runsRoot, '.ownership')
  await ensureSafeDirectory(harnessRoot)
  await ensureSafeDirectory(runsRoot)
  await ensureSafeDirectory(ownershipRoot)
  return path.join(ownershipRoot, `${runId}.lock`)
}

async function ensureSafeDirectory(directory: string): Promise<void> {
  try {
    const info = await lstat(directory)
    if (info.isSymbolicLink() || !info.isDirectory()) throw new Error('Sandbox ownership lock directory is unsafe.')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    try { await mkdir(directory) }
    catch (mkdirError) {
      if ((mkdirError as NodeJS.ErrnoException).code !== 'EEXIST') throw mkdirError
      const info = await lstat(directory)
      if (info.isSymbolicLink() || !info.isDirectory()) throw new Error('Sandbox ownership lock directory is unsafe.')
    }
  }
}

async function readLock(lockPath: string): Promise<{ record: SandboxRunOwnershipRecord | null; modifiedAt: number } | null> {
  try {
    const [contents, details] = await Promise.all([readFile(lockPath, 'utf8'), stat(lockPath)])
    let value: unknown
    try { value = JSON.parse(contents) as unknown } catch { return { record: null, modifiedAt: details.mtimeMs } }
    return { record: isRecord(value) ? value : null, modifiedAt: details.mtimeMs }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

async function isStale(record: SandboxRunOwnershipRecord | null, modifiedAt: number, staleAfterMs: number): Promise<boolean> {
  if (!record) return Date.now() - modifiedAt > staleAfterMs
  if (record.hostname === hostname()) return !isProcessAlive(record.pid)
  return Date.now() - modifiedAt > staleAfterMs
}

async function removeStaleLock(
  lockPath: string,
  runId: string,
  observedRecord: SandboxRunOwnershipRecord | null,
  staleAfterMs: number,
): Promise<boolean> {
  const claimPath = `${lockPath}.reclaim`
  const claim: SandboxRunOwnershipRecord = {
    schemaVersion: 1,
    runId,
    pid: process.pid,
    hostname: hostname(),
    token: randomUUID(),
    createdAt: new Date().toISOString(),
  }
  let claimHandle
  try { claimHandle = await open(claimPath, 'wx', 0o600) }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
    throw error
  }

  try {
    await claimHandle.writeFile(JSON.stringify(claim))
    await claimHandle.sync()
    const current = await readLock(lockPath)
    if (!current) return true
    const sameOwner = observedRecord
      ? current.record?.token === observedRecord.token
      : current.record === null && current.modifiedAt <= Date.now() - staleAfterMs
    if (!sameOwner || !await isStale(current.record, current.modifiedAt, staleAfterMs)) return false
    await rm(lockPath, { force: true })
    return true
  } finally {
    await claimHandle.close()
    await rm(claimPath, { force: true }).catch(() => undefined)
  }
}

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function isRecord(value: unknown): value is SandboxRunOwnershipRecord | null {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<SandboxRunOwnershipRecord>
  return candidate.schemaVersion === 1
    && typeof candidate.runId === 'string'
    && isSafeRunId(candidate.runId)
    && typeof candidate.pid === 'number'
    && typeof candidate.hostname === 'string'
    && candidate.hostname.length > 0
    && typeof candidate.token === 'string'
    && candidate.token.length > 0
    && typeof candidate.createdAt === 'string'
}

function isSafeRunId(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
}

function positiveMilliseconds(value: number | undefined, fallback: number): number {
  return Number.isSafeInteger(value) && value! > 0 ? value! : fallback
}
