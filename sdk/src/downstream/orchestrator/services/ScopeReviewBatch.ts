import { BacklogParser } from '../../../infrastructure/file-state/parsers/BacklogParser'
import { stripUtf8Bom } from '../../../shared/text'
import { isRecord } from '../../../shared/recordGuards'

const DOMAIN = /^[a-zA-Z0-9_-]+$/
const AGENTS = ['backend', 'frontend', 'qa', 'devops']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const MARKER = /^<!-- scope-review batch (\d+) (F\d+) -->\r?$/m

interface Proposal {
  gapIds: string[]
  title: string
  objectives: string
  domain: string
  agent: string
  priority: string
  dependencies: string[]
}

function record(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error('Expected a scope review JSON object')
  }
  return value as Record<string, unknown>
}

function cell(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || /[\r\n\u0000]/.test(value)) {
    throw new Error('Expected a non-empty, single-line proposal field')
  }
  return value.trim()
}

function readGapIds(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every(id => typeof id === 'string' && DOMAIN.test(id)) ||
      new Set(value).size !== value.length) {
    throw new Error('Invalid scope review gap IDs')
  }
  return value
}

export function validateScopeReviewMemory(memory: string | undefined, pendingGapIds: string[]): void {
  const entries = memory === undefined ? [] : stripUtf8Bom(memory).split(/\r?\n/).filter(line => line.startsWith('Pending-Gaps:'))
  if (memory === undefined && !pendingGapIds.length) return
  if (entries.length !== 1) throw new Error('Expected one Pending-Gaps line in scope review memory')
  const recorded = new Set(readGapIds(JSON.parse(entries[0].slice('Pending-Gaps:'.length))))
  if (recorded.size !== pendingGapIds.length || pendingGapIds.some(id => !recorded.has(id))) {
    throw new Error('Scope review memory disagrees with pending gap IDs')
  }
}

function proposal(value: unknown, unassigned: Set<string>): Proposal {
  const raw = record(value)
  const title = cell(raw.title)
  const objectives = cell(raw.objectives)
  const domain = cell(raw.domain)
  const agent = cell(raw.agent)
  const priority = cell(raw.priority)
  if (!DOMAIN.test(domain) || !AGENTS.includes(agent) || !PRIORITIES.includes(priority) ||
      Array.from(raw.objectives as string).length > 1000 || !Array.isArray(raw.dependencies) ||
      !raw.dependencies.every(dep => typeof dep === 'string' && DOMAIN.test(dep)) ||
      new Set(raw.dependencies).size !== raw.dependencies.length) {
    throw new Error('Invalid scope review feature for ' + domain)
  }
  const gapIds = readGapIds(raw.gapIds)
  if (!gapIds.length || gapIds.some(id => !unassigned.delete(id))) {
    throw new Error('Missing, unknown or already assigned scope review gap for ' + domain)
  }
  return { title, objectives, domain, agent, priority, dependencies: raw.dependencies, gapIds }
}

export function readScopeReviewResult(json: string, canPropose: boolean) {
  const { status, features, pendingGapIds: ids } = record(JSON.parse(stripUtf8Bom(json)))
  if ((status !== 'COMPLETE' && status !== 'INCOMPLETE') || !Array.isArray(features) ||
      (features.length > 0 && (status === 'COMPLETE' || !canPropose))) {
    throw new Error('Invalid scope review result')
  }
  const pendingGapIds = readGapIds(ids === undefined && status === 'COMPLETE' ? [] : ids)
  if ((status === 'COMPLETE') !== (pendingGapIds.length === 0)) {
    throw new Error('Scope review status disagrees with pending gap IDs')
  }
  const unassigned = new Set(pendingGapIds)
  return { status, pendingGapIds, features: features.map(feature => proposal(feature, unassigned)) }
}

export function lastScopeReviewBatch(markdown: string) {
  const match = MARKER.exec(markdown)
  return match ? { count: Number(match[1]), firstId: match[2] } : undefined
}

export function buildScopeReviewBacklog(markdown: string, proposals: Proposal[], count: number) {
  const existing = BacklogParser.parse(markdown)
  const ids = new Map(existing.map(feature => [feature.domain.toLowerCase(), feature.id]))
  const known = new Set(ids.keys())
  const pending = new Map<string, Proposal>()
  for (const feature of proposals) {
    const key = feature.domain.toLowerCase()
    if (known.has(key)) throw new Error('Duplicate scope review domain ' + feature.domain)
    known.add(key)
    pending.set(key, feature)
  }

  for (const feature of proposals) {
    const references = Array.from(feature.objectives.matchAll(/@([a-zA-Z0-9_-]+)/g), match => match[1])
    for (const domain of [...references, ...feature.dependencies]) {
      if (!known.has(domain.toLowerCase())) throw new Error('Unknown scope review domain ' + domain)
    }
  }

  let sequence = existing.reduce((max, feature) => /^F\d+$/.test(feature.id)
    ? Math.max(max, Number(feature.id.slice(1))) : max, 0)
  const rows: string[] = []
  let firstId: string | undefined
  while (pending.size > 0) {
    const ready = [...pending].filter(([, feature]) => feature.dependencies.every(dep => ids.has(dep.toLowerCase())))
    if (!ready.length) throw new Error('Cyclic scope review dependencies')
    for (const [key, feature] of ready) {
      const id = 'F' + String(++sequence).padStart(3, '0')
      firstId ??= id
      ids.set(key, id)
      pending.delete(key)
      const dependencies = feature.dependencies.map(dep => ids.get(dep.toLowerCase())).join(', ') || '-'
      const columns = [id, feature.title, feature.objectives, feature.domain, feature.agent,
        feature.priority, dependencies, '0', '-', '-', 'NOT_STARTED']
      rows.push('| ' + columns.map(value => value.replace(/\|/g, '&#124;')).join(' | ') + ' |')
    }
  }

  const eol = markdown.includes('\r\n') ? '\r\n' : '\n'
  const lines = markdown.replace(MARKER, '').split(/\r?\n/)
  const header = lines.findIndex(line => /^\s*\|\s*ID\s*\|\s*Title\s*\|/i.test(line))
  if (header < 0 || !/^\s*\|[-|: ]+\|\s*$/.test(lines[header + 1] ?? '')) {
    throw new Error('Cannot locate the backlog feature table')
  }
  let end = header + 2
  while (end < lines.length && lines[end].trim().startsWith('|')) end++
  if (!BacklogParser.objectivesOffset(markdown)) {
    for (let i = header; i < end; i++) {
      const boundary = lines[i].indexOf('|', lines[i].indexOf('|', lines[i].indexOf('|') + 1) + 1)
      if (boundary < 0) throw new Error('Malformed backlog table')
      const value = i === header ? ' Objectives ' : i === header + 1 ? ' --- ' : ' '
      lines[i] = lines[i].slice(0, boundary + 1) + value + '|' + lines[i].slice(boundary + 1)
    }
  }
  lines.splice(end, 0, ...rows)
  return lines.join(eol).trimEnd() + eol + eol + '<!-- scope-review batch ' + count + ' ' + firstId + ' -->' + eol
}
