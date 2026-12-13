import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LocalDockerCommandRunner, type IDockerCommandRunner } from '../DockerSandboxProvider'
import { SandboxExecutionError, SandboxExecutionErrorCode } from '../errors'
import type { SandboxImagePlan, SupportedRuntime } from './types'
import type { IBaseImageIdentityResolver } from './SandboxConfigurationResolver'
import { isSupportedRuntimeVersion, preparedImageReference } from './validateSandboxConfiguration'
import { KNOWN_SANDBOX_TOOLS } from './KnownSandboxTools'

interface PlannedComponent {
  readonly kind: 'runners' | 'package-managers' | 'tools' | 'skills'
  readonly name: string
}

export interface ISandboxImageProvisioner {
  provision(plan: SandboxImagePlan, signal?: AbortSignal): Promise<string>
}

/** Builds a project image from an immutable local base image ID and verifies its actual contents. */
export class DockerSandboxImageProvisioner implements ISandboxImageProvisioner, IBaseImageIdentityResolver {
  constructor(
    private readonly commands: IDockerCommandRunner = new LocalDockerCommandRunner(),
    private readonly timeoutMs = 15 * 60_000,
    private readonly componentSourceImage?: string,
    private readonly bootstrapBaseImage?: string,
  ) { }

  async resolveBaseImageIdentity(baseImage: string, signal?: AbortSignal): Promise<string> {
    if (signal?.aborted) throw aborted()
    return this.resolveImageIdentity(baseImage, 'base', signal)
  }

  async provision(plan: SandboxImagePlan, signal?: AbortSignal): Promise<string> {
    if (signal?.aborted) throw aborted()
    if (!isValidPlan(plan)) throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'The sandbox image plan is invalid.')

