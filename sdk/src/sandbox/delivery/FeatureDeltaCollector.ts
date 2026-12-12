import { createHash } from 'node:crypto'
import { scanSafeTree } from './filesystem'
import { assertDeliverablePath, type FeatureDelta, type FeatureDeltaOperation } from './types'
import { WorkspaceExclusionPolicy } from '../WorkspaceExclusionPolicy'

export class FeatureDeltaCollector {
  constructor(private readonly exclusionPolicy = new WorkspaceExclusionPolicy()) { }

  async collect(checkpointRoot: string, completedStageRoot: string): Promise<FeatureDelta> {
    const before = await this.scanDeliverableTree(checkpointRoot)
    const after = await this.scanDeliverableTree(completedStageRoot)
    const operations: FeatureDeltaOperation[] = []
    const paths = [...new Set([...before.keys(), ...after.keys()])].sort((left, right) => left.localeCompare(right))
    for (const relativePath of paths) {
      assertDeliverablePath(relativePath)
      const previous = before.get(relativePath)
      const current = after.get(relativePath)
      if (previous?.digest === current?.digest && previous?.mode === current?.mode) continue
      const kind = !previous ? 'added' : !current ? 'removed' : 'modified'
      operations.push({
        path: relativePath,
        kind,
        ...(previous ? { before: previous.content, beforeDigest: previous.digest } : {}),
        ...(current ? { after: current.content, afterDigest: current.digest } : {}),
        binary: (current ?? previous)!.binary,
        mode: (current ?? previous)!.mode,
      })
    }
    const baseDigest = treeDigest(before)
    const resultDigest = treeDigest(after)
    const digest = createHash('sha256').update(JSON.stringify(operations.map(({ path, kind, beforeDigest, afterDigest, binary, mode }) => ({ path, kind, beforeDigest, afterDigest, binary, mode })))).digest('hex')
    return {
      operations: Object.freeze(operations),
      baseDigest,
      resultDigest,
      digest,
      binaryPaths: Object.freeze(operations.filter(operation => operation.binary).map(operation => operation.path)),
    }
  }

  private async scanDeliverableTree(root: string) {
    return scanSafeTree(root, relativePath => this.exclusionPolicy.shouldExclude(relativePath)
      || !isDeliverable(relativePath))
  }
}

function isDeliverable(relativePath: string): boolean {
  try { assertDeliverablePath(relativePath); return true }
  catch { return false }
}

function treeDigest(files: Map<string, { digest: string }>): string {
  const hash = createHash('sha256')
  for (const [relativePath, file] of [...files.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    hash.update(relativePath).update('\0').update(file.digest).update('\0')
  }
  return hash.digest('hex')
}
