import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { WorkspaceSnapshotService } from '../../WorkspaceSnapshotService'

const roots: string[] = []
afterEach(async () => { await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true }))) })

describe('WorkspaceSnapshotService stage ownership marker', () => {
  it('marks a stage with its exact run/project identity and removes only that marked stage', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'sandbox-stage-marker-'))
    roots.push(root)
    const project = path.join(root, 'project')
    const stageParent = path.join(root, 'stages')
    await mkdir(project)
    await mkdir(stageParent)
    await writeFile(path.join(project, 'sentinel.txt'), 'source')
    const original = new WorkspaceSnapshotService({ stageParent })
    const workspace = await original.create({ kind: 'current-tree', root: project }, { runId: 'run-1', projectId: 'project-1' })
    const marker = `${workspace.hostStage}.harness-kit-owner.json`
    expect(JSON.parse(await readFile(marker, 'utf8'))).toMatchObject({ owner: 'harness-kit', kind: 'sandbox-stage', runId: 'run-1', projectId: 'project-1' })

    const manager = new WorkspaceSnapshotService({ stageParent })
    expect(await manager.isManaged(workspace)).toBe(true)
    await manager.adopt(workspace)
    await manager.dispose(workspace)
    await expect(readdir(workspace.hostStage)).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(readFile(marker)).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readFile(path.join(project, 'sentinel.txt'), 'utf8')).toBe('source')
  })

  it('does not claim a stage when its ownership marker names another run', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'sandbox-stage-marker-mismatch-'))
    roots.push(root)
    const project = path.join(root, 'project')
    const stageParent = path.join(root, 'stages')
    await mkdir(project)
    await mkdir(stageParent)
    const manager = new WorkspaceSnapshotService({ stageParent })
    const workspace = await manager.create({ kind: 'current-tree', root: project }, { runId: 'run-1', projectId: 'project-1' })
    const markerPath = `${workspace.hostStage}.harness-kit-owner.json`
    const marker = JSON.parse(await readFile(markerPath, 'utf8'))
    await writeFile(markerPath, JSON.stringify({ ...marker, runId: 'different-run' }))
    expect(await manager.isManaged(workspace)).toBe(false)
    const recovery = new WorkspaceSnapshotService({ stageParent })
    await expect(recovery.adopt(workspace)).rejects.toThrow(/ownership marker/i)
    expect((await readdir(workspace.hostStage)).length).toBe(0)
  })

  it('uses a stable project identity for separate run stages of the same source tree', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'sandbox-stage-project-identity-'))
    roots.push(root)
    const project = path.join(root, 'project')
    const other = path.join(root, 'other')
    const stageParent = path.join(root, 'stages')
    await mkdir(project)
    await mkdir(other)
    await mkdir(stageParent)
    const service = new WorkspaceSnapshotService({ stageParent })
    const first = await service.create({ kind: 'current-tree', root: project })
    const second = await service.create({ kind: 'current-tree', root: project })
    const third = await service.create({ kind: 'current-tree', root: other })
    expect(first.projectId).toBe(second.projectId)
    expect(third.projectId).not.toBe(first.projectId)
    await service.dispose(first)
    await service.dispose(second)
    await service.dispose(third)
  })
})
