import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, writeFile, chmod, lstat } from 'node:fs/promises'
import path from 'node:path'
import { assertDeliverablePath, type DeliveryPlan, type FeatureDeltaOperation } from './types'
import { readSafeFile, safeResolve } from './filesystem'

interface PreparedOperation {
  readonly operation: FeatureDeltaOperation
  readonly target: string
  readonly temporary?: string
  readonly backup?: string
  readonly hadOriginal: boolean
  applied: boolean
}

export class HostWorkspaceDeliveryAdapter {
  async applyAtomic(plan: DeliveryPlan): Promise<void> {
    if (!plan.ready || plan.conflicts.length > 0) throw new Error('A conflicted delivery plan cannot be applied.')
    const prepared: PreparedOperation[] = []
    const createdDirectories = new Set<string>()
    try {
      for (const operation of plan.delta.operations) {
        assertDeliverablePath(operation.path)
        if (plan.alreadyAppliedPaths.includes(operation.path)) continue
        const target = await safeResolve(plan.targetRoot, operation.path)
        const current = await readSafeFile(plan.targetRoot, operation.path)
        if (fileIdentity(current) !== plan.observedHostDigests[operation.path]) throw new Error(`Host path changed during delivery: ${operation.path}`)
        const parent = path.dirname(target)
        await ensureParentDirectories(plan.targetRoot, parent, createdDirectories)
        const latest = await readSafeFile(plan.targetRoot, operation.path)
        if (fileIdentity(latest) !== plan.observedHostDigests[operation.path]) throw new Error(`Host path changed during delivery: ${operation.path}`)
        const hadOriginal = latest !== null
        const backup = hadOriginal ? `${target}.harness-backup-${randomUUID()}` : undefined
        if (operation.kind === 'removed') {
          prepared.push({ operation, target, backup, hadOriginal, applied: false })
          continue
        }
        if (!operation.after) throw new Error(`Delivery content is missing for ${operation.path}`)
        const temporary = `${target}.harness-new-${randomUUID()}`
        prepared.push({ operation, target, temporary, backup, hadOriginal, applied: false })
        await writeFile(temporary, operation.after, { mode: operation.mode })
        await chmod(temporary, operation.mode)
      }

      for (const item of prepared) {
        const current = await readSafeFile(plan.targetRoot, item.operation.path)
        if (fileIdentity(current) !== plan.observedHostDigests[item.operation.path]) throw new Error(`Host path changed during delivery: ${item.operation.path}`)
        if (item.hadOriginal && item.backup) await rename(item.target, item.backup)
        if (item.temporary) await rename(item.temporary, item.target)
        item.applied = true
      }

      for (const item of prepared) if (item.backup) await rm(item.backup, { force: true }).catch(() => undefined)
    } catch (error) {
      for (const item of [...prepared].reverse()) {
        if (item.applied) await rm(item.target, { force: true }).catch(() => undefined)
        if (item.backup) await rename(item.backup, item.target).catch(() => undefined)
        if (item.temporary) await rm(item.temporary, { force: true }).catch(() => undefined)
      }
      for (const directory of [...createdDirectories].sort((left, right) => right.length - left.length)) {
        await rm(directory, { recursive: false }).catch(() => undefined)
      }
      throw error
    }
  }
}

function fileIdentity(file: Awaited<ReturnType<typeof readSafeFile>>): string | null {
  return file ? `${file.digest}:${file.mode}` : null
}

async function ensureParentDirectories(root: string, targetParent: string, created: Set<string>): Promise<void> {
  const canonicalRoot = path.resolve(root)
  const relative = path.relative(canonicalRoot, targetParent)
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Delivery destination escapes the project root.')
  let current = canonicalRoot
  for (const segment of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, segment)
    try {
      const info = await lstat(current)
      if (info.isSymbolicLink() || !info.isDirectory()) throw new Error('Delivery destination contains an unsafe path parent.')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      await mkdir(current)
      created.add(current)
    }
  }
}
