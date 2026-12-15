export type FeatureStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'BLOCKED'
  | 'FAILED'

export type TaskStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'BLOCKED'
  | 'FAILED'

export type CurrentPhase = 'IMPLEMENTATION' | 'VALIDATION' | '-'

export type FeatureLayer = 'backend' | 'frontend' | 'qa' | 'devops'

export interface Feature {
  objectives?: string
  id: string
  title: string
  domain: string
  layer?: FeatureLayer | null
  priority: number
  priorityLabel?: string
  dependencies: string[]
  reworks: number
  scoreTL: number | null
  scoreAdv: number | null
  status: FeatureStatus
}

export interface Task {
  featureId: string
  taskId: string
  project: string
  description: string
  domain: string
  currentPhase: CurrentPhase
  status: TaskStatus
}

export interface DecisionEntry {
  featureId: string | null
  decision: string
  scores?: { tl: number; adv: number }
  rationale?: string
}

export interface BootstrapConfig {
  pbbPath?: string
  scopeReview?: { appliedReworks: number; limit: number; incompleteAtLimit?: number }
  projectPaths?: string[]
  scoreThresholdTL: number
  scoreThresholdAdv: number
  completionCriteria: {
    maxReworks: number
  }
  cycleCounter: {
    completedCycles: number
  }
  currentPhase?: string
  activeFeatureId?: string | null
  reviewPolicyBlockedFeatures?: string[]
  steeringRules?: SteeringRulesConfig
}

export interface SteeringRulesConfig {
  user?: string[]
  bootstrap?: string[]
  planning?: string[]
  implementation?: string[]
  review?: string[]
  state_check?: string[]
  memory?: string[]
}

export function createDefaultSteeringRules(initialRules?: string): SteeringRulesConfig {
  return {
    user: [
      ...(initialRules ? [initialRules] : []),
      'CRITICAL: Do not narrate progress or emit interim status updates. Use tools and internal reasoning normally. After completing all required work, return only the final output explicitly required by the current prompt. If no final output is required, return exactly {}.',
    ],
    bootstrap: [],
    planning: [],
    implementation: [],
    review: [],
    state_check: [],
    memory: []
  }
}
export interface RefinementEvidence {
  id: number
  question: string
  answer: string
  recommendation?: string
  context?: string
  category?: 'business' | 'setup'
  humanStatement?: string
  answeredBy: 'human' | 'unresolved'
  status: 'Human validated' | 'Deferred' | 'Unknown'
}
