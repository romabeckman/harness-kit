import type { SupportedCli } from './types'
import { SandboxExecutionError, SandboxExecutionErrorCode } from './errors'
import { DockerSandboxProvider } from './DockerSandboxProvider'

const SUPPORTED: readonly SupportedCli[] = [
  'claude-cli',
  'codex-cli',
  'copilot-cli',
  'antigravity-cli',
]

export class CliCompatibilityProbe {
  constructor(private readonly provider: DockerSandboxProvider) { }

  async validate(runner: string, image: string): Promise<SupportedCli> {
    if (!SUPPORTED.includes(runner as SupportedCli)) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.UNSUPPORTED_RUNNER,
        `Runner "${runner}" is not supported in F001 sandbox mode.`,
        `Choose one of: ${SUPPORTED.join(', ')}.`,
      )
    }
    const supportedRunner = runner as SupportedCli
    await this.provider.verifyImage(image, supportedRunner)
    return supportedRunner
  }
}
