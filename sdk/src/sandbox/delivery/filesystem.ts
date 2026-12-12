import { createHash } from 'node:crypto'
import { chmod, lstat, mkdir, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { normalizeDeliveryPath } from './types'
import { WorkspaceExclusionPolicy } from '../WorkspaceExclusionPolicy'
import { assertDeliverablePath } from './types'

export interface TreeFile {
  readonly path: string
  readonly content: Buffer
  readonly digest: string
  readonly binary: boolean
  readonly mode: number
}

const deliveryExclusionPolicy = new WorkspaceExclusionPolicy()

export async function scanSafeTree(root: string, exclude: (relativePath: string) => boolean = isProtectedDeliveryPath): Promise<Map<string, TreeFile>> {
  const rootInfo = await lstat(root)
  if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory()) throw new Error('Feature delta root must be a safe directory.')
  const canonicalRoot = await realpath(root)
  const files = new Map<string, TreeFile>()
  const foldedPaths = new Set<string>()
  const visit = async (directory: string, relativeDirectory: string): Promise<void> => {
    const entries = await readdir(directory, { withFileTypes: true })
    entries.sort((left, right) => left.name.localeCompare(right.name))
    for (const entry of entries) {
      const fullPath = path.join(directory, entry.name)
      const relativePath = relativeDirectory ? `${relativeDirectory}/${entry.name}` : entry.name
      const normalized = normalizeDeliveryPath(relativePath.split(path.sep).join('/'))
      if (exclude(normalized)) continue
      const stat = await lstat(fullPath)
      if (stat.isSymbolicLink()) throw new Error(`Feature delta contains a symlink at ${normalized}.`)
      if (stat.isDirectory()) {
        await visit(fullPath, normalized)
        continue
      }
      if (!stat.isFile()) throw new Error(`Feature delta contains an unsupported filesystem entry at ${normalized}.`)
      const folded = normalized.toLocaleLowerCase('en-US')
      if (foldedPaths.has(folded)) throw new Error(`Feature delta contains colliding path names at ${normalized}.`)
      foldedPaths.add(folded)
      const content = await readFile(fullPath)
      files.set(normalized, {
        path: normalized,
        content,
        digest: sha256(content),
        binary: isBinaryBuffer(content),
        mode: stat.mode & 0o777,
      })
    }
  }
  await visit(canonicalRoot, '')
  return files
}

export async function safeResolve(root: string, relativePath: string): Promise<string> {
  const normalized = normalizeDeliveryPath(relativePath)
  const canonicalRoot = await realpath(root)
  const segments = normalized.split('/')
  let candidate = canonicalRoot
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index]
    candidate = path.join(candidate, segment)
    try {
      const info = await lstat(candidate)
      if (info.isSymbolicLink()) throw new Error(`Delivery path resolves through a symlink: ${normalized}.`)
      if (index < segments.length - 1 && !info.isDirectory()) {
        throw new Error(`Delivery path parent is not a directory: ${normalized}.`)
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        candidate = path.join(canonicalRoot, ...segments)
        break
      }
      throw error
    }
  }
  const relative = path.relative(canonicalRoot, candidate)
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error(`Delivery path escapes the project root: ${normalized}.`)
  return candidate
}

export async function readSafeFile(root: string, relativePath: string): Promise<TreeFile | null> {
  const fullPath = await safeResolve(root, relativePath)
  try {
    const info = await lstat(fullPath)
    if (info.isSymbolicLink()) throw new Error(`Delivery path resolves through a symlink: ${relativePath}.`)
    if (!info.isFile()) return null
    const content = await readFile(fullPath)
    return { path: normalizeDeliveryPath(relativePath), content, digest: sha256(content), binary: isBinaryBuffer(content), mode: info.mode & 0o777 }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function copySafeTree(source: string, destination: string): Promise<void> {
  const files = await scanSafeTree(source, isProtectedDeliveryPath)
  await mkdir(destination, { recursive: true })
  for (const file of files.values()) {
    const target = path.join(destination, ...file.path.split('/'))
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, file.content, { mode: file.mode })
    await chmod(target, file.mode)
  }
}

export async function replaceDirectoryContents(source: string, destination: string): Promise<void> {
  const parent = path.dirname(destination)
  const transaction = path.join(parent, `.sandbox-restore-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`)
  const backup = path.join(parent, `.sandbox-restore-backup-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`)
  await copySafeTree(source, transaction)
  try { await mkdir(backup) }
  catch (error) {
    await rm(transaction, { recursive: true, force: true }).catch(() => undefined)
    throw error
  }
  const movedOriginal: string[] = []
  const installed: string[] = []
  try {
    for (const entry of await readdir(destination)) {
      await rename(path.join(destination, entry), path.join(backup, entry))
      movedOriginal.push(entry)
    }
    for (const entry of await readdir(transaction)) {
      await rename(path.join(transaction, entry), path.join(destination, entry))
      installed.push(entry)
    }
  } catch (error) {
    for (const entry of installed) await rm(path.join(destination, entry), { recursive: true, force: true }).catch(() => undefined)
    let rollbackFailed = false
    for (const entry of movedOriginal.reverse()) {
      try { await rename(path.join(backup, entry), path.join(destination, entry)) }
      catch { rollbackFailed = true }
    }
    await rm(transaction, { recursive: true, force: true }).catch(() => undefined)
    if (!rollbackFailed) await rm(backup, { recursive: true, force: true }).catch(() => undefined)
    throw error
  }
  await rm(transaction, { recursive: true, force: true })
  await rm(backup, { recursive: true, force: true })
}

export async function treeDigest(root: string): Promise<string> {
  const hash = createHash('sha256')
  const files = await scanSafeTree(root)
  for (const file of [...files.values()].sort((left, right) => left.path.localeCompare(right.path))) {
    hash.update(file.path).update('\0').update(file.content).update('\0')
  }
  return hash.digest('hex')
}

export function sha256(value: Uint8Array | string): string {
  return createHash('sha256').update(value).digest('hex')
}

export function isBinaryBuffer(value: Uint8Array): boolean {
  if (value.includes(0)) return true
  try { new TextDecoder('utf-8', { fatal: true }).decode(value); return false }
  catch { return true }
}

function isProtectedDeliveryPath(relativePath: string): boolean {
  if (deliveryExclusionPolicy.shouldExclude(relativePath)) return true
  try { assertDeliverablePath(relativePath); return false }
  catch { return true }
}
