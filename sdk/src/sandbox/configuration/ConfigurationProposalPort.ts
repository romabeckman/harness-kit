import type { SandboxSource, SupportedCli } from '../types'
import type { RequiredConfigurationField } from './types'

export interface ConfigurationProposalRequest {
  /** Sanitized manifest summary; never raw project files or environment values. */
  readonly manifestSummary: Readonly<Record<string, unknown>>
  readonly missingFields: readonly RequiredConfigurationField[]
  readonly source: SandboxSource
  readonly failureCode?: string
}

export interface IConfigurationProposalPort {
  propose(request: ConfigurationProposalRequest, runner: SupportedCli, signal?: AbortSignal): Promise<unknown>
}
