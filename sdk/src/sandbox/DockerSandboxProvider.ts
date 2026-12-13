import { randomUUID } from 'node:crypto'
import { spawn } from 'cross-spawn'
import path from 'node:path'
import type { AgentProcessContext, AgentProcessOutput, IAgentProcessExecutor } from '../agent-runner/IAgentProcessExecutor'
import type { DockerPreflightResult, SandboxHandle, SupportedCli, WorkspaceDescriptor } from './types'
import type { IPhaseNetworkPolicy } from './types'
import { SandboxExecutionError, SandboxExecutionErrorCode } from './errors'
import { assertGrantCurrent, SANDBOX_AUTH_ENVIRONMENT_KEYS } from './SandboxAuthBroker'

export interface DockerCommandOutput {
  readonly exitCode: number | null
  readonly stdout: string
  readonly stderr: string
}

export interface DockerCommandOptions {
  readonly signal?: AbortSignal
  readonly timeoutMs?: number
  readonly stdin?: string
  readonly onStdoutLine?: (line: string) => void
  readonly env?: Readonly<Record<string, string | undefined>>
}

export interface IDockerCommandRunner {
  run(args: readonly string[], options?: DockerCommandOptions): Promise<DockerCommandOutput>
}

/** Runs the Docker CLI without a shell so arguments cannot be reinterpreted. */
export class LocalDockerCommandRunner implements IDockerCommandRunner {
  run(args: readonly string[], options: DockerCommandOptions = {}): Promise<DockerCommandOutput> {
    return new Promise((resolve, reject) => {
      if (options.signal?.aborted) {
        reject(new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_ABORTED, 'Docker command was cancelled.'))
        return
      }

      let child: ReturnType<typeof spawn>
      try {
        child = spawn('docker', [...args], {
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
          env: { ...process.env, ...options.env },
        })
      } catch (error) {
        reject(error)
        return
      }

      let stdout = ''
      let stderr = ''
      let lineBuffer = ''
      let settled = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const cleanup = () => {
        if (timer) clearTimeout(timer)
        options.signal?.removeEventListener('abort', onAbort)
      }
      const stop = () => {
        if (child.pid) {
          if (process.platform === 'win32') {
            const killer = spawn('taskkill', ['/pid', child.pid.toString(), '/f', '/t'], { windowsHide: true })
            killer.on('error', () => { try { child.kill() } catch { /* best effort */ } })
          } else {
            try { process.kill(-child.pid, 'SIGKILL') }
            catch { try { child.kill('SIGKILL') } catch { /* best effort */ } }
          }
        } else {
          try { child.kill() } catch { /* best effort */ }
        }
      }
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        cleanup()
        stop()
        reject(error)
      }
      const onAbort = () => fail(new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_ABORTED, 'Docker command was cancelled.'))

      options.signal?.addEventListener('abort', onAbort, { once: true })
      if (options.timeoutMs && options.timeoutMs > 0) {
        timer = setTimeout(() => fail(new SandboxExecutionError(
          SandboxExecutionErrorCode.SANDBOX_TIMEOUT,
          `Docker command timed out after ${options.timeoutMs}ms.`,
        )), options.timeoutMs)
      }

      child.stdout?.on('data', chunk => {
        const text = chunk.toString()
        stdout += text
        lineBuffer += text
        const lines = lineBuffer.split('\n')
        lineBuffer = lines.pop() ?? ''
        for (const line of lines) if (line.trim()) options.onStdoutLine?.(line)
      })
      child.stderr?.on('data', chunk => { stderr += chunk.toString() })
      child.on('error', error => {
        if (settled) return
        settled = true
        cleanup()
        reject(error)
      })
      child.on('close', code => {
        if (settled) return
        settled = true
        cleanup()
        if (lineBuffer.trim()) options.onStdoutLine?.(lineBuffer)
        resolve({ exitCode: code, stdout, stderr })
      })

      if (options.stdin !== undefined && child.stdin) child.stdin.write(options.stdin, 'utf8')
      child.stdin?.end()
    })
  }
}

