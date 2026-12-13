import { describe, expect, it } from 'vitest'
import { formatSandboxError, SandboxExecutionError, SandboxExecutionErrorCode } from '../errors'

describe('sandbox CLI errors', () => {
  it('shows safe guidance for known image failures without echoing arbitrary details', () => {
    const known = new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'The selected base image is missing planned sandbox components and no trusted component source image is configured.', 'Configure HARNESS_SANDBOX_COMPONENT_SOURCE_IMAGE with a local trusted image containing the selected components, then retry.')
    expect(formatSandboxError(known)).toContain('Configure HARNESS_SANDBOX_COMPONENT_SOURCE_IMAGE')
    const unknown = new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'Image preparation failed.', 'synthetic-secret')
    expect(formatSandboxError(unknown)).not.toContain('synthetic-secret')
  })
})
