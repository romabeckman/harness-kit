import spawn from 'cross-spawn'
import type { IAgentRunner } from './IAgentRunner'
import type { AgentInvocation, AgentOutput } from './types'
import { AgentRunnerError, AgentRunnerErrorCode } from './AgentRunnerError'
import { DEFAULT_PHASE_TIMEOUT_MS } from '../settings/DefaultSettings'
import { resolveTimeout } from './timeout'
import { requireModel } from './model'
import { DebugContext } from '../cli/DebugContext'
import { runWithAgentNameFallback } from './AgentNameFallback'
import type { IAgentProcessExecutor } from './IAgentProcessExecutor'


export abstract class AbstractCliRunner implements IAgentRunner {
  private static readonly activeKillFns = new Set<() => void>()
  private static signalsRegistered = false
  #model?: string
  #effort?: string
  #timeoutMs: number = DEFAULT_PHASE_TIMEOUT_MS
  readonly #processExecutor?: IAgentProcessExecutor

  /**
   * Sensitive environment variable patterns that should not be propagated
   * to child agent processes to prevent credential leakage.
   */
  private static readonly SENSITIVE_ENV_PATTERNS: RegExp[] = [
    /API_KEY$/i,
    /SECRET/i,
    /TOKEN$/i,
    /PASSWORD/i,
    /PASS$/i,
    /^DATABASE_URL$/i,
    /^DB_/i,
    /^REDIS_URL$/i,
    /^MONGO/i,
    /^AUTH_/i,
    /^PROJECT_MAPPINGS$/i,
    /^ALLOWED_WORKSPACES$/i,
    /^GIT_REPOSITORIES$/i,
  ]

  static filterSensitiveEnv(env: Record<string, string | undefined>): Record<string, string | undefined> {
    const filtered: Record<string, string | undefined> = {}
    for (const [key, value] of Object.entries(env)) {
      const isSensitive = AbstractCliRunner.SENSITIVE_ENV_PATTERNS.some(pattern => pattern.test(key))
      if (!isSensitive) {
        filtered[key] = value
      }
    }
    return filtered
  }

  private static registerSignalHandlers(): void {
    if (AbstractCliRunner.signalsRegistered) return
    AbstractCliRunner.signalsRegistered = true

    const handleSignal = (signal: NodeJS.Signals) => {
      for (const fn of AbstractCliRunner.activeKillFns) fn()
      AbstractCliRunner.activeKillFns.clear()
      process.exit(signal === 'SIGINT' ? 130 : signal === 'SIGHUP' ? 129 : 143)
    }

    process.on('SIGINT', () => handleSignal('SIGINT'))
    process.on('SIGTERM', () => handleSignal('SIGTERM'))
    if (process.platform !== 'win32') {
      process.on('SIGHUP', () => handleSignal('SIGHUP'))
    }
  }

  /** CLI binary name passed as the first argument to `spawn`. */
  protected abstract readonly binaryName: string

  /** Error classification for a non-zero child exit, customizable by adapters. */
  protected get nonZeroExitErrorCode(): AgentRunnerErrorCode {
    return AgentRunnerErrorCode.UNKNOWN_ERROR
  }

  /** Returns the argument list for the CLI invocation, excluding the binary itself. */
  protected abstract buildArgs(prompt: string, invocation: AgentInvocation): string[]

  constructor(config?: Record<string, unknown>) {
    if (config && 'model' in config && config.model !== undefined) this.#model = String(config.model)
    if (config && 'effort' in config && config.effort !== undefined) this.#effort = String(config.effort)
    if (config && typeof config.timeoutMs === 'number' && Number.isFinite(config.timeoutMs)) {
      this.#timeoutMs = config.timeoutMs
    }
    const executor = config?.processExecutor
    if (executor && typeof executor === 'object' && 'execute' in executor && typeof executor.execute === 'function') {
      this.#processExecutor = executor as IAgentProcessExecutor
    }
  }

  /**
   * When true, the prompt is written to the child's stdin instead of being
   * appended as a positional arg. Use this when the CLI reads from stdin to
   * avoid OS ARG_MAX limits on long prompts.
   */
  get writePromptToStdin(): boolean {
    return false
  }

