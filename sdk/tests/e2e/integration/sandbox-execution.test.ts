import { afterEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { CodexCLIRunner } from '../../../src/agent-runner/codex-cli/CodexCLIRunner'
import { DockerExecProcessExecutor, DockerSandboxProvider, LocalDockerCommandRunner, type DockerCommandOptions, type DockerCommandOutput, type IDockerCommandRunner } from '../../../src/sandbox/DockerSandboxProvider'
import { WorkspaceSnapshotService } from '../../../src/sandbox/WorkspaceSnapshotService'
import { isDockerEngineReady, createSandboxFixture, type SandboxFixture } from '../../helpers/SandboxFixture'
import type { SandboxHandle } from '../../../src/sandbox/types'
import type { WorkspaceDescriptor } from '../../../src/sandbox/types'

const workspaces: string[] = []
let fixture: SandboxFixture | undefined

class RecordingDockerCommandRunner implements IDockerCommandRunner {
  readonly calls: Array<{ args: readonly string[]; durationMs: number; stdout: string; exitCode: number | null }> = []
  private readonly delegate = new LocalDockerCommandRunner()

  async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
    const startedAt = performance.now()
    const result = await this.delegate.run(args, options)
    this.calls.push({ args: [...args], durationMs: performance.now() - startedAt, stdout: result.stdout, exitCode: result.exitCode })
    return result
  }
}

afterEach(async () => {
  if (fixture) {
    await fixture.dispose()
    fixture = undefined
  }
  for (const workspace of workspaces.splice(0)) rmSync(workspace, { recursive: true, force: true })
})

describe('F001 sandbox execution E2E', () => {
  it('F01/F03/F11: runs a CLI edit in Docker and leaves the original workspace unchanged', async context => {
    if (!await isDockerEngineReady()) context.skip()

    fixture = await createSandboxFixture()
    const original = mkdtempSync(join(tmpdir(), 'harness-sandbox-original-'))
    workspaces.push(original)
    const originalFile = join(original, 'source.txt')
    writeFileSync(originalFile, 'original content', 'utf8')

    const snapshots = new WorkspaceSnapshotService()
    const dockerCommands = new RecordingDockerCommandRunner()
    const provider = new DockerSandboxProvider(dockerCommands, fixture.image)
    let descriptor: WorkspaceDescriptor | undefined
    let sandbox: SandboxHandle | undefined
    try {
      await provider.verifyImage(fixture.image, 'codex-cli')
      descriptor = await snapshots.create({ kind: 'current-tree', root: original })
      sandbox = await provider.start(descriptor, fixture.image)
      const processExecutor = new DockerExecProcessExecutor(
        provider,
        sandbox,
        descriptor.hostStage,
        original,
        { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic-sandbox-auth-only' } },
        { resolve: () => [], authorize: () => ({ allowed: false, phase: 'development', destination: '' }) },
      )
      const runner = new CodexCLIRunner({ processExecutor })
      const invocation = {
        agent: 'test-agent',
        mode: 'autonomous' as const,
        skill: 'sandbox-test',
        prompt: 'write one marker file',
        workspacePath: original,
        model: 'test-model',
        phaseKey: 'development',
      }
      const output = await runner.run(invocation)
      const secondOutput = await runner.run({ ...invocation, prompt: 'write another marker file' })

      expect(output.session?.id).toBe('sandbox-e2e')
      expect(output.stdout).toContain('[REDACTED]')
      expect(output.stdout).not.toContain('synthetic-sandbox-auth-only')
      expect(output.raw).not.toContain('synthetic-sandbox-auth-only')
      expect(secondOutput.session?.id).toBe('sandbox-e2e')
      expect(readFileSync(originalFile, 'utf8')).toBe('original content')
      expect(readFileSync(join(descriptor.hostStage, 'sandbox-edit.txt'), 'utf8').trim()).toBe('edited')
      expect(existsSync(join(original, 'sandbox-edit.txt'))).toBe(false)

      const proxyStarts = dockerCommands.calls.filter(call => call.args[0] === 'run' && call.args.includes('--network-alias'))
      const proxyConnections = dockerCommands.calls.filter(call => call.args[0] === 'network' && call.args[1] === 'connect' && call.args[2] === 'bridge')
      const proxyLogs = dockerCommands.calls.filter(call => call.args[0] === 'logs')
      for (const start of proxyStarts) expect(start.args).not.toContain('--rm')
      const proxyRemovals = dockerCommands.calls.filter(call => call.args[0] === 'rm' && call.args[1] === '--force')
      expect(proxyStarts).toHaveLength(2)
      expect(proxyConnections).toHaveLength(2)
      expect(proxyRemovals).toHaveLength(2)

      const proxyIds = proxyStarts.map(call => call.stdout.trim().split(/\s+/)[0]).filter(Boolean)
      expect(proxyIds).toHaveLength(proxyStarts.length)
      for (const proxyId of proxyIds) {
        expect(proxyConnections.filter(call => call.args[3] === proxyId)).toHaveLength(1)
        const containerLogs = proxyLogs.filter(call => call.args[1] === proxyId)
        expect(containerLogs.length).toBeGreaterThanOrEqual(2)
        // Up to 30 readiness checks and three attempts at reading the final audit.
        expect(containerLogs.length).toBeLessThanOrEqual(33)
        expect(containerLogs.some(call => call.stdout.includes('HARNESS_PROXY_READY'))).toBe(true)
        expect(proxyRemovals.filter(call => call.args[2] === proxyId)).toHaveLength(1)
        const removal = proxyRemovals.find(call => call.args[2] === proxyId)!
        expect(dockerCommands.calls.indexOf(removal)).toBeGreaterThan(dockerCommands.calls.indexOf(containerLogs.at(-1)!))
      }

      const proxyLifecycleCalls = [...proxyStarts, ...proxyConnections, ...proxyLogs, ...proxyRemovals]
      const proxyLifecycleMilliseconds = proxyLifecycleCalls.reduce((total, call) => total + call.durationMs, 0)
      const sumDuration = (calls: typeof proxyLifecycleCalls) => Math.round(calls.reduce((total, call) => total + call.durationMs, 0))
      console.info(`F001_PROXY_EVIDENCE ${JSON.stringify({
        invocations: 2,
        lifecycleCalls: proxyLifecycleCalls.length,
        commandCounts: { start: proxyStarts.length, connect: proxyConnections.length, logs: proxyLogs.length, remove: proxyRemovals.length },
        commandMilliseconds: {
          start: sumDuration(proxyStarts),
          connect: sumDuration(proxyConnections),
          logs: sumDuration(proxyLogs),
          remove: sumDuration(proxyRemovals),
        },
        lifecycleMilliseconds: Math.round(proxyLifecycleMilliseconds),
      })}`)
    } finally {
      if (sandbox) await provider.stop(sandbox)
      if (descriptor) await snapshots.dispose(descriptor)
    }
  }, 120_000)
})