const RUNNER_BINARIES: Record<SupportedCli, string> = {
  'claude-cli': 'claude',
  'codex-cli': 'codex',
  'copilot-cli': 'copilot',
  'antigravity-cli': 'agy',
}

export const SANDBOX_PROXY_SOURCE = String.raw`
const http=require('http');const net=require('net');
const phase=process.env.HARNESS_PROXY_PHASE||'unknown';
const allowed=JSON.parse(process.env.HARNESS_PROXY_ALLOWLIST||'[]');
const proxyPort=Number(process.env.HARNESS_PROXY_PORT||3128);
function hostName(h){return String(h||'').replace(/^\[|\]$/g,'').replace(/\.$/,'').toLowerCase()}
function permitted(h,p){const n=hostName(h);return allowed.some(x=>hostName(x.host)===n&&x.port===p&&x.protocol==='tcp')}
function blocked(h,p){process.stdout.write(JSON.stringify({type:'SandboxNetworkBlocked',phase,destination:{host:hostName(h),port:p,protocol:'tcp'}})+'\n')}
function target(u){try{const x=new URL(u);const p=Number(x.port||((x.protocol==='https:')?'443':'80'));if(!['http:','https:'].includes(x.protocol)||!p)return null;return {host:hostName(x.hostname),port:p,path:x.pathname+x.search}}catch{return null}}
const server=http.createServer((req,res)=>{
  req.on('error',()=>{});
  res.on('error',()=>{});
  const t=target(req.url);
  if(!t){res.writeHead(400).end();return}
  if(!permitted(t.host,t.port)){blocked(t.host,t.port);res.writeHead(403).end('Destination denied by sandbox policy');return}
  const headers={...req.headers};
  delete headers['proxy-authorization'];
  delete headers['proxy-connection'];
  const out=http.request({hostname:t.host,port:t.port,method:req.method,path:t.path,headers},r=>{
    r.on('error',()=>res.destroy());
    res.writeHead(r.statusCode||502,r.headers);
    r.pipe(res);
  });
  out.on('error',()=>{if(!res.headersSent&&!res.destroyed)res.writeHead(502).end();else res.destroy()});
  req.on('aborted',()=>out.destroy());
  res.on('close',()=>out.destroy());
  req.pipe(out);
});
server.on('connect',(req,client,head)=>{
  let out,established=false;
  client.on('error',()=>{if(out)out.destroy()});
  client.on('close',()=>{if(out)out.destroy()});
  const t=target('https://'+req.url);
  if(!t||!/^\[?[a-z0-9:.\-]+\]?:[0-9]{1,5}$/i.test(req.url)){client.end('HTTP/1.1 400 Bad Request\r\n\r\n');return}
  if(!permitted(t.host,t.port)){blocked(t.host,t.port);client.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return}
  out=net.connect(t.port,t.host,()=>{
    established=true;
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if(head.length)out.write(head);
    client.pipe(out);
    out.pipe(client);
  });
  out.on('error',()=>{
    if(established)client.destroy();
    else if(!client.destroyed)client.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n');
  });
});
server.listen(proxyPort,'0.0.0.0',()=>process.stdout.write('HARNESS_PROXY_READY\n'));
`

export class DockerSandboxProvider {
  constructor(
    private readonly commands: IDockerCommandRunner = new LocalDockerCommandRunner(),
    private readonly image = 'harness-kit/sandbox:latest',
  ) { }

