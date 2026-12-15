import { randomBytes } from 'crypto'
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'fs'
import { dirname, isAbsolute, join, relative, resolve } from 'path'
import { BacklogParser } from './parsers/BacklogParser'
import { DevStateParser } from './parsers/DevStateParser'
import { BootstrapConfigParser } from './parsers/BootstrapConfigParser'
import type { Feature, Task, BootstrapConfig, FeatureStatus, TaskStatus, CurrentPhase, DecisionEntry, RefinementEvidence } from './types'
import { createDefaultSteeringRules } from './types'
import { OrchestratorConfig, Phase, Complexity } from '../../downstream/orchestrator/types'
import { JsonExtractionProtocol } from '../../shared/json-extraction/JsonExtractionProtocol'
import { writeFileAtomically } from '../file-system/AtomicFileWriter'

export interface PbbCompanionFile {
  relativePath: string
  content: string
}

interface PbbPublication {
  scope: string
  config: OrchestratorConfig
  companionFiles?: PbbCompanionFile[]
}

export interface IFileStateManager {
  // ─── Scope ───────────────────────────────────────────────────────────────
  saveScope(scope: string): void
  loadScope(): string
  existScope(): boolean

  // ─── Refinement ──────────────────────────────────────────────────────────
  saveRefinement(content: string, publication?: PbbPublication): void
  loadRefinement(): string
  existRefinement(): boolean
  getRefinementPath?(): string
  getRefinementPaths?(): string[]
  saveRefinementEvidence(evidence: RefinementEvidence[]): void
  loadSetupDecisions(): RefinementEvidence[]

  // ─── Bootstrap ──────────────────────────────────────────────────────────
  ensureProductFiles(config?: OrchestratorConfig): void
  loadBootstrapConfig(): BootstrapConfig
  saveBootstrapConfig(config: BootstrapConfig): void
  existBootstrapConfig(): boolean

  // ─── Backlog ────────────────────────────────────────────────────────────
  loadBacklog(): Feature[]
  readBacklogMarkdown(): string
  publishScopeReviewBacklog(expected: string, updated: string): void
  updateFeatureStatus(featureId: string, status: FeatureStatus, scores?: { tl: number; adv: number }): void
  incrementReworks(featureId: string): void
  resetReworks(featureId: string): void
  blockDependents(blockedId: string, features: Feature[]): string[]
  getExecutableFeatures(): Feature[]

  // ─── Development State ──────────────────────────────────────────────────
  loadDevelopmentState(): Task[]
  appendTasks(tasks: Task[]): void
  updateTaskStatus(featureId: string, taskId: string, phase: CurrentPhase, status: TaskStatus): void
  updateAllFeatureTasks(featureId: string, phase: CurrentPhase, status: TaskStatus): void
  resetTasksForRetry(featureId: string): void
  getPendingTasks(featureId: string): Task[]

  // ─── Decisions log ──────────────────────────────────────────────────────
  appendDecision(entry: DecisionEntry): void
  loadRecentDecisions(n: number): string[]

  // ─── Rework log ─────────────────────────────────────────────────────────
  writeReworkLog(domain: string, content: string): void

  // ─── Queries ────────────────────────────────────────────────────────────
  getNextTask(featureId: string): Task | null
}

export interface FileStateManagerOptions {
  productDir: string
  workingDir?: string
}

function atomicWrite(filePath: string, content: string): void {
  writeFileAtomically(filePath, content, { allowWindowsCopyFallback: true })
}

export class FileStateManager implements IFileStateManager {
  private readonly productDir: string
  private readonly workingDir: string

  constructor(options: FileStateManagerOptions) {
    this.productDir = options.productDir
    this.workingDir = options.workingDir ?? process.cwd()
  }

  // ─── Scope ───────────────────────────────────────────────────────────────

  saveScope(scope: string): void {
    mkdirSync(this.productDir, { recursive: true })
    const path = join(this.productDir, 'SCOPE.md')
    atomicWrite(path, scope)
  }

  loadScope(): string {
    const path = join(this.productDir, 'SCOPE.md')
    if (!existsSync(path)) return ''
    return readFileSync(path, 'utf-8').trim()
  }

  existScope(): boolean {
    return existsSync(join(this.productDir, 'SCOPE.md'))
  }

  // ─── Refinement ──────────────────────────────────────────────────────────

