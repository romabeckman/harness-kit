import { describe, expect, it, vi } from 'vitest'
import { DockerExecProcessExecutor, DockerSandboxProvider, type DockerCommandOptions, type DockerCommandOutput, type IDockerCommandRunner } from '../DockerSandboxProvider'
import type { IPhaseNetworkPolicy, SandboxAuthGrant, SandboxHandle, WorkspaceDescriptor } from '../types'
import { SandboxExecutionError, SandboxExecutionErrorCode } from '../errors'

class FakeDockerCommands implements IDockerCommandRunner {
  readonly calls: Array<{ args: readonly string[]; options?: DockerCommandOptions }> = []
  private nextId = 0
  execFailure?: Error

  async run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput> {
    this.calls.push({ args, options })
    if (args[0] === 'network' && args[1] === 'create') return { exitCode: 0, stdout: `network-${++this.nextId}`, stderr: '' }
    if (args[0] === 'run' && args.includes('--network-alias')) return { exitCode: 0, stdout: 'proxy-container', stderr: '' }
    if (args[0] === 'run') return { exitCode: 0, stdout: `sandbox-${++this.nextId}`, stderr: '' }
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
    for (const call of startCalls) {
      expect(call.args).toContain('--network')
      expect(call.args).toContain('--cap-drop')
      expect(call.args).toContain('ALL')
      expect(call.args).not.toContain('--privileged')
      expect(call.args.some(arg => /docker\.sock|host\.docker\.internal|USERPROFILE|\\\.ssh/i.test(arg))).toBe(false)
      expect(call.args.some(arg => String(arg).includes('source=C:\\temp\\stage-'))).toBe(true)
    }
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