  async diagnose(): Promise<DockerPreflightResult> {
    try {
      const cli = await this.commands.run(['--version'], { timeoutMs: 10_000 })
      if (cli.exitCode !== 0) {
        return { state: 'missing-cli', message: cli.stderr || 'Docker CLI did not return a version.', guidance: 'Install Docker Desktop or the Docker Engine CLI, then retry.' }
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return { state: 'missing-cli', message: 'Docker CLI is not installed.', guidance: 'Install Docker Desktop or the Docker Engine CLI, then retry.' }
      }
      return { state: 'missing-cli', message: 'Docker CLI could not be started.', guidance: 'Install or repair Docker Desktop, then retry.' }
    }

    try {
      const info = await this.commands.run(['info', '--format', '{{.ServerVersion}}'], { timeoutMs: 15_000 })
      if (info.exitCode === 0) return { state: 'ready' }
      const detail = info.stderr.toLowerCase()
      if (/permission denied|access is denied|forbidden|\baccess denied\b/.test(detail)) {
        return { state: 'permission-error', message: 'Docker is installed but the current user cannot access the engine.', guidance: 'Check Docker Desktop access or the user’s Docker group permissions, then retry.' }
      }
      return { state: 'daemon-unavailable', message: 'Docker CLI is available but the engine is not reachable.', guidance: 'Start the Docker daemon and retry.' }
    } catch (error) {
      const detail = String((error as Error).message ?? '').toLowerCase()
      if (/permission denied|access is denied|forbidden/.test(detail)) {
        return { state: 'permission-error', message: 'Docker is installed but the current user cannot access the engine.', guidance: 'Check Docker Desktop access or the user’s Docker group permissions, then retry.' }
      }
      return { state: 'daemon-unavailable', message: 'Docker CLI is available but the engine is not reachable.', guidance: 'Start the Docker daemon and retry.' }
    }
  }

