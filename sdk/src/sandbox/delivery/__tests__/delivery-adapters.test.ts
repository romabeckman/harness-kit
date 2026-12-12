import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as files from '../filesystem'
import { FeatureDeltaCollector } from '../FeatureDeltaCollector'
import { DeliveryConflictPlanner } from '../DeliveryConflictPlanner'
import { HostWorkspaceDeliveryAdapter } from '../HostWorkspaceDeliveryAdapter'
import { PatchDeliveryAdapter } from '../PatchDeliveryAdapter'
import { ManualDeliveryService } from '../ManualDeliveryService'
import { IsomorphicGitLocalBranchRepository } from '../IsomorphicGitLocalBranchRepository'
import type { DeliveryPlan, FeatureDelta } from '../types'
import type { Feature } from '../../../file-state/types'
import git from 'isomorphic-git'
import fs from 'node:fs'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

async function planFor(root: string, before: string, after: string, mode: 'auto' | 'manual' | 'branch' | 'patch' = 'auto'): Promise<DeliveryPlan> {
  const delta = await new FeatureDeltaCollector().collect(before, after)
  return new DeliveryConflictPlanner().plan(before, root, delta, mode)
}

function tempRoot(prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix))
  roots.push(root)
  return root
}

describe('sandbox delivery adapters', () => {
  it('SC14/SC15: applies only the planned delta and keeps unrelated host edits', async () => {
    const root = tempRoot('sandbox-host-delivery-')
    const before = join(root, 'baseline')
    const stage = join(root, 'stage')
    mkdirSync(before)
    mkdirSync(stage)
    writeFileSync(join(before, 'changed.txt'), 'base\n')
    writeFileSync(join(root, 'changed.txt'), 'base\n')
    writeFileSync(join(root, 'unrelated.txt'), 'host edit\n')
    writeFileSync(join(stage, 'changed.txt'), 'feature\n')
    writeFileSync(join(stage, 'new.txt'), 'new\n')
    const plan = await planFor(root, before, stage)

    await new HostWorkspaceDeliveryAdapter().applyAtomic(plan)

    expect(readFileSync(join(root, 'changed.txt'), 'utf8')).toBe('feature\n')
    expect(readFileSync(join(root, 'new.txt'), 'utf8')).toBe('new\n')
    expect(readFileSync(join(root, 'unrelated.txt'), 'utf8')).toBe('host edit\n')
  })

  it.each(['modified', 'removed', 'added'])('SC24: preserves concurrent edits to a %s file during rollback', async kind => {
    const root = tempRoot('sandbox-race-')
    const before = join(root, 'baseline')
    const stage = join(root, 'stage')
    mkdirSync(before)
    mkdirSync(stage)
    for (const name of ['a.txt', 'b.txt', 'c.txt']) {
      if (name !== 'b.txt' || kind !== 'added') {
        writeFileSync(join(before, name), 'original')
        writeFileSync(join(root, name), 'original')
      }
      if (name !== 'b.txt' || kind !== 'removed') writeFileSync(join(stage, name), 'feature')
    }
    const plan = await planFor(root, before, stage)
    const read = files.readSafeFile
    const spy = vi.spyOn(files, 'readSafeFile').mockImplementation(async (dir, name) => {
      if (name === 'c.txt' && readFileSync(join(root, 'a.txt'), 'utf8') === 'feature') {
        writeFileSync(join(root, 'b.txt'), 'concurrent edit')
        writeFileSync(join(root, 'c.txt'), 'conflict')
      }
      return read(dir, name)
    })
    try {
      await expect(new HostWorkspaceDeliveryAdapter().applyAtomic(plan)).rejects.toThrow(/c\.txt/)
      expect(readFileSync(join(root, 'b.txt'), 'utf8')).toBe('concurrent edit')
      expect(readFileSync(join(root, 'a.txt'), 'utf8')).toBe('original')
      expect(readFileSync(join(root, 'c.txt'), 'utf8')).toBe('conflict')
    } finally { spy.mockRestore() }
  })

  it('SC24: does not overwrite a new host file created after the final read', async () => {
    const root = tempRoot('sandbox-concurrent-create-')
    const before = join(root, 'baseline')
    const stage = join(root, 'stage')
    mkdirSync(before)
    mkdirSync(stage)
    writeFileSync(join(stage, 'new.txt'), 'feature')
    const plan = await planFor(root, before, stage)
    const read = files.readSafeFile
    let reads = 0
    const spy = vi.spyOn(files, 'readSafeFile').mockImplementation(async (dir, name) => {
      const result = await read(dir, name)
      if (++reads === 3) writeFileSync(join(root, 'new.txt'), 'local')
      return result
    })
    try {
      await expect(new HostWorkspaceDeliveryAdapter().applyAtomic(plan)).rejects.toThrow()
      expect(readFileSync(join(root, 'new.txt'), 'utf8')).toBe('local')
    } finally { spy.mockRestore() }
  })

  it('SC24: rejects a conflicting file before changing any feature path', async () => {
    const root = tempRoot('sandbox-delivery-conflict-')
    const before = join(root, 'baseline')
    const stage = join(root, 'stage')
    mkdirSync(before)
    mkdirSync(stage)
    writeFileSync(join(before, 'one.txt'), 'old')
    writeFileSync(join(before, 'two.txt'), 'old')
    writeFileSync(join(root, 'two.txt'), 'old')
    writeFileSync(join(stage, 'one.txt'), 'new')
    writeFileSync(join(stage, 'two.txt'), 'new')
    writeFileSync(join(root, 'one.txt'), 'local edit')
    const plan = await planFor(root, before, stage)
    expect(plan.ready).toBe(false)
    expect(plan.conflicts.map(conflict => conflict.path)).toEqual(['one.txt'])
    await expect(new HostWorkspaceDeliveryAdapter().applyAtomic(plan)).rejects.toThrow(/conflicted/i)
    expect(readFileSync(join(root, 'two.txt'), 'utf8')).toBe('old')
  })

  it('SC34: refuses a case-only host path collision instead of writing an alias', async () => {
    const root = tempRoot('sandbox-delivery-case-')
    const before = join(root, 'baseline')
    const stage = join(root, 'stage')
    mkdirSync(before)
    mkdirSync(stage)
    writeFileSync(join(root, 'file.txt'), 'host content')
    writeFileSync(join(before, 'file.txt'), 'host content')
    writeFileSync(join(stage, 'File.txt'), 'feature content')
    const plan = await planFor(root, before, stage)
    expect(plan.ready).toBe(false)
    expect(plan.conflicts).toContainEqual({ path: 'File.txt', reason: 'unsafe-path' })
    await expect(new HostWorkspaceDeliveryAdapter().applyAtomic(plan)).rejects.toThrow(/conflicted/i)
    expect(readFileSync(join(root, 'file.txt'), 'utf8')).toBe('host content')
  })

  it('SC16/SC26: manual rejection and missing approval leave the host untouched', async () => {
    const root = tempRoot('sandbox-manual-delivery-')
    const before = join(root, 'baseline')
    const stage = join(root, 'stage')
    mkdirSync(before)
    mkdirSync(stage)
    writeFileSync(join(before, 'file.txt'), 'old')
    writeFileSync(join(stage, 'file.txt'), 'new')
    writeFileSync(join(root, 'file.txt'), 'old')
    const plan = await planFor(root, before, stage, 'manual')
    const feature = { id: 'F001' } as Feature
    const rejected = new ManualDeliveryService({ approve: vi.fn().mockResolvedValue(false) })
    const pending = new ManualDeliveryService({ approve: vi.fn().mockResolvedValue(undefined) })
    expect(await rejected.deliver(plan, feature)).toBe('rejected')
    expect(await pending.deliver(plan, feature)).toBe('pending')
    expect(readFileSync(join(root, 'file.txt'), 'utf8')).toBe('old')
  })

  it('SC18/SC19: writes one text patch without applying it and rejects binary exports atomically', async () => {
    const root = tempRoot('sandbox-patch-delivery-')
    const before = join(root, 'baseline')
    const stage = join(root, 'stage')
    mkdirSync(before)
    mkdirSync(stage)
    writeFileSync(join(before, 'file.txt'), 'old\n')
    writeFileSync(join(stage, 'file.txt'), 'new\n')
    writeFileSync(join(root, 'file.txt'), 'old\n')
    const plan = await planFor(root, before, stage, 'patch')
    const adapter = new PatchDeliveryAdapter()
    const result = await adapter.deliver(plan, { id: 'F001' } as Feature, 'run-1')
    expect(readFileSync(result.artifactPath, 'utf8')).toContain('new')
    expect(readFileSync(join(root, 'file.txt'), 'utf8')).toBe('old\n')

    writeFileSync(join(stage, 'image.bin'), Buffer.from([0, 1, 255]))
    const binaryPlan = await planFor(root, before, stage, 'patch')
    await expect(adapter.deliver(binaryPlan, { id: 'F002' } as Feature, 'run-1')).rejects.toThrow(/binary/i)
    expect(() => readFileSync(join(root, '.harness-kit', 'deliveries', 'run-1', 'F002.patch'))).toThrow()
  })

  it('SC17: writes a feature ref in-process without changing HEAD or the worktree', async () => {
    const root = tempRoot('sandbox-branch-delivery-')
    mkdirSync(join(root, 'app'))
    await git.init({ fs, dir: root, defaultBranch: 'main' })
    const blob = await git.writeBlob({ fs, dir: root, blob: Buffer.from('base\n') })
    const tree = await git.writeTree({ fs, dir: root, tree: [{ path: 'file.txt', mode: '100644', oid: blob, type: 'blob' }] })
    const now = Math.floor(Date.now() / 1000)
    const identity = { name: 'Fixture', email: 'fixture@localhost', timestamp: now, timezoneOffset: 0 }
    const head = await git.writeCommit({ fs, dir: root, commit: { tree, parent: [], author: identity, committer: identity, message: 'fixture' } })
    await git.writeRef({ fs, dir: root, ref: 'refs/heads/main', value: head, force: true })
    const alternateBlob = await git.writeBlob({ fs, dir: root, blob: Buffer.from('selected base\n') })
    const alternateTree = await git.writeTree({ fs, dir: root, tree: [{ path: 'file.txt', mode: '100644', oid: alternateBlob, type: 'blob' }] })
    const alternateHead = await git.writeCommit({ fs, dir: root, commit: { tree: alternateTree, parent: [head], author: identity, committer: identity, message: 'selected base' } })
    await git.writeRef({ fs, dir: root, ref: 'refs/heads/release', value: alternateHead, force: true })
    writeFileSync(join(root, 'app', 'file.txt'), 'host worktree edit\n')
    const beforeHead = await git.resolveRef({ fs, dir: root, ref: 'HEAD' })
    const delta: FeatureDelta = {
      operations: [{ path: 'new.txt', kind: 'added', after: Buffer.from('feature\n'), binary: false, mode: 0o644 }],
      baseDigest: 'a'.repeat(64), resultDigest: 'b'.repeat(64), digest: 'c'.repeat(64), binaryPaths: [],
    }
    const ref = await new IsomorphicGitLocalBranchRepository().createFeatureReference({
      projectRoot: join(root, 'app'), branch: 'harness-kit/sandbox/run-1/F001', featureId: 'F001', delta,
      baseCommit: alternateHead,
    })
    expect(ref).toBe('refs/heads/harness-kit/sandbox/run-1/F001')
    expect(await git.resolveRef({ fs, dir: root, ref: 'HEAD' })).toBe(beforeHead)
    expect(readFileSync(join(root, 'app', 'file.txt'), 'utf8')).toBe('host worktree edit\n')
    const newHead = await git.resolveRef({ fs, dir: root, ref })
    expect(newHead).not.toBe(beforeHead)
    const branchCommit = await git.readCommit({ fs, dir: root, oid: newHead })
    expect(branchCommit.commit.parent).toEqual([alternateHead])
    const rootTree = await git.readTree({ fs, dir: root, oid: branchCommit.commit.tree })
    const appEntry = rootTree.tree.find(entry => entry.path === 'app')
    expect(appEntry?.type).toBe('tree')
    const appTree = await git.readTree({ fs, dir: root, oid: appEntry!.oid })
    const addedEntry = appTree.tree.find(entry => entry.path === 'new.txt')
    const addedBlob = await git.readBlob({ fs, dir: root, oid: addedEntry!.oid })
    expect(Buffer.from(addedBlob.blob).toString('utf8')).toBe('feature\n')
    await expect(new IsomorphicGitLocalBranchRepository().createFeatureReference({
      projectRoot: join(root, 'app'), branch: 'harness-kit/sandbox/run-1/F001', featureId: 'F001', delta,
      baseCommit: alternateHead,
    })).resolves.toBe(ref)
    await expect(new IsomorphicGitLocalBranchRepository().createFeatureReference({
      projectRoot: join(root, 'app'), branch: 'harness-kit/sandbox/run-1/F001', featureId: 'F001',
      delta: { ...delta, operations: [{ ...delta.operations[0], after: Buffer.from('different') }] },
      baseCommit: alternateHead,
    })).rejects.toThrow(/already exists/i)
  })
})
