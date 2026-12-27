import { describe, expect, it } from 'vitest'
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import spawn from 'cross-spawn'

const projectRoot = resolve(__dirname, '../..')

describe('SDK source organization', () => {
  it('rebuilds distribution files without retaining obsolete output', () => {
    const fixture = mkdtempSync(join(tmpdir(), 'hrns-build-'))
    try {
      copyFileSync(join(projectRoot, 'package.json'), join(fixture, 'package.json'))
      cpSync(join(projectRoot, 'scripts'), join(fixture, 'scripts'), { recursive: true })
      mkdirSync(join(fixture, 'src/downstream/orchestrator/prompts'), { recursive: true })
      mkdirSync(join(fixture, 'dist/qa'), { recursive: true })
      writeFileSync(join(fixture, 'dist/qa/index.js'), '// obsolete')
      writeFileSync(join(fixture, 'src/index.ts'), 'export const version = 1')
      writeFileSync(join(fixture, 'src/downstream/orchestrator/prompts/example.md'), '# Example')
      writeFileSync(join(fixture, 'tsconfig.build.json'), JSON.stringify({
        compilerOptions: { rootDir: 'src', outDir: 'dist', declaration: true, types: [] },
        include: ['src/**/*.ts'],
      }))

      const result = spawn.sync('npm', ['run', 'build'], {
        cwd: fixture,
        env: { ...process.env, PATH: [join(projectRoot, 'node_modules/.bin'), process.env.PATH].join(delimiter) },
        encoding: 'utf8',
      })

      expect(result.status, result.stderr || result.stdout).toBe(0)
      expect(existsSync(join(fixture, 'dist/qa/index.js'))).toBe(false)
      for (const file of ['index.d.ts', 'cli/run.js', 'server/index.js', 'downstream/orchestrator/prompts/example.md']) {
        expect(existsSync(join(fixture, 'dist', file)), file).toBe(true)
      }
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  }, 20_000)

  it('groups modules under frontend, downstream, infrastructure, and shared', () => {
    const requiredFiles = [
      'src/frontend/cli/run.ts',
      'src/frontend/ui/StartupBanner.ts',
      'src/downstream/orchestrator/HarnessOrchestrator.ts',
      'src/downstream/context-assembler/ContextAssembler.ts',
      'src/downstream/diagnose/DiagnoseService.ts',
      'src/downstream/qa/QaAgenticOrchestrator.ts',
      'src/downstream/server/index.ts',
      'src/downstream/telemetry/TokenLedger.ts',
      'src/downstream/validation-gate/ValidationGate.ts',
      'src/infrastructure/agent-runner/IAgentRunner.ts',
      'src/infrastructure/file-state/FileStateManager.ts',
      'src/infrastructure/settings/HarnessSettings.ts',
      'src/shared/json-extraction/JsonExtractionProtocol.ts',
      'src/shared/DebugContext.ts',
    ]

    const missingFiles = requiredFiles.filter(file => !existsSync(join(projectRoot, file)))
    expect(missingFiles).toEqual([])
  })

  it('removes the previous top-level module folders while keeping the public facade', () => {
    const legacyFolders = [
      'cli',
      'ui',
      'orchestrator',
      'context-assembler',
      'diagnose',
      'qa',
      'server',
      'telemetry',
      'validation-gate',
      'agent-runner',
      'file-state',
      'settings',
      'json-extraction',
    ]

    const remainingFolders = legacyFolders.filter(folder => existsSync(join(projectRoot, 'src', folder)))
    expect(existsSync(join(projectRoot, 'src/index.ts'))).toBe(true)
    expect(remainingFolders).toEqual([])
  })
})