  async verifyImage(image: string, runner: SupportedCli): Promise<void> {
    validateImageReference(image)
    const inspected = await this.commands.run(['image', 'inspect', image], { timeoutMs: 15_000 })
    if (inspected.exitCode !== 0) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.DOCKER_IMAGE_MISSING,
        `Sandbox image "${image}" is unavailable locally.`,
        'Build or obtain an image containing the selected CLI, then retry.',
      )
    }

    const binary = RUNNER_BINARIES[runner]
    const probe = await this.commands.run([
      'run', '--rm', '--network', 'none', '--entrypoint', 'sh', image, '-lc', `command -v ${binary}`,
    ], { timeoutMs: 30_000 })
    if (probe.exitCode !== 0 || !probe.stdout.trim()) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.CLI_INCOMPATIBLE,
        `Sandbox image "${image}" does not contain a usable ${runner} CLI.`,
        'Select a compatible sandbox image and retry.',
      )
    }
    const runtimeProbe = await this.commands.run([
      'run', '--rm', '--network', 'none', '--entrypoint', 'sh', image, '-lc', 'command -v node',
    ], { timeoutMs: 30_000 })
    if (runtimeProbe.exitCode !== 0 || !runtimeProbe.stdout.trim()) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.CLI_INCOMPATIBLE,
        `Sandbox image "${image}" does not contain the Node.js runtime required by the policy proxy.`,
        'Select a compatible sandbox image with Node.js and the selected CLI, then retry.',
      )
    }
  }

  async start(workspace: WorkspaceDescriptor, image = this.image): Promise<SandboxHandle> {
    validateImageReference(image)
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(workspace.projectId)
      || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(workspace.runId)) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.INVALID_SOURCE, 'Sandbox resource ownership identifiers are invalid.')
    }
    if (!path.isAbsolute(workspace.hostStage) || !path.posix.isAbsolute(workspace.containerRoot)
      || /[,\r\n]/.test(workspace.hostStage) || /[,\r\n]/.test(workspace.containerRoot)) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.PATH_OUTSIDE_ROOT, 'Sandbox workspace roots must be absolute paths.')
    }
    const name = `harness-${workspace.projectId.replace(/[^a-zA-Z0-9_.-]/g, '-')}-${randomUUID().slice(0, 8)}`
    const networkName = `${name}-net`
    const ownershipLabels = [
      '--label', 'com.harnesskit.owner=harness-kit',
      '--label', 'com.harnesskit.resource=sandbox',
      '--label', `com.harnesskit.project-id=${workspace.projectId}`,
      '--label', `com.harnesskit.run-id=${workspace.runId}`,
    ]
    const network = await this.commands.run([
      'network', 'create', '--driver', 'bridge', '--internal',
      '--label', 'com.harnesskit.owner=harness-kit',
      '--label', 'com.harnesskit.resource=sandbox-network',
      '--label', `com.harnesskit.project-id=${workspace.projectId}`,
      '--label', `com.harnesskit.run-id=${workspace.runId}`,
      networkName,
    ], { timeoutMs: 20_000 })
    if (network.exitCode !== 0) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_START_FAILED, 'Docker could not create the isolated project network.')
    }
    const args = [
      'run', '-d', '--name', name,
      ...ownershipLabels,
      '--network', networkName,
      '--cap-drop', 'ALL',
      '--security-opt', 'no-new-privileges:true',
      '--pids-limit', '256',
      '--mount', `type=bind,source=${workspace.hostStage},target=${workspace.containerRoot}`,
      '--workdir', workspace.containerRoot,
      '--entrypoint', 'sh',
      image,
      '-lc', 'while :; do sleep 3600; done',
    ]

    const result = await this.commands.run(args, { timeoutMs: 60_000 })
    if (result.exitCode !== 0 || !result.stdout.trim()) {
      await this.commands.run(['rm', '--force', name], { timeoutMs: 15_000 }).catch(() => undefined)
      await this.commands.run(['network', 'rm', networkName], { timeoutMs: 15_000 }).catch(() => undefined)
      const detail = result.stderr.trim()
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.SANDBOX_START_FAILED,
        detail ? `Docker could not start the project sandbox: ${detail}` : 'Docker could not start the project sandbox.',
        'Check the selected image and Docker engine, then retry.',
      )
    }
    return {
      id: result.stdout.trim().split(/\s+/)[0],
      projectId: workspace.projectId,
      containerRoot: workspace.containerRoot,
      networkName,
      image,
    }
  }

  /** Reattaches to the retained isolated container without creating a second resource. */
  async reconnect(sandbox: SandboxHandle): Promise<SandboxHandle> {
    if (!/^[a-f0-9]{12,64}$/i.test(sandbox.id)
      || !/^harness-[A-Za-z0-9_.-]{1,120}-net$/.test(sandbox.networkName)) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.INVALID_SOURCE, 'Sandbox recovery identifiers are invalid.')
    }
    validateImageReference(sandbox.image)
    const image = await this.commands.run(['inspect', '--format', '{{.Config.Image}}', sandbox.id], { timeoutMs: 15_000 })
    if (image.exitCode !== 0 && isMissingContainerError(image.stderr)) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_CONTAINER_MISSING, 'The retained sandbox container no longer exists.')
    }
    if (image.exitCode !== 0 || image.stdout.trim() !== sandbox.image) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.INVALID_SOURCE, 'The retained sandbox container is unavailable or no longer matches its recorded image.')
    }
    const network = await this.commands.run(['network', 'inspect', '--format', '{{.Internal}}', sandbox.networkName], { timeoutMs: 15_000 })
    if (network.exitCode !== 0 || network.stdout.trim() !== 'true') {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.INVALID_SOURCE, 'The retained sandbox network is unavailable or not isolated.')
    }
    const attached = await this.commands.run(['inspect', '--format', '{{json .NetworkSettings.Networks}}', sandbox.id], { timeoutMs: 15_000 })
    let networks: Record<string, unknown>
    try { networks = JSON.parse(attached.stdout.trim()) as Record<string, unknown> }
    catch { throw new SandboxExecutionError(SandboxExecutionErrorCode.INVALID_SOURCE, 'The retained sandbox network state is unavailable.') }
    if (attached.exitCode !== 0 || !Object.hasOwn(networks, sandbox.networkName)) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.INVALID_SOURCE, 'The retained sandbox is not attached to its isolated network.')
    }
    const running = await this.commands.run(['inspect', '--format', '{{.State.Running}}', sandbox.id], { timeoutMs: 15_000 })
    if (running.exitCode !== 0) throw new SandboxExecutionError(SandboxExecutionErrorCode.INVALID_SOURCE, 'The retained sandbox container is unavailable.')
    if (running.stdout.trim() !== 'true') {
      const started = await this.commands.run(['start', sandbox.id], { timeoutMs: 15_000 })
      if (started.exitCode !== 0) throw new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_START_FAILED, 'Docker could not restart the retained sandbox container.')
    }
    return sandbox
  }

  /** Removes an orphaned internal network only when no containers remain attached. */
  async removeUnusedInternalNetwork(sandbox: SandboxHandle): Promise<void> {
    if (!/^harness-[A-Za-z0-9_.-]{1,120}-net$/.test(sandbox.networkName)) return
    const result = await this.commands.run(['network', 'inspect', '--format', '{{json .}}', sandbox.networkName], { timeoutMs: 15_000 })
    if (result.exitCode !== 0) return
    let network: { Name?: unknown; Internal?: unknown; Containers?: unknown }
    try { network = JSON.parse(result.stdout.trim()) as typeof network }
    catch { return }
    if (network.Name !== sandbox.networkName || network.Internal !== true || !network.Containers
      || typeof network.Containers !== 'object' || Object.keys(network.Containers).length !== 0) return
    await this.commands.run(['network', 'rm', sandbox.networkName], { timeoutMs: 15_000 }).catch(() => undefined)
  }

  async exec(
    sandbox: SandboxHandle,
    command: string,
    args: readonly string[],
    context: AgentProcessContext,
    networkPolicy: IPhaseNetworkPolicy,
  ): Promise<AgentProcessOutput> {
    if (!isPathWithin(context.cwd, sandbox.containerRoot)) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.PATH_OUTSIDE_ROOT, 'Agent working directory is outside its project sandbox.')
    }
    const proxyAttempt = randomUUID()
    const proxyName = `harness-egress-${proxyAttempt.slice(0, 12)}`
    const phase = context.phase && /^[a-zA-Z0-9:_-]{1,64}$/.test(context.phase) ? context.phase : 'unknown'
    const allowlist = networkPolicy.resolve(phase)
    let proxy: DockerCommandOutput
    try {
      proxy = await this.commands.run([
        'run', '-d', '--name', proxyName,
        '--label', `com.harnesskit.proxy-attempt=${proxyAttempt}`,
        '--network', sandbox.networkName,
        '--network-alias', 'harness-egress',
        '--cap-drop', 'ALL',
        '--security-opt', 'no-new-privileges:true',
        '--pids-limit', '64',
        '--env', `HARNESS_PROXY_PHASE=${phase}`,
        '--env', `HARNESS_PROXY_ALLOWLIST=${JSON.stringify(allowlist)}`,
        '--env', 'HARNESS_PROXY_PORT=3128',
        '--env', 'HTTP_PROXY=', '--env', 'HTTPS_PROXY=', '--env', 'ALL_PROXY=',
        '--env', 'http_proxy=', '--env', 'https_proxy=', '--env', 'all_proxy=', '--env', 'NO_PROXY=', '--env', 'no_proxy=',
        '--env', 'NODE_USE_ENV_PROXY=0',
        '--entrypoint', 'node',
        sandbox.image,
        '-e', SANDBOX_PROXY_SOURCE,
      ], { timeoutMs: 30_000 })
    } catch {
      networkPolicy.recordProxyFailure?.(phase, 'start-failed')
      await this.removeOwnedFailedProxy(proxyName, proxyAttempt)
      throw new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_START_FAILED, 'Docker could not start the phase network policy proxy.')
    }
    if (proxy.exitCode !== 0 || !proxy.stdout.trim()) {
      networkPolicy.recordProxyFailure?.(phase, 'start-failed')
      await this.removeOwnedFailedProxy(proxyName, proxyAttempt)
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.SANDBOX_START_FAILED,
        'Docker could not start the phase network policy proxy.',
        'Verify that the local policy proxy image is available, then retry.',
      )
    }
    const proxyId = proxy.stdout.trim().split(/\s+/)[0]
    let result: AgentProcessOutput | undefined
    let executionError: unknown
    let failed = false
    let proxyReady = false
    try {
      const externalNetwork = await this.commands.run(['network', 'connect', 'bridge', proxyId], { timeoutMs: 15_000 })
      if (externalNetwork.exitCode !== 0) {
        throw new SandboxExecutionError(
          SandboxExecutionErrorCode.SANDBOX_START_FAILED,
          'Docker could not connect the policy proxy to the outbound network.',
          'Check the Docker bridge network and retry.',
        )
      }
      await this.waitForProxy(proxyId)
      proxyReady = true

      const envArgs: string[] = []
      const childEnvironment = { ...context.env, ...(context.runnerAuthEnv ?? {}) }
      for (const [key, value] of Object.entries(childEnvironment)) {
        if (value === undefined) continue
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue
        if (/^(http_proxy|https_proxy|all_proxy|no_proxy)$/i.test(key)) continue
        envArgs.push('--env', key)
      }
      const proxyUrl = 'http://harness-egress:3128'
      envArgs.push('--env', `HTTP_PROXY=${proxyUrl}`, '--env', `HTTPS_PROXY=${proxyUrl}`)
      envArgs.push('--env', `http_proxy=${proxyUrl}`, '--env', `https_proxy=${proxyUrl}`)
      envArgs.push('--env', `ALL_PROXY=${proxyUrl}`, '--env', `all_proxy=${proxyUrl}`)
      envArgs.push('--env', 'NO_PROXY=localhost,127.0.0.1,::1', '--env', 'no_proxy=localhost,127.0.0.1,::1')
      result = await this.commands.run([
        'exec', ...(context.stdin === undefined ? [] : ['-i']),
        '--workdir', context.cwd,
        ...envArgs,
        sandbox.id,
        command,
        ...args,
      ], {
        signal: context.signal,
        timeoutMs: context.timeoutMs,
        stdin: context.stdin,
        onStdoutLine: context.onStdoutLine,
        env: childEnvironment,
      })
    } catch (error) {
      failed = true
      executionError = error
      if (!proxyReady) networkPolicy.recordProxyFailure?.(phase, 'start-failed')
      if (error instanceof SandboxExecutionError && [
        SandboxExecutionErrorCode.SANDBOX_ABORTED,
        SandboxExecutionErrorCode.SANDBOX_TIMEOUT,
      ].includes(error.code)) {
        try { await this.terminateInterruptedExec(sandbox) }
        catch (terminationError) {
          executionError = new SandboxExecutionError(error.code, error.message, error.guidance, {
            cause: new AggregateError([error, terminationError], 'The interrupted sandbox could not be safely reset.'),
          })
        }
      }
    }

    let auditError: unknown
    try {
      if (proxyReady) await this.collectBlockedDestinations(proxyId, phase, networkPolicy)
    } catch (error) {
      auditError = error
    } finally {
      await this.commands.run(['rm', '--force', proxyId], { timeoutMs: 15_000 }).catch(() => undefined)
    }
    if (failed) throw executionError
    if (result && result.exitCode !== 0) return result
    if (auditError) throw auditError
    return result!
  }

  private async removeOwnedFailedProxy(proxyName: string, proxyAttempt: string): Promise<void> {
    try {
      const inspected = await this.commands.run([
        'inspect', '--format', '{{.Id}} {{index .Config.Labels "com.harnesskit.proxy-attempt"}}', proxyName,
      ], { timeoutMs: 15_000 })
      const [id, label] = inspected.stdout.trim().split(/\s+/)
      if (inspected.exitCode === 0 && /^[a-f0-9]{64}$/.test(id) && label === proxyAttempt) {
        await this.commands.run(['rm', '--force', id], { timeoutMs: 15_000 })
      }
    } catch { /* Cleanup is best effort; never remove an unverified container. */ }
  }

  private async waitForProxy(proxyId: string): Promise<void> {
    for (let attempt = 0; attempt < 30; attempt++) {
      let logs: DockerCommandOutput | undefined
      try { logs = await this.commands.run(['logs', proxyId], { timeoutMs: 3_000 }) }
      catch { /* Retry transient Docker errors. */ }
      if (logs?.exitCode === 0 && logs.stdout.includes('HARNESS_PROXY_READY')) {
        let state: DockerCommandOutput | undefined
        try { state = await this.commands.run(['inspect', '--format', '{{.State.Running}}', proxyId], { timeoutMs: 5_000 }) }
        catch { /* Retry transient Docker errors. */ }
        if (state?.exitCode === 0 && state.stdout.trim() === 'true') return
        if (state?.exitCode === 0 && state.stdout.trim() === 'false') break
      }
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    throw new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_START_FAILED, 'The phase network policy proxy did not become ready.')
  }

  private async terminateInterruptedExec(sandbox: SandboxHandle): Promise<void> {
    const killed = await this.commands.run(['kill', '--signal', 'KILL', sandbox.id], { timeoutMs: 10_000 }).catch(() => undefined)
    if (!killed || killed.exitCode !== 0) {
      await this.commands.run(['rm', '--force', sandbox.id], { timeoutMs: 10_000 }).catch(() => undefined)
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.SANDBOX_EXEC_FAILED,
        'The interrupted agent process could not be confirmed stopped; its sandbox was removed.',
      )
    }
    const restarted = await this.commands.run(['start', sandbox.id], { timeoutMs: 15_000 })
    if (restarted.exitCode !== 0) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.SANDBOX_EXEC_FAILED,
        'The interrupted agent was stopped, but its project sandbox could not be restarted.',
      )
    }
  }

  private async collectBlockedDestinations(proxyId: string, phase: string, policy: IPhaseNetworkPolicy): Promise<void> {
    let logs: DockerCommandOutput | undefined
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const candidate = await this.commands.run(['logs', proxyId], { timeoutMs: 5_000 })
        if (candidate.exitCode === 0 && candidate.stdout.includes('HARNESS_PROXY_READY')) {
          logs = candidate
          break
        }
      } catch { /* Retry without exposing Docker output. */ }
    }
    if (!logs) {
      policy.recordProxyFailure?.(phase, 'audit-failed')
      throw new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_EXEC_FAILED, 'Sanitized sandbox network events could not be verified.')
    }
    let running: DockerCommandOutput | undefined
    try { running = await this.commands.run(['inspect', '--format', '{{.State.Running}}', proxyId], { timeoutMs: 5_000 }) }
    catch { /* Fail closed without exposing Docker output. */ }
    if (!running || running.exitCode !== 0 || running.stdout.trim() !== 'true') {
      policy.recordProxyFailure?.(phase, running?.exitCode === 0 && running.stdout.trim() === 'false' ? 'exited' : 'audit-failed')
      throw new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_EXEC_FAILED, 'The phase network policy proxy could not be verified as running.')
    }
    for (const line of logs.stdout.split(/\r?\n/)) {
      try {
        const event = JSON.parse(line) as { type?: string; destination?: { host?: string; port?: number; protocol?: 'tcp' | 'udp' } }
        const destination = event.destination
        if (event.type === 'SandboxNetworkBlocked' && destination && typeof destination.host === 'string') {
          const decision = policy.authorize(phase, destination as { host: string; port?: number; protocol?: 'tcp' | 'udp' })
          if (decision.allowed) policy.recordBlock?.(phase, destination as { host: string; port?: number; protocol?: 'tcp' | 'udp' })
        }
      } catch (error) {
        if (error instanceof SandboxExecutionError) throw error
        // Ignore non-event output; the proxy never logs request contents.
      }
    }
  }

  async stop(sandbox: SandboxHandle): Promise<void> {
    await this.commands.run(['rm', '--force', sandbox.id], { timeoutMs: 15_000 }).catch(() => undefined)
    await this.commands.run(['network', 'rm', sandbox.networkName], { timeoutMs: 15_000 }).catch(() => undefined)
  }
}

