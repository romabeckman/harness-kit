import { describe, expect, it } from 'vitest'
import { HarnessSettings } from '../../../infrastructure/settings/HarnessSettings'
import { resolveQaPhaseSettings, type QaPhaseContext } from '../phases/types'

describe('QA timeout settings', () => {
  it.each([
    [{ timeoutMs: 9000, phases: { qa_planning: {} } }, 9000],
    [{ timeoutMs: 9000, phases: { qa_planning: { timeoutMs: 2000 } } }, 2000],
    [{ timeoutMs: -1, phases: { qa_planning: {} } }, undefined],
  ])('resolves the phase or runner setting for QA', (runnerSettings, expected) => {
    const settings = new (HarnessSettings as any)({ codex: runnerSettings }) as HarnessSettings
    const context = { runner: { type: 'codex-cli' }, settings } as QaPhaseContext
    expect(resolveQaPhaseSettings(context, 'qa_planning').timeoutMs).toBe(expected)
  })
})
