import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FeatureDeltaCollector } from '../FeatureDeltaCollector'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('FeatureDeltaCollector', () => {
  it('SC03/SC20: collects additions, modifications, removals and binary paths from the stage only', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-delta-'))
    roots.push(root)
    const before = join(root, 'before')
    const after = join(root, 'after')
    mkdirSync(before)
    mkdirSync(after)
    writeFileSync(join(before, 'modified.txt'), 'old\n')
    writeFileSync(join(before, 'removed.txt'), 'gone\n')
    writeFileSync(join(after, 'modified.txt'), 'new\n')
    writeFileSync(join(after, 'added.txt'), 'added\n')
    writeFileSync(join(after, 'image.bin'), Buffer.from([0, 1, 2, 255]))

    const delta = await new FeatureDeltaCollector().collect(before, after)

    expect(delta.operations.map(({ path, kind }) => ({ path, kind }))).toEqual([
      { path: 'added.txt', kind: 'added' }, { path: 'image.bin', kind: 'added' },
      { path: 'modified.txt', kind: 'modified' }, { path: 'removed.txt', kind: 'removed' },
    ])
    expect(delta.binaryPaths).toEqual(['image.bin'])
    expect(delta.operations.find(operation => operation.path === 'modified.txt')?.after?.toString()).toBe('new\n')
  })

  it('SC02/SC34: rejects symlinks in a feature stage instead of following them', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-delta-link-'))
    roots.push(root)
    const before = join(root, 'before')
    const after = join(root, 'after')
    mkdirSync(before)
    mkdirSync(after)
    const { symlinkSync } = await import('node:fs')
    symlinkSync(root, join(after, 'outside'), 'junction')

    await expect(new FeatureDeltaCollector().collect(before, after)).rejects.toThrow(/symlink/i)
  })

  it('SC35: filters newly generated secret-pattern files from the delivery delta', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sandbox-delta-secret-'))
    roots.push(root)
    const before = join(root, 'before')
    const after = join(root, 'after')
    mkdirSync(before)
    mkdirSync(after)
    writeFileSync(join(after, '.env'), 'SYNTHETIC_SECRET=not-for-delivery')
    writeFileSync(join(after, 'id_rsa'), 'synthetic-private-key')

    const delta = await new FeatureDeltaCollector().collect(before, after)

    expect(delta.operations).toEqual([])
    expect(JSON.stringify(delta)).not.toContain('not-for-delivery')
    expect(JSON.stringify(delta)).not.toContain('synthetic-private-key')
  })
})
