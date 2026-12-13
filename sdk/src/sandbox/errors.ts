export enum SandboxExecutionErrorCode {
  DOCKER_CLI_MISSING = 'DOCKER_CLI_MISSING',
  DOCKER_DAEMON_UNAVAILABLE = 'DOCKER_DAEMON_UNAVAILABLE',
  DOCKER_PERMISSION_ERROR = 'DOCKER_PERMISSION_ERROR',
  DOCKER_IMAGE_MISSING = 'DOCKER_IMAGE_MISSING',
  UNSUPPORTED_RUNNER = 'UNSUPPORTED_RUNNER',
  CLI_INCOMPATIBLE = 'CLI_INCOMPATIBLE',
  IMAGE_BUILD_FAILED = 'IMAGE_BUILD_FAILED',
  AUTH_REQUIRED = 'AUTH_REQUIRED',
  NETWORK_BLOCKED = 'NETWORK_BLOCKED',
  INVALID_SOURCE = 'INVALID_SOURCE',
  INVALID_GIT_REF = 'INVALID_GIT_REF',
  SANDBOX_CONTAINER_MISSING = 'SANDBOX_CONTAINER_MISSING',
  PATH_OUTSIDE_ROOT = 'PATH_OUTSIDE_ROOT',
  SANDBOX_START_FAILED = 'SANDBOX_START_FAILED',
  SANDBOX_EXEC_FAILED = 'SANDBOX_EXEC_FAILED',
  SANDBOX_ABORTED = 'SANDBOX_ABORTED',
  SANDBOX_TIMEOUT = 'SANDBOX_TIMEOUT',
}

export class SandboxExecutionError extends Error {
  constructor(
    readonly code: SandboxExecutionErrorCode,
    message: string,
    readonly guidance?: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'SandboxExecutionError'
  }
}

const SAFE_IMAGE_GUIDANCE = new Set([
  'Configure HARNESS_SANDBOX_COMPONENT_SOURCE_IMAGE with a local trusted image containing the selected components, then retry.',
  'Check that Docker can build the selected official runtime layer, then retry.',
  'Check Docker registry access and retry.',
  'Build or pull the selected base image with Docker, then retry sandbox configuration.',
  'Build or pull the selected component source image with Docker, then retry sandbox configuration.',
  'Use a compatible base image that contains the required project contents, then retry.',
])

/** Only fixed guidance created by the image provisioner is safe to show. */
export function formatSandboxError(error: SandboxExecutionError): string {
  return error.code === SandboxExecutionErrorCode.IMAGE_BUILD_FAILED && error.guidance && SAFE_IMAGE_GUIDANCE.has(error.guidance)
    ? `${error.message}\n${error.guidance}` : error.message
}

export function dockerPreflightError(state: Exclude<import('./types').DockerState, 'ready'>, guidance?: string): SandboxExecutionError {
  const definitions = {
    'missing-cli': [SandboxExecutionErrorCode.DOCKER_CLI_MISSING, 'Docker CLI is not installed.', 'Install Docker Desktop or the Docker Engine CLI, then retry.'],
    'daemon-unavailable': [SandboxExecutionErrorCode.DOCKER_DAEMON_UNAVAILABLE, 'Docker engine is not reachable.', 'Start the Docker daemon and retry.'],
    'permission-error': [SandboxExecutionErrorCode.DOCKER_PERMISSION_ERROR, 'Docker is installed but the current user cannot access it.', 'Check Docker Desktop access or the user’s Docker group permissions, then retry.'],
  } as const
  const [code, message, defaultGuidance] = definitions[state]
  return new SandboxExecutionError(code, message, guidance ?? defaultGuidance)
}
