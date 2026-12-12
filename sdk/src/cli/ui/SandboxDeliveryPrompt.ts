import type { Feature } from '../../file-state/types'
import type { IManualDeliveryApproval } from '../../sandbox/delivery/ports'
import type { FeatureDelta } from '../../sandbox/delivery/types'

export class SandboxDeliveryPrompt implements IManualDeliveryApproval {
  async approve(feature: Feature, delta: FeatureDelta, diff: string, signal?: AbortSignal): Promise<boolean | undefined> {
    if (!process.stdin.isTTY || !process.stdout.isTTY || signal?.aborted) {
      console.error(`Sandbox delivery for ${feature.id} is pending. Resume with --sandbox-run <runId> in a terminal.`)
      return undefined
    }
    console.log(`\nSandbox changes for ${feature.id}:`)
    console.log(delta.operations.map(operation => `${operation.kind}: ${operation.path}${operation.binary ? ' (binary)' : ''}`).join('\n'))
    console.log(diff)
    const { confirm } = await import('@inquirer/prompts')
    return confirm({ message: `Apply ${delta.operations.length} sandbox changes for ${feature.id}?`, default: false }, { signal })
  }
}
