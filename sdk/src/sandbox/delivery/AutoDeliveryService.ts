import type { DeliveryPlan } from './types'
import { HostWorkspaceDeliveryAdapter } from './HostWorkspaceDeliveryAdapter'

export class AutoDeliveryService {
  constructor(private readonly adapter = new HostWorkspaceDeliveryAdapter()) { }

  async apply(plan: DeliveryPlan): Promise<void> {
    if (plan.conflicts.length > 0) {
      throw new SandboxDeliveryConflictError(plan.conflicts.map(conflict => conflict.path))
    }
    if (!plan.ready) throw new Error('Sandbox delivery plan is not ready.')
    await this.adapter.applyAtomic(plan)
  }
}

export class SandboxDeliveryConflictError extends Error {
  readonly code = 'SANDBOX_DELIVERY_CONFLICT'
  constructor(readonly paths: readonly string[]) {
    super(`Sandbox delivery paused because these project paths changed locally: ${paths.join(', ')}`)
    this.name = 'SandboxDeliveryConflictError'
  }
}