    const currentIdentity = await this.resolveBaseImageIdentity(plan.baseImage, signal)
    if (currentIdentity !== plan.baseImageIdentity) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'The selected base image changed after configuration was resolved.')
    }

    const componentSourceIdentity = this.componentSourceImage
      ? await this.resolveImageIdentity(this.componentSourceImage, 'component source', signal)
      : 'none'
    const cached = await this.inspect(plan.preparedImage, plan.fingerprint, plan.baseImageIdentity, componentSourceIdentity, signal)
    if (cached) {
      await this.validateContents(plan, signal)
      return plan.preparedImage
    }

    const context = mkdtempSync(join(tmpdir(), 'harness-sandbox-image-'))
    const baseSnapshot = baseSnapshotReference(plan.baseImageIdentity)
    const componentSourceSnapshot = componentSourceIdentity === 'none' ? undefined : componentSourceReference(componentSourceIdentity)
    try {
      const tagged = await this.commands.run(['image', 'tag', plan.baseImageIdentity, baseSnapshot], { signal, timeoutMs: 15_000 })
      if (tagged.exitCode !== 0) {
        throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'Docker could not pin the selected base image for sandbox preparation.')
      }
      if (componentSourceSnapshot && this.componentSourceImage) {
        const sourceTagged = await this.commands.run(['image', 'tag', componentSourceIdentity, componentSourceSnapshot], { signal, timeoutMs: 15_000 })
        if (sourceTagged.exitCode !== 0) {
          throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'Docker could not pin the configured component source image.')
        }
      }
      const runtimeLayers = await this.resolveMissingRuntimes(plan, baseSnapshot, signal)
      const missingComponents = await this.findMissingComponents(plan, baseSnapshot, runtimeLayers, signal)
      const automaticPackages = componentSourceSnapshot ? [] : missingComponents.map(npmPackageForComponent)
      if (automaticPackages.some(name => !name)) {
        throw new SandboxExecutionError(
          SandboxExecutionErrorCode.IMAGE_BUILD_FAILED,
          'The selected base image is missing planned sandbox components and no trusted component source image is configured.',
          'Configure HARNESS_SANDBOX_COMPONENT_SOURCE_IMAGE with a local trusted image containing the selected components, then retry.',
        )
      }
      const built = await this.commands.run([
        'build', '--tag', plan.preparedImage, '--file', '-', context,
      ], { stdin: createDockerfile(plan, runtimeLayers, baseSnapshot, componentSourceSnapshot, componentSourceSnapshot ? missingComponents : [], componentSourceIdentity, automaticPackages as string[]), signal, timeoutMs: this.timeoutMs })
      if (signal?.aborted) throw aborted()
      if (built.exitCode !== 0) {
        throw sandboxBuildFailure(built.stderr + '\n' + built.stdout, runtimeLayers)
      }
      if (!await this.inspect(plan.preparedImage, plan.fingerprint, plan.baseImageIdentity, componentSourceIdentity, signal)) {
        throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'Docker built an image that did not match the requested sandbox plan.')
      }
      await this.validateContents(plan, signal)
      return plan.preparedImage
    } finally {
      await this.commands.run(['image', 'rm', '--force', baseSnapshot], { signal, timeoutMs: 15_000 }).catch(() => undefined)
      if (componentSourceSnapshot) await this.commands.run(['image', 'rm', '--force', componentSourceSnapshot], { signal, timeoutMs: 15_000 }).catch(() => undefined)
      rmSync(context, { recursive: true, force: true })
    }
  }

  private async resolveImageIdentity(image: string, role: 'base' | 'component source', signal?: AbortSignal): Promise<string> {
    if (signal?.aborted) throw aborted()
    if (!isValidImageReference(image)) throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, `The configured Docker ${role} image reference is invalid.`)
    let result = await this.commands.run(['image', 'inspect', '--format', '{{.Id}}', image], { signal, timeoutMs: 15_000 })
    if (role === 'base' && image === this.bootstrapBaseImage && result.exitCode !== 0) {
      const pulled = await this.commands.run(['pull', image], { signal, timeoutMs: this.timeoutMs })
      if (signal?.aborted) throw aborted()
      if (pulled.exitCode !== 0) throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'Docker could not pull the default sandbox base image.', 'Check Docker registry access and retry.')
      result = await this.commands.run(['image', 'inspect', '--format', '{{.Id}}', image], { signal, timeoutMs: 15_000 })
    }
    const identity = result.stdout.trim()
    if (result.exitCode !== 0 || !isImmutableImageIdentity(identity)) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.IMAGE_BUILD_FAILED,
        `The selected Docker ${role} image is unavailable locally or has no immutable image ID.`,
        `Build or pull the selected ${role} image with Docker, then retry sandbox configuration.`,
      )
    }
    return identity
  }

  private async inspect(image: string, fingerprint: string, baseImageIdentity: string, componentSourceIdentity: string, signal?: AbortSignal): Promise<boolean> {
    const result = await this.commands.run([
      'image', 'inspect', '--format', '{{json .Config.Labels}}', image,
    ], { signal, timeoutMs: 15_000 })
    if (result.exitCode !== 0) return false
    try {
      const labels: unknown = JSON.parse(result.stdout.trim())
      return isRecord(labels)
        && labels['org.harness-kit.plan'] === fingerprint
        && labels['org.harness-kit.base-id'] === baseImageIdentity
        && labels['org.harness-kit.component-source-id'] === componentSourceIdentity
    } catch {
      return false
    }
  }

  private async findMissingComponents(
    plan: SandboxImagePlan,
    baseImage: string,
    runtimeLayers: SandboxImagePlan['runtimes'],
    signal?: AbortSignal,
  ): Promise<PlannedComponent[]> {
    const managers = [...new Set(plan.runtimes.flatMap(runtime => runtime.packageManager ? [runtime.packageManager] : []))]
      .filter(manager => !runtimeProvidesManager(manager, runtimeLayers))
    const result = await this.commands.run([
      'run', '--rm', '--network', 'none', '--entrypoint', 'sh', baseImage,
      '-c', MISSING_COMPONENTS_SCRIPT, 'sh', runnerExecutable(plan.runner), managers.join(','), plan.tools.join(','), plan.skills.join(','),
    ], { signal, timeoutMs: 30_000 })
    if (signal?.aborted) throw aborted()
    const selected = new Set<PlannedComponent>()
    for (const line of result.stdout.split(/\r?\n/)) {
      const match = line.match(/^MISSING:(runner|package-manager|tool|skill):(.+)$/)
      if (!match) continue
      const [, kind, name] = match
      if (kind === 'runner') selected.add({ kind: 'runners', name: plan.runner })
      else if (kind === 'package-manager' && managers.includes(name as NonNullable<SandboxImagePlan['runtimes'][number]['packageManager']>)) selected.add({ kind: 'package-managers', name })
      else if (kind === 'tool' && plan.tools.includes(name)) selected.add({ kind: 'tools', name })
      else if (kind === 'skill' && plan.skills.includes(name)) selected.add({ kind: 'skills', name })
    }
    if (result.exitCode !== 0 && selected.size === 0) {
      throw new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED, 'Docker could not inspect the selected base image contents safely.')
    }
    return [...selected].sort((left, right) => `${left.kind}/${left.name}`.localeCompare(`${right.kind}/${right.name}`))
  }

  private async resolveMissingRuntimes(plan: SandboxImagePlan, baseImage: string, signal?: AbortSignal) {
    const missing: SandboxImagePlan['runtimes'][number][] = []
    for (const runtime of plan.runtimes) {
      if (signal?.aborted) throw aborted()
      const result = await this.commands.run([
        'run', '--rm', '--network', 'none', '--entrypoint', runtimeExecutable(runtime.name), baseImage, ...runtimeVersionArgs(runtime.name),
      ], { signal, timeoutMs: 15_000 })
      if (result.exitCode !== 0 || !versionMatches(runtime.version, result.stdout)) missing.push(runtime)
    }
    return missing
  }

  private async validateContents(plan: SandboxImagePlan, signal?: AbortSignal): Promise<void> {
    const managerList = [...new Set(plan.runtimes.flatMap(runtime => runtime.packageManager ? [runtime.packageManager] : []))].join(',')
    const toolList = plan.tools.join(',')
    const skillList = plan.skills.join(',')
    const runtimes = plan.runtimes.map(runtime => `${runtime.name}@${runtime.version}`).join(',')
    const result = await this.commands.run([
      'run', '--rm', '--network', 'none', '--entrypoint', 'sh', plan.preparedImage,
      '-c', CONTENT_VALIDATION_SCRIPT, 'sh', runnerExecutable(plan.runner), managerList, toolList, skillList, runtimes,
    ], { signal, timeoutMs: 30_000 })
    if (signal?.aborted) throw aborted()
    if (result.exitCode !== 0 || !result.stdout.includes('HARNESS_CONTENTS_OK')) {
      throw new SandboxExecutionError(
        SandboxExecutionErrorCode.IMAGE_BUILD_FAILED,
        'The prepared sandbox image is missing its selected runner, runtime, package manager, tool, or skill.',
        'Use a compatible base image that contains the required project contents, then retry.',
      )
    }
  }
}

