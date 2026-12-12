import type { DeliveryConflict, DeliveryPlan, FeatureDelta, SandboxDeliveryMode } from './types'
import { assertDeliverablePath } from './types'
import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { readSafeFile } from './filesystem'

export class DeliveryConflictPlanner {
  async plan(
    baselineRoot: string,
    targetRoot: string,
    delta: FeatureDelta,
    mode: SandboxDeliveryMode,
  ): Promise<DeliveryPlan> {
    const conflicts: DeliveryConflict[] = []
    const observedHostDigests: Record<string, string | null> = {}
    const alreadyAppliedPaths: string[] = []
    for (const operation of delta.operations) {
      try {
        const path = assertDeliverablePath(operation.path)
        if (await hasCaseMismatch(targetRoot, path)) {
          conflicts.push({ path, reason: 'unsafe-path' })
          continue
        }
        const baseline = await readSafeFile(baselineRoot, path)
        const current = await readSafeFile(targetRoot, path)
        const baselineDigest = fileIdentity(baseline)
        const currentDigest = fileIdentity(current)
        observedHostDigests[path] = currentDigest
        const desiredDigest = operation.kind === 'removed' ? null : `${operation.afterDigest ?? ''}:${operation.mode}`
        if (currentDigest === desiredDigest) {
          alreadyAppliedPaths.push(path)
        } else if (baselineDigest !== currentDigest) {
          conflicts.push({ path, reason: 'host-changed' })
        }
      } catch (error) {
        conflicts.push({ path: operation.path, reason: /symlink/i.test(String((error as Error).message)) ? 'symlink' : 'unsafe-path' })
      }
    }
    return {
      mode,
      targetRoot,
      baselineRoot,
      delta,
      conflicts: Object.freeze(conflicts),
      ready: conflicts.length === 0,
      observedHostDigests: Object.freeze(observedHostDigests),
      alreadyAppliedPaths: Object.freeze(alreadyAppliedPaths),
    }
  }
}

async function hasCaseMismatch(root: string, relativePath: string): Promise<boolean> {
  let current = root
  for (const segment of relativePath.split('/')) {
    let names: string[]
    try { names = await readdir(current) }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
      throw error
    }
    const mismatch = names.find(name => name.toLocaleLowerCase('en-US') === segment.toLocaleLowerCase('en-US') && name !== segment)
    if (mismatch) return true
    if (!names.includes(segment)) return false
    current = path.join(current, segment)
  }
  return false
}

function fileIdentity(file: Awaited<ReturnType<typeof readSafeFile>>): string | null {
  return file ? `${file.digest}:${file.mode}` : null
}
