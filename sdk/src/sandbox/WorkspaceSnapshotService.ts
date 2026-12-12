import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { chmod, copyFile, lstat, mkdir, mkdtemp, readdir, realpath, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { SandboxExecutionError, SandboxExecutionErrorCode } from './errors'
import type { SandboxSource, WorkspaceDescriptor, WorkspaceExclusionSummary } from './types'
import { WorkspaceExclusionPolicy } from './WorkspaceExclusionPolicy'

const execFileAsync = promisify(execFile)
const maxGitOutputBytes = 128 * 1024 * 1024

interface WorkspaceSnapshotServiceOptions {
  readonly stageParent?: string
  readonly containerRoot?: string
}

interface WorkspaceIds {
  readonly runId?: string
  readonly projectId?: string
}

interface GitTreeEntry {
  readonly mode: string
  readonly type: string
  readonly objectId: string
  readonly path: string
}

export class WorkspaceSnapshotService {
  private readonly stageParent: string
  private readonly containerRoot: string
  private readonly policy: WorkspaceExclusionPolicy
  private readonly ownedStages = new Set<string>()

  constructor(options: WorkspaceSnapshotServiceOptions = {}, policy = new WorkspaceExclusionPolicy()) {
    this.stageParent = path.resolve(options.stageParent ?? os.tmpdir())
    this.containerRoot = options.containerRoot ?? '/workspace'
    this.policy = policy
  }

  async create(source: SandboxSource, ids: WorkspaceIds = {}): Promise<WorkspaceDescriptor> {
    const sourceRoot = await this.resolveSourceRoot(source.root)
    const stageParent = await this.prepareStageParent(sourceRoot)
    const hostStage = await mkdtemp(path.join(stageParent, 'harness-kit-workspace-'))
    const exclusions: WorkspaceExclusionSummary = { files: 0, directories: 0 }

    try {
      if (source.kind === 'current-tree') {
        await this.copyCurrentTree(sourceRoot, hostStage, exclusions)
      } else {
        await this.copyGitRef(sourceRoot, source.ref, hostStage, exclusions)
      }

      const sourceDigest = await this.digestWorkspace(hostStage)
      const descriptor: WorkspaceDescriptor = {
        runId: ids.runId || randomUUID(),
        projectId: ids.projectId || randomUUID(),
        hostStage,
        containerRoot: this.containerRoot,
        sourceDigest,
        exclusions,
      }
      this.ownedStages.add(hostStage)
      return descriptor
    } catch (error) {
      await rm(hostStage, { recursive: true, force: true })
      throw error
    }
  }

  async dispose(workspace: WorkspaceDescriptor): Promise<void> {
    const stage = path.resolve(workspace.hostStage)
    if (!this.ownedStages.has(stage)) return

    this.ownedStages.delete(stage)
    await rm(stage, { recursive: true, force: true })
  }

  private async resolveSourceRoot(root: string): Promise<string> {
    try {
      const canonicalRoot = await realpath(root)
      const rootInfo = await stat(canonicalRoot)
      if (!rootInfo.isDirectory()) throw new Error('The selected source is not a directory.')
      if (this.isControlStateRoot(canonicalRoot)) {
        throw new SandboxExecutionError(
          SandboxExecutionErrorCode.INVALID_SOURCE,
          'The host orchestration control-state directory cannot be staged as a project workspace.',
        )
      }
      return canonicalRoot
    } catch (cause) {
      if (cause instanceof SandboxExecutionError) throw cause
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.INVALID_SOURCE,
        'The selected workspace directory is unavailable or is not a directory.',
        undefined,
        { cause },
      )
    }
  }

  private async prepareStageParent(sourceRoot: string): Promise<string> {
    try {
      if (this.policy.isWithinRoot(sourceRoot, this.stageParent)) {
        throw new SandboxExecutionError(
          SandboxExecutionErrorCode.INVALID_SOURCE,
          'The workspace staging directory must be outside the selected project root.',
        )
      }
      await mkdir(this.stageParent, { recursive: true })
      const canonicalStageParent = await realpath(this.stageParent)
      if (this.policy.isWithinRoot(sourceRoot, canonicalStageParent)) {
        throw new SandboxExecutionError(
          SandboxExecutionErrorCode.INVALID_SOURCE,
          'The workspace staging directory must be outside the selected project root.',
        )
      }
      return canonicalStageParent
    } catch (cause) {
      if (cause instanceof SandboxExecutionError) throw cause
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.INVALID_SOURCE,
        'The workspace staging directory is unavailable.',
        undefined,
        { cause },
      )
    }
  }

  private async copyCurrentTree(
    sourceRoot: string,
    stageRoot: string,
    exclusions: MutableExclusionSummary,
  ): Promise<void> {
    await this.copyDirectory(sourceRoot, stageRoot, '', '', sourceRoot, exclusions, new Set())
  }

  private async copyDirectory(
    sourceDirectory: string,
    destinationDirectory: string,
    destinationRelativePath: string,
    sourceRelativePath: string,
    sourceRoot: string,
    exclusions: MutableExclusionSummary,
    ancestors: Set<string>,
  ): Promise<void> {
    const canonicalDirectory = await realpath(sourceDirectory)
    this.assertWithinRoot(sourceRoot, canonicalDirectory)

    if (ancestors.has(canonicalDirectory)) {
      exclusions.directories += 1
      return
    }

    const nextAncestors = new Set(ancestors)
    nextAncestors.add(canonicalDirectory)
    await mkdir(destinationDirectory, { recursive: true })
    const entries = await readdir(canonicalDirectory, { withFileTypes: true })
    entries.sort((left, right) => left.name.localeCompare(right.name))

    for (const entry of entries) {
      const sourcePath = path.join(canonicalDirectory, entry.name)
      const destinationPath = path.join(destinationDirectory, entry.name)
      const destinationRelative = destinationRelativePath
        ? path.join(destinationRelativePath, entry.name)
        : entry.name
      const sourceRelative = sourceRelativePath
        ? path.join(sourceRelativePath, entry.name)
        : entry.name
      const fileInfo = await lstat(sourcePath)

      if (this.policy.shouldExclude(destinationRelative) || this.policy.shouldExclude(sourceRelative)) {
        this.countExclusion(fileInfo.isDirectory(), exclusions)
        continue
      }

      if (fileInfo.isSymbolicLink()) {
        await this.copySymlinkTarget(
          sourcePath,
          destinationPath,
          destinationRelative,
          sourceRoot,
          exclusions,
          nextAncestors,
        )
      } else if (fileInfo.isDirectory()) {
        await this.copyDirectory(
          sourcePath,
          destinationPath,
          destinationRelative,
          sourceRelative,
          sourceRoot,
          exclusions,
          nextAncestors,
        )
      } else if (fileInfo.isFile()) {
        await mkdir(path.dirname(destinationPath), { recursive: true })
        await copyFile(sourcePath, destinationPath)
      } else {
        exclusions.files += 1
      }
    }
  }

  private async copySymlinkTarget(
    sourcePath: string,
    destinationPath: string,
    destinationRelativePath: string,
    sourceRoot: string,
    exclusions: MutableExclusionSummary,
    ancestors: Set<string>,
  ): Promise<void> {
    let targetPath: string
    try {
      targetPath = await realpath(sourcePath)
    } catch {
      exclusions.files += 1
      return
    }

    this.assertWithinRoot(sourceRoot, targetPath)
    const targetRelativePath = path.relative(sourceRoot, targetPath)
    const targetInfo = await stat(targetPath)

    if (this.policy.shouldExclude(destinationRelativePath) || this.policy.shouldExclude(targetRelativePath)) {
      this.countExclusion(targetInfo.isDirectory(), exclusions)
      return
    }

    if (targetInfo.isDirectory()) {
      await this.copyDirectory(
        targetPath,
        destinationPath,
        destinationRelativePath,
        targetRelativePath,
        sourceRoot,
        exclusions,
        ancestors,
      )
    } else if (targetInfo.isFile()) {
      await mkdir(path.dirname(destinationPath), { recursive: true })
      await copyFile(targetPath, destinationPath)
    } else {
      exclusions.files += 1
    }
  }

  private async copyGitRef(
    sourceRoot: string,
    ref: string,
    stageRoot: string,
    exclusions: MutableExclusionSummary,
  ): Promise<void> {
    if (!ref || ref.includes('\0')) {
      throw this.invalidGitRef()
    }

    let repositoryRoot: string
    let revision: string
    try {
      repositoryRoot = (await this.runGit(['-C', sourceRoot, 'rev-parse', '--show-toplevel'], sourceRoot))
        .toString('utf8')
        .trim()
      revision = (await this.runGit([
        '-C', repositoryRoot,
        'rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`,
      ], repositoryRoot)).toString('utf8').trim()
    } catch (cause) {
      throw this.invalidGitRef(cause)
    }

    const canonicalRepositoryRoot = await realpath(repositoryRoot)
    const repositoryRelativePath = path.relative(canonicalRepositoryRoot, sourceRoot)
    if (!this.policy.isWithinRoot(canonicalRepositoryRoot, sourceRoot)) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.INVALID_SOURCE,
        'The selected workspace is outside its local Git repository.',
      )
    }
    const prefix = repositoryRelativePath.split(path.sep).join('/').replace(/^\.\/$/, '')
    const listArguments = ['-C', canonicalRepositoryRoot, 'ls-tree', '-rz', '--full-tree', revision]
    if (prefix) listArguments.push('--', `:(literal)${prefix}`)

    let tree: Buffer
    try {
      tree = await this.runGit(listArguments, canonicalRepositoryRoot)
    } catch (cause) {
      throw this.invalidGitRef(cause)
    }

    const entries = this.parseGitTree(tree)
    for (const entry of entries) {
      const relativePath = prefix
        ? entry.path.startsWith(`${prefix}/`) ? entry.path.slice(prefix.length + 1) : ''
        : entry.path
      if (!relativePath) continue
      if (!this.isSafeGitPath(relativePath)) {
        throw new SandboxExecutionError(
          SandboxExecutionErrorCode.PATH_OUTSIDE_ROOT,
          'The selected Git revision contains a path outside the workspace root.',
        )
      }

      if (this.policy.shouldExclude(relativePath)) {
        exclusions.files += 1
        continue
      }

      if (entry.mode === '120000') {
        const linkTarget = (await this.runGit([
          '-C', canonicalRepositoryRoot, 'cat-file', 'blob', entry.objectId,
        ], canonicalRepositoryRoot)).toString('utf8')
        const sourceLinkPath = path.resolve(sourceRoot, ...relativePath.split('/'))
        this.assertWithinRoot(sourceRoot, path.resolve(path.dirname(sourceLinkPath), linkTarget))
        exclusions.files += 1
        continue
      }

      if (entry.type !== 'blob') {
        exclusions.directories += 1
        continue
      }

      const destinationPath = path.resolve(stageRoot, ...relativePath.split('/'))
      this.assertWithinRoot(stageRoot, destinationPath)
      await mkdir(path.dirname(destinationPath), { recursive: true })
      const content = await this.runGit([
        '-C', canonicalRepositoryRoot, 'cat-file', 'blob', entry.objectId,
      ], canonicalRepositoryRoot)
      await writeFile(destinationPath, content)
      if (entry.mode === '100755') {
        await chmod(destinationPath, 0o755)
      }
    }
  }

  private parseGitTree(tree: Buffer): GitTreeEntry[] {
    const records = tree.toString('utf8').split('\0').filter(Boolean)
    const entries: GitTreeEntry[] = []

    for (const record of records) {
      const tab = record.indexOf('\t')
      if (tab < 0) continue
      const [mode, type, objectId] = record.slice(0, tab).split(' ')
      entries.push({ mode, type, objectId, path: record.slice(tab + 1) })
    }
    return entries
  }

  private isSafeGitPath(relativePath: string): boolean {
    if (!relativePath || relativePath.includes('\\') || relativePath.includes(':') || path.posix.isAbsolute(relativePath)) return false
    const segments = relativePath.split('/')
    if (segments.some(segment => !segment || segment === '.' || segment === '..')) return false
    return this.policy.isWithinRoot(path.resolve('/workspace-root'), path.resolve('/workspace-root', ...segments))
  }

  private isControlStateRoot(root: string): boolean {
    const segments = root.replace(/[\\/]+/g, '/').split('/').filter(Boolean).map(segment => segment.toLowerCase())
    return segments.some((segment, index) => segment === 'docs' && segments[index + 1] === 'product')
  }

  private async runGit(args: string[], cwd: string): Promise<Buffer> {
    const result = await execFileAsync('git', args, {
      cwd,
      encoding: 'buffer',
      maxBuffer: maxGitOutputBytes,
      windowsHide: true,
    })
    return Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from(result.stdout)
  }

  private invalidGitRef(cause?: unknown): SandboxExecutionError {
    return new SandboxExecutionError(
      SandboxExecutionErrorCode.INVALID_GIT_REF,
      'The requested Git reference could not be resolved in the selected local repository.',
      undefined,
      cause === undefined ? undefined : { cause },
    )
  }

  private assertWithinRoot(root: string, candidate: string): void {
    if (!this.policy.isWithinRoot(root, candidate)) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.PATH_OUTSIDE_ROOT,
        'A workspace entry resolves outside the selected project root.',
      )
    }
  }

  private countExclusion(isDirectory: boolean, exclusions: MutableExclusionSummary): void {
    if (isDirectory) exclusions.directories += 1
    else exclusions.files += 1
  }

  private async digestWorkspace(root: string): Promise<string> {
    const hash = createHash('sha256')
    const visit = async (directory: string, relativeDirectory: string): Promise<void> => {
      const entries = await readdir(directory, { withFileTypes: true })
      entries.sort((left, right) => left.name.localeCompare(right.name))
      for (const entry of entries) {
        const fullPath = path.join(directory, entry.name)
        const relativePath = relativeDirectory ? path.join(relativeDirectory, entry.name) : entry.name
        if (entry.isDirectory()) {
          await visit(fullPath, relativePath)
        } else if (entry.isFile()) {
          hash.update(relativePath.split(path.sep).join('/'))
          hash.update('\0')
          await new Promise<void>((resolve, reject) => {
            const stream = createReadStream(fullPath)
            stream.on('data', chunk => hash.update(chunk))
            stream.on('error', reject)
            stream.on('end', resolve)
          })
          hash.update('\0')
        }
      }
    }

    await visit(root, '')
    return hash.digest('hex')
  }
}

interface MutableExclusionSummary {
  files: number
  directories: number
}