  /**
   * Returns the model name to use as fallback in `AgentOutput.usage.model`
   * when the runner's output does not include model information.
   */
  protected getModelName(invocation: AgentInvocation): string | undefined {
    return this.#model?.trim() || invocation.model?.trim() || undefined
  }

  /**
   * Returns the reasoning effort to use when appending CLI flags or logging.
   */
  protected getEffort(invocation: AgentInvocation): string | undefined {
    const effort = this.#effort ?? invocation.effort
    return effort && effort.trim().length > 0 ? effort : undefined
  }

  /**
   * Parses the raw stdout/stderr collected after the process closes.
   * Override to extract `raw`, `usage`, and `artefacts` from runner-specific output formats.
   * Called once, after the process exits with code 0.
   */
  protected parseOutput(
    stdout: string,
    stderr: string,
    invocation: AgentInvocation,
  ): Partial<AgentOutput> {
    return {}
  }

  /**
   * Validates the result of `parseOutput` and returns an `AgentRunnerError` to
   * reject with, or `null` to proceed with resolving. Override to detect logical
   * errors that are signalled inside the output (e.g. `is_error: true`) rather
   * than via a non-zero exit code.
   */
  protected checkParsed(
    _parsed: Partial<AgentOutput>,
    _invocation: AgentInvocation,
  ): AgentRunnerError | null {
    return null
  }

  /** Recognizes structured failures before the generic non-zero exit handling. */
  protected checkFailedExit(
    _stdout: string,
    _stderr: string,
    _invocation: AgentInvocation,
  ): AgentRunnerError | null {
    return null
  }

  /**
   * Called for every complete stdout line while the process is still running,
   * before `parseOutput`. Override for real-time streaming feedback such as
   * progress callbacks. Stateless by design — do not accumulate state here.
   */
  protected onStdoutLine(_line: string, _invocation: AgentInvocation): void {
    // no-op
  }

  /**
   * Builds a default prompt from the invocation payload when `invocation.prompt`
   * is not explicitly provided.
   */
  protected buildPrompt(invocation: AgentInvocation): string {
    return [
      `${invocation.skill ? `Skill: ${invocation.skill}` : ''}`,
      `Mode: ${invocation.mode}`,
      '',
      JSON.stringify(invocation.payload, null, 2),
    ].join('\n')
  }

  /** Entry point: resolves the prompt, builds args, and delegates to `spawnAndCollect`. */
  async run(
    invocation: AgentInvocation,
    options?: { signal?: AbortSignal },
  ): Promise<AgentOutput> {
    return runWithAgentNameFallback(invocation, (attempt) => this.runAttempt(attempt, options), options?.signal)
  }

