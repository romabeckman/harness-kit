import type { DockerPreflightResult, SupportedCli } from './types'
import { dockerPreflightError } from './errors'
import { CliCompatibilityProbe } from './CliCompatibilityProbe'
import { DockerSandboxProvider } from './DockerSandboxProvider'

export interface SandboxPreflightOptions {
  readonly runner: string
  readonly image: string
  readonly interactive?: boolean
  /** Return true only after the operator has had a chance to correct Docker and requests recheck. */
  readonly recover?: (result: Exclude<DockerPreflightResult, { state: 'ready' }>) => Promise<boolean>
}

export interface ReadySandbox {
  readonly runner: SupportedCli
  readonly image: string
}

export class DockerPreflight {
  constructor(
    private readonly provider: DockerSandboxProvider,
    private readonly compatibility: CliCompatibilityProbe,
  ) { }

  async execute(options: SandboxPreflightOptions): Promise<ReadySandbox> {
    let result = await this.provider.diagnose()
    while (result.state !== 'ready') {
      const shouldRetry = options.interactive && options.recover
        ? await options.recover(result as Exclude<DockerPreflightResult, { state: 'ready' }>)
        : false
      if (!shouldRetry) throw dockerPreflightError(result.state, result.guidance)
      result = await this.provider.diagnose()
    }

    const runner = await this.compatibility.validate(options.runner, options.image)
    return { runner, image: options.image }
  }
}