function isPathWithin(candidate: string, root: string): boolean {
  const relative = path.posix.relative(root, candidate)
  return relative === '' || (!relative.startsWith('..') && !path.posix.isAbsolute(relative))
}

function isMissingContainerError(message: string): boolean {
  return /(?:no such (?:container|object)|container\s+.+\s+not found)/i.test(message)
}

function validateImageReference(image: string): void {
  if (typeof image !== 'string' || image.length === 0 || image.length > 256 || !/^[A-Za-z0-9][A-Za-z0-9._:/@-]*$/.test(image)) {
    throw new SandboxExecutionError(SandboxExecutionErrorCode.DOCKER_IMAGE_MISSING, 'The selected sandbox image reference is invalid.')
  }
}

export class DockerExecProcessExecutor implements IAgentProcessExecutor {
  constructor(
    private readonly provider: DockerSandboxProvider,
    private readonly sandbox: SandboxHandle,
    private readonly hostStage: string,
    private readonly sourceRoot: string,
    private readonly authGrant: import('./types').SandboxAuthGrant,
    private readonly networkPolicy: IPhaseNetworkPolicy,
  ) { }

  prepareInvocation(invocation: import('../agent-runner/types').AgentInvocation): import('../agent-runner/types').AgentInvocation {
    const workspacePath = invocation.workspacePath ?? this.hostStage
    return {
      ...invocation,
      workspacePath: this.mapPath(workspacePath),
      additionalDirs: invocation.additionalDirs?.map(dir => this.mapPath(dir)),
      // Ignore invocation.env in sandbox mode; the broker grant uses a separate auth channel.
      env: {},
    }
  }

