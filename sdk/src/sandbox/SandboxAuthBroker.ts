import { SandboxExecutionError, SandboxExecutionErrorCode } from './errors'
import type { ISandboxAuthBroker, SandboxAuthGrant, SupportedCli } from './types'

export type SandboxAuthGrantProvider = (runner: SupportedCli) => Promise<SandboxAuthGrant | undefined>

export interface SandboxAuthBrokerOptions {
  /** Supplies a temporary runner token or runner-isolated auth state. */
  readonly getGrant?: SandboxAuthGrantProvider
  /** Exact environment variable names that may be forwarded for each runner. */
  readonly environmentAllowlist: Partial<Record<SupportedCli, readonly string[]>>
  readonly now?: () => number
}

const SUPPORTED_RUNNERS = new Set<SupportedCli>([
  'claude-cli',
  'codex-cli',
  'copilot-cli',
  'antigravity-cli',
])

export const SANDBOX_AUTH_ENVIRONMENT_KEYS: Readonly<Record<SupportedCli, readonly string[]>> = Object.freeze({
  'claude-cli': ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN'],
  'codex-cli': ['OPENAI_API_KEY', 'CODEX_API_KEY'],
  'copilot-cli': ['GH_TOKEN', 'GITHUB_TOKEN'],
  'antigravity-cli': ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
})

// These variables refer to host directories, Docker configuration, or credential
// caches and must never be forwarded, even if a caller accidentally allowlists them.
const HOST_RESOURCE_ENV_KEYS = new Set([
  'HOME',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'APPDATA',
  'LOCALAPPDATA',
  'XDG_CONFIG_HOME',
  'XDG_CACHE_HOME',
  'XDG_DATA_HOME',
  'DOCKER_HOST',
  'DOCKER_CONFIG',
  'AWS_SHARED_CREDENTIALS_FILE',
  'AWS_CONFIG_FILE',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'GH_CONFIG_DIR',
  'CODEX_HOME',
  'CLAUDE_CONFIG_DIR',
  'COPILOT_CONFIG_DIR',
  'ANTIGRAVITY_CONFIG_DIR',
])

/**
 * Builds an explicit container environment from a runner-scoped grant. It never
 * reads or merges the host process environment; unavailable auth fails closed.
 */
export class SandboxAuthBroker implements ISandboxAuthBroker {
  private readonly now: () => number

  constructor(private readonly options: SandboxAuthBrokerOptions) {
    this.now = options.now ?? Date.now
  }

  async prepare(runner: SupportedCli): Promise<SandboxAuthGrant> {
    if (!SUPPORTED_RUNNERS.has(runner)) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.UNSUPPORTED_RUNNER,
        'This runner is not supported in sandbox mode.',
      )
    }

    if (!this.options.getGrant) throw authRequired()

    let grant: SandboxAuthGrant | undefined
    try {
      grant = await this.options.getGrant(runner)
    } catch {
      // Do not attach the provider error; it may contain credential material.
      throw authRequired()
    }

    if (!grant) throw authRequired()

    let grantRunner: SupportedCli
    let expiresAt: string | undefined
    let suppliedEnv: Readonly<Record<string, string>>
    try {
      grantRunner = grant.runner
      expiresAt = grant.expiresAt
      suppliedEnv = grant.env
    } catch {
      throw authRequired()
    }

    if (grantRunner !== runner || !isGrantCurrent(expiresAt, this.now())) {
      throw authRequired()
    }

    const supportedKeys = new Set(SANDBOX_AUTH_ENVIRONMENT_KEYS[runner])
    const allowedKeys = new Set((this.options.environmentAllowlist[runner] ?? []).filter(key => supportedKeys.has(key)))
    const env: Record<string, string> = {}
    try {
      for (const [key, value] of Object.entries(suppliedEnv ?? {})) {
        if (!isEnvironmentKey(key) || !allowedKeys.has(key) || HOST_RESOURCE_ENV_KEYS.has(key.toUpperCase())) continue
        if (typeof value !== 'string' || value.length === 0) continue
        env[key] = value
      }
    } catch {
      // Treat malformed or accessor-backed grants as unavailable without surfacing values.
      throw authRequired()
    }

    if (Object.keys(env).length === 0) throw authRequired()

    const safeEnv = Object.freeze(env)
    return Object.freeze({
      runner,
      env: safeEnv,
      ...(expiresAt === undefined ? {} : { expiresAt }),
    })
  }
}

function isGrantCurrent(expiresAt: string | undefined, now: number): boolean {
  return expiresAt === undefined || (typeof expiresAt === 'string' && Date.parse(expiresAt) > now)
}

export function assertGrantCurrent(grant: SandboxAuthGrant): void {
  if (!isGrantCurrent(grant.expiresAt, Date.now())) throw authRequired()
}

function isEnvironmentKey(key: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(key)
    && key !== '__proto__'
    && key !== 'prototype'
    && key !== 'constructor'
}

function authRequired(): SandboxExecutionError {
  return new SandboxExecutionError(
    SandboxExecutionErrorCode.AUTH_REQUIRED,
    'No valid runner-scoped sandbox authentication grant is available. Complete isolated login or provide a temporary grant, then retry.',
  )
}
