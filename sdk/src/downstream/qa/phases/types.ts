import type { AgentSession } from '../../../infrastructure/agent-runner/types'
import type { IAgentRunner } from '../../../infrastructure/agent-runner/IAgentRunner'
import type { QaAgenticRequest, QaFinalReport, QaPlan, QaRun } from '../types'
import type { QaAuthProfileDescription } from '../auth/types'
import type { QaRunStore } from '../services/QaRunStore'
import type { QaService } from '../services/QaService'
import type { HarnessSettings } from '../../../infrastructure/settings/HarnessSettings'
import type { PhaseSettings } from '../../../infrastructure/settings/SettingsSchema'
import { DEFAULT_SETTINGS } from '../../../infrastructure/settings/DefaultSettings'
import { resolveTimeout } from '../../../infrastructure/agent-runner/timeout'
import type { QaProgressListener } from '../progress'
import type { QaExecutionHint } from '../services/QaExecutionMemory'

export enum QaPhase {
  PLANNING = 'PLANNING',
  VALIDATION = 'VALIDATION',
  EXECUTION = 'EXECUTION',
  ANALYSIS = 'ANALYSIS',
  REPORTING = 'REPORTING',
  COMPLETED = 'COMPLETED',
}

export interface QaPhaseContext {
  workspace: string
  request: QaAgenticRequest
  /** Safe authentication metadata for planning; never contains resolved secrets. */
  authentication?: QaAuthProfileDescription
  runner: IAgentRunner
  store: QaRunStore
  service: QaService
  settings?: HarnessSettings
  model?: string
  effort?: string
  onProgress?: QaProgressListener
  session?: AgentSession
  plan?: QaPlan
  persistPlan?: boolean
  run?: QaRun
  report?: QaFinalReport
  reportEnabled?: boolean
  analysisEnabled?: boolean
  executionMemory?: QaExecutionHint[]
}

export interface QaPhaseHandler {
  readonly phase: QaPhase
  execute(context: QaPhaseContext, signal?: AbortSignal): Promise<QaPhase>
}

export function resolveQaPhaseSettings(context: QaPhaseContext, phaseKey: string): PhaseSettings {
  const runnerType = context.runner.type ?? ''
  const settingsKey = context.settings?.hasSettings(runnerType) ? runnerType : runnerType.split('-')[0]
  const configured = settingsKey ? context.settings?.resolve(settingsKey, phaseKey) ?? {} : {}
  const defaultKey = DEFAULT_SETTINGS[runnerType] ? runnerType : runnerType.split('-')[0]
  const defaults = DEFAULT_SETTINGS[defaultKey]?.phases?.[phaseKey] ?? {}
  return {
    model: context.model ?? configured.model,
    effort: context.effort ?? configured.effort ?? defaults.effort,
    timeoutMs: resolveTimeout(settingsKey ? context.settings?.getTimeoutMs(settingsKey, phaseKey) : undefined, undefined),
  }
}

export function nextQaReportPhase(context: QaPhaseContext): QaPhase {
  return context.reportEnabled === false ? QaPhase.COMPLETED : QaPhase.REPORTING
}