  saveRefinement(content: string, publication?: PbbPublication): void {
    if (!publication) {
      this.writeProductFile('REFINEMENT.md', content)
      return
    }

    const config = this.existBootstrapConfig()
      ? this.loadBootstrapConfig()
      : BootstrapConfigParser.parse(this.defaultContent('BOOTSTRAP-CONFIG.json', publication.config))

    mkdirSync(this.productDir, { recursive: true })
    mkdirSync(join(this.workingDir, 'docs', 'pbb'), { recursive: true })
    while (true) {
      const name = randomBytes(10).toString('hex')
      const directory = join(this.workingDir, 'docs', 'pbb', name)
      try {
        mkdirSync(directory)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue
        throw error
      }

      const entry = join(directory, 'PBB.md')
      const companions = publication.companionFiles ?? []
      const resolvedDir = resolve(directory)
      const resolvedCompanions = companions.map(file => {
        if (!file.relativePath || isAbsolute(file.relativePath)) {
          throw new Error(`Invalid companion PBB path: ${file.relativePath}`)
        }
        const dest = resolve(resolvedDir, file.relativePath)
        const rel = relative(resolvedDir, dest)
        if (!rel || rel === 'PBB.md' || rel.startsWith('..') || isAbsolute(rel)) {
          throw new Error(`Invalid companion PBB path: ${file.relativePath}`)
        }
        return { dest, content: file.content }
      })

      try {
        writeFileAtomically(entry, content)
        for (const file of resolvedCompanions) {
          mkdirSync(dirname(file.dest), { recursive: true })
          writeFileAtomically(file.dest, file.content)
        }
        this.saveBootstrapConfig({ ...config, pbbPath: `docs/pbb/${name}/PBB.md` })
      } catch (error) {
        try {
          rmSync(directory, { recursive: true, force: true })
        } catch {
          // Keep the publication error if cleanup also fails.
        }
        throw error
      }
      return
    }
  }

  saveRefinementEvidence(evidence: RefinementEvidence[]): void {
    this.writeProductFile('QUESTIONS.json', JSON.stringify(evidence, null, 2))
  }

  loadSetupDecisions(): RefinementEvidence[] {
    const path = join(this.productDir, 'QUESTIONS.json')
    if (!existsSync(path)) return []
    const evidence = JsonExtractionProtocol.extract(readFileSync(path, 'utf-8'))
    if (!('data' in evidence) || !Array.isArray(evidence.data)) return []
    return evidence.data.filter((entry): entry is RefinementEvidence => entry?.category === 'setup' &&
      Number.isSafeInteger(entry.id) && entry.id > 0 && typeof entry.question === 'string' &&
      typeof entry.answer === 'string' && (
        (entry.answeredBy === 'human' && entry.status === 'Human validated') ||
        (entry.answeredBy === 'unresolved' && ['Deferred', 'Unknown'].includes(entry.status) && entry.answer === 'Unresolved')
      ))
  }

  private writeProductFile(name: string, content: string): void {
    mkdirSync(this.productDir, { recursive: true })
    const path = join(this.productDir, name)
    writeFileAtomically(path, content)
  }

  loadRefinement(): string {
    const path = this.getRefinementPath()
    if (!existsSync(path)) return ''
    return readFileSync(path, 'utf-8').trim()
  }

  existRefinement(): boolean {
    return existsSync(this.getRefinementPath())
  }

  getRefinementPath(): string {
    const path = this.existBootstrapConfig() ? this.loadBootstrapConfig().pbbPath : undefined
    const pbb = path && join(this.workingDir, path)
    return pbb && existsSync(pbb) ? pbb : join(this.productDir, 'REFINEMENT.md')
  }

  getRefinementPaths(): string[] {
    const entry = this.getRefinementPath()
    if (!existsSync(entry)) return []
    const pbbPath = this.existBootstrapConfig() ? this.loadBootstrapConfig().pbbPath : undefined
    const pbbEntry = pbbPath && join(this.workingDir, pbbPath)
    if (!pbbEntry || !existsSync(pbbEntry)) {
      return [entry]
    }
    const packageDir = dirname(pbbEntry)
    const collected: string[] = []
    const walk = (dir: string): void => {
      for (const item of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const full = join(dir, item.name)
        if (item.isDirectory()) {
          walk(full)
        } else if (item.isFile() && full !== pbbEntry) {
          collected.push(full)
        }
      }
    }
    walk(packageDir)
    return [pbbEntry, ...collected]
  }