  private async runAttempt(
    invocation: AgentInvocation,
    options?: { signal?: AbortSignal },
  ): Promise<AgentOutput> {
    const model = requireModel(invocation, this.#model, invocation.model)
    invocation = { ...invocation, model }
    if (this.#processExecutor?.prepareInvocation) {
      invocation = this.#processExecutor.prepareInvocation(invocation)
    }
    const prompt = invocation.prompt ?? this.buildPrompt(invocation)
    const timeoutMs = resolveTimeout(invocation.timeoutMs, this.#timeoutMs)!
    const args = this.buildArgs(prompt, { ...invocation, timeoutMs })
    if (this.#processExecutor) {
      return this.executeWithProcessExecutor(prompt, args, invocation, timeoutMs, options)
    }
    return this.spawnAndCollect(prompt, args, invocation, timeoutMs, options)
  }

  private async executeWithProcessExecutor(
    prompt: string,
    args: string[],
    invocation: AgentInvocation,
    timeoutMs: number,
    options?: { signal?: AbortSignal },
  ): Promise<AgentOutput> {
    const output = await this.#processExecutor!.execute(this.binaryName, args, {
      cwd: invocation.workspacePath ?? process.cwd(),
      // Keep generic invocation variables behind the same filters as host mode.
      env: this.buildEnv(invocation.env ?? {}),
      // Brokered runner credentials use a separate, explicit process-port channel.
      runnerAuthEnv: this.#processExecutor!.runnerAuthenticationEnvironment?.(invocation) ?? {},
      timeoutMs,
      phase: invocation.phaseKey,
      signal: options?.signal,
      ...(this.writePromptToStdin ? { stdin: prompt } : {}),
      onStdoutLine: (line) => this.onStdoutLine(line, invocation),
    })

    if (output.exitCode !== 0) {
      const exitCode = output.exitCode ?? -1
      const exitError = this.checkFailedExit(output.stdout, output.stderr, invocation)
      if (exitError) throw exitError
      const combined = (output.stderr + '\n' + output.stdout).trim()
      const isQuota = /rate.?limit|quota|overloaded/i.test(combined)
      const snippet = DebugContext.enabled ? combined : combined.slice(-1500)
      const detail = snippet ? `\n${snippet}` : ''
      throw new AgentRunnerError({
        code: isQuota ? AgentRunnerErrorCode.QUOTA_EXCEEDED : this.nonZeroExitErrorCode,
        skill: invocation.skill ?? '',
        phase: 'dispatch',
        message: `${this.binaryName} CLI exited with code ${exitCode}${detail}`,
      })
    }

    const parsed = this.parseOutput(output.stdout, output.stderr, invocation)
    const parseError = this.checkParsed(parsed, invocation)
    if (parseError) throw parseError

    return {
      success: true,
      stdout: output.stdout,
      stderr: output.stderr,
      raw: parsed.raw ?? output.stdout,
      artefacts: parsed.artefacts,
      session: parsed.session,
      usage: {
        inputTokens: parsed.usage?.inputTokens ?? 0,
        outputTokens: parsed.usage?.outputTokens ?? 0,
        ...(parsed.usage?.reasoningTokens === undefined ? {} : { reasoningTokens: parsed.usage.reasoningTokens }),
        cacheCreationTokens: parsed.usage?.cacheCreationTokens ?? 0,
        cacheReadTokens: parsed.usage?.cacheReadTokens ?? 0,
        costUsd: parsed.usage?.costUsd ?? 0,
        model: parsed.usage?.model ?? this.getModelName(invocation),
        effort: parsed.usage?.effort ?? this.getEffort(invocation),
      },
    }
  }

