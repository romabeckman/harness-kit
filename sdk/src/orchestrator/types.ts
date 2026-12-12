import type { IAgentRunner } from '../agent-runner/IAgentRunner'
import type { Feature, Task, BootstrapConfig } from '../file-state/types'
import type { HarnessSettings } from '../settings/HarnessSettings'
import type { IPhaseHandler } from './phases/AbstractPhaseHandler'
import type { IFeatureDeliveryPort } from '../sandbox/delivery/ports'

export interface OrchestratorConfig {
  scope: string
  score?: number
  reworks?: number
  projectPaths: string[]
  agentRunner?: IAgentRunner  // defaults to ClaudeCLIRunner
  productDir?: string
  settings?: HarnessSettings
  timeoutMs?: number
  initialRules?: string
  complexity: Complexity
  chain?: IPhaseHandler
  cliCommand?: CliCommand
  /** When true, Phase C (review) is skipped entirely and execution jumps to Phase D. */
  skipValidation?: boolean
  /** When true, Phase E (memory) is skipped entirely and execution jumps to Phase F. */
  skipMemory?: boolean
  enableDreaming?: boolean
  /** When true, Phase DEPLOY (git stage/commit/push) is skipped and pipeline halts after Phase F. */
  skipDeploy?: boolean
  /** When true, interactive PBB REFINEMENT runs before BOOTSTRAP. */
  enableRefinement?: boolean
  /** Delivers validated sandbox feature deltas at the transition boundary. */
  featureDelivery?: IFeatureDeliveryPort
}

export enum Complexity {
  AUTO = 'AUTO',
  LOW = 'LOW',
  HIGH = 'HIGH'
}

/**
 * Execution mode for `hrns run --mode <mode>`.
 *
 * quick         — Bootstrap → Planning → Development → Memory → Deploy  (skips Review)
 * fast          — All phases, complexity forced to LOW
 * thinking      — All phases, complexity LOW, pre-bootstrap PBB REFINEMENT
 * deep_thinking — All phases, complexity forced to HIGH, pre-bootstrap PBB REFINEMENT
 * omitted/invalid — All phases, complexity AUTO, pre-bootstrap PBB REFINEMENT
 */
export enum RunMode {
  QUICK = 'quick',
  FAST = 'fast',
  THINKING = 'thinking',
  DEEP_THINKING = 'deep_thinking',
}

export enum CliCommand {
  INIT = 'init',
  RUN = 'run',
}

export enum Phase {
  BOOTSTRAP = 'BOOTSTRAP',
  REFINEMENT = 'REFINEMENT',
  PLANNING = 'PLANNING',
  DEVELOPMENT = 'DEVELOPMENT',
  REVIEW = 'REVIEW',
  MEMORY = 'MEMORY',
  TRANSITION = 'TRANSITION',
  DEPLOY = 'DEPLOY',
  CASCADE_BLOCKED = 'CASCADE_BLOCKED',
  HALTED = 'HALTED',
}

export interface OrchestratorState {
  currentPhase: Phase
  activeFeatureId: string | null
  completedCycles: number
}

export type PhaseTransition = {
  from: Phase
  condition: string
  to: Phase
}

export interface OnDiskState {
  productFilesExist: boolean
  features: Feature[]
  tasks: Task[]
  config: BootstrapConfig | null
  activeFeature: Feature | null
  specFilesPresent: boolean
  tddOutputPresent: boolean
  allTasksCompleted: boolean
}
