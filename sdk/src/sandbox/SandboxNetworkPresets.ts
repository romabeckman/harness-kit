import type { PhaseNetworkAllowlist } from './PhaseNetworkPolicy'
import type { SupportedCli } from './types'

const RUNNER_API_HOSTS: Readonly<Record<SupportedCli, readonly string[]>> = {
  'claude-cli': ['api.anthropic.com'],
  'codex-cli': ['api.openai.com'],
  'copilot-cli': ['api.github.com', 'api.githubcopilot.com'],
  'antigravity-cli': ['generativelanguage.googleapis.com'],
}

export const AGENT_PHASES = [
  'configuration', 'refinement_questions', 'refinement_consolidation', 'bootstrap',
  'bootstrap_project_memory', 'planning', 'implementation', 'review_tl', 'review_adv',
  'memory', 'deploy_message',
] as const

/** An explicit allowlist replaces the preset; unapproved or unknown profiles deny egress. */
export function resolveSandboxNetworkAllowlist(
  runner: SupportedCli,
  approved: boolean,
  explicit: readonly PhaseNetworkAllowlist[],
): readonly PhaseNetworkAllowlist[] {
  if (explicit.length) return explicit
  const hosts = Object.hasOwn(RUNNER_API_HOSTS, runner) ? RUNNER_API_HOSTS[runner] : undefined
  if (!approved || !hosts) return []
  return AGENT_PHASES.map(phase => ({
    phase,
    destinations: hosts.map(host => ({ host, port: 443, protocol: 'tcp' as const })),
  }))
}
