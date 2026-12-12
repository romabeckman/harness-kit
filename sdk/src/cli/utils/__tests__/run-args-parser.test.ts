import { describe, it, expect } from 'vitest'
import { parseRunArgs } from '../run-args-parser'
import { hasCompletedAllFeatures, resolveMode } from '../../services/run-service'
import { RunMode, Complexity } from '../../../orchestrator/types'

// ─── parseRunArgs ────────────────────────────────────────────────────────────

describe('parseRunArgs', () => {
  it('enables Dreaming only with --dreaming', () => {
    expect(parseRunArgs([]).enableDreaming).toBeUndefined()
    expect(parseRunArgs(['--dreaming']).enableDreaming).toBe(true)
    expect(parseRunArgs(['--auto-evaluate-dreaming']).enableDreaming).toBeUndefined()
  })

  describe('--run', () => {
    it('selects a QA run for development correction', () => {
      expect(parseRunArgs(['--run', 'orders-20260911']).runId).toBe('orders-20260911')
      expect(parseRunArgs(['--run=checkout-20260912']).runId).toBe('checkout-20260912')
    })

    it('leaves the QA run undefined when omitted', () => {
      expect(parseRunArgs([]).runId).toBeUndefined()
    })
  })

  describe('--mode / -M', () => {
    it('returns undefined mode when flag is absent', () => {
      const result = parseRunArgs([])
      expect(result.mode).toBeUndefined()
    })

    it('parses --effort and -e flags', () => {
      expect(parseRunArgs(['--effort', 'high']).effort).toBe('high')
      expect(parseRunArgs(['-e', 'medium']).effort).toBe('medium')
      expect(parseRunArgs(['--effort=low']).effort).toBe('low')
    })

    it.each([
      ['--mode quick', 'quick', RunMode.QUICK],
      ['--mode fast', 'fast', RunMode.FAST],
      ['--mode thinking', 'thinking', RunMode.THINKING],
      ['--mode deep_thinking', 'deep_thinking', RunMode.DEEP_THINKING],
    ])('parses %s', (_, rawValue, expected) => {
      const result = parseRunArgs(['--mode', rawValue])
      expect(result.mode).toBe(expected)
    })

    it('parses -M alias', () => {
      const result = parseRunArgs(['-M', 'fast'])
      expect(result.mode).toBe(RunMode.FAST)
    })

    it('supports --mode=quick inline syntax', () => {
      const result = parseRunArgs(['--mode=quick'])
      expect(result.mode).toBe(RunMode.QUICK)
    })

    it('is case-insensitive', () => {
      const result = parseRunArgs(['--mode', 'QUICK'])
      expect(result.mode).toBe(RunMode.QUICK)
    })

    it('ignores unknown mode values', () => {
      const result = parseRunArgs(['--mode', 'turbo'])
      expect(result.mode).toBeUndefined()
    })
  })

  describe('--refine', () => {
    it('returns refine undefined when --refine flag is absent', () => {
      const result = parseRunArgs([])
      expect(result.refine).toBeUndefined()
    })

    it('sets refine to true when --refine flag is present', () => {
      const result = parseRunArgs(['--refine'])
      expect(result.refine).toBe(true)
    })
  })

  describe('--sandbox', () => {
    it('parses a delivery mode and selected pending run', () => {
      expect(parseRunArgs(['--sandbox', '--sandbox-delivery=patch', '--sandbox-run', 'run-1'])).toMatchObject({
        sandbox: true, sandboxDelivery: 'patch', sandboxRunId: 'run-1',
      })
      expect(() => parseRunArgs(['--sandbox', '--sandbox-delivery'])).toThrow(/delivery/i)
    })

    it('parses an explicit image, local Git ref, credential key, and phase destination', () => {
      const result = parseRunArgs([
        '--sandbox',
        '--sandbox-image', 'local/claude:latest',
        '--sandbox-ref=main',
        '--sandbox-runtime', 'node@22',
        '--sandbox-package-manager=npm',
        '--sandbox-auth-env', 'ANTHROPIC_API_KEY',
        '--sandbox-allow', 'development=https://api.anthropic.com:443',
      ])
      expect(result.sandbox).toBe(true)
      expect(result.sandboxImage).toBe('local/claude:latest')
      expect(result.sandboxRef).toBe('main')
      expect(result.sandboxRuntime).toBe('node@22')
      expect(result.sandboxPackageManager).toBe('npm')
      expect(result.sandboxAuthEnv).toEqual(['ANTHROPIC_API_KEY'])
      expect(result.sandboxAllow).toEqual(['development=https://api.anthropic.com:443'])
    })
  })

  describe('--complexity / -c', () => {
    it('returns undefined complexity when flag is absent', () => {
      const result = parseRunArgs([])
      expect(result.complexity).toBeUndefined()
    })

    it.each([
      ['--complexity LOW', 'LOW', Complexity.LOW],
      ['--complexity low', 'low', Complexity.LOW],
      ['--complexity HIGH', 'HIGH', Complexity.HIGH],
      ['--complexity high', 'high', Complexity.HIGH],
      ['--complexity AUTO', 'AUTO', Complexity.AUTO],
      ['--complexity auto', 'auto', Complexity.AUTO],
    ])('parses %s', (_, rawValue, expected) => {
      const result = parseRunArgs(['--complexity', rawValue])
      expect(result.complexity).toBe(expected)
    })

    it('parses -c alias', () => {
      const result = parseRunArgs(['-c', 'HIGH'])
      expect(result.complexity).toBe(Complexity.HIGH)
    })

    it('supports --complexity=LOW inline syntax', () => {
      const result = parseRunArgs(['--complexity=LOW'])
      expect(result.complexity).toBe(Complexity.LOW)
    })

    it('ignores unknown complexity values', () => {
      const result = parseRunArgs(['--complexity', 'EXTREME'])
      expect(result.complexity).toBeUndefined()
    })
  })

  describe('skip flags coexist with mode', () => {
    it('parses --mode quick alongside --skip-deploy', () => {
      const result = parseRunArgs(['--mode', 'quick', '--skip-deploy'])
      expect(result.mode).toBe(RunMode.QUICK)
      expect(result.skipDeploy).toBe(true)
    })

    it('parses --mode fast with --skip-validation', () => {
      const result = parseRunArgs(['--mode', 'fast', '--skip-validation'])
      expect(result.mode).toBe(RunMode.FAST)
      expect(result.skipValidation).toBe(true)
    })
  })
})

