import { describe, expect, it, vi } from 'vitest'
import { DockerExecProcessExecutor, DockerSandboxProvider, type DockerCommandOptions, type DockerCommandOutput, type IDockerCommandRunner } from '../DockerSandboxProvider'
import type { IPhaseNetworkPolicy, SandboxAuthGrant, SandboxHandle, WorkspaceDescriptor } from '../types'
import { SandboxExecutionError, SandboxExecutionErrorCode } from '../errors'

class FakeDockerCommands implements IDockerCommandRunner {
  readonly calls: Array<{ args: readonly string[]; options?: DockerCommandOptions }> = []
  private nextId = 0
  execFailure?: Error
  missingContainer = false

  async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
    this.calls.push({ args, options })
    if (args[0] === 'inspect' && args[2] === '{{.Config.Image}}' && this.missingContainer) {
      return { exitCode: 1, stdout: '', stderr: 'Error response from daemon: No such container: missing-container' }
    }
    if (args[0] === 'network' && args[1] === 'create') return { exitCode: 0, stdout: `network-${++this.nextId}`, stderr: '' }
    if (args[0] === 'run' && args.includes('--network-alias')) return { exitCode: 0, stdout: 'proxy-container', stderr: '' }
    if (args[0] === 'run') return { exitCode: 0, stdout: `sandbox-${++this.nextId}`, stderr: '' }
    if (args[0] === 'inspect' && args[2] === '{{.State.Running}}') return { exitCode: 0, stdout: 'true', stderr: '' }
    if (args[0] === 'logs') {
      return {
        exitCode: 0,
        stdout: 'HARNESS_PROXY_READY\n{"type":"SandboxNetworkBlocked","phase":"development","destination":{"host":"blocked.example","port":443,"protocol":"tcp"}}\n',
        stderr: '',
      }
    }
    if (args[0] === 'exec') {
      if (this.execFailure) throw this.execFailure
      return { exitCode: 0, stdout: 'agent output', stderr: '' }
    }
    return { exitCode: 0, stdout: '', stderr: '' }
  }
}

function workspace(projectId: string): WorkspaceDescriptor {
  return {
    runId: 'run-1',
    projectId,
    hostStage: `C:\\temp\\stage-${projectId}`,
    containerRoot: '/workspace',
    sourceDigest: 'digest',
    exclusions: { files: 0, directories: 0 },
  }
}