export function createDockerfile(
  plan: SandboxImagePlan,
  runtimeLayers: SandboxImagePlan['runtimes'] = plan.runtimes,
  baseImage = baseSnapshotReference(plan.baseImageIdentity),
  componentSourceImage?: string,
  components: readonly PlannedComponent[] = [],
  componentSourceIdentity = 'none',
  automaticPackages: readonly string[] = [],
): string {
  const lines: string[] = []
  if (componentSourceImage) lines.push(`FROM ${componentSourceImage} AS harness_components`)
  for (const runtime of runtimeLayers) {
    const stage = `runtime_${runtime.name}`
    lines.push(`FROM ${runtimeImage(runtime.name, runtime.version)} AS ${stage}`)
  }
  lines.push(`FROM ${baseImage}`)
  lines.push(`LABEL org.harness-kit.plan=${dockerString(plan.fingerprint)}`)
  lines.push(`LABEL org.harness-kit.base-id=${dockerString(plan.baseImageIdentity)}`)
  lines.push(`LABEL org.harness-kit.component-source-id=${dockerString(componentSourceIdentity)}`)
  lines.push(`LABEL org.harness-kit.runner=${dockerString(plan.runner)}`)
  lines.push(`LABEL org.harness-kit.tools=${dockerString(plan.tools.join(','))}`)
  lines.push(`LABEL org.harness-kit.skills=${dockerString(plan.skills.join(','))}`)
  for (const runtime of runtimeLayers) {
    const stage = `runtime_${runtime.name}`
    if (runtime.name === 'node') {
      lines.push('COPY --from=runtime_node /usr/local/bin/node /usr/local/bin/node')
      lines.push('COPY --from=runtime_node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm')
      lines.push('RUN ln -sf ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm && ln -sf ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx')
    } else if (runtime.name === 'python') {
      lines.push(`COPY --from=${stage} /usr/local/ /usr/local/`)
    } else if (runtime.name === 'go') {
      lines.push(`COPY --from=${stage} /usr/local/go /usr/local/go`)
      lines.push('ENV PATH="/usr/local/go/bin:${PATH}"')
    } else if (runtime.name === 'rust') {
      lines.push(`COPY --from=${stage} /usr/local/cargo /usr/local/cargo`)
      lines.push(`COPY --from=${stage} /usr/local/rustup /usr/local/rustup`)
      lines.push('ENV CARGO_HOME="/usr/local/cargo" RUSTUP_HOME="/usr/local/rustup" PATH="/usr/local/cargo/bin:${PATH}"')
    }
  }
  for (const component of components) {
    const sourcePath = `/opt/harness-kit/components/${component.kind}/${component.name}/rootfs/`
    const destination = component.kind === 'skills' ? '/opt/harness-kit/skills/' : '/'
    lines.push(`COPY --from=harness_components ${sourcePath} ${destination}`)
  }
  if (automaticPackages.length) lines.push(`RUN npm install -g -- ${automaticPackages.map(dockerString).join(' ')}`)
  return `${lines.join('\n')}\n`
}

