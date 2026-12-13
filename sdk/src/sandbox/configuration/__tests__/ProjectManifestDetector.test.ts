import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ProjectManifestDetector, type IProjectManifestReader } from '../ProjectManifestDetector'
import type { SandboxSource } from '../../types'

const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })

function project(): string {
  const root = mkdtempSync(join(tmpdir(), 'sandbox-config-manifest-'))
  roots.push(root)
  return root
}

describe('ProjectManifestDetector', () => {
  it('SC01/SC02/SC17: detects pinned Node inputs and fingerprints only recognized files', async () => {
    const root = project()
    writeFileSync(join(root, 'package.json'), JSON.stringify({ packageManager: 'npm@10.8.0', engines: { node: '22' }, dependencies: { vite: '^6.0.0' }, scripts: { test: 'npm test' } }))
    writeFileSync(join(root, '.nvmrc'), '22\n')
    writeFileSync(join(root, 'package-lock.json'), '{"lockfileVersion":3}')
    writeFileSync(join(root, '.env'), 'OPENAI_API_KEY=synthetic-do-not-read')
    const detector = new ProjectManifestDetector()

    const snapshot = await detector.inspect({ kind: 'current-tree', root })

    expect(snapshot.runtimes).toEqual([{ name: 'node', version: '22', packageManager: 'npm' }])
    expect(snapshot.tools).toContain('vite')
    expect(snapshot.inputs.map(input => input.path)).toContain('package-lock.json')
    expect(JSON.stringify(snapshot)).not.toContain('synthetic-do-not-read')
    expect(await detector.fingerprint({ kind: 'current-tree', root })).toBe(snapshot.manifestFingerprint)
    writeFileSync(join(root, 'package-lock.json'), '{"lockfileVersion":4}')
    expect(await detector.fingerprint({ kind: 'current-tree', root })).not.toBe(snapshot.manifestFingerprint)
  })

  it('SC09/SC27: reports conflicting runtime pins instead of selecting one', async () => {
    const root = project()
    writeFileSync(join(root, 'package.json'), JSON.stringify({ engines: { node: '20' } }))
    writeFileSync(join(root, '.nvmrc'), '22\n')
    const snapshot = await new ProjectManifestDetector().inspect({ kind: 'current-tree', root })
    expect(snapshot.runtimes).toEqual([])
    expect(snapshot.requiredFields).toContain('runtimeVersion')
    expect(snapshot.conflicts).toContain('Conflicting Node.js version pins.')
  })

  it('SC17: reads the selected Git reference through the manifest reader', async () => {
    const root = project()
    const source: SandboxSource = { kind: 'git-ref', root, ref: 'release-test' }
    const reader: IProjectManifestReader = {
      read: vi.fn(async () => ({ 'pyproject.toml': '[project]\nrequires-python = "==3.12"' })),
      readGitRef: vi.fn(async (_root: string, ref: string): Promise<Readonly<Record<string, string>>> => ref === 'release-test'
        ? { 'pyproject.toml': '[project]\nrequires-python = "==3.12"' }
        : {}),
    }
    const snapshot = await new ProjectManifestDetector(reader).inspect(source)
    expect(reader.readGitRef).toHaveBeenCalledWith(root, 'release-test')
    expect(snapshot.runtimes).toEqual([{ name: 'python', version: '3.12', packageManager: 'pip' }])
  })

  it('SC09: combines distinct supported runtimes but reports unsupported manifests as a required choice', async () => {
    const root = project()
    writeFileSync(join(root, '.nvmrc'), '22')
    writeFileSync(join(root, 'go.mod'), 'module example.test/app\n\ngo 1.23\n')
    writeFileSync(join(root, 'pom.xml'), '<project/>')
    const snapshot = await new ProjectManifestDetector().inspect({ kind: 'current-tree', root })
    expect(snapshot.runtimes.map(runtime => runtime.name)).toEqual(['go', 'node'])
    expect(snapshot.requiredFields).toContain('runtime')
    expect(snapshot.requiredFields).not.toContain('packageManager')
    expect(snapshot.unsupportedManifests).toContain('pom.xml')
  })

  it('SC09: associates each runtime with its own lockfile package manager', async () => {
    const root = project()
    writeFileSync(join(root, 'package.json'), JSON.stringify({ engines: { node: '22' }, dependencies: { vite: '^6.0.0' } }))
    writeFileSync(join(root, 'pnpm-lock.yaml'), 'lockfileVersion: 9')
    writeFileSync(join(root, '.python-version'), '3.12')
    writeFileSync(join(root, 'requirements.txt'), 'pytest==8.0.0')
    const snapshot = await new ProjectManifestDetector().inspect({ kind: 'current-tree', root })
    expect(snapshot.runtimes).toEqual([
      { name: 'node', version: '22', packageManager: 'pnpm' },
      { name: 'python', version: '3.12', packageManager: 'pip' },
    ])
    expect(snapshot.requiredFields).toEqual([])
  })
})

it('does not promote project libraries into global sandbox tools', async () => {
  const root = project()
  writeFileSync(join(root, 'package.json'), JSON.stringify({ engines: { node: '22' }, dependencies: { react: '^19', vite: '^6' } }))
  const snapshot = await new ProjectManifestDetector().inspect({ kind: 'current-tree', root })
  expect(snapshot.tools).toContain('vite')
  expect(snapshot.tools).not.toContain('react')
})
