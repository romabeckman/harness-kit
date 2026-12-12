import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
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

export async function createSandboxFixture(): Promise<SandboxFixture> {
  const workspace = mkdtempSync(join(tmpdir(), 'harness-sandbox-e2e-'))
  const image = `harness-kit-sandbox-e2e:${Date.now().toString(36)}`
  const dockerfile = [
    'FROM node:22-alpine',
    'COPY codex /usr/local/bin/codex',
    'RUN chmod +x /usr/local/bin/codex',
  ].join('\n')
  writeFileSync(join(workspace, 'Dockerfile'), dockerfile, 'utf8')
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