function npmPackageForComponent(component: PlannedComponent): string | undefined {
  if (component.kind === 'runners') return ({ 'codex-cli': '@openai/codex', 'claude-cli': '@anthropic-ai/claude-code', 'copilot-cli': '@github/copilot' } as Record<string, string>)[component.name]
  if (component.kind === 'package-managers') return ({ pnpm: 'pnpm', yarn: 'yarn' } as Record<string, string>)[component.name]
  if (component.kind === 'tools' && KNOWN_SANDBOX_TOOLS.has(component.name)) return component.name
  return undefined
}

// Build output may contain credentials. Only report fixed advice and validated runtime references.
function sandboxBuildFailure(output: string, layers: SandboxImagePlan['runtimes']): SandboxExecutionError {
  const references = layers.map(layer => runtimeImage(layer.name, layer.version))
  const images = references.length ? ` Runtime images: ${references.join(', ')}.` : ''
  let advice = 'Inspect the failed step in the Docker build history.'
  if (/x509:|certificate signed by unknown authority|unable to verify the first certificate|self.signed certificate/i.test(output)) {
    advice = 'Check certificate trust for Docker and the package registry.'
  } else if (/no such host|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|i\/o timeout|connection refused|ECONNRESET/i.test(output)) {
    advice = 'Check Docker network, DNS and proxy access to the registry.'
  } else if (/npm (?:ERR!|error)|npm install[^\n]*exit code/i.test(output)) {
    advice = 'The npm installation failed. Check package availability and registry access.'
  } else if (/manifest unknown|no matching manifest|failed to resolve source metadata|pull access denied|failed to fetch anonymous token/i.test(output)) {
    advice = 'Check the image tag, platform and registry permissions with docker pull.'
  }
  return new SandboxExecutionError(SandboxExecutionErrorCode.IMAGE_BUILD_FAILED,
    `Docker could not build the requested sandbox runtime image layer.${images} ${advice}`)
}

