import { describe, expect, it } from 'vitest'
import { PhaseNetworkPolicy } from '../PhaseNetworkPolicy'
import { resolveSandboxNetworkAllowlist } from '../SandboxNetworkPresets'
import type { SupportedCli } from '../types'

const phases = ['configuration', 'refinement_questions', 'refinement_consolidation', 'bootstrap', 'bootstrap_project_memory', 'planning', 'implementation', 'review_tl', 'review_adv', 'memory', 'deploy_message']
const providers: Array<[SupportedCli, string[]]> = [
  ['claude-cli', ['api.anthropic.com']],
  ['codex-cli', ['api.openai.com']],
  ['copilot-cli', ['api.github.com', 'api.githubcopilot.com']],
  ['antigravity-cli', ['generativelanguage.googleapis.com']],
]

describe('sandbox network presets', () => {
  it.each(providers)('limits confirmed %s access to its API endpoints and known invocation keys', (runner, hosts) => {
    const policy = new PhaseNetworkPolicy({ allowlist: resolveSandboxNetworkAllowlist(runner, true, []) })
    for (const phase of phases) {
      expect(policy.resolve(phase)).toEqual(hosts.map(host => ({ host, port: 443, protocol: 'tcp' })))
      expect(policy.authorize(phase, { host: 'registry.npmjs.org', port: 443, protocol: 'tcp' }).allowed).toBe(false)
    }
    expect(policy.resolve('unknown')).toEqual([])
    expect(policy.resolve('development')).toEqual([])
    expect(policy.authorize('implementation', { host: hosts[0], port: 80, protocol: 'tcp' }).allowed).toBe(false)
  })

  it('denies by default without explicit confirmation', () => {
    expect(resolveSandboxNetworkAllowlist('codex-cli', false, [])).toEqual([])
  })

  it('uses an explicit allowlist as a complete override even if a preset is confirmed', () => {
    const explicit = [{ phase: 'planning', destinations: [{ host: 'private.example', port: 443, protocol: 'tcp' as const }] }]
    const policy = new PhaseNetworkPolicy({ allowlist: resolveSandboxNetworkAllowlist('codex-cli', true, explicit) })
    expect(policy.resolve('planning')).toEqual(explicit[0].destinations)
    expect(policy.resolve('implementation')).toEqual([])
    expect(policy.authorize('planning', { host: 'api.openai.com', port: 443, protocol: 'tcp' }).allowed).toBe(false)
  })
})
