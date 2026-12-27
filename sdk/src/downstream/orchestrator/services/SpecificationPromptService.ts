import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { IAgentRunner } from '../../../infrastructure/agent-runner/IAgentRunner'
import type { DomainSpecs } from '../../context-assembler/types'
import { inlineOrReference } from '../utils/PromptHelpers'

export class SpecificationPromptService {
  renderSpecificationSections(specsDir: string, specs?: DomainSpecs, runner?: IAgentRunner) {
    return {
      problemSpaceSection: inlineOrReference('problem_space', specs?.problemSpace, join(specsDir, '001-problem-space.md'), 'markdown', 'never', runner),
      contextMapSection: inlineOrReference('context_map', specs?.contextMap, join(specsDir, '002-context-map.md'), 'markdown', 'never', runner),
      tacticalDesignSection: this.renderPatternSection('tactical_design', specs?.tacticalDesign, specsDir, '003-', '-tactical-design', '003-*-tactical-design.md', runner),
      testScenariosSection: this.renderPatternSection('test_scenarios', specs?.testScenarios, specsDir, '004-', '-test-scenarios', '004-*-test-scenarios.md', runner),
    }
  }

  private renderPatternSection(
    label: string,
    content: string | undefined,
    specsDir: string,
    prefix: string,
    infix: string,
    fallbackPattern: string,
    runner?: IAgentRunner,
  ): string[] {
    if (!content) return []
    const matchedFiles = existsSync(specsDir)
      ? readdirSync(specsDir).filter(f => f.startsWith(prefix) && f.includes(infix) && f.endsWith('.md')).sort()
      : []
    const targetPath = matchedFiles.length === 1
      ? join(specsDir, matchedFiles[0])
      : join(specsDir, fallbackPattern)
    const lines = inlineOrReference(label, content, targetPath, 'markdown', 'always', runner)
    if (matchedFiles.length > 1 && lines.some(line => line.includes(fallbackPattern))) {
      return [
        `<${label}_ref>`,
        ...matchedFiles.map(file => `Read file: \`${join(specsDir, file)}\``),
        `</${label}_ref>`,
      ]
    }
    return lines
  }
}
