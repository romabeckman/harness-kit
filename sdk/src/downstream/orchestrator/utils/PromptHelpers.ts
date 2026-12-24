import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Complexity } from '../types'
import type { Feature } from '../../../infrastructure/file-state/types'
import type { IAgentRunner } from '../../../infrastructure/agent-runner/IAgentRunner'

export type InlinePolicy = 'never' | 'auto' | 'always'

export const INLINE_THRESHOLD = 5000
export const FORCE_INLINE_MAX = 15000

export function inlineOrReference(
  label: string,
  content: string | undefined,
  filePath: string,
  lang: string = 'markdown',
  policy: InlinePolicy = 'never',
  activeRunner?: IAgentRunner,
): string[] {
  if (!content) return []

  const runnerRequiresFilePath = activeRunner?.writePromptToStdin === false
  const shouldInline =
    policy === 'always' ? content.length <= FORCE_INLINE_MAX :
      policy === 'auto' ? content.length <= INLINE_THRESHOLD : false

  if (runnerRequiresFilePath || !shouldInline) {
    return [
      `<${label}_ref>`,
      `Read file: \`${filePath}\``,
      `</${label}_ref>`,
    ]
  }

  return [
    `<${label}>`,
    `\`\`\`${lang}`,
    content,
    '```',
    `</${label}>`,
  ]
}

/**
 * §4.2: Shared evaluation principle for TL and QA review prompts.
 * Single source of truth — prevents divergence between the two review agents.
 */
export const EVALUATION_PRINCIPLE_TL = [
  `<evaluation_principle>`,
  `Before adding ANY item to openPoints, verify it against all three of these:`,
  `1. Evidence: you can point to an exact file and line (or exact area) in the CURRENT code where the flaw actually exists — not a hypothetical, a "could happen", or a style preference.`,
  `2. Impact: you can state a concrete, reproducible consequence (crash, data loss, security breach, incorrect behavior, maintainability (real maintenance risk), complexity, performance degradation, testability, readability, scalability, extensibility, modularity, coupling, cohesion, error handling, logging, monitoring, observability, memory usage, cpu usage, disk usage, network usage, concurrency, parallelism, distribution, persistence, caching).`,
  `3. Proportional severity: the [CRITICAL]/[HIGH]/[MEDIUM]/[LOW] label matches the actual impact. Do NOT escalate a minor issue to CRITICAL/HIGH just to make the review look thorough or to force a rework cycle.`,
  `Finding zero issues could be a valid and expected outcome when the code genuinely deserves it. You are not being evaluated on how many problems you find — you are being evaluated on accuracy.`,
  `If, after reading the code and specs, nothing meets this bar, return "openPoints": [] and a score that reflects genuinely solid work (e.g. 0.90–1.00). A fabricated or inflated finding is a WORSE outcome than an honest "no issues found", because it triggers an unnecessary rework cycle and wastes effort on a non-problem.`,
  `</evaluation_principle>`,
].join('\n')

export const EVALUATION_PRINCIPLE_QA = [
  `<evaluation_principle>`,
  `Before adding ANY item to vulnerabilities or edgeCasesMissed, verify:`,
  `1. Evidence: you can point to the exact file/function/line in the CURRENT code where the flaw exists.`,
  `2. Exploitability / reproducibility: for a vulnerability, you can describe a concrete trigger or exploit path — not a generic "this pattern can sometimes be risky" note. For an edge case, it must be a scenario the code demonstrably fails, not one it merely wasn't explicitly tested against while still behaving correctly.`,
  `3. Proportional severity: LOW/MEDIUM/HIGH/CRITICAL must match real impact. Do NOT inflate severity to force a RETRY.`,
  `Finding zero issues could be a valid and expected outcome when the code genuinely deserves it. You are not being evaluated on how many problems you find — you are being evaluated on accuracy.`,
  `If the implementation genuinely covers the scenarios in the test-scenarios spec and no real vulnerability exists, return "vulnerabilities": [], "edgeCasesMissed": [], "passedAdversarial": true, "hasHighCriticalVuln": false, and a score reflecting that robustness. A fabricated or inflated finding is a WORSE outcome than an honest pass — it triggers an unnecessary rework cycle on a non-problem.`,
  `</evaluation_principle>`,
].join('\n')

/**
 * Extracts the latest `## Rework — ...` section from REWORK-LOG.md when multiple rounds exist
 * or when the full log exceeds FORCE_INLINE_MAX, so the current round's findings stay visible.
 */
export function extractLatestReworkRound(content: string): string | undefined {
  const marker = /^## Rework\b.*$/gm
  const matches = [...content.matchAll(marker)]
  if (matches.length === 0) return undefined
  const lastIndex = matches[matches.length - 1].index
  if (lastIndex === undefined) return undefined
  return content.slice(lastIndex).trim()
}

/**
 * Renders REWORK-LOG.md content, inlining the latest rework round when the full log
 * exceeds FORCE_INLINE_MAX so the active round's findings remain visible.
 */