describe('DockerSandboxProvider', () => {
  it('I01: creates independent containers with only each staged project writable', async () => {
    const commands = new FakeDockerCommands()
    const provider = new DockerSandboxProvider(commands)

    const first = await provider.start(workspace('project-a'))
    const second = await provider.start(workspace('project-b'))

    expect(first.id).not.toBe(second.id)
    expect(first.networkName).not.toBe(second.networkName)
    const startCalls = commands.calls.filter(call => call.args[0] === 'run')
    expect(startCalls).toHaveLength(2)
    for (const [index, call] of startCalls.entries()) {
      expect(call.args).toContain('--network')
      expect(call.args).toContain('--cap-drop')
      expect(call.args).toContain('ALL')
      expect(call.args).not.toContain('--privileged')
      expect(call.args.some(arg => /docker\.sock|host\.docker\.internal|USERPROFILE|\\\.ssh/i.test(arg))).toBe(false)
      expect(call.args.some(arg => String(arg).includes('source=C:\\temp\\stage-'))).toBe(true)
      expect(call.args).toContain('com.harnesskit.owner=harness-kit')
      expect(call.args).toContain('com.harnesskit.resource=sandbox')
      expect(call.args).toContain(`com.harnesskit.project-id=project-${index === 0 ? 'a' : 'b'}`)
      expect(call.args).toContain('com.harnesskit.run-id=run-1')
    }
    const networkCreate = commands.calls.find(call => call.args[0] === 'network' && call.args[1] === 'create')
    expect(networkCreate?.args).toContain('com.harnesskit.resource=sandbox-network')
    expect(networkCreate?.args).toContain('com.harnesskit.owner=harness-kit')
  })

  it('F003 recovery: reuses only the recorded isolated container and never starts a duplicate', async () => {
    class RecoveryDockerCommands extends FakeDockerCommands {
      override async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
        this.calls.push({ args, options })
        if (args[0] === 'inspect' && args[2] === '{{.Config.Image}}') return { exitCode: 0, stdout: 'test-image', stderr: '' }
        if (args[0] === 'network' && args[1] === 'inspect') return { exitCode: 0, stdout: 'true', stderr: '' }
        if (args[0] === 'inspect' && args[2] === '{{json .NetworkSettings.Networks}}') {
          return { exitCode: 0, stdout: '{"harness-project-a-12345678-net":{}}', stderr: '' }
        }
        if (args[0] === 'inspect' && args[2] === '{{.State.Running}}') return { exitCode: 0, stdout: 'true', stderr: '' }
        return { exitCode: 0, stdout: '', stderr: '' }
      }
    }
    const commands = new RecoveryDockerCommands()
    const provider = new DockerSandboxProvider(commands)
    const retained = {
      id: 'a'.repeat(64),
      projectId: 'project-a',
      containerRoot: '/workspace',
      networkName: 'harness-project-a-12345678-net',
      image: 'test-image',
    }

    await expect(provider.reconnect(retained)).resolves.toEqual(retained)
    expect(commands.calls.some(call => call.args[0] === 'inspect')).toBe(true)
    expect(commands.calls.some(call => call.args[0] === 'run' || call.args[0] === 'network' && call.args[1] === 'create')).toBe(false)
  })

  it('F003 retry: classifies a removed retained container for safe recreation from its stage', async () => {
    const commands = new FakeDockerCommands()
    commands.missingContainer = true
    const provider = new DockerSandboxProvider(commands)
    const retained: SandboxHandle = {
      id: 'a'.repeat(64), projectId: 'project-a', containerRoot: '/workspace',
      networkName: 'harness-project-a-12345678-net', image: 'test-image',
    }

    await expect(provider.reconnect(retained)).rejects.toMatchObject({
      code: SandboxExecutionErrorCode.SANDBOX_CONTAINER_MISSING,
    })
    expect(commands.calls.some(call => call.args[0] === 'run')).toBe(false)
  })

  it('F003 retry: removes only an empty internal orphan network', async () => {
    class NetworkCleanupCommands extends FakeDockerCommands {
      attached = false
      override async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
        if (args[0] === 'network' && args[1] === 'inspect') {
          this.calls.push({ args, options })
          return { exitCode: 0, stdout: JSON.stringify({
            Name: 'harness-project-a-12345678-net', Internal: true,
            Containers: this.attached ? { container: {} } : {},
          }), stderr: '' }
        }
        return super.run(args, options)
      }
    }
    const commands = new NetworkCleanupCommands()
    const provider = new DockerSandboxProvider(commands)
    const retained: SandboxHandle = {
      id: 'a'.repeat(64), projectId: 'project-a', containerRoot: '/workspace',
      networkName: 'harness-project-a-12345678-net', image: 'test-image',
    }

    await provider.removeUnusedInternalNetwork(retained)
    expect(commands.calls.some(call => call.args[0] === 'network' && call.args[1] === 'rm')).toBe(true)
    commands.calls.length = 0
    commands.attached = true

    await provider.removeUnusedInternalNetwork(retained)
    expect(commands.calls.some(call => call.args[0] === 'network' && call.args[1] === 'rm')).toBe(false)
  })

  it('I02/F09/F14: routes exec through the isolated phase proxy and records sanitized blocks', async () => {
    const commands = new FakeDockerCommands()
    const provider = new DockerSandboxProvider(commands)
    const authorize = vi.fn(() => ({ allowed: false, phase: 'development', destination: 'blocked.example:443/tcp', reason: 'destination-not-allowed' }))
    const policy: IPhaseNetworkPolicy = {
      resolve: phase => phase === 'development' ? [{ host: 'api.example', port: 443, protocol: 'tcp' }] : [],
      authorize,
    }
    const sandbox: SandboxHandle = {
      id: 'sandbox-1',
      projectId: 'project-a',
      containerRoot: '/workspace',
      networkName: 'project-a-internal',
      image: 'test-image',
    }

    const result = await provider.exec(sandbox, 'codex', ['--prompt', 'work'], {
      cwd: '/workspace',
      env: { OPENAI_API_KEY: 'never-in-args' },
      timeoutMs: 1000,
      phase: 'development',
    }, policy)

    expect(result.stdout).toBe('agent output')
    const proxyStart = commands.calls.find(call => call.args[0] === 'run' && call.args.includes('--network-alias'))!
    expect(proxyStart.args).toContain('project-a-internal')
    expect(proxyStart.args.some(arg => String(arg).includes('api.example'))).toBe(true)
    expect(commands.calls.some(call => call.args[0] === 'network' && call.args[1] === 'connect' && call.args[2] === 'bridge')).toBe(true)
    const execCall = commands.calls.find(call => call.args[0] === 'exec')!
    expect(execCall.args.some(arg => String(arg).includes('harness-egress:3128'))).toBe(true)
    expect(execCall.args).toContain('OPENAI_API_KEY')
    expect(execCall.args.join(' ')).not.toContain('never-in-args')
    expect(execCall.options?.env?.OPENAI_API_KEY).toBe('never-in-args')
    expect(authorize).toHaveBeenCalledWith('development', { host: 'blocked.example', port: 443, protocol: 'tcp' })
  })

  it.each([true, false])('cleans up a failed proxy start only when ownership matches: %s', async owned => {
    class FailedStart extends FakeDockerCommands {
      ownership = ''
      override async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
        if (args[0] === 'run' && args.includes('--network-alias')) {
          this.calls.push({ args, options })
          this.ownership = args.find(arg => arg.startsWith('com.harnesskit.proxy-attempt='))?.split('=')[1] ?? ''
          return { exitCode: 1, stdout: '', stderr: 'name collision' }
        }
        if (args[0] === 'inspect' && args[2]?.includes('.Config.Labels')) {
          this.calls.push({ args, options })
          return { exitCode: 0, stdout: `${'a'.repeat(64)} ${owned ? this.ownership : 'foreign'}`, stderr: '' }
        }
        return super.run(args, options)
      }
    }
    const commands = new FailedStart()
    const recordProxyFailure = vi.fn()
    const policy: IPhaseNetworkPolicy = { resolve: () => [], authorize: () => ({ allowed: false, phase: 'development', destination: '' }), recordProxyFailure }
    await expect(new DockerSandboxProvider(commands).exec(
      { id: 'sandbox', projectId: 'p', containerRoot: '/workspace', networkName: 'net', image: 'test' },
      'codex', [], { cwd: '/workspace', env: {}, timeoutMs: 1000, phase: 'development' }, policy,
    )).rejects.toMatchObject({ code: SandboxExecutionErrorCode.SANDBOX_START_FAILED })
    expect(commands.ownership).not.toBe('')
    expect(commands.calls.some(call => call.args[0] === 'rm' && call.args.includes('a'.repeat(64)))).toBe(owned)
    expect(commands.calls.filter(call => call.args[0] === 'rm').every(call => call.args.includes('a'.repeat(64)))).toBe(true)
    expect(recordProxyFailure).toHaveBeenCalledWith('development', 'start-failed')
  })

  it('retains the proxy through the final audit and retries transient log failures', async () => {
    class TransientLogs extends FakeDockerCommands {
      logCalls = 0
      override async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
        if (args[0] === 'logs' && ++this.logCalls === 2) {
          this.calls.push({ args, options })
          return { exitCode: 1, stdout: '', stderr: 'sensitive daemon detail' }
        }
        return super.run(args, options)
      }
    }
    const commands = new TransientLogs()
    const policy: IPhaseNetworkPolicy = { resolve: () => [], authorize: () => ({ allowed: false, phase: 'development', destination: '' }) }
    await new DockerSandboxProvider(commands).exec(
      { id: 'sandbox', projectId: 'p', containerRoot: '/workspace', networkName: 'net', image: 'test' },
      'codex', [], { cwd: '/workspace', env: {}, timeoutMs: 1000, phase: 'development' }, policy,
    )
    const start = commands.calls.find(call => call.args[0] === 'run' && call.args.includes('--network-alias'))!
    expect(start.args).not.toContain('--rm')
    expect(commands.logCalls).toBe(3)
    expect(commands.calls.findIndex(call => call.args[0] === 'rm' && call.args.includes('proxy-container')))
      .toBeGreaterThan(commands.calls.map(call => call.args[0]).lastIndexOf('logs'))
  })

  it('fails closed when the proxy has stopped even if its ready marker remains in the logs', async () => {
    class StoppedProxy extends FakeDockerCommands {
      override async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
        if (args[0] === 'inspect' && args[2] === '{{.State.Running}}') {
          this.calls.push({ args, options })
          return { exitCode: 0, stdout: 'false', stderr: '' }
        }
        return super.run(args, options)
      }
    }
    const commands = new StoppedProxy()
    const policy: IPhaseNetworkPolicy = { resolve: () => [], authorize: () => ({ allowed: false, phase: 'development', destination: '' }) }
    await expect(new DockerSandboxProvider(commands).exec(
      { id: 'sandbox', projectId: 'p', containerRoot: '/workspace', networkName: 'net', image: 'test' },
      'codex', [], { cwd: '/workspace', env: {}, timeoutMs: 1000, phase: 'development' }, policy,
    )).rejects.toMatchObject({ code: SandboxExecutionErrorCode.SANDBOX_START_FAILED })
    expect(commands.calls.some(call => call.args[0] === 'exec')).toBe(false)
    expect(commands.calls.some(call => call.args[0] === 'rm' && call.args.includes('proxy-container'))).toBe(true)
  })

  it('fails closed when the proxy exits during agent execution', async () => {
    class ProxyExits extends FakeDockerCommands {
      checks = 0
      override async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
        if (args[0] === 'inspect' && args[2] === '{{.State.Running}}') {
          this.calls.push({ args, options })
          return { exitCode: 0, stdout: ++this.checks === 1 ? 'true' : 'false', stderr: '' }
        }
        return super.run(args, options)
      }
    }
    const commands = new ProxyExits()
    const recordProxyFailure = vi.fn()
    const policy: IPhaseNetworkPolicy = { resolve: () => [], authorize: () => ({ allowed: false, phase: 'development', destination: '' }), recordProxyFailure }
    await expect(new DockerSandboxProvider(commands).exec(
      { id: 'sandbox', projectId: 'p', containerRoot: '/workspace', networkName: 'net', image: 'test' },
      'codex', [], { cwd: '/workspace', env: {}, timeoutMs: 1000, phase: 'development' }, policy,
    )).rejects.toMatchObject({ code: SandboxExecutionErrorCode.SANDBOX_EXEC_FAILED })
    expect(recordProxyFailure).toHaveBeenCalledWith('development', 'exited')
    expect(commands.calls.some(call => call.args[0] === 'rm' && call.args.includes('proxy-container'))).toBe(true)
  })

  it('preserves the original timeout when final audit logs cannot be read', async () => {
    class FailedAudit extends FakeDockerCommands {
      logCalls = 0
      override async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
        if (args[0] === 'logs' && ++this.logCalls > 1) {
          this.calls.push({ args, options })
          throw new Error('sensitive daemon detail')
        }
        return super.run(args, options)
      }
    }
    const commands = new FailedAudit()
    commands.execFailure = new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_TIMEOUT, 'timed out')
    const policy: IPhaseNetworkPolicy = { resolve: () => [], authorize: () => ({ allowed: false, phase: 'development', destination: '' }) }
    await expect(new DockerSandboxProvider(commands).exec(
      { id: 'sandbox', projectId: 'p', containerRoot: '/workspace', networkName: 'net', image: 'test' },
      'codex', [], { cwd: '/workspace', env: {}, timeoutMs: 1000, phase: 'development' }, policy,
    )).rejects.toMatchObject({ code: SandboxExecutionErrorCode.SANDBOX_TIMEOUT, message: 'timed out' })
    expect(commands.calls.some(call => call.args[0] === 'rm' && call.args.includes('proxy-container'))).toBe(true)
  })

  it('reports audit failure while preserving a nonzero agent result without leaking logs', async () => {
    class FailedAudit extends FakeDockerCommands {
      logCalls = 0
      override async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
        if (args[0] === 'logs' && ++this.logCalls > 1) {
          this.calls.push({ args, options })
          return { exitCode: 1, stdout: 'secret', stderr: 'secret' }
        }
        if (args[0] === 'exec') {
          this.calls.push({ args, options })
          return { exitCode: 42, stdout: 'agent output', stderr: 'agent failed' }
        }
        return super.run(args, options)
      }
    }
    const commands = new FailedAudit()
    const recordProxyFailure = vi.fn()
    const policy: IPhaseNetworkPolicy = { resolve: () => [], authorize: () => ({ allowed: false, phase: 'development', destination: '' }), recordProxyFailure }
    const result = await new DockerSandboxProvider(commands).exec(
      { id: 'sandbox', projectId: 'p', containerRoot: '/workspace', networkName: 'net', image: 'test' },
      'codex', [], { cwd: '/workspace', env: {}, timeoutMs: 1000, phase: 'development' }, policy,
    )
    expect(result).toEqual({ exitCode: 42, stdout: 'agent output', stderr: 'agent failed' })
    expect(recordProxyFailure).toHaveBeenCalledWith('development', 'audit-failed')
    expect(JSON.stringify(recordProxyFailure.mock.calls)).not.toContain('secret')
    expect(commands.logCalls).toBe(4)
  })

  it('U09: maps original project paths into only that staged container root', () => {
    const provider = new DockerSandboxProvider(new FakeDockerCommands())
    const sandbox: SandboxHandle = {
      id: 'sandbox-1',
      projectId: 'project-a',
      containerRoot: '/workspace',
      networkName: 'project-a-internal',
      image: 'test-image',
    }
    const grant: SandboxAuthGrant = { runner: 'codex-cli', env: { OPENAI_API_KEY: 'temporary-value' } }
    const executor = new DockerExecProcessExecutor(
      provider,
      sandbox,
      'C:\\temp\\stage-project-a',
      'C:\\projects\\project-a',
      grant,
      { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
    )

    const mapped = executor.prepareInvocation({
      agent: 'agent',
      mode: 'autonomous',
      workspacePath: 'C:\\projects\\project-a',
      additionalDirs: ['C:\\projects\\project-a\\docs'],
      env: { HOST_SECRET: 'must-not-pass' },
    })
    expect(mapped.workspacePath).toBe('/workspace')
    expect(mapped.additionalDirs).toEqual(['/workspace/docs'])
    expect(mapped.env).toEqual({})
    expect(executor.runnerAuthenticationEnvironment()).toEqual({ OPENAI_API_KEY: 'temporary-value' })
    expect(() => executor.prepareInvocation({
      agent: 'agent', mode: 'autonomous', additionalDirs: ['C:\\projects\\other-project'],
    })).toThrow(/outside its staged project workspace/i)
  })

  it.each<{ granted: SandboxAuthGrant['env']; codexKey: string }>([
    { granted: { OPENAI_API_KEY: 'synthetic' }, codexKey: 'synthetic' },
    { granted: { OPENAI_API_KEY: 'synthetic', CODEX_API_KEY: 'explicit' }, codexKey: 'explicit' },
  ])('runs Codex in a staged workspace without Git metadata using the explicit grant', async ({ granted, codexKey }) => {
    const provider = new DockerSandboxProvider(new FakeDockerCommands())
    const run = vi.spyOn(provider, 'exec').mockResolvedValue({ exitCode: 0, stdout: '', stderr: '' })
    const executor = new DockerExecProcessExecutor(
      provider,
      { id: 'box', projectId: 'p', containerRoot: '/workspace', networkName: 'net', image: 'test' },
      '/stage', '/project',
      { runner: 'codex-cli', env: granted },
      { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
    )
    const context = { cwd: '/workspace', env: {}, runnerAuthEnv: executor.runnerAuthenticationEnvironment(), timeoutMs: 1000 }

    await executor.execute('codex', ['exec', '--json'], context)
    expect(run.mock.calls[0][2]).toEqual(['exec', '--skip-git-repo-check', '--json'])
    expect(run.mock.calls[0][3].runnerAuthEnv).toEqual({ OPENAI_API_KEY: 'synthetic', CODEX_API_KEY: codexKey })
    await executor.execute('codex', ['exec', '--skip-git-repo-check', 'resume', 'session'], context)
    expect(run.mock.calls[1][2]).toEqual(['exec', '--skip-git-repo-check', 'resume', 'session'])
    await executor.execute('other', ['exec', '--json'], context)
    expect(run.mock.calls[2][2]).toEqual(['exec', '--json'])
    expect(run.mock.calls[2][3].runnerAuthEnv).toEqual(granted)
  })

  it('rechecks grant expiry between invocations without forwarding an expired grant', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
    try {
      const executor = new DockerExecProcessExecutor(
        new DockerSandboxProvider(new FakeDockerCommands()),
        { id: 'box', projectId: 'p', containerRoot: '/workspace', networkName: 'net', image: 'test' },
        '/stage', '/project',
        { runner: 'codex-cli', env: { OPENAI_API_KEY: 'synthetic' }, expiresAt: new Date(2000).toISOString() },
        { resolve: () => [], authorize: () => ({ allowed: false, phase: 'unknown', destination: '' }) },
      )
      expect(executor.runnerAuthenticationEnvironment()).toHaveProperty('OPENAI_API_KEY')
      now.mockReturnValue(2000)
      expect(() => executor.runnerAuthenticationEnvironment()).toThrow(/valid runner-scoped/i)
    } finally { now.mockRestore() }
  })

  it('I02: terminates and restarts the project container after a timeout', async () => {
    const commands = new FakeDockerCommands()
    commands.execFailure = new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_TIMEOUT, 'timed out')
    const provider = new DockerSandboxProvider(commands)
    const sandbox: SandboxHandle = {
      id: 'sandbox-1', projectId: 'project-a', containerRoot: '/workspace',
      networkName: 'project-a-internal', image: 'test-image',
    }
    const policy: IPhaseNetworkPolicy = { resolve: () => [], authorize: () => ({ allowed: false, phase: 'development', destination: '' }) }

    await expect(provider.exec(sandbox, 'codex', [], {
      cwd: '/workspace', env: {}, timeoutMs: 5, phase: 'development',
    }, policy)).rejects.toMatchObject({ code: SandboxExecutionErrorCode.SANDBOX_TIMEOUT })

    expect(commands.calls.some(call => call.args[0] === 'kill' && call.args.includes('sandbox-1'))).toBe(true)
    expect(commands.calls.some(call => call.args[0] === 'start' && call.args.includes('sandbox-1'))).toBe(true)
    expect(commands.calls.some(call => call.args[0] === 'exec' && call.args.includes('codex'))).toBe(true)
  })
})
