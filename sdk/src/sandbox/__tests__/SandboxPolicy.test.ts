import { afterEach, describe, expect, it, vi } from 'vitest'
import { SandboxExecutionError, SandboxExecutionErrorCode } from '../errors'
import { PhaseNetworkPolicy } from '../PhaseNetworkPolicy'
import { SandboxAuthBroker } from '../SandboxAuthBroker'
import type { SandboxAuthGrant, SandboxNetworkDestination, SupportedCli } from '../types'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('PhaseNetworkPolicy', () => {
  it('U05/I06/F09: denies destinations absent from the active phase allowlist and records a sanitized block', () => {
    const blocked: Array<{ phase: string; destination: SandboxNetworkDestination; reason: string }> = []
    const policy = new PhaseNetworkPolicy({
      allowlist: [
        {
          phase: 'development',
          destinations: [{ host: 'api.example.test', port: 443, protocol: 'tcp' }],
        },
      ],
      onBlock: (event) => blocked.push(event),
    })

    const decision = policy.authorize('planning', {
      host: 'https://user:password@outside.example.test:8443/path?token=secret-value',
      port: 8443,
      protocol: 'tcp',
    })

    expect(decision).toMatchObject({
      allowed: false,
      phase: 'planning',
      destination: 'outside.example.test:8443/tcp',
      reason: 'no-phase-policy',
    })
    expect(blocked).toEqual([
      {
        phase: 'planning',
        destination: { host: 'outside.example.test', port: 8443, protocol: 'tcp' },
        reason: 'no-phase-policy',
      },
    ])
    expect(JSON.stringify(blocked)).not.toContain('password')
    expect(JSON.stringify(blocked)).not.toContain('secret-value')
    expect(policy.resolve('planning')).toEqual([])
    expect(policy.resolve('development')).toEqual([
      { host: 'api.example.test', port: 443, protocol: 'tcp' },
    ])
  })

  it('I06: allows only an exact host, port, protocol, and phase tuple', () => {
    const policy = new PhaseNetworkPolicy({
      allowlist: [
        {
          phase: 'planning',
          destinations: [{ host: 'API.EXAMPLE.TEST', port: 443, protocol: 'tcp' }],
        },
      ],
    })

    expect(policy.authorize('planning', {
      host: 'api.example.test',
      port: 443,
      protocol: 'tcp',
    }).allowed).toBe(true)
    expect(policy.authorize('planning', {
      host: 'api.example.test',
      port: 444,
      protocol: 'tcp',
    }).allowed).toBe(false)
    expect(policy.authorize('development', {
      host: 'api.example.test',
      port: 443,
      protocol: 'tcp',
    }).allowed).toBe(false)
  })

  it('F14: never records credentials or query data from a blocked destination', () => {
    const blocked: Array<{ phase: string; destination: SandboxNetworkDestination; reason: string }> = []
    const policy = new PhaseNetworkPolicy({
      allowlist: [],
      onBlock: (event) => blocked.push(event),
    })

    const decision = policy.authorize('review', {
      host: 'https://credential:do-not-log@example.test/path?api_key=do-not-log',
      protocol: 'tcp',
    })

    expect(decision.allowed).toBe(false)
    expect(JSON.stringify(blocked)).not.toContain('credential')
    expect(JSON.stringify(blocked)).not.toContain('do-not-log')
  })
})

