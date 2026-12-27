import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { TokenLedger } from '../TokenLedger'
import { formatTokens } from '../TokenReportRenderer'
import type { TokenUsage } from '../../../infrastructure/agent-runner/types'

function makeUsage(overrides: Partial<TokenUsage> = {}): TokenUsage {
  return {
    inputTokens: 100,
    outputTokens: 50,
    cacheCreationTokens: 10,
    cacheReadTokens: 20,
    costUsd: 0.001,
    model: 'claude-sonnet',
    ...overrides,
  }
}

describe('TokenLedger', () => {
  let tempDir: string
  let ledgerPath: string

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'ledger-test-'))
    ledgerPath = join(tempDir, 'ledger.jsonl')
  })

  describe('record', () => {
    it('creates ledger file and writes a JSONL entry', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('tdd-orchestrator', 'developer-backend', makeUsage())

      expect(existsSync(ledgerPath)).toBe(true)
      const lines = readFileSync(ledgerPath, 'utf8').trim().split('\n')
      expect(lines).toHaveLength(1)
      const entry = JSON.parse(lines[0])
      expect(entry.skill).toBe('tdd-orchestrator')
      expect(entry.agent).toBe('developer-backend')
      expect(entry.tokenUsage.inputTokens).toBe(100)
      expect(entry).not.toHaveProperty('inputTokens')
      expect(entry).not.toHaveProperty('outputTokens')
      expect(entry).not.toHaveProperty('cacheCreationTokens')
      expect(entry).not.toHaveProperty('cacheReadTokens')
      expect(entry).not.toHaveProperty('costUsd')
    })

    it('appends multiple entries on successive calls', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill-a', 'agent-1', makeUsage({ inputTokens: 10 }))
      ledger.record('skill-b', 'agent-2', makeUsage({ inputTokens: 20 }))

      const lines = readFileSync(ledgerPath, 'utf8').trim().split('\n').filter(Boolean)
      expect(lines).toHaveLength(2)
    })

    it('replaces cumulative usage for the same session across ledger instances', () => {
      const ledger = new TokenLedger(ledgerPath)
      const session = { runner: 'codex-cli', sessionId: 'thread-1' }
      ledger.record('planning', 'agent', { ...makeUsage(), ...session })
      ledger.record('planning', 'agent', { ...makeUsage({ inputTokens: 10 }), runner: session.runner })
      ledger.record('planning', 'agent', {
        ...makeUsage({ inputTokens: 20 }), ...session, sessionId: 'thread-2',
      })

      const reopened = new TokenLedger(ledgerPath)
      reopened.record('planning', 'agent', {
        ...makeUsage({ inputTokens: 135, outputTokens: 57, cacheReadTokens: 30 }), ...session,
      })

      const records = readFileSync(ledgerPath, 'utf8').trim().split('\n').map(line => JSON.parse(line))
      expect(records.map(record => [record.sessionId, record.tokenUsage.inputTokens])).toEqual([
        ['thread-1', 135], [undefined, 10], ['thread-2', 20],
      ])
      expect(records[0].tokenUsage).toMatchObject({ outputTokens: 57, cacheReadTokens: 30 })
      const report = reopened.report()
      expect(report.events[0]).toMatchObject({ sessionId: 'thread-1' })
      expect(report.entries[0]).toMatchObject({ sessionId: 'thread-1' })
      expect(report.totals.inputTokens).toBe(165)
    })

    it('writes model to the entry when usage.model is defined', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill', 'agent', makeUsage({ model: 'claude-opus-4-8' }))

      const entry = JSON.parse(readFileSync(ledgerPath, 'utf8').trim())
      expect(entry.model).toBe('claude-opus-4-8')
    })

    it('writes effort to the entry (defaults to "default" or undefined based on spread order)', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill', 'agent', makeUsage({ effort: 'high' }))

      const entry = JSON.parse(readFileSync(ledgerPath, 'utf8').trim())
      expect(entry.effort).toBe('high')
    })
  })

  describe('report', () => {
    it('returns empty entries and zero totals when ledger file does not exist', () => {
      const ledger = new TokenLedger(join(tempDir, 'nonexistent.jsonl'))
      const report = ledger.report()

      expect(report.entries).toHaveLength(0)
      expect(report.totals.inputTokens).toBe(0)
      expect(report.totals.outputTokens).toBe(0)
    })

    it('sums all tokens across multiple entries', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill-a', 'agent', makeUsage({ inputTokens: 100, outputTokens: 50, reasoningTokens: 7, cacheReadTokens: 10, cacheCreationTokens: 5, costUsd: 0.001 }))
      ledger.record('skill-b', 'agent', makeUsage({ inputTokens: 200, outputTokens: 75, cacheReadTokens: 20, cacheCreationTokens: 10, costUsd: 0.002 }))

      const { totals } = ledger.report()
      expect(totals.inputTokens).toBe(300)
      expect(totals.outputTokens).toBe(125)
      expect(totals.cacheReadTokens).toBe(30)
      expect(totals.reasoningTokens).toBe(7)
      expect(totals.cacheCreationTokens).toBe(15)
      expect(totals.costUsd).toBeCloseTo(0.003)
    })

    it('groups token usage by skill in bySkill', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill-a', 'agent', makeUsage({ inputTokens: 100, outputTokens: 50, cacheReadTokens: 0, cacheCreationTokens: 0, costUsd: 0.001 }))
      ledger.record('skill-a', 'agent', makeUsage({ inputTokens: 200, outputTokens: 25, cacheReadTokens: 0, cacheCreationTokens: 0, costUsd: 0.002 }))
      ledger.record('skill-b', 'agent', makeUsage({ inputTokens: 50, outputTokens: 10, cacheReadTokens: 0, cacheCreationTokens: 0, costUsd: 0.0005 }))

      const { bySkill } = ledger.report()
      expect(bySkill['skill-a'].inputTokens).toBe(300)
      expect(bySkill['skill-a'].outputTokens).toBe(75)
      expect(bySkill['skill-b'].inputTokens).toBe(50)
    })

    it('skips malformed JSON lines without throwing', () => {
      const { writeFileSync } = require('node:fs')
      writeFileSync(ledgerPath, 'not json\n{"ts":"2026","skill":"s","agent":"a","model":"x","effort":"default","inputTokens":1,"outputTokens":1,"cacheCreationTokens":0,"cacheReadTokens":0,"costUsd":0}\n', 'utf8')

      const ledger = new TokenLedger(ledgerPath)
      const report = ledger.report()
      expect(report.entries).toHaveLength(1)
      expect(report.totals.inputTokens).toBe(1)
    })
  })

  describe('modelRate classification (via report + printReport)', () => {
    it.each([
      ['gpt-4o', '$3.7000'],
      ['gpt-4.1', '$3.7000'],
      ['o3', '$3.7000'],
      ['gpt-5-mini', '$0.2000'],
      ['gpt-6.2-mini', '$0.2000'],
      ['gpt-6.2-nano', '$0.2000'],
      ['gpt-6-luna', '$0.2000'],
      ['gpt-5.9-luna', '$0.2000'],
      ['gpt-6-terra', '$0.9000'],
      ['gpt-6.2-terra', '$0.9000'],
      ['gpt-6-sol', '$2.1000'],
      ['gpt-6.2-sol', '$2.1000'],
      ['gpt-6-astra', '$3.7000'],
      ['gpt-6.2-astra', '$3.7000'],
      ['gpt-6-sol', '$2.1000'],
      ['gpt-6-luna', '$0.2000'],
      ['fable-5', '$3.7000'],
      ['fable-6', '$3.7000'],
      ['claude-sonnet-4-6', '$2.1000'],
      ['claude-opus-4-8', '$3.7000'],
      ['gemini-2.5-pro', '$2.1000'],
      ['gemini-3.1-pro', '$2.1000'],
      ['gemini-3.5-pro-preview', '$2.1000'],
      ['gemini-3.5-flash', '$0.9000'],
      ['gemini-3.8-flash', '$0.9000'],
      ['gemini-3.8-flash-lite', '$0.2000'],
    ])('estimates one million cached tokens for %s as %s saved', (model, saved) => {
      const ledger = new TokenLedger(ledgerPath)
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.record('skill', 'agent', makeUsage({ model, cacheReadTokens: 1_000_000 }))

      ledger.printReport()

      expect(consoleSpy.mock.calls.flat().join('\n')).toContain(`With cache, you saved approximately ${saved}`)
      consoleSpy.mockRestore()
    })

    it('weights estimated savings by each entry’s cached tokens', () => {
      const ledger = new TokenLedger(ledgerPath)
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.record('skill', 'agent', makeUsage({ model: 'claude-sonnet-4-6', cacheReadTokens: 1_000_000 }))
      ledger.record('skill', 'agent', makeUsage({ model: 'gpt-6-luna', cacheReadTokens: 100_000 }))

      ledger.printReport()

      expect(consoleSpy.mock.calls.flat().join('\n')).toContain('With cache, you saved approximately $2.1200')
      consoleSpy.mockRestore()
    })

    it('classifies opus/fable as extra-large model tier', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill', 'agent', makeUsage({ model: 'claude-opus-4-8', cacheReadTokens: 1000000 }))

      // printReport shouldn't throw and should show the entry
      expect(() => ledger.printReport()).not.toThrow()
    })

    it('classifies haiku/mini/nano/flash-lite as fast model tier', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill', 'agent', makeUsage({ model: 'claude-haiku-4-5', cacheReadTokens: 1000000 }))

      expect(() => ledger.printReport()).not.toThrow()
    })

    it('classifies flash (non-lite) as medium model tier', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill', 'agent', makeUsage({ model: 'gemini-3.5-flash', cacheReadTokens: 1000000 }))

      expect(() => ledger.printReport()).not.toThrow()
    })

    it('classifies sonnet as large model tier (default)', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill', 'agent', makeUsage({ model: 'claude-sonnet-4-6', cacheReadTokens: 1000000 }))

      expect(() => ledger.printReport()).not.toThrow()
    })

    it('prints all models when multiple tiers are present', () => {
      const ledger = new TokenLedger(ledgerPath)
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.record('skill', 'agent', makeUsage({ model: 'claude-opus-4-8', cacheReadTokens: 100 }))
      ledger.record('skill', 'agent', makeUsage({ model: 'claude-haiku-4-5', cacheReadTokens: 100 }))

      ledger.printReport()

      expect(consoleSpy.mock.calls.flat().join('\n')).toContain('Claude Opus, Claude Haiku')
      consoleSpy.mockRestore()
    })

    it('prints no cache savings when no entries exist', () => {
      const ledger = new TokenLedger(join(tempDir, 'empty.jsonl'))
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

      ledger.printReport()

      expect(consoleSpy.mock.calls.flat().join('\n')).not.toContain('With cache, you saved')
      consoleSpy.mockRestore()
    })

    it('does NOT show cache savings line when cacheReadTokens is 0', () => {
      const ledger = new TokenLedger(ledgerPath)
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.record('skill', 'agent', makeUsage({ cacheReadTokens: 0 }))
      ledger.printReport()

      const calls = consoleSpy.mock.calls.flat().join('\n')
      expect(calls).not.toContain('With cache, you saved')
      consoleSpy.mockRestore()
    })

    it('shows cache savings line when cacheReadTokens > 0', () => {
      const ledger = new TokenLedger(ledgerPath)
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.record('skill', 'agent', makeUsage({ cacheReadTokens: 500000, model: 'claude-sonnet-4-6' }))
      ledger.printReport()

      const calls = consoleSpy.mock.calls.flat().join('\n')
      expect(calls).toContain('With cache, you saved')
      consoleSpy.mockRestore()
    })
  })

  describe('terminal presentation', () => {
    it.each([[0, '0'], [1250, '1.250'], [999999, '999.999'], [1000000, '1,00M'], [1400000, '1,40M'], [12345678, '12,35M']])('formats %s tokens as %s', (value, expected) => {
      expect(formatTokens(value as number)).toBe(expected)
    })

    it.each([
      ['codex-cli', 1000, 0, 800, '80%'],
      ['claude-cli', 150, 50, 800, '80%'],
      ['claude-sdk', 150, 50, 800, '80%'],
      ['codex-cli', 1000, 0, 0, '0%'],
    ])('shows the cache input share for %s', (runner, inputTokens, cacheCreationTokens, cacheReadTokens, expected) => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('planning', 'agent', { ...makeUsage({ inputTokens, cacheCreationTokens, cacheReadTokens }), runner })
      const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.printReport()
      expect(spy.mock.calls.flat().join('\n')).toContain(`${expected} of input tokens were served from cache.`)
      spy.mockRestore()
    })

    it('weights mixed runners by total input rather than averaging percentages', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('planning', 'agent', { ...makeUsage({ inputTokens: 1000, cacheCreationTokens: 0, cacheReadTokens: 800 }), runner: 'codex-cli' })
      ledger.record('planning', 'agent', { ...makeUsage({ inputTokens: 9000, cacheCreationTokens: 0, cacheReadTokens: 0 }), runner: 'claude-cli' })
      const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.printReport()
      expect(spy.mock.calls.flat().join('\n')).toContain('8% of input tokens were served from cache.')
      spy.mockRestore()
    })

    it.each([
      ['codex-cli', 0, 0],
      ['codex-cli', 100, 200],
      ['unknown', 100, 80],
    ])('does not invent a percentage for invalid or unknown accounting: %s', (runner, inputTokens, cacheReadTokens) => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('planning', 'agent', { ...makeUsage({ inputTokens, cacheCreationTokens: 0, cacheReadTokens }), runner })
      const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.printReport()
      expect(spy.mock.calls.flat().join('\n')).not.toContain('of input tokens were served from cache.')
      spy.mockRestore()
    })

    it('formats millions without changing recorded counts or showing costs', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('planning', 'agent', makeUsage({ inputTokens: 1_400_000, outputTokens: 999_999, cacheReadTokens: 0, costUsd: 99 }))
      const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.printReport()
      const text = spy.mock.calls.flat().join('\n')
      expect(text).toContain('1,40M')
      expect(text).toContain('999.999')
      expect(text).not.toMatch(/cost|\$99/i)
      expect(ledger.report().totals.inputTokens).toBe(1_400_000)
      spy.mockRestore()
    })

    it.each([
      ['gemini-4-neon', 'Gemini Neon', '$2.8500'],
      ['google/gemini-4-hydrogen', 'Gemini Hydrogen', '$1.4250'],
      ['gemini-4-carbon', 'Gemini Carbon', '$1.9000'],
      ['gemini-4-argon', 'Gemini Argon', '$1.9000'],
    ])('recognizes %s and its average cache savings', (model, family, saved) => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('planning', 'agent', { ...makeUsage({ model, cacheReadTokens: 1_000_000 }), timestamp: '2026-11-28T12:00:00Z' })
      const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
      ledger.printReport()
      const text = spy.mock.calls.flat().join('\n')
      expect(text).toContain(family)
      expect(text).not.toContain(model)
      expect(text).toContain(`With cache, you saved approximately ${saved}`)
      spy.mockRestore()
    })
  })

  describe('Part B: Telemetry Audit DTO', () => {
    it('records and loads structured TelemetryAuditEvent with full audit traceability', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.recordAudit({
        auditId: 'aud_9876543210',
        jobId: 'e4e9d777-3db4-44d1-907e-bff18ee3342e',
        projectId: 'backend',
        tenantId: 'org_corp_acme',
        userId: 'usr_dev_456',
        timestamp: '2026-08-07T11:14:01.000Z',
        agent: 'claude-cli',
        model: 'claude-3-5-sonnet',
        skill: 'tdd-orchestrator',
        executionMetrics: { durationMs: 4200, status: 'success' },
        tokenUsage: {
          inputTokens: 1250,
          outputTokens: 450,
          cacheCreationTokens: 100,
          cacheReadTokens: 800,
          calculatedCostUsd: 0.00645,
        },
      })

      const persistedEvent = JSON.parse(readFileSync(ledgerPath, 'utf8').trim())
      expect(persistedEvent.tokenUsage.inputTokens).toBe(1250)
      expect(persistedEvent).not.toHaveProperty('inputTokens')
      expect(persistedEvent).not.toHaveProperty('outputTokens')
      expect(persistedEvent).not.toHaveProperty('cacheCreationTokens')
      expect(persistedEvent).not.toHaveProperty('cacheReadTokens')
      expect(persistedEvent).not.toHaveProperty('costUsd')

      const report = ledger.report()
      expect(report.events).toHaveLength(1)
      const event = report.events[0]
      expect(event.auditId).toBe('aud_9876543210')
      expect(event.jobId).toBe('e4e9d777-3db4-44d1-907e-bff18ee3342e')
      expect(event.projectId).toBe('backend')
      expect(event.executionMetrics.durationMs).toBe(4200)
      expect(event.tokenUsage.calculatedCostUsd).toBe(0.00645)
    })

    it('normalizes legacy flat JSONL entries to TelemetryAuditEvent format', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('skill-legacy', 'agent-legacy', makeUsage({ inputTokens: 500, costUsd: 0.003 }))

      const report = ledger.report()
      expect(report.events).toHaveLength(1)
      const event = report.events[0]
      expect(event.auditId).toBeDefined()
      expect(event.skill).toBe('skill-legacy')
      expect(event.agent).toBe('agent-legacy')
      expect(event.tokenUsage.inputTokens).toBe(500)
      expect(event.tokenUsage.calculatedCostUsd).toBe(0.003)
      expect(event.executionMetrics.status).toBe('success')
    })

    it('preserves effort, featureId, phase, and runner across serialization and report', () => {
      const ledger = new TokenLedger(ledgerPath)
      ledger.record('tdd-orchestrator', 'developer-backend', {
        inputTokens: 1000,
        outputTokens: 200,
        cacheCreationTokens: 50,
        cacheReadTokens: 100,
        costUsd: 0.005,
        model: 'gpt-5.6',
        effort: 'xhigh',
        featureId: 'F001',
        phase: 'DEVELOPMENT',
        runner: 'copilot-cli',
        durationMs: 3400,
        status: 'success',
      })

      const report = ledger.report()
      expect(report.entries).toHaveLength(1)
      const entry = report.entries[0]
      expect(entry.effort).toBe('xhigh')
      expect(entry.featureId).toBe('F001')
      expect(entry.phase).toBe('DEVELOPMENT')
      expect(entry.runner).toBe('copilot-cli')
      expect(entry.durationMs).toBe(3400)
      expect(entry.status).toBe('success')

      expect(report.events).toHaveLength(1)
      const event = report.events[0]
      expect(event.effort).toBe('xhigh')
      expect(event.featureId).toBe('F001')
      expect(event.phase).toBe('DEVELOPMENT')
      expect(event.runner).toBe('copilot-cli')
    })
  })
})
