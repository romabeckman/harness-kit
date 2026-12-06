import { printTokenReport } from './TokenReportRenderer'
import { randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { TokenUsage } from '../agent-runner/types'

export interface ExecutionMetrics {
  durationMs: number
  status: 'success' | 'error' | string
}

export interface DetailedTokenUsage {
  inputTokens: number
  outputTokens: number
  reasoningTokens?: number
  cacheCreationTokens: number
  cacheReadTokens: number
  calculatedCostUsd: number
}

export interface TelemetryAuditEvent {
  auditId: string
  jobId?: string
  sessionId?: string
  projectId: string
  tenantId?: string
  userId?: string
  timestamp: string
  agent: string
  model: string
  skill: string
  effort?: string
  featureId?: string
  phase?: string
  runner?: string
  executionMetrics: ExecutionMetrics
  tokenUsage: DetailedTokenUsage
}

export interface TokenEntry extends TokenUsage {
  ts: string
  skill: string
  agent: string
  model: string
  effort: string
  featureId?: string
  phase?: string
  runner?: string
  durationMs?: number
  status?: string
  auditId?: string
  jobId?: string
  sessionId?: string
  projectId?: string
  tenantId?: string
  userId?: string
  executionMetrics?: ExecutionMetrics
  tokenUsage?: DetailedTokenUsage
}

export interface TokenReport {
  entries: TokenEntry[]
  events: TelemetryAuditEvent[]
  totals: TokenUsage
  bySkill: Record<string, TokenUsage>
}

export function normalizeTelemetryEvent(raw: any): TelemetryAuditEvent {
  const effort = raw?.effort ?? raw?.tokenUsage?.effort
  const featureId = raw?.featureId ?? raw?.tokenUsage?.featureId
  const phase = raw?.phase ?? raw?.tokenUsage?.phase
  const runner = raw?.runner ?? raw?.tokenUsage?.runner
  const sessionId = raw?.sessionId

  if (raw && typeof raw === 'object' && raw.tokenUsage && typeof raw.tokenUsage === 'object') {
    const tu = raw.tokenUsage
    const em = raw.executionMetrics ?? {}
    return {
      auditId: raw.auditId ?? `aud_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      jobId: raw.jobId,
      ...(sessionId ? { sessionId } : {}),
      projectId: raw.projectId ?? raw.project ?? 'default',
      tenantId: raw.tenantId ?? 'default',
      userId: raw.userId ?? 'system',
      timestamp: raw.timestamp ?? raw.ts ?? new Date().toISOString(),
      agent: raw.agent ?? 'unknown',
      model: raw.model ?? 'unknown',
      skill: raw.skill ?? 'unknown',
      ...(effort ? { effort } : {}),
      ...(featureId ? { featureId } : {}),
      ...(phase ? { phase } : {}),
      ...(runner ? { runner } : {}),
      executionMetrics: {
        durationMs: typeof em.durationMs === 'number' ? em.durationMs : (typeof raw.durationMs === 'number' ? raw.durationMs : 0),
        status: em.status ?? raw.status ?? 'success',
      },
      tokenUsage: {
        inputTokens: typeof tu.inputTokens === 'number' ? tu.inputTokens : 0,
        outputTokens: typeof tu.outputTokens === 'number' ? tu.outputTokens : 0,
        ...(typeof tu.reasoningTokens === 'number' ? { reasoningTokens: tu.reasoningTokens } : {}),
        cacheCreationTokens: typeof tu.cacheCreationTokens === 'number' ? tu.cacheCreationTokens : 0,
        cacheReadTokens: typeof tu.cacheReadTokens === 'number' ? tu.cacheReadTokens : 0,
        calculatedCostUsd: typeof tu.calculatedCostUsd === 'number' ? tu.calculatedCostUsd : (typeof tu.costUsd === 'number' ? tu.costUsd : 0),
      },
    }
  }

  // Legacy flat format normalization
  const inputTokens = typeof raw.inputTokens === 'number' ? raw.inputTokens : 0
  const outputTokens = typeof raw.outputTokens === 'number' ? raw.outputTokens : 0
  const cacheCreationTokens = typeof raw.cacheCreationTokens === 'number' ? raw.cacheCreationTokens : 0
  const cacheReadTokens = typeof raw.cacheReadTokens === 'number' ? raw.cacheReadTokens : 0
  const calculatedCostUsd = typeof raw.costUsd === 'number' ? raw.costUsd : (typeof raw.calculatedCostUsd === 'number' ? raw.calculatedCostUsd : 0)

  return {
    auditId: raw.auditId ?? `aud_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    jobId: raw.jobId,
    ...(sessionId ? { sessionId } : {}),
    projectId: raw.projectId ?? raw.project ?? 'default',
    tenantId: raw.tenantId ?? 'default',
    userId: raw.userId ?? 'system',
    timestamp: raw.timestamp ?? raw.ts ?? new Date().toISOString(),
    agent: raw.agent ?? 'unknown',
    model: raw.model ?? 'unknown',
    skill: raw.skill ?? 'unknown',
    ...(effort ? { effort } : {}),
    ...(featureId ? { featureId } : {}),
    ...(phase ? { phase } : {}),
    ...(runner ? { runner } : {}),
    executionMetrics: {
      durationMs: typeof raw.durationMs === 'number' ? raw.durationMs : (raw.executionMetrics?.durationMs ?? 0),
      status: raw.status ?? raw.executionMetrics?.status ?? 'success',
    },
    tokenUsage: {
      inputTokens,
      outputTokens,
      ...(typeof raw.reasoningTokens === 'number' ? { reasoningTokens: raw.reasoningTokens } : {}),
      cacheCreationTokens,
      cacheReadTokens,
      calculatedCostUsd,
    },
  }
}

export class TokenLedger {
  readonly #ledgerPath: string

  constructor(ledgerPath: string) {
    this.#ledgerPath = ledgerPath
  }

  record(skill: string, agent: string, usage: TokenUsage & Record<string, any>): void {
    const inputTokens = usage.inputTokens ?? 0
    const outputTokens = usage.outputTokens ?? 0
    const cacheCreationTokens = usage.cacheCreationTokens ?? 0
    const cacheReadTokens = usage.cacheReadTokens ?? 0
    const calculatedCostUsd = usage.costUsd ?? usage.calculatedCostUsd ?? 0
    const timestamp = usage.timestamp ?? usage.ts ?? new Date().toISOString()

    const event: TelemetryAuditEvent & { ts: string } = {
      auditId: usage.auditId ?? `aud_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      jobId: usage.jobId,
      sessionId: usage.sessionId,
      projectId: usage.projectId ?? usage.project ?? 'default',
      tenantId: usage.tenantId ?? 'default',
      userId: usage.userId ?? 'system',
      timestamp,
      ts: timestamp,
      agent,
      model: usage.model ?? 'unknown',
      skill,
      effort: usage.effort ?? 'default',
      executionMetrics: {
        durationMs: usage.durationMs ?? 0,
        status: usage.status ?? 'success',
      },
      tokenUsage: {
        inputTokens,
        outputTokens,
        ...(usage.reasoningTokens === undefined ? {} : { reasoningTokens: usage.reasoningTokens }),
        cacheCreationTokens,
        cacheReadTokens,
        calculatedCostUsd,
      },
    }
    if (usage.featureId) event.featureId = usage.featureId
    if (usage.phase) event.phase = usage.phase
    if (usage.runner) event.runner = usage.runner

    this.writeEvent(event)
  }

  recordAudit(event: Partial<TelemetryAuditEvent> & Record<string, any>): void {
    const inputTokens = event.tokenUsage?.inputTokens ?? event.inputTokens ?? 0
    const outputTokens = event.tokenUsage?.outputTokens ?? event.outputTokens ?? 0
    const reasoningTokens = event.tokenUsage?.reasoningTokens ?? event.reasoningTokens
    const cacheCreationTokens = event.tokenUsage?.cacheCreationTokens ?? event.cacheCreationTokens ?? 0
    const cacheReadTokens = event.tokenUsage?.cacheReadTokens ?? event.cacheReadTokens ?? 0
    const calculatedCostUsd = event.tokenUsage?.calculatedCostUsd ?? event.costUsd ?? 0
    const timestamp = event.timestamp ?? event.ts ?? new Date().toISOString()

    const fullEvent: TelemetryAuditEvent & { ts: string } = {
      auditId: event.auditId ?? `aud_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      jobId: event.jobId,
      sessionId: event.sessionId,
      projectId: event.projectId ?? 'default',
      tenantId: event.tenantId ?? 'default',
      userId: event.userId ?? 'system',
      timestamp,
      ts: timestamp,
      agent: event.agent ?? 'unknown',
      model: event.model ?? 'unknown',
      skill: event.skill ?? 'unknown',
      effort: event.effort ?? 'default',
      executionMetrics: {
        durationMs: event.executionMetrics?.durationMs ?? 0,
        status: event.executionMetrics?.status ?? 'success',
      },
      tokenUsage: {
        inputTokens,
        outputTokens,
        ...(reasoningTokens === undefined ? {} : { reasoningTokens }),
        cacheCreationTokens,
        cacheReadTokens,
        calculatedCostUsd,
      },
    }
    if (event.featureId) fullEvent.featureId = event.featureId
    if (event.phase) fullEvent.phase = event.phase
    if (event.runner) fullEvent.runner = event.runner

    this.writeEvent(fullEvent)
  }

  private writeEvent(event: TelemetryAuditEvent): void {
    mkdirSync(dirname(this.#ledgerPath), { recursive: true })
    if (!event.sessionId || !existsSync(this.#ledgerPath)) {
      appendFileSync(this.#ledgerPath, JSON.stringify(event) + '\n', 'utf8')
      return
    }

    const content = readFileSync(this.#ledgerPath, 'utf8')
    const lines = content.split('\n')
    if (lines.at(-1) === '') lines.pop()
    let replaced = false
    const updated = lines.flatMap(line => {
      let previous: Partial<TelemetryAuditEvent> | null
      try { previous = JSON.parse(line) } catch { return [line] }
      if (!previous || previous.sessionId !== event.sessionId ||
          previous.runner !== event.runner ||
          (previous.projectId ?? 'default') !== event.projectId ||
          (previous.tenantId ?? 'default') !== event.tenantId) return [line]

      if (replaced) return []
      replaced = true
      return [JSON.stringify({ ...event, auditId: previous.auditId ?? event.auditId })]
    })

    if (!replaced) {
      const separator = content && !content.endsWith('\n') ? '\n' : ''
      appendFileSync(this.#ledgerPath, separator + JSON.stringify(event) + '\n', 'utf8')
      return
    }

    const temporaryPath = `${this.#ledgerPath}.${randomUUID()}.tmp`
    try {
      writeFileSync(temporaryPath, updated.join('\n') + '\n', 'utf8')
      renameSync(temporaryPath, this.#ledgerPath)
    } finally {
      rmSync(temporaryPath, { force: true })
    }
  }

  report(): TokenReport {
    const rawEntries: any[] = []
    if (existsSync(this.#ledgerPath)) {
      for (const line of readFileSync(this.#ledgerPath, 'utf8').split('\n')) {
        if (!line.trim()) continue
        try { rawEntries.push(JSON.parse(line)) } catch { /* skip malformed */ }
      }
    }

    const events: TelemetryAuditEvent[] = rawEntries.map(normalizeTelemetryEvent)
    const entries: TokenEntry[] = events.map((ev) => ({
      ts: ev.timestamp,
      skill: ev.skill,
      agent: ev.agent,
      model: ev.model,
      effort: ev.effort ?? 'default',
      featureId: ev.featureId,
      phase: ev.phase,
      runner: ev.runner,
      durationMs: ev.executionMetrics?.durationMs,
      status: ev.executionMetrics?.status,
      auditId: ev.auditId,
      jobId: ev.jobId,
      ...(ev.sessionId ? { sessionId: ev.sessionId } : {}),
      projectId: ev.projectId,
      tenantId: ev.tenantId,
      userId: ev.userId,
      inputTokens: ev.tokenUsage.inputTokens,
      outputTokens: ev.tokenUsage.outputTokens,
      ...(ev.tokenUsage.reasoningTokens === undefined ? {} : { reasoningTokens: ev.tokenUsage.reasoningTokens }),
      cacheCreationTokens: ev.tokenUsage.cacheCreationTokens,
      cacheReadTokens: ev.tokenUsage.cacheReadTokens,
      costUsd: ev.tokenUsage.calculatedCostUsd,
      executionMetrics: ev.executionMetrics,
      tokenUsage: ev.tokenUsage,
    }))

    const zero = (): TokenUsage => ({
      inputTokens: 0, outputTokens: 0,
      cacheCreationTokens: 0, cacheReadTokens: 0, costUsd: 0,
    })

    const totals = zero()
    const bySkill: Record<string, TokenUsage> = {}

    for (const e of entries) {
      totals.inputTokens += e.inputTokens
      totals.outputTokens += e.outputTokens
      totals.cacheCreationTokens += e.cacheCreationTokens
      totals.cacheReadTokens += e.cacheReadTokens
      totals.costUsd += e.costUsd

      if (!bySkill[e.skill]) bySkill[e.skill] = zero()
      bySkill[e.skill].inputTokens += e.inputTokens
      bySkill[e.skill].outputTokens += e.outputTokens
      bySkill[e.skill].cacheCreationTokens += e.cacheCreationTokens
      if (e.reasoningTokens !== undefined) {
        totals.reasoningTokens = (totals.reasoningTokens ?? 0) + e.reasoningTokens
        bySkill[e.skill].reasoningTokens = (bySkill[e.skill].reasoningTokens ?? 0) + e.reasoningTokens
      }
      bySkill[e.skill].cacheReadTokens += e.cacheReadTokens
      bySkill[e.skill].costUsd += e.costUsd
    }

    return { entries, events, totals, bySkill }
  }

  printReport(): void {
    printTokenReport(this.report())
  }
}
