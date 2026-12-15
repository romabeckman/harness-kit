import { Complexity, RunMode } from './types'

export interface ResolvedMode {
  complexity: Complexity
  skipValidation: boolean
  skipMemory: boolean
  enableRefinement: boolean
}

/** Maps a run mode to the orchestration complexity and phase flags it implies. */
export function resolveMode(mode?: RunMode): ResolvedMode {
  switch (mode) {
    case RunMode.QUICK:
      return { complexity: Complexity.LOW, skipValidation: true, skipMemory: false, enableRefinement: false }
    case RunMode.FAST:
      return { complexity: Complexity.LOW, skipValidation: false, skipMemory: false, enableRefinement: false }
    case RunMode.THINKING:
      return { complexity: Complexity.LOW, skipValidation: false, skipMemory: false, enableRefinement: true }
    case RunMode.DEEP_THINKING:
      return { complexity: Complexity.HIGH, skipValidation: false, skipMemory: false, enableRefinement: true }
    default:
      return { complexity: Complexity.AUTO, skipValidation: false, skipMemory: false, enableRefinement: true }
  }
}