  // ─── Bootstrap ────────────────────────────────────────────────────────────

  ensureProductFiles(config?: OrchestratorConfig): void {
    mkdirSync(this.productDir, { recursive: true })
    if (config?.scope) {
      this.saveScope(config.scope)
    }
    const files = ['BACKLOG.md', 'DEVELOPMENT-STATE.md', 'DECISIONS.md', 'BOOTSTRAP-CONFIG.json']
    for (const file of files) {
      const dest = join(this.productDir, file)
      if (!existsSync(dest)) {
        writeFileSync(dest, this.defaultContent(file, config), 'utf-8')
      }
    }
  }

  private defaultContent(file: string, config?: OrchestratorConfig): string {
    switch (file) {
      case 'BACKLOG.md':
        return '| ID | Title | Objectives | Domain | Agent | Priority | Dependencies | Reworks | Score (TL) | Score (Adv) | Status |\n'
          + '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n'
      case 'DEVELOPMENT-STATE.md':
        return '| Feature ID | Task ID | Project | Description | Domain | Current Phase | Status |\n| --- | --- | --- | --- | --- | --- | --- |\n'
      case 'DECISIONS.md':
        return '# Autonomous Decision Audit Trail\n\n| Timestamp | Feature | Decision | Scores | Rationale |\n| --- | --- | --- | --- | --- |\n'
      case 'BOOTSTRAP-CONFIG.json':
        return JSON.stringify({
          projectPaths: config?.projectPaths ?? [],
          currentPhase: Phase.BOOTSTRAP,
          scoreThresholdTL: config?.score ?? 0.70,
          scoreThresholdAdv: config?.score ?? 0.70,
          completionCriteria: { maxReworks: config?.reworks ?? 2 },
          cycleCounter: { completedCycles: 0 },
          steeringRules: createDefaultSteeringRules(config?.initialRules)
        }, null, 2)
      default:
        return ''
    }
  }

  existBootstrapConfig(): boolean {
    return existsSync(join(this.productDir, 'BOOTSTRAP-CONFIG.json'))
  }

  loadBootstrapConfig(): BootstrapConfig {
    const content = readFileSync(join(this.productDir, 'BOOTSTRAP-CONFIG.json'), 'utf-8')
    return BootstrapConfigParser.parse(content)
  }

  saveBootstrapConfig(config: BootstrapConfig): void {
    const path = join(this.productDir, 'BOOTSTRAP-CONFIG.json')
    atomicWrite(path, JSON.stringify(config, null, 2))
  }

  // ─── Backlog ──────────────────────────────────────────────────────────────

  loadBacklog(): Feature[] {
    return BacklogParser.parse(this.readBacklogMarkdown())
  }

  readBacklogMarkdown(): string {
    return readFileSync(join(this.productDir, 'BACKLOG.md'), 'utf-8')
  }

  publishScopeReviewBacklog(expected: string, updated: string): void {
    if (this.readBacklogMarkdown() !== expected) {
      throw new Error('BACKLOG.md changed during scope review')
    }
    this.writeProductFile('BACKLOG.md', updated)
  }

  updateFeatureStatus(featureId: string, status: FeatureStatus, scores?: { tl: number; adv: number }): void {
    const path = join(this.productDir, 'BACKLOG.md')
    const content = readFileSync(path, 'utf-8')
    const offset = BacklogParser.objectivesOffset(content)
    const lines = content.split('\n')
    let found = false
    const updated = lines.map(line => {
      if (!line.startsWith('|')) return line
      const cells = line.split('|').slice(1, -1)
      if (cells.length < 10 + offset) return line
      const rowId = cells[0].trim().replace(/\*\*/g, '').replace(/`/g, '')
      if (rowId !== featureId) return line
      found = true
      // Update: Status (col 9), Score (TL) (col 7), Score (Adv) (col 8)
      const newCells = [...cells]
      newCells[9 + offset] = ` ${status} `
      if (scores) {
        newCells[7 + offset] = ` ${scores.tl} `
        newCells[8 + offset] = ` ${scores.adv} `
      }
      return '|' + newCells.join('|') + '|'
    })
    if (!found) throw new Error(`Feature not found: ${featureId}`)
    atomicWrite(path, updated.join('\n'))
  }

  incrementReworks(featureId: string): void {
    const path = join(this.productDir, 'BACKLOG.md')
    const content = readFileSync(path, 'utf-8')
    const offset = BacklogParser.objectivesOffset(content)
    const lines = content.split('\n')
    let found = false
    const updated = lines.map(line => {
      if (!line.startsWith('|')) return line
      const cells = line.split('|').slice(1, -1)
      if (cells.length < 10 + offset) return line
      const rowId = cells[0].trim().replace(/\*\*/g, '').replace(/`/g, '')
      if (rowId !== featureId) return line
      found = true
      const newCells = [...cells]
      const current = parseInt(newCells[6 + offset].trim(), 10) || 0
      newCells[6 + offset] = ` ${current + 1} `
      return '|' + newCells.join('|') + '|'
    })
    if (!found) throw new Error(`Feature not found: ${featureId}`)
    atomicWrite(path, updated.join('\n'))
  }