  runnerAuthenticationEnvironment(): Readonly<Record<string, string>> {
    assertGrantCurrent(this.authGrant)
    const allowedKeys = new Set(SANDBOX_AUTH_ENVIRONMENT_KEYS[this.authGrant.runner])
    const environment = Object.fromEntries(Object.entries(this.authGrant.env)
      .filter(([key, value]) => allowedKeys.has(key) && typeof value === 'string' && value.length > 0))
    return Object.freeze(environment)
  }

  execute(command: string, args: readonly string[], context: AgentProcessContext): Promise<AgentProcessOutput> {
    const granted = this.runnerAuthenticationEnvironment()
    const isCodexExec = this.authGrant.runner === 'codex-cli' && command === 'codex' && args[0] === 'exec'
    const authEnvironment = isCodexExec && !granted.CODEX_API_KEY && granted.OPENAI_API_KEY
      ? { ...granted, CODEX_API_KEY: granted.OPENAI_API_KEY }
      : granted
    const redact = (value: string): string => Object.values(authEnvironment)
      .filter(secret => secret.length > 0)
      .reduce((result, secret) => result.split(secret).join('[REDACTED]'), value)
    const sandboxArgs = isCodexExec && !args.includes('--skip-git-repo-check')
      ? [args[0], '--skip-git-repo-check', ...args.slice(1)]
      : args
    return this.provider.exec(this.sandbox, command, sandboxArgs, {
      ...context,
      runnerAuthEnv: authEnvironment,
      onStdoutLine: line => context.onStdoutLine?.(redact(line)),
    }, this.networkPolicy).then(output => ({
      ...output,
      stdout: redact(output.stdout),
      stderr: redact(output.stderr),
    }))
  }

  private mapPath(hostPath: string): string {
    const absoluteStage = path.resolve(this.hostStage)
    const absolutePath = path.resolve(hostPath)
    let relative = path.relative(absoluteStage, absolutePath)
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      relative = path.relative(path.resolve(this.sourceRoot), absolutePath)
    }
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.PATH_OUTSIDE_ROOT, 'Agent path is outside its staged project workspace.')
    }
    const containerRelative = relative.split(path.sep).filter(Boolean).join('/')
    return containerRelative ? path.posix.join(this.sandbox.containerRoot, containerRelative) : this.sandbox.containerRoot
  }
}
