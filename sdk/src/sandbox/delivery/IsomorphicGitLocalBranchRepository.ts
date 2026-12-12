import { lstat, realpath } from 'node:fs/promises'
import fs from 'node:fs'
import path from 'node:path'
import git, { type TreeEntry } from 'isomorphic-git'
import type { ILocalBranchRepository } from './ports'
import { assertDeliverablePath, isValidLocalRef } from './types'

interface FileEntry { mode: string; oid: string; type: 'blob' | 'commit' }
interface TreeNode { readonly files: Map<string, FileEntry>; readonly directories: Map<string, TreeNode> }

/** Creates commits and refs directly in the local object database; it never checks out or contacts a remote. */
export class IsomorphicGitLocalBranchRepository implements ILocalBranchRepository {
  async createFeatureReference(options: Parameters<ILocalBranchRepository['createFeatureReference']>[0]): Promise<string> {
    if (options.signal?.aborted) throw new Error('Branch delivery was cancelled.')
    if (!isValidBranch(options.branch)) throw new Error('Sandbox branch name is invalid.')
    const projectRoot = await realpath(options.projectRoot)
    const repositoryRoot = await findRepositoryRoot(projectRoot)
    const relativeProject = path.relative(repositoryRoot, projectRoot)
    if (relativeProject.startsWith('..') || path.isAbsolute(relativeProject)) throw new Error('Project root is outside its Git repository.')
    let head: string
    if (options.baseCommit) {
      if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(options.baseCommit)) throw new Error('Sandbox branch base commit is invalid.')
      head = options.baseCommit
    } else {
      const baseRef = options.baseRef ?? 'HEAD'
      if (!isValidLocalRef(baseRef)) throw new Error('Sandbox branch base must be a local Git reference name.')
      head = await git.resolveRef({ fs, dir: repositoryRoot, ref: baseRef })
    }
    const commit = await git.readCommit({ fs, dir: repositoryRoot, oid: head })
    const files = new Map<string, FileEntry>()
    await collectFiles(repositoryRoot, commit.commit.tree, '', files)

    for (const operation of options.delta.operations) {
      if (options.signal?.aborted) throw new Error('Branch delivery was cancelled.')
      const normalized = assertDeliverablePath(operation.path)
      const gitPath = [relativeProject.split(path.sep).join('/'), normalized].filter(Boolean).join('/')
      for (const [existingPath, existingEntry] of files) {
        if (existingEntry.type === 'commit' && (gitPath === existingPath || gitPath.startsWith(`${existingPath}/`) || existingPath.startsWith(`${gitPath}/`))) {
          throw new Error(`Branch delivery cannot modify a submodule path: ${normalized}.`)
        }
      }
      if (operation.kind === 'removed') {
        files.delete(gitPath)
        continue
      }
      if (!operation.after) throw new Error(`Branch delivery content is missing for ${normalized}.`)
      const oid = await git.writeBlob({ fs, dir: repositoryRoot, blob: operation.after })
      files.set(gitPath, { mode: operation.mode & 0o111 ? '100755' : '100644', oid, type: 'blob' })
    }

    const root = buildTree(files)
    const tree = await writeTree(repositoryRoot, root)
    const ref = `refs/heads/${options.branch}`
    try {
      const existingHead = await git.resolveRef({ fs, dir: repositoryRoot, ref })
      const existingCommit = await git.readCommit({ fs, dir: repositoryRoot, oid: existingHead })
      if (existingCommit.commit.tree === tree) return ref
      throw new Error(`Sandbox branch already exists with different content: ${options.branch}.`)
    } catch (error) {
      if ((error as { code?: string }).code !== 'NotFoundError') throw error
    }
    const timestamp = Math.floor(Date.now() / 1000)
    const identity = { name: 'Harness Kit', email: 'harness-kit@localhost', timestamp, timezoneOffset: 0 }
    const commitOid = await git.writeCommit({
      fs,
      dir: repositoryRoot,
      commit: {
        tree,
        parent: [head],
        author: identity,
        committer: identity,
        message: `Sandbox delivery: ${options.featureId}`,
      },
    })
    await git.writeRef({ fs, dir: repositoryRoot, ref, value: commitOid, force: false })
    return ref
  }
}

function isValidBranch(value: string): boolean {
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,240}$/.test(value) || value.includes('..') || value.includes('@{')) return false
  return value.split('/').every(segment => segment.length > 0 && segment !== '.' && segment !== '..' && !segment.endsWith('.') && !segment.endsWith('.lock'))
}

async function findRepositoryRoot(projectRoot: string): Promise<string> {
  let current = projectRoot
  while (true) {
    const gitPath = path.join(current, '.git')
    try {
      const info = await lstat(gitPath)
      if (info.isSymbolicLink() || !info.isDirectory()) throw new Error('Sandbox branch delivery requires a standard local .git directory.')
      return current
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    const parent = path.dirname(current)
    if (parent === current) throw new Error('Sandbox branch delivery requires a local Git repository.')
    current = parent
  }
}

async function collectFiles(dir: string, treeOid: string, prefix: string, output: Map<string, FileEntry>): Promise<void> {
  const { tree } = await git.readTree({ fs, dir, oid: treeOid })
  for (const entry of tree) {
    const name = prefix ? `${prefix}/${entry.path}` : entry.path
    if (entry.type === 'tree') await collectFiles(dir, entry.oid, name, output)
    else if (entry.type === 'blob' || entry.type === 'commit') output.set(name, { mode: entry.mode, oid: entry.oid, type: entry.type })
  }
}

function buildTree(files: Map<string, FileEntry>): TreeNode {
  const root: TreeNode = { files: new Map(), directories: new Map() }
  for (const [filePath, entry] of files) {
    const parts = filePath.split('/')
    const fileName = parts.pop()!
    let node = root
    for (const part of parts) {
      let child = node.directories.get(part)
      if (!child) {
        child = { files: new Map(), directories: new Map() }
        node.directories.set(part, child)
      }
      node = child
    }
    node.files.set(fileName, entry)
  }
  return root
}

async function writeTree(dir: string, node: TreeNode): Promise<string> {
  const entries: TreeEntry[] = []
  for (const [entryPath, entry] of node.files) entries.push({ path: entryPath, mode: entry.mode, oid: entry.oid, type: entry.type })
  for (const [entryPath, child] of node.directories) entries.push({ path: entryPath, mode: '040000', oid: await writeTree(dir, child), type: 'tree' })
  entries.sort((left, right) => compareGitTreePath(left, right))
  return git.writeTree({ fs, dir, tree: entries })
}

function compareGitTreePath(left: TreeEntry, right: TreeEntry): number {
  const leftName = `${left.path}${left.type === 'tree' ? '/' : ''}`
  const rightName = `${right.path}${right.type === 'tree' ? '/' : ''}`
  return Buffer.compare(Buffer.from(leftName, 'utf8'), Buffer.from(rightName, 'utf8'))
}
