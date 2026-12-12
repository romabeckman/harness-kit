import { describe, expect, it, vi } from 'vitest'
import { Phase } from '../../types'
import { TransitionHandler } from '../TransitionHandler'
import type { Reviewontext } from '../AbstractPhaseHandler'
import type { Feature } from '../../../file-state/types'

describe('TransitionHandler sandbox delivery boundary', () => {
  it('waits for feature delivery before scheduling the next feature', async () => {
    const completed = { id: 'F001', status: 'COMPLETED', reworks: 0, scoreTL: 1, scoreAdv: 1 } as Feature
    const next = { id: 'F002', status: 'NOT_STARTED', reworks: 0 } as Feature
    const config = {
      completionCriteria: { maxReworks: 2 }, scoreThresholdTL: 0.7, scoreThresholdAdv: 0.7,
      reviewPolicyBlockedFeatures: [], cycleCounter: { completedCycles: 0 }, activeFeatureId: 'F001',
    }
    const order: string[] = []
    const fsm = {
      loadBacklog: vi.fn(() => [completed, next]),
      loadBootstrapConfig: vi.fn(() => config),
      saveBootstrapConfig: vi.fn(() => undefined),
      appendDecision: vi.fn(() => undefined),
      blockDependents: vi.fn(() => []),
    }
    const context = {
      config: { skipValidation: false },
      fsm,
      workingDir: 'fixture',
      invokeAgent: vi.fn(),
      getActiveFeature: vi.fn(() => completed),
      checkSpecFilesPresent: vi.fn(() => false),
      extractTasksFromTacticalDesign: vi.fn(() => []),
      onFeatureTransition: vi.fn(async () => {
        await new Promise(resolve => setTimeout(resolve, 0))
        order.push('delivered')
      }),
      setDeveloperSession: vi.fn(),
    } as unknown as Reviewontext

    const phase = await new TransitionHandler().handle(Phase.TRANSITION, context)

    expect(phase).toBe(Phase.PLANNING)
    expect(order).toEqual(['delivered'])
    expect(fsm.saveBootstrapConfig).toHaveBeenCalled()
  })
})
