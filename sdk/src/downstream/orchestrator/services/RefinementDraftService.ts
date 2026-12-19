import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import type { PbbPackage } from '../../../infrastructure/file-state/FileStateManager'
import type { Reviewontext } from '../phases/AbstractPhaseHandler'
import { PbbEvidenceAligner } from '../utils/PbbEvidenceAligner'
import { validatePbbContract, type RefinementEvidence } from '../utils/PbbContract'
import { getProductDir } from '../utils/PhaseFileUtils'
import { buildDocsOrientationSection, inlineOrReference } from '../utils/PromptHelpers'
import { loadPrompt } from '../utils/PromptTemplate'

const SCOPE_PLACEHOLDER = '<!-- ORIGINAL_SCOPE -->'
const SCOPE_HEADER_PATTERN = new RegExp(
  `^(# [^\\r\\n]+\\r?\\n(?:[ \\t]*\\r?\\n)*)[ \\t]*${SCOPE_PLACEHOLDER}[ \\t]*(?=\\r?\\n)`,
)

export class RefinementDraftService {
  private readonly aligner = new PbbEvidenceAligner()

  async publishRefinementDraft(
    context: Reviewontext,
    scope: string,
    evidence: RefinementEvidence[],
  ): Promise<void> {
    const productDir = resolve(getProductDir(context))
    const orientationSection = buildDocsOrientationSection(context.config.projectPaths, context.workingDir, undefined, undefined, context.config.agentRunner)
    const businessEvidence = JSON.stringify(evidence.filter(entry => entry.category !== 'setup'), null, 2)
    const pbbPackage = context.fsm.reservePbbPackage()
    const refinementPath = pbbPackage.entryPath
    const fallback = `# Refinement\n\n## Scope\n\n${scope.trim()}\n\n## Business answers\n\n\`\`\`json\n${businessEvidence}\n\`\`\`\n`
    let publication: string | undefined
    const invocation = {
      skill: 'harness-kit:pbb-design',
      agent: 'harness-kit:cto',
      mode: 'autonomous',
      phaseKey: 'refinement_consolidation',
    } as const

    try {
      const prompt = loadPrompt('refinement/consolidation', {
        orientationSection,
        outputDirectory: pbbPackage.directory,
        scopeSection: inlineOrReference(
          'scope',
          scope.trim(),
          join(productDir, 'SCOPE.md'),
          'markdown',
          'always',
          context.config.agentRunner,
        ),
        refinementEvidence: businessEvidence,
        setupIds: JSON.stringify(evidence.filter(entry => entry.category === 'setup').map(entry => entry.id)),
      })
      const consolidation = await context.invokeAgent({ ...invocation, prompt })
      const draft = this.readDraft(refinementPath, evidence)
      if (!draft) return
      if (draft.issues.length === 0) {
        publication = this.insertScope(draft.content, scope)
        return
      }

      const correction = loadPrompt('refinement/correction', {
        issues: draft.issues.map(issue => `- ${issue}`),
      })

      try {
        const session = consolidation?.session
        await context.invokeAgent({
          ...invocation,
          prompt: `${prompt}\n\n${correction}`,
          ...(session ? { session } : {}),
        })
        const corrected = this.readDraft(refinementPath, evidence)
        if (corrected && corrected.issues.length === 0) {
          publication = this.insertScope(corrected.content, scope)
          return
        }
      } catch {
        // The scope and recorded answers remain available when correction fails.
      }
      console.warn('[REFINEMENT] Continuing with the original scope and recorded business answers after draft correction failed.')
    } finally {
      this.settle(context, scope, fallback, publication, pbbPackage)
    }
  }

  /** Publishes the reserved package when it validated; otherwise discards it and keeps the scope-only fallback. */
  private settle(
    context: Reviewontext,
    scope: string,
    fallback: string,
    publication: string | undefined,
    pbbPackage: PbbPackage,
  ): void {
    if (publication !== undefined && !context.fsm.existRefinement()) {
      try {
        context.fsm.saveRefinement(publication, { scope, config: context.config, pbbPackage })
      } catch (error) {
        context.fsm.discardPbbPackage(pbbPackage)
        throw error
      }
      return
    }
    context.fsm.discardPbbPackage(pbbPackage)
    if (!context.fsm.existRefinement()) context.fsm.saveRefinement(fallback)
  }

  private insertScope(content: string, scope: string): string {
    const longestFence = Math.max(2, ...(scope.match(/`+/g) ?? []).map(run => run.length))
    const fence = '`'.repeat(longestFence + 1)
    return content.replace(SCOPE_HEADER_PATTERN, (_header, title: string) =>
      `${title}\nOriginal scope:\n\n${fence}\n${scope}\n${fence}`,
    )
  }

  private readDraft(path: string, evidence: RefinementEvidence[]): { content: string; issues: string[] } | undefined {
    if (!existsSync(path)) return undefined
    try {
      const markdown = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
      const content = this.aligner.align(markdown, evidence)
      const issues = validatePbbContract(content, evidence)
      issues.push(...this.validatePackageLinks(dirname(path), content))
      const placeholders = content.match(new RegExp(SCOPE_PLACEHOLDER, 'g')) ?? []
      if (placeholders.length !== 1 || !SCOPE_HEADER_PATTERN.test(content)) {
        issues.push(`Place exactly one ${SCOPE_PLACEHOLDER} placeholder on its own line immediately after the title.`)
      }
      return { content, issues }
    } catch {
      return { content: '', issues: ['Check the full draft against the PBB contract and recorded evidence.'] }
    }
  }

  private validatePackageLinks(root: string, entry: string): string[] {
    const issues: string[] = []
    const visit = (directory: string): void => {
      for (const item of readdirSync(directory, { withFileTypes: true })) {
        const path = join(directory, item.name)
        if (item.isDirectory()) { visit(path); continue }
        if (!item.isFile() || !/\.(md|html|css|svg)$/i.test(item.name)) continue
        const raw = path === join(root, 'PBB.md') ? entry : readFileSync(path, 'utf8')
        const content = raw.replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '')
        const links = content.matchAll(/(?:\]\(|\b(?:src|href)\s*=\s*["']|url\(["']?)([^"'\s)]+)(?:["']?\))?/gi)
        for (const match of links) {
          const target = match[1]
          if (/^(?:#|\/\/|[a-z][a-z\d+.-]*:)/i.test(target)) continue
          try {
            const decoded = decodeURIComponent(target.split(/[?#]/, 1)[0])
            const resolved = resolve(dirname(path), decoded)
            const local = relative(root, resolved)
            if (local === '..' || local.startsWith('..' + sep) || !existsSync(resolved)) {
              issues.push(`Invalid package link in ${relative(root, path)}: ${target}`)
            }
          } catch {
            issues.push(`Invalid package link in ${relative(root, path)}: ${target}`)
          }
        }
      }
    }
    visit(root)
    return issues
  }
}