describe('SandboxAuthBroker', () => {
  it('U06/F13: requires a runner-specific grant and does not fall back to host environment', async () => {
    vi.stubEnv('UNRELATED_HOST_SECRET', 'host-secret-value')
    const provider = vi.fn(async () => undefined)
    const broker = new SandboxAuthBroker({
      getGrant: provider,
      environmentAllowlist: { 'claude-cli': ['ANTHROPIC_API_KEY'] },
    })

    await expect(broker.prepare('claude-cli')).rejects.toMatchObject({
      code: SandboxExecutionErrorCode.AUTH_REQUIRED,
    })
    expect(provider).toHaveBeenCalledTimes(1)
    expect(provider).toHaveBeenCalledWith('claude-cli')
    expect(JSON.stringify(provider.mock.results)).not.toContain('host-secret-value')
  })

  it('U06/F13: forwards only allowlisted grant variables and excludes host home and auth caches', async () => {
    vi.stubEnv('UNRELATED_HOST_SECRET', 'host-secret-value')
    const broker = new SandboxAuthBroker({
      getGrant: async (runner) => ({
        runner,
        env: {
          ANTHROPIC_API_KEY: 'temporary-runner-token',
          UNRELATED_HOST_SECRET: 'host-secret-value',
          HOME: 'C:\\Users\\host',
          APPDATA: 'C:\\Users\\host\\AppData\\Roaming',
          AWS_SHARED_CREDENTIALS_FILE: 'C:\\Users\\host\\.aws\\credentials',
        },
      }),
      environmentAllowlist: { 'claude-cli': ['ANTHROPIC_API_KEY', 'HOME', 'APPDATA'] },
    })

    const grant = await broker.prepare('claude-cli')

    expect(grant.runner).toBe('claude-cli')
    expect(grant.env).toEqual({ ANTHROPIC_API_KEY: 'temporary-runner-token' })
    expect(grant.env).not.toHaveProperty('UNRELATED_HOST_SECRET')
    expect(grant.env).not.toHaveProperty('HOME')
    expect(grant.env).not.toHaveProperty('APPDATA')
    expect(grant.env).not.toHaveProperty('AWS_SHARED_CREDENTIALS_FILE')
    expect(Object.isFrozen(grant.env)).toBe(true)
  })

  it('U06: configured allowlists cannot expand beyond the selected runner authentication keys', async () => {
    const broker = new SandboxAuthBroker({
      getGrant: async runner => ({
        runner,
        env: {
          OPENAI_API_KEY: 'synthetic-codex-grant',
          ANTHROPIC_API_KEY: 'synthetic-other-runner-key',
          HOST_FLAG: 'synthetic-host-value',
        },
      }),
      environmentAllowlist: { 'codex-cli': ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'HOST_FLAG'] },
    })

    const grant = await broker.prepare('codex-cli')

    expect(grant.env).toEqual({ OPENAI_API_KEY: 'synthetic-codex-grant' })
  })

  it('U06: rejects a grant issued for a different runner without exposing its secret', async () => {
    const secret = 'grant-secret-value'
    const broker = new SandboxAuthBroker({
      getGrant: async () => ({ runner: 'codex-cli', env: { OPENAI_API_KEY: secret } }),
      environmentAllowlist: { 'claude-cli': ['ANTHROPIC_API_KEY'] },
    })

    let caught: unknown
    try {
      await broker.prepare('claude-cli')
    } catch (error) {
      caught = error
    }

    expect(caught).toBeInstanceOf(SandboxExecutionError)
    expect(caught).toMatchObject({ code: SandboxExecutionErrorCode.AUTH_REQUIRED })
    expect(String(caught)).not.toContain(secret)
  })

  it('U06: refuses grants that contain no explicitly allowed authentication material', async () => {
    const broker = new SandboxAuthBroker({
      getGrant: async (runner: SupportedCli): Promise<SandboxAuthGrant> => ({
        runner,
        env: { HOME: 'C:\\Users\\host', AWS_SHARED_CREDENTIALS_FILE: 'C:\\Users\\host\\.aws\\credentials' },
      }),
      environmentAllowlist: { 'claude-cli': ['HOME', 'AWS_SHARED_CREDENTIALS_FILE'] },
    })

    await expect(broker.prepare('claude-cli')).rejects.toMatchObject({
      code: SandboxExecutionErrorCode.AUTH_REQUIRED,
    })
  })

  it('U06: does not expose errors returned by the authentication adapter', async () => {
    const secret = 'provider-error-secret'
    const broker = new SandboxAuthBroker({
      getGrant: async () => {
        throw new Error(`temporary grant failed: ${secret}`)
      },
      environmentAllowlist: { 'claude-cli': ['ANTHROPIC_API_KEY'] },
    })

    let caught: unknown
    try {
      await broker.prepare('claude-cli')
    } catch (error) {
      caught = error
    }

    expect(caught).toMatchObject({ code: SandboxExecutionErrorCode.AUTH_REQUIRED })
    expect(String(caught)).not.toContain(secret)
  })
})