function runtimeImage(runtime: SupportedRuntime, version: string): string {
  if (!isSupportedRuntimeVersion(version)) throw new TypeError('Runtime image versions must be pinned numeric versions.')
  const suffix: Record<SupportedRuntime, string> = {
    node: '-bookworm-slim',
    python: '-slim',
    go: '-bookworm',
    rust: '-bookworm',
  }
  const image: Record<SupportedRuntime, string> = { node: 'node', python: 'python', go: 'golang', rust: 'rust' }
  return `${image[runtime]}:${version}${suffix[runtime]}`
}

function runtimeExecutable(runtime: SupportedRuntime): string {
  return runtime === 'python' ? 'python' : runtime === 'rust' ? 'rustc' : runtime
}

function runtimeVersionArgs(runtime: SupportedRuntime): string[] {
  return runtime === 'go' ? ['version'] : ['--version']
}

function versionMatches(expected: string, output: string): boolean {
  const actual = output.match(/(?:v|go|Python |rustc )?(\d+(?:\.\d+){0,2})/)?.[1]
  return actual !== undefined && (actual === expected || actual.startsWith(`${expected}.`))
}

function runnerExecutable(runner: SandboxImagePlan['runner']): string {
  const binaries = { 'claude-cli': 'claude', 'codex-cli': 'codex', 'copilot-cli': 'copilot', 'antigravity-cli': 'agy' } as const
  return binaries[runner]
}

function baseSnapshotReference(identity: string): string {
  return `harness-kit/sandbox-base:${identity.slice('sha256:'.length)}`
}

function componentSourceReference(identity: string): string {
  return `harness-kit/sandbox-components:${identity.slice('sha256:'.length)}`
}

function isValidImageReference(value: string): boolean {
  return typeof value === 'string' && value.length <= 256
    && /^[A-Za-z0-9][A-Za-z0-9._:/@-]*$/.test(value) && !value.includes('://')
}

function dockerString(value: string): string {
  return JSON.stringify(value)
}

function isValidPlan(plan: SandboxImagePlan): boolean {
  return typeof plan === 'object' && plan !== null
    && /^[a-f0-9]{64}$/.test(plan.fingerprint)
    && plan.preparedImage === preparedImageReference(plan.fingerprint)
    && /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,255}$/.test(plan.baseImage)
    && !plan.baseImage.includes('://')
    && isImmutableImageIdentity(plan.baseImageIdentity)
    && ['claude-cli', 'codex-cli', 'copilot-cli', 'antigravity-cli'].includes(plan.runner)
    && Array.isArray(plan.runtimes) && plan.runtimes.length > 0
    && plan.runtimes.every(runtime => ['node', 'python', 'go', 'rust'].includes(runtime.name) && isSupportedRuntimeVersion(runtime.version))
    && Array.isArray(plan.tools) && plan.tools.every(isSafeToolName)
    && Array.isArray(plan.skills) && plan.skills.every(isSafeSkillName)
}

function isImmutableImageIdentity(value: string): boolean {
  return typeof value === 'string' && /^sha256:[a-f0-9]{64}$/.test(value)
}

function runtimeProvidesManager(manager: string, runtimeLayers: SandboxImagePlan['runtimes']): boolean {
  return runtimeLayers.some(runtime => (
    runtime.name === 'node' && manager === 'npm'
    || runtime.name === 'python' && manager === 'pip'
    || runtime.name === 'go' && manager === 'go'
    || runtime.name === 'rust' && manager === 'cargo'
  ))
}