export function renderReworkLogContent(
  content: string,
  reworkLogPath: string,
  policy: InlinePolicy = 'always',
  activeRunner?: IAgentRunner,
): string[] {
  if (policy === 'always' && content.length > FORCE_INLINE_MAX) {
    const latestRound = extractLatestReworkRound(content)
    if (latestRound && latestRound.length <= FORCE_INLINE_MAX && activeRunner?.writePromptToStdin !== false) {
      return [
        `<rework_log_content_ref>`,
        `Full history exceeds inline limit. Read file: \`${reworkLogPath}\``,
        `</rework_log_content_ref>`,
        ...inlineOrReference('latest_rework_round', latestRound, reworkLogPath, 'markdown', policy, activeRunner),
      ]
    }
  }
  return inlineOrReference('rework_log_content', content, reworkLogPath, 'markdown', policy, activeRunner)
}

/**
 * §4.6: Shared rework directive builder for TL and QA review prompts.
 * Prevents re-reporting of already-fixed issues across rework cycles.
 */
export function buildReworkSection(
  reworkLogPath: string,
  totalReworks: number,
  reworkLogExists: boolean,
  policy: InlinePolicy = 'always',
  activeRunner?: IAgentRunner,
): string[] {
  if (!reworkLogExists) return []

  let content: string | undefined
  if (existsSync(reworkLogPath)) {
    try {
      content = readFileSync(reworkLogPath, 'utf-8').trim()
    } catch {
      content = undefined
    }
  }

  const reworkLines = content
    ? renderReworkLogContent(content, reworkLogPath, policy, activeRunner)
    : [`Read the file \`${reworkLogPath}\` to know what was fixed in previous rounds.`]

  return [
    `<rework_history totalReworks="${totalReworks}">`,
    ...reworkLines,
    `</rework_history>`,
    ``,
    `<rework_directive round="${totalReworks}">`,
    `This is rework validation round ${totalReworks}. You MUST:`,
    `1. Read the rework_history above carefully (focus on the latest round first)`,
    `2. Always re-read the current files on disk before evaluating — never rely on cached memory from earlier turns`,
    `3. Check which previous findings have been FIXED in the current code`,
    `4. REMOVE fixed items from your findings — do NOT re-report resolved issues`,
    `5. Only report issues that REMAIN UNFIXED or are NEW`,
    `6. If a previous finding was partially fixed, describe what remains`,
    `7. Your score MUST reflect the CURRENT state of the code after rework, not historical issues`,
    `8. If all previous findings are resolved and no new critical issues exist, score accordingly`,
    `</rework_directive>`,
    ``,
  ]
}

/**
 * Reads docs/.digest.md and docs/.graph.json from each project path (and workingDir) if present,
 * and formats them for injection directly into phase execution prompts.
 */
export function buildDocsOrientationSection(
  projectPaths: string[],
  workingDir?: string,
  digestPolicy: InlinePolicy = 'never',
  graphPolicy: InlinePolicy = 'never',
  activeRunner?: IAgentRunner,
): string[] {
  const targets: string[] = []
  if (Array.isArray(projectPaths)) {
    targets.push(...projectPaths)
  }
  if (workingDir) {
    targets.push(workingDir)
  }

  if (targets.length === 0) {
    return []
  }

  const resolvedPaths: string[] = []
  for (const t of targets) {
    if (!t) continue
    const fullPath = resolve(workingDir ?? '.', t)
    if (!resolvedPaths.includes(fullPath)) {
      resolvedPaths.push(fullPath)
    }
  }

  const lines: string[] = []

  for (const projPath of resolvedPaths) {
    const digestPath = join(projPath, 'docs', '.digest.md')
    const graphPath = join(projPath, 'docs', '.graph.json')

    let digestContent: string | undefined
    if (existsSync(digestPath)) {
      try {
        digestContent = readFileSync(digestPath, 'utf-8')
      } catch {
        // ignore
      }
    }

    let graphContent: string | undefined
    if (existsSync(graphPath)) {
      try {
        graphContent = readFileSync(graphPath, 'utf-8')
      } catch {
        // ignore
      }
    }

    if (digestContent || graphContent) {
      lines.push(`<project_orientation path="${projPath}">`)

      if (digestContent) {
        lines.push(...inlineOrReference('digest_md', digestContent, join(projPath, 'docs', '.digest.md'), 'markdown', digestPolicy, activeRunner))
      }

      if (graphContent) {
        lines.push(...inlineOrReference('graph_json', graphContent, join(projPath, 'docs', '.graph.json'), 'json', graphPolicy, activeRunner))
      }

      lines.push('</project_orientation>')
    }
  }

  if (lines.length > 0) {
    lines.push('')
  }

  return lines
}

/** Formats steering rules or user rules into a bullet list or fallback. */
export function formatRulesSection(rules?: string[]): string {
  if (rules && rules.length > 0) {
    return rules.map((r) => `- ${r}`).join('\n')
  }
  return '- No additional rules provided'
}

