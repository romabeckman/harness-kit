import { afterEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { SandboxRunOwnershipBusyError, SandboxRunOwnershipLock, sandboxRunOwnershipLockPath } from '../SandboxRunOwnershipLock'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('SandboxRunOwnershipLock', () => {
  it('allows only one concurrent owner and releases the run for a later resume', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-run-owner-concurrent-'))
    roots.push(root)

    const attempts = await Promise.allSettled([
      SandboxRunOwnershipLock.acquire(root, 'same-run'),
      SandboxRunOwnershipLock.acquire(root, 'same-run'),
    ])
    const owners = attempts.filter((attempt): attempt is PromiseFulfilledResult<SandboxRunOwnershipLock> => attempt.status === 'fulfilled')
    const rejected = attempts.filter((attempt): attempt is PromiseRejectedResult => attempt.status === 'rejected')

    expect(owners).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect(rejected[0].reason).toBeInstanceOf(SandboxRunOwnershipBusyError)

    await owners[0].value.release()
    const laterOwner = await SandboxRunOwnershipLock.acquire(root, 'same-run')
    await laterOwner.release()
  })

  it('recovers a stale same-host lock whose owner process no longer exists', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-run-owner-stale-'))
    roots.push(root)
    const lockPath = sandboxRunOwnershipLockPath(root, 'stale-run')
    mkdirSync(dirname(lockPath), { recursive: true })
    writeFileSync(lockPath, JSON.stringify({
      schemaVersion: 1,
      runId: 'stale-run',
      pid: 2_147_483_647,
      hostname: hostname(),
      token: 'expired-owner-token',
      createdAt: new Date(0).toISOString(),
    }))

    const owner = await SandboxRunOwnershipLock.acquire(root, 'stale-run')
    const recovered = JSON.parse(readFileSync(lockPath, 'utf8')) as { token: string }

    expect(recovered.token).not.toBe('expired-owner-token')
    await owner.release()
  })
})