function isSafeToolName(value: string): boolean {
  return typeof value === 'string' && (/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
    || /^@[A-Za-z0-9][A-Za-z0-9._-]{0,63}\/[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(value))
}

function isSafeSkillName(value: string): boolean {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function aborted(): SandboxExecutionError {
  return new SandboxExecutionError(SandboxExecutionErrorCode.SANDBOX_ABORTED, 'Sandbox image preparation was cancelled.')
}

const CONTENT_VALIDATION_SCRIPT = [
  'set -u',
  'runner=$1; managers=$2; tools=$3; skills=$4; runtimes=$5; missing=0',
  'check() { command -v "$1" >/dev/null 2>&1 || { printf "MISSING:%s\\n" "$2"; missing=1; }; }',
  'check "$runner" runner',
  'for manager in $(printf "%s" "$managers" | tr "," " "); do case "$manager" in pip) command -v pip >/dev/null 2>&1 || command -v pip3 >/dev/null 2>&1 || { printf "MISSING:package-manager:pip\\n"; missing=1; } ;; *) check "$manager" "package-manager:$manager" ;; esac; done',
  'npm_root=$(npm root -g 2>/dev/null || true)',
  'for tool in $(printf "%s" "$tools" | tr "," " "); do [ -n "$npm_root" ] && [ -d "$npm_root/$tool" ] || { printf "MISSING:tool:%s\\n" "$tool"; missing=1; }; done',
  'for skill in $(printf "%s" "$skills" | tr "," " "); do [ -f "/opt/harness-kit/skills/$skill/SKILL.md" ] || { printf "MISSING:skill:%s\\n" "$skill"; missing=1; }; done',
  'for runtime in $(printf "%s" "$runtimes" | tr "," " "); do name=${runtime%%@*}; expected=${runtime#*@}; case "$name" in node) actual=$(node --version 2>/dev/null); actual=${actual#v} ;; python) actual=$(python --version 2>&1); actual=${actual#Python } ;; go) actual=$(go version 2>/dev/null); actual=${actual#*go}; actual=${actual%% *} ;; rust) actual=$(rustc --version 2>/dev/null); actual=${actual#rustc }; actual=${actual%% *} ;; *) actual= ;; esac; case "$actual" in "$expected"|"$expected".*) ;; *) printf "MISSING:runtime:%s@%s\\n" "$name" "$expected"; missing=1 ;; esac; done',
  'if [ "$missing" -ne 0 ]; then exit 42; fi',
  'printf "HARNESS_CONTENTS_OK\\n"',
].join('; ')

const MISSING_COMPONENTS_SCRIPT = [
  'set -u',
  'runner=$1; managers=$2; tools=$3; skills=$4; missing=0',
  'check() { command -v "$1" >/dev/null 2>&1 || { printf "MISSING:%s:%s\\n" "$2" "$1"; missing=1; }; }',
  'check "$runner" runner',
  'for manager in $(printf "%s" "$managers" | tr "," " "); do check "$manager" package-manager; done',
  'npm_root=$(npm root -g 2>/dev/null || true)',
  'for tool in $(printf "%s" "$tools" | tr "," " "); do [ -n "$npm_root" ] && [ -d "$npm_root/$tool" ] || { printf "MISSING:tool:%s\\n" "$tool"; missing=1; }; done',
  'for skill in $(printf "%s" "$skills" | tr "," " "); do [ -f "/opt/harness-kit/skills/$skill/SKILL.md" ] || { printf "MISSING:skill:%s\\n" "$skill"; missing=1; }; done',
  'if [ "$missing" -ne 0 ]; then exit 42; fi',
  'printf "HARNESS_COMPONENTS_OK\\n"',
].join('; ')
