import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { PhaseNetworkPolicy } from '../../PhaseNetworkPolicy'
import { SandboxNetworkEventStore } from '../SandboxNetworkEventStore'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('SandboxNetworkEventStore', () => {
  it('persists fixed proxy failure codes per run without arbitrary input', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'sandbox-proxy-events-'))
    roots.push(root)
    const store = new SandboxNetworkEventStore(root)
    const policy = new PhaseNetworkPolicy({ allowlist: [], onProxyFailure: event => store.recordProxyFailure(event) })
    policy.bindRunId('run-1')
    policy.recordProxyFailure('development', 'start-failed')
    policy.recordProxyFailure('implementation', 'audit-failed')
    policy.bindRunId('run-2')
    policy.recordProxyFailure('secret-input', 'exited')
    expect(await store.listProxyFailures(root, 'run-1')).toEqual([
      expect.objectContaining({ phase: 'development', reason: 'start-failed' }),
      expect.objectContaining({ phase: 'implementation', reason: 'audit-failed' }),
    ])
    expect(await store.listProxyFailures(root, 'run-2')).toEqual([expect.objectContaining({ phase: 'unknown', reason: 'exited' })])
    expect(await store.listProxyFailures(path.join(root, 'other'), 'run-1')).toEqual([])
    const contents = readFileSync(path.join(root, '.harness-kit', 'sandbox-network-events.jsonl'), 'utf8')
    expect(contents).not.toContain('secret-input')
  })
  it('persists only sanitized phase, destination and run metadata for diagnosis', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'sandbox-network-events-'))
    roots.push(root)
    const store = new SandboxNetworkEventStore(root)
    const policy = new PhaseNetworkPolicy({ allowlist: [], onBlock: event => store.record(event) })
    policy.bindRunId('run-1')
    policy.authorize('development', { host: 'api.example', port: 443, protocol: 'tcp' })
    const events = await store.list(root, 'run-1')
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ phase: 'development', destination: 'api.example:443', reason: 'no-phase-policy' })
    const contents = readFileSync(path.join(root, '.harness-kit', 'sandbox-network-events.jsonl'), 'utf8')
    expect(contents).toContain('run-1')
    expect(contents).not.toContain('token')
    expect(await store.list(path.join(root, 'other'), 'run-1')).toEqual([])
  })

  it('keeps events bound to the current run when a policy is reused', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'sandbox-network-events-runs-'))
    roots.push(root)
    const store = new SandboxNetworkEventStore(root)
    const policy = new PhaseNetworkPolicy({ allowlist: [], onBlock: event => store.record(event) })
    policy.bindRunId('run-1')
    policy.authorize('review', { host: 'blocked.example' })
    policy.bindRunId('run-2')
    policy.authorize('planning', { host: 'other.example' })
    expect(await store.list(root, 'run-1')).toHaveLength(1)
    expect(await store.list(root, 'run-2')).toHaveLength(1)
  })
})
