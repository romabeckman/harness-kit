import { describe, it, expect } from 'vitest'
import { DEFAULT_AGENT_RUNNER_CONFIG } from '../claude-sdk/AgentRunnerConfig'
import type { AgentRunnerConfig } from '../claude-sdk/AgentRunnerConfig'

describe('AgentRunnerConfig', () => {
  describe('DEFAULT_AGENT_RUNNER_CONFIG', () => {
    it('does not define a default model', () => {
      expect(DEFAULT_AGENT_RUNNER_CONFIG.model).toBeUndefined()
    })

    it('has timeoutMs set to DEFAULT_PHASE_TIMEOUT_MS (3600000)', () => {
      expect(DEFAULT_AGENT_RUNNER_CONFIG.timeoutMs).toBe(3_600_000)
    })

    it('is frozen — mutation throws in strict mode', () => {
      expect(() => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (DEFAULT_AGENT_RUNNER_CONFIG as any).model = 'mutated'
      }).toThrow()
    })

    it('satisfies the AgentRunnerConfig interface shape', () => {
      const config: AgentRunnerConfig = DEFAULT_AGENT_RUNNER_CONFIG
      expect(config.model).toBeUndefined()
      expect(typeof config.timeoutMs).toBe('number')
    })
  })
})
