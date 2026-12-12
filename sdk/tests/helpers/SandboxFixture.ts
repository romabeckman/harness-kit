import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export async function isDockerEngineReady(): Promise<boolean> {
  try {
    const result = await execFileAsync('docker', ['info', '--format', '{{.ServerVersion}}'], { timeout: 10_000 })
    return result.stdout.trim().length > 0
  } catch {
    return false
  }
}

export interface SandboxFixture {
  readonly image: string
  readonly workspace: string
  dispose(): Promise<void>
}

export interface SandboxConfigurationFixture {
  readonly image: string
  readonly componentImage: string
  readonly workspace: string
  dispose(): Promise<void>
}

/** Builds a lean base and a separate trusted image containing synthetic selectable components. */
export async function createSandboxConfigurationFixture(): Promise<SandboxConfigurationFixture> {
  const workspace = mkdtempSync(join(tmpdir(), 'harness-sandbox-config-components-'))
  const baseImage = `harness-kit-sandbox-config-base:${Date.now().toString(36)}`
  const componentImage = `harness-kit-sandbox-config-components:${Date.now().toString(36)}`
  const baseContext = join(workspace, 'base')
  const componentContext = join(workspace, 'components-image')
  mkdirSync(baseContext, { recursive: true })
  mkdirSync(componentContext, { recursive: true })
  writeFileSync(join(baseContext, 'Dockerfile'), 'FROM node:22-alpine\n', 'utf8')
  const componentRoot = join(componentContext, 'components')
  const addComponentFile = (component: string, file: string, contents: string) => {
    const destination = join(componentRoot, component, 'rootfs', file)
    mkdirSync(join(destination, '..'), { recursive: true })
    writeFileSync(destination, contents, 'utf8')
  }
  addComponentFile('runners/codex-cli', 'usr/local/bin/codex', '#!/bin/sh\nprintf "synthetic codex fixture\\n"\n')
  addComponentFile('package-managers/pnpm', 'usr/local/bin/pnpm', '#!/bin/sh\n[ "$1" = "--version" ] && printf "9.0.0\\n"\n')
  addComponentFile('tools/vite', 'usr/local/bin/vite', '#!/bin/sh\nprintf "synthetic vite fixture\\n"\n')
  addComponentFile('tools/vite', 'usr/local/lib/node_modules/vite/package.json', JSON.stringify({ name: 'vite', version: '6.0.0', bin: { vite: '/usr/local/bin/vite' } }))
  addComponentFile('skills/fixture-skill', 'fixture-skill/SKILL.md', '# Synthetic fixture skill\n')
  writeFileSync(join(componentContext, 'Dockerfile'), [
    'FROM node:22-alpine',
    'COPY components/ /opt/harness-kit/components/',
    'RUN chmod +x /opt/harness-kit/components/runners/codex-cli/rootfs/usr/local/bin/codex /opt/harness-kit/components/package-managers/pnpm/rootfs/usr/local/bin/pnpm /opt/harness-kit/components/tools/vite/rootfs/usr/local/bin/vite',
  ].join('\n'), 'utf8')

  await execFileAsync('docker', ['build', '--tag', baseImage, baseContext], { timeout: 180_000 })
  await execFileAsync('docker', ['build', '--tag', componentImage, componentContext], { timeout: 180_000 })
  return {
    image: baseImage,
    componentImage,
    workspace,
    async dispose() {
      await Promise.all([
        execFileAsync('docker', ['image', 'rm', '--force', baseImage], { timeout: 30_000 }).catch(() => undefined),
        execFileAsync('docker', ['image', 'rm', '--force', componentImage], { timeout: 30_000 }).catch(() => undefined),
      ])
      rmSync(workspace, { recursive: true, force: true })
    },
  }
}

export async function createSandboxFixture(): Promise<SandboxFixture> {
  const workspace = mkdtempSync(join(tmpdir(), 'harness-sandbox-e2e-'))
  const image = `harness-kit-sandbox-e2e:${Date.now().toString(36)}`
  const dockerfile = [
    'FROM node:22-alpine',
    'COPY codex /usr/local/bin/codex',
    'COPY node_modules/vite /usr/local/lib/node_modules/vite',
    'COPY skills/fixture-skill /opt/harness-kit/skills/fixture-skill',
    'RUN chmod +x /usr/local/bin/codex',
  ].join('\n')
  writeFileSync(join(workspace, 'Dockerfile'), dockerfile, 'utf8')
  mkdirSync(join(workspace, 'node_modules', 'vite'), { recursive: true })
  writeFileSync(join(workspace, 'node_modules', 'vite', 'package.json'), JSON.stringify({ name: 'vite', main: 'index.js' }), 'utf8')
  writeFileSync(join(workspace, 'node_modules', 'vite', 'index.js'), 'module.exports = "sandbox-fixture-vite"\n', 'utf8')
  mkdirSync(join(workspace, 'skills', 'fixture-skill'), { recursive: true })
  writeFileSync(join(workspace, 'skills', 'fixture-skill', 'SKILL.md'), '# fixture skill\n', 'utf8')
  writeFileSync(join(workspace, 'codex'), [
    '#!/bin/sh',
    'cat >/dev/null',
    'if [ "$OPENAI_API_KEY" != "synthetic-sandbox-auth-only" ]; then echo "sandbox auth grant missing" >&2; exit 91; fi',
    'printf \'{"type":"result","result":"grant:%s","session_id":"sandbox-e2e"}\\n\' "$OPENAI_API_KEY"',
    'echo edited > sandbox-edit.txt',
  ].join('\n'), 'utf8')

  await execFileAsync('docker', ['build', '--tag', image, workspace], { timeout: 180_000 })

  return {
    image,
    workspace,
    async dispose() {
      await execFileAsync('docker', ['image', 'rm', '--force', image], { timeout: 30_000 }).catch(() => undefined)
      rmSync(workspace, { recursive: true, force: true })
    },
  }
}
