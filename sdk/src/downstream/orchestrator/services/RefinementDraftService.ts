import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { PbbCompanionFile } from '../../../infrastructure/file-state/FileStateManager'
import type { Reviewontext } from '../phases/AbstractPhaseHandler'
import { validatePbbContract, type RefinementEvidence } from '../utils/PbbContract'
import { getProductDir } from '../utils/PhaseFileUtils'
import { buildDocsOrientationSection, inlineOrReference } from '../utils/PromptHelpers'
import { loadPrompt } from '../utils/PromptTemplate'

const SCOPE_PLACEHOLDER = '<!-- ORIGINAL_SCOPE -->'

export class RefinementDraftService {
  async publishRefinementDraft(
    context: Reviewontext,
    scope: string,
    evidence: RefinementEvidence[],
  ): Promise<void> {
    const productDir = resolve(getProductDir(context))
    const orientationSection = buildDocsOrientationSection(context.config.projectPaths, context.workingDir, undefined, undefined, context.config.agentRunner)
    const businessEvidence = JSON.stringify(evidence.filter(entry => entry.category !== 'setup'), null, 2)
    const stagingDir = mkdtempSync(join(productDir, '.refinement-draft-'))
    const refinementPath = join(stagingDir, 'PBB.md')
    const fallback = `# Refinement\n\n## Scope\n\n${scope.trim()}\n\n## Business answers\n\n\`\`\`json\n${businessEvidence}\n\`\`\`\n`
    let publication: string | undefined
    let companionFiles: PbbCompanionFile[] = []
    const invocation = {
      skill: 'harness-kit:pbb-design',
      agent: 'harness-kit:cto',
      mode: 'autonomous',
      phaseKey: 'refinement_consolidation',
    } as const

    try {
      const prompt = loadPrompt('refinement/consolidation', {
        orientationSection,
        refinementPath,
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
        companionFiles = this.collectCompanionFiles(stagingDir)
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
          companionFiles = this.collectCompanionFiles(stagingDir)
          return
        }
      } catch {
        // The scope and recorded answers remain available when correction fails.
      }
      console.warn('[REFINEMENT] Continuing with the original scope and recorded business answers after draft correction failed.')
    } finally {
      try {
        if (!context.fsm.existRefinement()) {
          if (publication !== undefined) {
            context.fsm.saveRefinement(publication, {
              scope,
              config: context.config,
              ...(companionFiles.length > 0 ? { companionFiles } : {}),
            })
          } else {
            context.fsm.saveRefinement(fallback)
          }
        }
      } finally {
        rmSync(stagingDir, { recursive: true, force: true })
      }
    }
  }

  private collectCompanionFiles(stagingDir: string): PbbCompanionFile[] {
    const files: PbbCompanionFile[] = []
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const fullPath = join(dir, entry.name)
        if (entry.isDirectory()) {
          walk(fullPath)
        } else if (entry.isFile()) {
          const relativePath = relative(stagingDir, fullPath).replace(/\\/g, '/')
          if (relativePath !== 'PBB.md') {
            files.push({ relativePath, content: readFileSync(fullPath, 'utf8') })
          }
        }
      }
    }
    walk(stagingDir)
    return files
  }

  private insertScope(content: string, scope: string): string {
    const longestFence = Math.max(2, ...(scope.match(/`+/g) ?? []).map(run => run.length))
    const fence = '`'.repeat(longestFence + 1)
    return content.replace(SCOPE_PLACEHOLDER, () => `\nOriginal scope:\n\n${fence}\n${scope}\n${fence}`)
  }

  private readDraft(path: string, evidence: RefinementEvidence[]): { content: string; issues: string[] } | undefined {
    if (!existsSync(path)) return undefined
    try {
      const content = readFileSync(path, 'utf8')
      const issues = validatePbbContract(content, evidence)
      const placeholders = content.match(new RegExp(SCOPE_PLACEHOLDER, 'g')) ?? []
      if (placeholders.length !== 1 || !new RegExp(`^# [^\\r\\n]+\\r?\\n\\s*${SCOPE_PLACEHOLDER}\\s*\\r?\\n`, 'm').test(content)) {
        issues.push(`Place exactly one ${SCOPE_PLACEHOLDER} placeholder on its own line immediately after the title.`)
      }
      return { content, issues }
    } catch {
      return { content: '', issues: ['Check the full draft against the PBB contract and recorded evidence.'] }
    }
  }
}