  resetReworks(featureId: string): void {
    const path = join(this.productDir, 'BACKLOG.md')
    const content = readFileSync(path, 'utf-8')
    const offset = BacklogParser.objectivesOffset(content)
    const lines = content.split('\n')
    let found = false
    const updated = lines.map(line => {
      if (!line.startsWith('|')) return line
      const cells = line.split('|').slice(1, -1)
      if (cells.length < 10 + offset) return line
      const rowId = cells[0].trim().replace(/\*\*/g, '').replace(/`/g, '')
      if (rowId !== featureId) return line
      found = true
      const newCells = [...cells]
      newCells[6 + offset] = ' 0 '
      return '|' + newCells.join('|') + '|'
    })
    if (!found) throw new Error(`Feature not found: ${featureId}`)
    atomicWrite(path, updated.join('\n'))
  }

  // ─── Development State ────────────────────────────────────────────────────

  loadDevelopmentState(): Task[] {
    const content = readFileSync(join(this.productDir, 'DEVELOPMENT-STATE.md'), 'utf-8')
    return DevStateParser.parse(content)
  }

  appendTasks(tasks: Task[]): void {
    const path = join(this.productDir, 'DEVELOPMENT-STATE.md')
    const content = existsSync(path) ? readFileSync(path, 'utf-8') : ''
    const newRows = tasks.map(t =>
      `| ${t.featureId} | ${t.taskId} | ${t.project} | ${t.description} | ${t.domain} | ${t.currentPhase} | ${t.status} |`
    )
    const trimmed = content.trimEnd()
    atomicWrite(path, trimmed + '\n' + newRows.join('\n') + '\n')
  }

  updateTaskStatus(featureId: string, taskId: string, phase: CurrentPhase, status: TaskStatus): void {
    const path = join(this.productDir, 'DEVELOPMENT-STATE.md')
    const content = readFileSync(path, 'utf-8')
    const lines = content.split('\n')
    const updated = lines.map(line => {
      if (!line.startsWith('|')) return line
      const cells = line.split('|').slice(1, -1)
      if (cells.length < 7) return line
      const rowFeatureId = cells[0].trim().replace(/\*\*/g, '').replace(/`/g, '')
      const rowTaskId = cells[1].trim().replace(/\*\*/g, '').replace(/`/g, '')
      if (rowFeatureId !== featureId || rowTaskId !== taskId) return line
      const newCells = [...cells]
      newCells[5] = ` ${phase} `
      newCells[6] = ` ${status} `
      return '|' + newCells.join('|') + '|'
    })
    atomicWrite(path, updated.join('\n'))
  }

  updateAllFeatureTasks(featureId: string, phase: CurrentPhase, status: TaskStatus): void {
    const path = join(this.productDir, 'DEVELOPMENT-STATE.md')
    if (!existsSync(path)) return
    const content = readFileSync(path, 'utf-8')
    const lines = content.split('\n')
    const updated = lines.map(line => {
      if (!line.startsWith('|')) return line
      const cells = line.split('|').slice(1, -1)
      if (cells.length < 7) return line
      const rowFeatureId = cells[0].trim().replace(/\*\*/g, '').replace(/`/g, '')
      if (rowFeatureId !== featureId) return line
      const newCells = [...cells]
      newCells[5] = ` ${phase} `
      newCells[6] = ` ${status} `
      return '|' + newCells.join('|') + '|'
    })
    atomicWrite(path, updated.join('\n'))
  }