  protected buildEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    return AbstractCliRunner.filterSensitiveEnv(env)
  }

  private spawnAndCollect(
    prompt: string,
    args: string[],
    invocation: AgentInvocation,
    timeoutMs: number,
    options?: { signal?: AbortSignal },
  ): Promise<AgentOutput> {
    AbstractCliRunner.registerSignalHandlers()

    return new Promise<AgentOutput>((resolve, reject) => {
      if (DebugContext.enabled) {
        process.stderr.write(`[DEBUG] spawn: ${this.binaryName} ${args.join(' ')}\n\n`)
        process.stderr.write(`[DEBUG] timeout: ${timeoutMs}ms\n\n`)
      }

      const cwd = invocation.workspacePath ?? process.cwd()
      const child = spawn(this.binaryName, args, {
        cwd,
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: process.platform !== 'win32',
        env: this.buildEnv({ ...process.env, ...(invocation.env ?? {}) }),
      })

      let timer: ReturnType<typeof setTimeout> | undefined
      const clearTimer = () => { if (timer) clearTimeout(timer) }

      const killProcessGroup = () => {
        clearTimer()
        AbstractCliRunner.activeKillFns.delete(killProcessGroup)
        if (child.pid) {
          if (process.platform === 'win32') {
            try {
              const k = spawn('taskkill', ['/pid', child.pid.toString(), '/f', '/t'])
              k.on('error', () => { try { child.kill() } catch { } })
            } catch {
              try { child.kill() } catch { }
            }
          } else {
            try { process.kill(-child.pid, 'SIGKILL') }
            catch { try { child.kill() } catch { } }
          }
        } else {
          try { child.kill() } catch { }
        }
      }

      AbstractCliRunner.activeKillFns.add(killProcessGroup)

      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          killProcessGroup()
          reject(new AgentRunnerError({
            code: AgentRunnerErrorCode.TIMEOUT,
            skill: invocation.skill ?? '',
            phase: 'dispatch',
            message: `${this.binaryName} runner timed out after ${timeoutMs}ms`,
          }))
        }, timeoutMs)
      }

      if (options?.signal) {
        if (options.signal.aborted) {
          killProcessGroup()
          reject(new Error('aborted'))
          return
        }
        options.signal.addEventListener('abort', () => {
          killProcessGroup()
          reject(new Error('aborted'))
        })
      }

      let stdout = ''
      let stderr = ''
      let lineBuffer = ''

      child.stdout?.on('data', (chunk) => {
        const text = chunk.toString()
        stdout += text
        lineBuffer += text
        const parts = lineBuffer.split('\n')
        lineBuffer = parts.pop() ?? ''
        for (const line of parts) {
          if (line.trim()) this.onStdoutLine(line, invocation)
        }
      })
      child.stderr?.on('data', (chunk) => { stderr += chunk.toString() })

      child.on('error', (err: NodeJS.ErrnoException) => {
        clearTimer()
        AbstractCliRunner.activeKillFns.delete(killProcessGroup)
        if (DebugContext.enabled) {
          process.stderr.write(`[DEBUG] spawn error: ${err.stack ?? err.message}\n`)
        }
        if (err.code === 'ENOENT') {
          reject(new AgentRunnerError({
            code: AgentRunnerErrorCode.NETWORK_ERROR,
            skill: invocation.skill ?? '',
            phase: 'dispatch',
            message: `${this.binaryName} CLI not found — is it installed? (looked for: ${this.binaryName})`,
            cause: err,
          }))
        } else {
          reject(new AgentRunnerError({
            code: AgentRunnerErrorCode.API_ERROR,
            skill: invocation.skill ?? '',
            phase: 'dispatch',
            message: `${this.binaryName} CLI error: ${err.message}`,
            cause: err,
          }))
        }
      })

      child.on('close', (code) => {
        clearTimer()
        AbstractCliRunner.activeKillFns.delete(killProcessGroup)
        if (code !== 0) {
          const exitError = this.checkFailedExit(stdout, stderr, invocation)
          if (exitError) { reject(exitError); return }
          const combined = (stderr + '\n' + stdout).trim()
          const isQuota = /rate.?limit|quota|overloaded/i.test(combined)
          const snippet = DebugContext.enabled ? combined : combined.slice(-1500)
          const detail = snippet ? `\n${snippet}` : ''
          if (DebugContext.enabled) {
            process.stderr.write(`[DEBUG] exit code: ${code}\n`)
          }
          reject(new AgentRunnerError({
            code: isQuota ? AgentRunnerErrorCode.QUOTA_EXCEEDED : this.nonZeroExitErrorCode,
            skill: invocation.skill ?? '',
            phase: 'dispatch',
            message: `${this.binaryName} CLI exited with code ${code}${detail}`,
          }))
          return
        }

        const parsed = this.parseOutput(stdout, stderr, invocation)
        const parseError = this.checkParsed(parsed, invocation)
        if (parseError) { reject(parseError); return }

        if (DebugContext.enabled && parsed.session) {
          process.stderr.write(`[DEBUG] session captured: ${parsed.session.id}\n\n`)
        }

        resolve({
          success: true,
          stdout,
          stderr,
          raw: parsed.raw ?? stdout,
          artefacts: parsed.artefacts,
          session: parsed.session,
          usage: {
            inputTokens: parsed.usage?.inputTokens ?? 0,
            outputTokens: parsed.usage?.outputTokens ?? 0,
            ...(parsed.usage?.reasoningTokens === undefined ? {} : { reasoningTokens: parsed.usage.reasoningTokens }),
            cacheCreationTokens: parsed.usage?.cacheCreationTokens ?? 0,
            cacheReadTokens: parsed.usage?.cacheReadTokens ?? 0,
            costUsd: parsed.usage?.costUsd ?? 0,
            model: parsed.usage?.model ?? this.getModelName(invocation),
            effort: parsed.usage?.effort ?? this.getEffort(invocation),
          },
        })
      })

      if (this.writePromptToStdin && child.stdin) {
        if (DebugContext.enabled) {
          process.stderr.write(`[DEBUG] writing prompt to stdin:\n${prompt}\n\n`)
        }
        child.stdin.write(prompt, 'utf8')
      }
      child.stdin?.end()
    })
  }
}
