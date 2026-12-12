import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ManagementPlan, SandboxResourceSummary } from '../../../sandbox/management/types'
import { createManagementPlan } from '../../../sandbox/management/types'
import type { SandboxManagementCliDependencies, SandboxCommand } from '../sandbox-management-service'
import type { SafeDiagnostic } from '../../../sandbox/management/SandboxDiagnosticsService'
import type { SanitizedSandboxLogs } from '../../../sandbox/management/SandboxLogRedactor'
import { dispatchSandboxCommand } from '../sandbox-management-service'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function fixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'cli-sandbox-management-'))
  roots.push(root)
  const sentinel = path.join(root, 'host-sentinel.txt')
  writeFileSync(sentinel, 'host bytes must remain unchanged')
  const summary: SandboxResourceSummary = {
    projectRoot: root, projectId: 'project-1', runId: 'run-1', runner: 'claude-cli', provider: 'docker',
    state: 'pending', manifestHealth: 'valid', pendingWork: true, containerId: 'a'.repeat(64), activeFeatureId: 'F003',
  }
  const plan: ManagementPlan = createManagementPlan({
    action: 'clean', projectId: 'project-1', resources: [{ kind: 'container', id: 'a'.repeat(64), runId: 'run-1' }],
    pendingRunIds: ['run-1'], possibleLoss: ['pending stage'], requiresConfirmation: true,
  })
  const writes: string[] = []
  const management = { list: vi.fn(async () => [summary]), status: vi.fn(async () => summary) }
  const diagnostics = {
    diagnose: vi.fn(async (): Promise<SafeDiagnostic[]> => [{ category: 'network', status: 'blocked', phase: 'development', destination: 'api.example:443', guidance: 'review allowlist' }]),
    logs: vi.fn(async (): Promise<SanitizedSandboxLogs> => ({ lines: ['safe output', 'Authorization: Bearer [REDACTED]'], omitted: 1 })),
  }
  const rebuild = { rebuild: vi.fn(async () => ({ status: 'confirmation-required' as const, plan: { ...plan, action: 'rebuild' as const } })) }
  const clean = { preview: vi.fn(async () => plan), execute: vi.fn(async () => ({ status: 'cancelled' as const, removedResourceIds: [], preservedRunIds: ['run-1'] })) }
  const dependencies: SandboxManagementCliDependencies = {
    management, diagnostics, rebuild, clean,
    output: { write: message => writes.push(message), error: message => writes.push(`ERROR: ${message}`) },
  }
  return { root, sentinel, summary, plan, writes, management, diagnostics, rebuild, clean, dependencies }
}

describe('hrns sandbox command dispatcher', () => {
  it('I01 wires the menu, list, status, diagnose, logs, rebuild and clean subcommands', async () => {
    const f = fixture()
    await expect(dispatchSandboxCommand(f.root, ['list'], f.dependencies)).resolves.toBe(0)
    expect(JSON.parse(f.writes.at(-1)!)).toEqual([f.summary])
    await expect(dispatchSandboxCommand(f.root, ['status', '--run', 'run-1'], f.dependencies)).resolves.toBe(0)
    expect(JSON.parse(f.writes.at(-1)!)).toEqual(f.summary)
    await dispatchSandboxCommand(f.root, ['diagnose', '--run', 'run-1'], f.dependencies)
    expect(f.diagnostics.diagnose).toHaveBeenCalledWith(f.root, f.summary, 'claude-cli', undefined)
    await dispatchSandboxCommand(f.root, ['logs', '--run', 'run-1'], f.dependencies)
    expect(f.writes.join('\n')).toContain('[REDACTED]')
    await dispatchSandboxCommand(f.root, ['rebuild', '--run', 'run-1'], f.dependencies)
    expect(f.writes.join('\n')).toContain('Rebuild may discard ephemeral container state')
    await dispatchSandboxCommand(f.root, ['clean'], f.dependencies)
    expect(f.clean.preview).toHaveBeenCalled()
    expect(f.clean.execute).not.toHaveBeenCalled()
    const token = f.plan.confirmationToken
    await dispatchSandboxCommand(f.root, ['clean', '--confirm', token], f.dependencies)
    expect(f.clean.execute).toHaveBeenCalledWith(f.root, f.plan, token, undefined)
  })

  it('I02 reports a pending failed F003 recovery without claiming delivery or host restoration', async () => {
    const f = fixture()
    await dispatchSandboxCommand(f.root, ['status', '--run', 'run-1'], f.dependencies)
    const rendered = f.writes.join('\n')
    expect(rendered).toContain('"pendingWork": true')
    expect(rendered).toContain('F003')
    expect(rendered).not.toMatch(/delivered|restored/i)
  })

  it('I03 read-only commands call no destructive adapters', async () => {
    const f = fixture()
    await dispatchSandboxCommand(f.root, ['list'], f.dependencies)
    await dispatchSandboxCommand(f.root, ['status', '--run', 'run-1'], f.dependencies)
    await dispatchSandboxCommand(f.root, ['diagnose', '--run', 'run-1'], f.dependencies)
    await dispatchSandboxCommand(f.root, ['logs', '--run', 'run-1'], f.dependencies)
    expect(f.rebuild.rebuild).not.toHaveBeenCalled()
    expect(f.clean.execute).not.toHaveBeenCalled()
  })

  it('I04 presents rebuild confirmation and cancellation does not attempt another operation', async () => {
    const f = fixture()
    const confirm = vi.fn(async () => undefined)
    const dependencies = { ...f.dependencies, interactive: true, confirmation: { confirm } }
    await dispatchSandboxCommand(f.root, ['rebuild', '--run', 'run-1'], dependencies)
    expect(confirm).toHaveBeenCalled()
    expect(f.rebuild.rebuild).toHaveBeenCalledTimes(1)
  })

  it('I07 leaves host project files unchanged across management command paths', async () => {
    const f = fixture()
    const before = readFileSync(f.sentinel, 'utf8')
    await dispatchSandboxCommand(f.root, ['list'], f.dependencies)
    await dispatchSandboxCommand(f.root, ['status', '--run', 'run-1'], f.dependencies)
    await dispatchSandboxCommand(f.root, ['diagnose', '--run', 'run-1'], f.dependencies)
    await dispatchSandboxCommand(f.root, ['logs', '--run', 'run-1'], f.dependencies)
    await dispatchSandboxCommand(f.root, ['rebuild', '--run', 'run-1'], f.dependencies)
    await dispatchSandboxCommand(f.root, ['clean'], f.dependencies)
    expect(readFileSync(f.sentinel, 'utf8')).toBe(before)
  })

  it('shows an in-process menu when hrns sandbox has no subcommand', async () => {
    const f = fixture()
    const selection: SandboxCommand = 'list'
    const dependencies = { ...f.dependencies, interactive: true, selectMenu: async () => selection }
    await dispatchSandboxCommand(f.root, [], dependencies)
    expect(f.management.list).toHaveBeenCalledWith(f.root, undefined)
  })

  it('selects only the explicitly requested project root', async () => {
    const f = fixture()
    const other = path.join(f.root, 'other-project')
    mkdirSync(other)
    await dispatchSandboxCommand(f.root, ['list', '--project', 'other-project'], f.dependencies)
    expect(f.management.list).toHaveBeenCalledWith(other, undefined)
  })
})