  resetTasksForRetry(featureId: string): void {
    this.updateAllFeatureTasks(featureId, 'IMPLEMENTATION', 'NOT_STARTED')
  }

  getPendingTasks(featureId: string): Task[] {
    return this.loadDevelopmentState()
      .filter(t => t.featureId === featureId)
      .filter(t => t.status === 'IN_PROGRESS' || t.status === 'NOT_STARTED')
  }

  blockDependents(blockedId: string, features: Feature[]): string[] {
    const newlyBlocked: string[] = []
    const blockedSet = new Set<string>([blockedId])

    // BFS over the feature list to find all transitive dependents
    let changed = true
    while (changed) {
      changed = false
      for (const f of features) {
        if (blockedSet.has(f.id)) continue
        if (f.status === 'COMPLETED' || f.status === 'FAILED' || f.status === 'BLOCKED') continue
        if (f.dependencies.some(depId => blockedSet.has(depId))) {
          blockedSet.add(f.id)
          newlyBlocked.push(f.id)
          changed = true
        }
      }
    }

    for (const id of newlyBlocked) {
      this.updateFeatureStatus(id, 'BLOCKED')
      this.updateAllFeatureTasks(id, '-', 'BLOCKED')
    }

    return newlyBlocked
  }

  getExecutableFeatures(): Feature[] {
    const features = this.loadBacklog()
    const completedIds = new Set(
      features.filter(f => f.status === 'COMPLETED').map(f => f.id)
    )
    return features.filter(f =>
      f.status === 'NOT_STARTED' &&
      f.dependencies.every(depId => completedIds.has(depId))
    )
  }

  getNextTask(featureId: string): Task | null {
    const tasks = this.loadDevelopmentState()
    const candidates = tasks.filter(t => t.featureId === featureId && t.status === 'NOT_STARTED')
    return candidates[0] ?? null
  }

  // ─── Decisions log ────────────────────────────────────────────────────────

  appendDecision(entry: DecisionEntry): void {
    const path = join(this.productDir, 'DECISIONS.md')
    const existing = existsSync(path) ? readFileSync(path, 'utf-8') : ''
    const timestamp = new Date().toISOString()
    const feature = entry.featureId ?? 'GLOBAL'
    const scores = entry.scores ? `TL:${entry.scores.tl}, Adv:${entry.scores.adv}` : '-'
    const decision = entry.decision.replace(/\|/g, '&#124;')
    const rawRationale = entry.rationale ?? '-'
    const truncated = rawRationale.length > 200 ? rawRationale.slice(0, 200) + '...' : rawRationale
    const rationale = truncated.replace(/\|/g, '&#124;')
    const row = `| ${timestamp} | ${feature} | ${decision} | ${scores} | ${rationale} |`
    const trimmed = existing.trimEnd()
    atomicWrite(path, trimmed + '\n' + row + '\n')
  }

  loadRecentDecisions(n: number): string[] {
    const path = join(this.productDir, 'DECISIONS.md')
    if (!existsSync(path)) return []
    const content = readFileSync(path, 'utf-8')
    const dataRows = content.split('\n').filter(line => {
      if (!line.startsWith('|')) return false
      const cells = line.split('|').slice(1, -1)
      if (cells.length < 2) return false
      const first = cells[0].trim()
      // Skip header and separator rows
      if (first === '---' || first.toLowerCase() === 'timestamp') return false
      return true
    })
    return dataRows.slice(-n)
  }

  // ─── Rework log ───────────────────────────────────────────────────────────

  writeReworkLog(domain: string, content: string): void {
    if (!/^[a-zA-Z0-9_-]+$/.test(domain)) {
      throw new Error('Invalid domain: path traversal detected')
    }
    const dir = join(this.workingDir, 'docs', 'specs', domain)
    mkdirSync(dir, { recursive: true })
    const path = join(dir, 'REWORK-LOG.md')
    const timestamp = new Date().toISOString()
    const entry = `\n## Rework — ${timestamp}\n\n${content}\n`
    const existing = existsSync(path) ? readFileSync(path, 'utf-8') : '# Rework Log\n'
    atomicWrite(path, existing + entry)
  }
}
