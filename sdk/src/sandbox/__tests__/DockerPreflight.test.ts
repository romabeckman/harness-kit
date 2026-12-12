import { describe, expect, it, vi } from 'vitest'
import { CliCompatibilityProbe } from '../CliCompatibilityProbe'
import { DockerPreflight } from '../DockerPreflight'
import { SandboxExecutionErrorCode } from '../errors'
import type { DockerSandboxProvider } from '../DockerSandboxProvider'

describe('Docker sandbox preflight', () => {
  it('U07: rejects unsupported runners before compatibility or workflow dispatch', async () => {
    const verifyImage = vi.fn()
    const compatibility = new CliCompatibilityProbe({ verifyImage } as unknown as DockerSandboxProvider)

    await expect(compatibility.validate('copilot-sdk', 'test-image')).rejects.toMatchObject({
      code: SandboxExecutionErrorCode.UNSUPPORTED_RUNNER,
    })
    expect(verifyImage).not.toHaveBeenCalled()
  })

  it('U08: fails before compatibility checks when Docker is unavailable', async () => {
    const diagnose = vi.fn().mockResolvedValue({
      state: 'daemon-unavailable',
      guidance: 'Start the Docker daemon and retry.',
    })
    const validate = vi.fn()
    const preflight = new DockerPreflight(
      { diagnose } as unknown as DockerSandboxProvider,
      { validate } as unknown as CliCompatibilityProbe,
    )

    await expect(preflight.execute({ runner: 'codex-cli', image: 'test-image' })).rejects.toMatchObject({
      code: SandboxExecutionErrorCode.DOCKER_DAEMON_UNAVAILABLE,
      guidance: 'Start the Docker daemon and retry.',
    })
    expect(validate).not.toHaveBeenCalled()
  })

  it('U08: rechecks only after an interactive recovery choice', async () => {
    const diagnose = vi.fn()
      .mockResolvedValueOnce({ state: 'daemon-unavailable', guidance: 'Start Docker.' })
      .mockResolvedValueOnce({ state: 'ready' })
    const validate = vi.fn().mockResolvedValue('codex-cli')
    const recover = vi.fn().mockResolvedValue(true)
    const preflight = new DockerPreflight(
      { diagnose } as unknown as DockerSandboxProvider,
      { validate } as unknown as CliCompatibilityProbe,
    )

    await expect(preflight.execute({
      runner: 'codex-cli', image: 'test-image', interactive: true, recover,
    })).resolves.toEqual({ runner: 'codex-cli', image: 'test-image' })
    expect(recover).toHaveBeenCalledOnce()
    expect(diagnose).toHaveBeenCalledTimes(2)
    expect(validate).toHaveBeenCalledOnce()
  })
})
