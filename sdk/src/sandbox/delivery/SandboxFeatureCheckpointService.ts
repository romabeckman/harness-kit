import { lstat, mkdir, realpath, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { copySafeTree, replaceDirectoryContents, treeDigest } from './filesystem'
import type { FeatureCheckpoint } from './types'

export class SandboxFeatureCheckpointService {
  private readonly projectRoot: string
  private readonly recoveryRoot: string

  constructor(projectRoot: string) {
    this.projectRoot = path.resolve(projectRoot)
    this.recoveryRoot = path.join(this.projectRoot, '.harness-kit', 'sandbox-runs')
  }

  async captureBaseline(runId: string, stageRoot: string): Promise<{ path: string; digest: string }> {
    const directory = await this.prepareRunDirectory(runId)
    const baseline = path.join(directory, 'baseline')
    if (!(await exists(baseline))) await copySafeTree(stageRoot, baseline)
    return { path: baseline, digest: await treeDigest(baseline) }
  }

  async capture(runId: string, featureId: string, stageRoot: string): Promise<FeatureCheckpoint> {
    if (!isSafeId(featureId)) throw new Error('Feature checkpoint identifier is invalid.')
    const directory = await this.prepareRunDirectory(runId)
    const checkpointPath = path.join(directory, 'checkpoints', featureId)
    await mkdir(path.dirname(checkpointPath), { recursive: true })
    if (!(await exists(checkpointPath))) {
      const temporary = `${checkpointPath}.tmp-${Date.now().toString(36)}`
      try {
        await copySafeTree(stageRoot, temporary)
        await rename(temporary, checkpointPath)
      } catch (error) {
        await rm(temporary, { recursive: true, force: true }).catch(() => undefined)
        throw error
      }
    }
    return {
      featureId,
      path: checkpointPath,
      digest: await treeDigest(checkpointPath),
      createdAt: new Date().toISOString(),
    }
  }

  async restore(checkpoint: FeatureCheckpoint, stageRoot: string): Promise<void> {
    const canonicalRoot = await realpath(this.recoveryRoot)
    const canonicalCheckpoint = await realpath(checkpoint.path)
    const relativeCheckpoint = path.relative(canonicalRoot, canonicalCheckpoint)
    if (relativeCheckpoint.startsWith('..') || path.isAbsolute(relativeCheckpoint)) throw new Error('Feature checkpoint is outside the recovery root.')
    if (!(await exists(stageRoot))) throw new Error('Sandbox stage is unavailable for checkpoint restoration.')
    const stageInfo = await lstat(stageRoot)
    if (!stageInfo.isDirectory() || stageInfo.isSymbolicLink() || await realpath(stageRoot) !== path.resolve(stageRoot)) {
      throw new Error('Sandbox stage is not a safe directory for checkpoint restoration.')
    }
    await replaceDirectoryContents(canonicalCheckpoint, await realpath(stageRoot))
  }

  async dispose(runId: string): Promise<void> {
    const directory = path.join(this.recoveryRoot, runId)
    const info = await stat(directory).catch(() => null)
    if (!info) return
    const canonicalRoot = await realpath(this.recoveryRoot)
    const canonicalDirectory = await realpath(directory)
    const relative = path.relative(canonicalRoot, canonicalDirectory)
    if (relative !== runId || path.isAbsolute(relative)) throw new Error('Sandbox recovery directory is outside the project.')
    await rm(canonicalDirectory, { recursive: true, force: true })
  }

  private async prepareRunDirectory(runId: string): Promise<string> {
    if (!isSafeId(runId)) throw new Error('Sandbox run identifier is invalid.')
    const canonicalProjectRoot = await realpath(this.projectRoot)
    const harnessRoot = path.join(canonicalProjectRoot, '.harness-kit')
    await createSafeDirectory(harnessRoot)
    if (await realpath(harnessRoot) !== harnessRoot) throw new Error('Sandbox recovery root resolves outside the project.')
    const recoveryRoot = path.join(harnessRoot, 'sandbox-runs')
    await createSafeDirectory(recoveryRoot)
    if (await realpath(recoveryRoot) !== recoveryRoot) throw new Error('Sandbox recovery root resolves outside the project.')
    const canonicalRecoveryRoot = recoveryRoot
    const directory = path.join(canonicalRecoveryRoot, runId)
    const existing = await stat(directory).catch(() => null)
    if (existing && !existing.isDirectory()) throw new Error('Sandbox recovery path is not a directory.')
    await mkdir(directory, { recursive: true })
    const canonicalDirectory = await realpath(directory)
    const relative = path.relative(canonicalRecoveryRoot, canonicalDirectory)
    if (relative !== runId || path.isAbsolute(relative)) throw new Error('Sandbox recovery path is outside the project.')
    return canonicalDirectory
  }
}

async function createSafeDirectory(directory: string): Promise<void> {
  try {
    const info = await lstat(directory)
    if (info.isSymbolicLink() || !info.isDirectory()) throw new Error('Sandbox recovery path must be a project-local directory.')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    await mkdir(directory)
  }
}

async function exists(value: string): Promise<boolean> {
  try { await stat(value); return true } catch { return false }
}

function isSafeId(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
}
