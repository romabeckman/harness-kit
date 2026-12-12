import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createTwoFilesPatch } from 'diff'
import type { IDeliveryModeAdapter } from './ports'
import type { DeliveryPlan, FeatureDeltaOperation } from './types'
import { assertDeliverablePath } from './types'
import { safeResolve } from './filesystem'
import { isBinaryBuffer } from './filesystem'

/** Exports one complete unified patch. The patch is never applied to the project. */
export class PatchDeliveryAdapter implements IDeliveryModeAdapter {
  constructor(private readonly destinationRoot?: string) { }

  async deliver(plan: DeliveryPlan, _feature: { id: string }, runId: string, signal?: AbortSignal): Promise<{ artifactPath: string }> {
    if (signal?.aborted) throw new Error('Patch export was cancelled.')
    if (!plan.ready || plan.conflicts.length) throw new Error('A conflicted delivery plan cannot be exported.')
    if (plan.delta.binaryPaths.length) throw new Error(`Patch export does not support binary files: ${plan.delta.binaryPaths.join(', ')}`)
    const defaultArtifactPath = await safeResolve(
      plan.targetRoot,
      path.posix.join('.harness-kit', 'deliveries', runId, `${_feature.id}.patch`),
    )
    const patch = plan.delta.operations.map(operation => renderTextOperation(operation)).join('')
    if (!patch) throw new Error('There are no feature changes to export.')
    const destination = this.destinationRoot
      ? await safeResolve(this.destinationRoot, path.posix.join(runId, `${_feature.id}.patch`))
      : defaultArtifactPath
    await mkdir(path.dirname(destination), { recursive: true })
    const content = Buffer.from(patch, 'utf8')
    try {
      const existing = await readFile(destination)
      if (existing.equals(content)) return { artifactPath: destination }
      throw new Error('A different patch artifact already exists at the delivery destination.')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    const temporary = `${destination}.tmp-${randomUUID()}`
    try {
      await writeFile(temporary, content, { flag: 'wx' })
      await rename(temporary, destination)
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => undefined)
      throw error
    }
    return { artifactPath: destination }
  }
}

function renderTextOperation(operation: FeatureDeltaOperation): string {
  const filePath = assertDeliverablePath(operation.path)
  const before = operation.before?.toString('utf8') ?? ''
  const after = operation.after?.toString('utf8') ?? ''
  if (operation.binary || isBinaryBuffer(Buffer.from(before)) || isBinaryBuffer(Buffer.from(after))) {
    throw new Error(`Patch export cannot represent binary content: ${filePath}`)
  }
  const oldPath = operation.kind === 'added' ? '/dev/null' : `a/${filePath}`
  const newPath = operation.kind === 'removed' ? '/dev/null' : `b/${filePath}`
  return createTwoFilesPatch(oldPath, newPath, before, after, '', '', { context: 3 })
}
