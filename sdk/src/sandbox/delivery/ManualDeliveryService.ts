import type { Feature } from '../../file-state/types'
import type { IManualDeliveryApproval } from './ports'
import { assertDeliverablePath, type DeliveryPlan } from './types'
import { HostWorkspaceDeliveryAdapter } from './HostWorkspaceDeliveryAdapter'
import { renderFeatureDelta } from './renderFeatureDelta'

export type ManualDeliveryResult = 'applied' | 'rejected' | 'pending'

export class ManualDeliveryService {
  constructor(
    private readonly approval: IManualDeliveryApproval,
    private readonly adapter = new HostWorkspaceDeliveryAdapter(),
  ) { }

  async deliver(plan: DeliveryPlan, feature: Feature, signal?: AbortSignal): Promise<ManualDeliveryResult> {
    if (!plan.ready || plan.conflicts.length) throw new Error('A conflicted delivery plan cannot be reviewed.')
    for (const operation of plan.delta.operations) assertDeliverablePath(operation.path)
    const approved = await this.approval.approve(feature, plan.delta, renderFeatureDelta(plan.delta), signal)
    if (approved === undefined) return 'pending'
    if (!approved) return 'rejected'
    await this.adapter.applyAtomic(plan)
    return 'applied'
  }
}
