import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { SandboxExecutionError, SandboxExecutionErrorCode } from '../errors'
import { WorkspaceExclusionPolicy } from '../WorkspaceExclusionPolicy'
import { WorkspaceSnapshotService } from '../WorkspaceSnapshotService'

const temporaryRoots: string[] = []

async function createTemporaryRoot(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'workspace-snapshot-test-'))
  temporaryRoots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map(root => rm(root, { recursive: true, force: true })))
})

describe('WorkspaceSnapshotService', () => {
  it('U01/U04 stages dirty and untracked files without Git and filters secret material', async () => {
    const fixture = await createTemporaryRoot()
    const sourceRoot = path.join(fixture, 'project')
    const stageParent = path.join(fixture, 'stages')
    await mkdir(path.join(sourceRoot, 'src'), { recursive: true })
    await mkdir(path.join(sourceRoot, '.git'), { recursive: true })
    await mkdir(path.join(sourceRoot, '.aws'), { recursive: true })
    await mkdir(path.join(sourceRoot, 'certificates'), { recursive: true })
    await mkdir(path.join(sourceRoot, 'docs', 'product'), { recursive: true })
    await mkdir(stageParent)
    await writeFile(path.join(sourceRoot, 'src', 'dirty.ts'), 'export const dirty = true\n')
    await writeFile(path.join(sourceRoot, 'untracked.txt'), 'new local work\n')
    await writeFile(path.join(sourceRoot, '.git', 'config'), 'git control data\n')
    await writeFile(path.join(sourceRoot, '.env.local'), 'TOKEN=do-not-stage-this-value\n')
    await writeFile(path.join(sourceRoot, '.aws', 'credentials'), 'aws_secret_access_key=secret\n')
    await writeFile(path.join(sourceRoot, 'certificates', 'private.pem'), 'PRIVATE KEY\n')
    await writeFile(path.join(sourceRoot, 'docs', 'product', 'state.md'), 'host-owned control state\n')

    const service = new WorkspaceSnapshotService({ stageParent })
    const workspace = await service.create(
      { kind: 'current-tree', root: sourceRoot },
      { runId: 'run-test', projectId: 'project-test' },
    )

    expect(await readFile(path.join(workspace.hostStage, 'src', 'dirty.ts'), 'utf8')).toContain('dirty = true')
    expect(await readFile(path.join(workspace.hostStage, 'untracked.txt'), 'utf8')).toBe('new local work\n')
    await expect(readFile(path.join(workspace.hostStage, '.env.local'))).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(readFile(path.join(workspace.hostStage, '.aws', 'credentials'))).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(readFile(path.join(workspace.hostStage, 'certificates', 'private.pem'))).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(readFile(path.join(workspace.hostStage, '.git', 'config'))).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(readFile(path.join(workspace.hostStage, 'docs', 'product', 'state.md'))).rejects.toMatchObject({ code: 'ENOENT' })
    expect(workspace.exclusions.files).toBeGreaterThanOrEqual(3)
    expect(workspace.exclusions.directories).toBeGreaterThanOrEqual(1)
    expect(JSON.stringify(workspace)).not.toContain('do-not-stage-this-value')
    expect(await readFile(path.join(sourceRoot, '.env.local'), 'utf8')).toContain('do-not-stage-this-value')

    await service.dispose(workspace)
    await expect(readdir(workspace.hostStage)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('U02/F04 rejects an unresolved explicit Git ref without falling back to the current tree', async () => {
    const fixture = await createTemporaryRoot()
    const sourceRoot = path.join(fixture, 'project')
    const stageParent = path.join(fixture, 'stages')
    await mkdir(sourceRoot)
    await mkdir(stageParent)
    await writeFile(path.join(sourceRoot, 'current-only.txt'), 'must not be used as a fallback')

    const service = new WorkspaceSnapshotService({ stageParent })
    await expect(service.create({ kind: 'git-ref', root: sourceRoot, ref: 'missing-ref' }))
      .rejects.toMatchObject({
        name: 'SandboxExecutionError',
        code: SandboxExecutionErrorCode.INVALID_GIT_REF,
      } satisfies Partial<SandboxExecutionError>)
    expect(await readdir(stageParent)).toEqual([])
  })

  it('F003 recovery adopts only a retained managed stage and can dispose it after success', async () => {
    const fixture = await createTemporaryRoot()
    const sourceRoot = path.join(fixture, 'project')
    const stageParent = path.join(fixture, 'stages')
    await mkdir(sourceRoot)
    await mkdir(stageParent)
    await writeFile(path.join(sourceRoot, 'source.txt'), 'source')
    const originalService = new WorkspaceSnapshotService({ stageParent })
    const workspace = await originalService.create({ kind: 'current-tree', root: sourceRoot })
    const recoveryService = new WorkspaceSnapshotService({ stageParent })

    await recoveryService.adopt(workspace)
    await recoveryService.dispose(workspace)

    await expect(readdir(workspace.hostStage)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('U03 rejects a symlink target that resolves outside the selected project root', async () => {
    const fixture = await createTemporaryRoot()
    const sourceRoot = path.join(fixture, 'project')
    const externalRoot = path.join(fixture, 'external')
    const stageParent = path.join(fixture, 'stages')
    await mkdir(sourceRoot)
    await mkdir(externalRoot)
    await mkdir(stageParent)
    await writeFile(path.join(externalRoot, 'outside.txt'), 'external data')

    try {
      await symlink(externalRoot, path.join(sourceRoot, 'external-link'), process.platform === 'win32' ? 'junction' : 'dir')
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (process.platform === 'win32' && (code === 'EPERM' || code === 'EACCES' || code === 'ENOSYS')) {
        // Windows may not grant the test process permission to create symbolic links.
        const policy = new WorkspaceExclusionPolicy()
        expect(policy.isWithinRoot(sourceRoot, externalRoot)).toBe(false)
        return
      }
      throw error
    }

    const service = new WorkspaceSnapshotService({ stageParent })
    await expect(service.create({ kind: 'current-tree', root: sourceRoot }))
      .rejects.toMatchObject({
        name: 'SandboxExecutionError',
        code: SandboxExecutionErrorCode.PATH_OUTSIDE_ROOT,
      } satisfies Partial<SandboxExecutionError>)
    expect(await readdir(stageParent)).toEqual([])
  })
})

describe('WorkspaceExclusionPolicy', () => {
  it('identifies secret paths and confines resolved paths to the selected root', () => {
    const policy = new WorkspaceExclusionPolicy()
    const projectRoot = path.resolve(tmpdir(), 'selected-project')

    expect(policy.shouldExclude('.env')).toBe(true)
    expect(policy.shouldExclude('nested/.aws/credentials')).toBe(true)
    expect(policy.shouldExclude('.git/config')).toBe(true)
    expect(policy.shouldExclude('docs/product/state.md')).toBe(true)
    expect(policy.shouldExclude('src/index.ts')).toBe(false)
    expect(policy.isWithinRoot(projectRoot, path.join(projectRoot, 'src', 'index.ts'))).toBe(true)
    expect(policy.isWithinRoot(projectRoot, path.resolve(projectRoot, '..', 'outside.txt'))).toBe(false)
  })
})