/**
 * Formats persisted setup decisions (from QUESTIONS.json) when refinement is active,
 * so Planning and Development share identical architectural constraints.
 */
export function buildSetupDecisionsSection(
  isRefinement: boolean,
  loadSetupDecisions?: () => unknown[],
): string[] {
  if (!isRefinement || typeof loadSetupDecisions !== 'function') return []
  const decisions = loadSetupDecisions()
  return decisions.length ? ['<setup_decisions>', JSON.stringify(decisions, null, 2), '</setup_decisions>'] : []
}

/** Formats project paths into a markdown bullet list. */
export function formatProjectPathsList(projectPaths: string[]): string {
  return projectPaths.map((p) => `- ${p}`).join('\n')
}

export interface ComplexityPromptFiles {
  outputDirectory: string
  problemSpaceFile: string
  contextMapFile: string
  tacticalDesignFile: string
  testScenariosFile: string
}

export interface ComplexityPromptSections {
  expectedOutputs: string[]
  strictRules: string[]
}

/** Builds expected outputs and strict rules for LOW, HIGH, or AUTO evaluation. */
export function buildComplexityRules(
  complexity: Complexity | undefined,
  files: ComplexityPromptFiles,
): ComplexityPromptSections {
  const resolved = complexity ?? Complexity.AUTO
  const outputFiles = resolved === Complexity.LOW
    ? [
      `- \`${files.tacticalDesignFile}\` (one per project in <project_paths>) — project-scoped Refinement Questions and Answers plus Tactical Design; must include \`## Section 6 — Ordered Development Tasks\` with a fenced JSON array of objects`,
      `- \`${files.testScenariosFile}\` (one per project in <project_paths>) Test Scenarios`,
    ]
    : [
      `- \`${files.problemSpaceFile}\` Strategic Design: Domain Events, Subdomains, Ubiquitous Language (Focused ONLY on the target feature; maximum ${INLINE_THRESHOLD} characters)`,
      `- \`${files.contextMapFile}\` Bounded Contexts, Context Map, transport contracts, and distributed workflows`,
      `- \`${files.tacticalDesignFile}\` (one per project in <project_paths>) — project-scoped Refinement Questions and Answers plus Tactical Design; must include \`## Section 6 — Ordered Development Tasks\` with a fenced JSON array of objects`,
      `- \`${files.testScenariosFile}\` (one per project in <project_paths>) Test Scenarios`,
    ]
  const expectedOutputs = [
    `<expected_outputs>`,
    `Produce, under \`${files.outputDirectory}\` (one file per project in <project_paths> for phases 3 and 4, where \${PROJECT_NAME} is the project name linked to each project in <project_paths>):`,
    ...outputFiles,
    `</expected_outputs>`,
  ]

  if (resolved === Complexity.LOW) {
    return {
      expectedOutputs,
      strictRules: [
        `- Keep analysis concise and produce only the two files listed above.`,
        `- LOW mode skips Strategic Design and Context Map; do not create 001 or 002 artifacts.`,
      ],
    }
  }
  if (resolved === Complexity.HIGH) {
    return {
      expectedOutputs,
      strictRules: [
        `- Deepen analysis of integrations, failure modes, security boundaries, concurrency, and compatibility risks.`,
        `- Resolve refinement questions from scope and project evidence; record each answer in every applicable \`003-\${PROJECT_NAME}-tactical-design.md\`.`,
      ],
    }
  }
  return {
    expectedOutputs,
    strictRules: [
      `- Evaluate complexity from requirement clarity, structural ambiguity, dependencies, integrations, layers, compatibility, and testing needs.`,
      `- Produce only 003–004 artifacts by default.`,
      `- Produce 001–002 artifacts when <project_paths> contains 2+ projects, or when the scope identifies 3+ distinct integration points spanning 2+ modules and 2+ architectural layers; count each API, database, queue/topic, third-party service, or process boundary as one integration point.`,
      `- Resolve refinement questions from scope and project evidence; record each answer in every applicable \`003-\${PROJECT_NAME}-tactical-design.md\`.`,
    ],
  }
}

/** Formats feature dependencies as a comma-separated list of specs folders or 'None'. */
export function formatFeatureDependencies(backlog: Feature[], feature: Feature): string {
  return (
    backlog
      .filter((f) => feature.dependencies.includes(f.id))
      .map((f) => `\`${join('docs', 'specs', f.domain)}\``)
      .join(', ') || 'None'
  )
}

/** Formats pending tasks with their explicit project owner when available. */
export function formatTasksList(tasks: Array<{ taskId: string; description: string; project?: string }>): string {
  if (tasks.length === 0) {
    return '- No pending tasks provided'
  }
  return tasks
    .map((t) => `- [${t.taskId}]${t.project && t.project !== '-' ? ` [${t.project}]` : ''} ${t.description}`)
    .join('\n')
}