// ─── resolveMode ─────────────────────────────────────────────────────────────

describe('resolveMode', () => {
  it('keeps AUTO complexity for undefined mode fallback', () => {
    const r = resolveMode(undefined)
    expect(r.complexity).toBe(Complexity.AUTO)
    expect(r.skipValidation).toBe(false)
    expect(r.skipMemory).toBe(false)
    expect(r.enableRefinement).toBe(true)
  })

  it('thinking mode → LOW, no skips + REFINEMENT', () => {
    const r = resolveMode(RunMode.THINKING)
    expect(r.complexity).toBe(Complexity.LOW)
    expect(r.skipValidation).toBe(false)
    expect(r.skipMemory).toBe(false)
    expect(r.enableRefinement).toBe(true)
  })

  it('quick mode → LOW + skipValidation while keeping Memory', () => {
    const r = resolveMode(RunMode.QUICK)
    expect(r.complexity).toBe(Complexity.LOW)
    expect(r.skipValidation).toBe(true)
    expect(r.skipMemory).toBe(false)
  })

  it('fast mode → LOW, no skips', () => {
    const r = resolveMode(RunMode.FAST)
    expect(r.complexity).toBe(Complexity.LOW)
    expect(r.skipValidation).toBe(false)
    expect(r.skipMemory).toBe(false)
  })

  it('deep thinking mode → HIGH, no skips', () => {
    const r = resolveMode(RunMode.DEEP_THINKING)
    expect(r.complexity).toBe(Complexity.HIGH)
    expect(r.skipValidation).toBe(false)
    expect(r.skipMemory).toBe(false)
  })
})

describe('hasCompletedAllFeatures', () => {
  it('returns false when orchestration halts with unfinished features', () => {
    expect(hasCompletedAllFeatures([
      { status: 'NOT_STARTED' },
      { status: 'COMPLETED' },
    ])).toBe(false)
  })

  it('returns true only when every feature completed', () => {
    expect(hasCompletedAllFeatures([
      { status: 'COMPLETED' },
      { status: 'COMPLETED' },
    ])).toBe(true)
  })
})
