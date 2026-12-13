import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstat, readFile, realpath } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import type { SandboxSource } from '../types'
import { createManifestFingerprint, createSandboxProjectId } from './SandboxConfigurationFingerprint'
import { isSupportedRuntime } from './validateSandboxConfiguration'
import type { PackageManager, RequiredConfigurationField, RuntimeRequirement, SandboxManifestInput, SandboxManifestSnapshot, SupportedRuntime } from './types'
import { KNOWN_SANDBOX_TOOLS } from './KnownSandboxTools'

const execFileAsync = promisify(execFile)
const RECOGNIZED_INPUTS = Object.freeze([
  'package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock',
  '.nvmrc', '.node-version', 'pyproject.toml', 'requirements.txt', 'requirements-dev.txt', 'Pipfile', 'Pipfile.lock', 'poetry.lock', 'uv.lock', '.python-version',
  'go.mod', 'go.sum', '.go-version', 'Cargo.toml', 'Cargo.lock', '.rust-toolchain', '.rust-toolchain.toml',
  'pom.xml', 'build.gradle', 'build.gradle.kts', 'Gemfile', 'composer.json', 'mix.exs',
])
const MANAGER_FILES: Readonly<Record<string, PackageManager>> = Object.freeze({
  'package-lock.json': 'npm', 'npm-shrinkwrap.json': 'npm', 'pnpm-lock.yaml': 'pnpm', 'yarn.lock': 'yarn',
  'bun.lock': 'bun', 'bun.lockb': 'bun', 'requirements.txt': 'pip', 'requirements-dev.txt': 'pip', 'Pipfile': 'pip', 'Pipfile.lock': 'pip', 'poetry.lock': 'poetry', 'uv.lock': 'uv',
  'go.mod': 'go', 'Cargo.toml': 'cargo',
})
const UNSUPPORTED_MANIFESTS = new Set(['pom.xml', 'build.gradle', 'build.gradle.kts', 'Gemfile', 'composer.json', 'mix.exs'])

export interface IProjectManifestReader {
  read(sourceRoot: string): Promise<Readonly<Record<string, string>>>
  readGitRef(sourceRoot: string, ref: string): Promise<Readonly<Record<string, string>>>
}

export interface IProjectManifestDetector {
  projectId(source: SandboxSource): Promise<string>
  fingerprint(source: SandboxSource): Promise<string>
  inspect(source: SandboxSource): Promise<SandboxManifestSnapshot>
}

export class FilesystemProjectManifestReader implements IProjectManifestReader {
  async read(sourceRoot: string): Promise<Readonly<Record<string, string>>> {
    const root = await realpath(path.resolve(sourceRoot))
    const files: Record<string, string> = Object.create(null)
    for (const name of RECOGNIZED_INPUTS) {
      const file = path.join(root, name)
      try {
        const info = await lstat(file)
        if (!info.isFile() || info.isSymbolicLink()) continue
        files[name] = await readFile(file, 'utf8')
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw safeReadError()
      }
    }
    return Object.freeze(files)
  }

  async readGitRef(sourceRoot: string, ref: string): Promise<Readonly<Record<string, string>>> {
    if (!isSafeGitRef(ref)) throw safeReadError()
    const root = await realpath(path.resolve(sourceRoot)).catch(() => { throw safeReadError() })
    try {
      await execFileAsync('git', ['-C', root, 'check-ref-format', '--allow-onelevel', ref], { encoding: 'utf8', windowsHide: true })
      await execFileAsync('git', ['-C', root, 'rev-parse', '--verify', `${ref}^{commit}`], { encoding: 'utf8', windowsHide: true })
    } catch {
      throw safeReadError()
    }
    const files: Record<string, string> = Object.create(null)
    for (const name of RECOGNIZED_INPUTS) {
      try {
        const result = await execFileAsync('git', ['-C', root, 'show', `${ref}:${name}`], { encoding: 'utf8', maxBuffer: 2 * 1024 * 1024, windowsHide: true })
        files[name] = result.stdout
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code
        const stderr = typeof (error as { stderr?: unknown }).stderr === 'string' ? (error as { stderr: string }).stderr : ''
        if (code === 'ENOENT' || /does not exist|exists on disk, but not in/i.test(stderr)) continue
        if (/fatal: path .* exists on disk/i.test(stderr)) continue
        throw safeReadError()
      }
    }
    return Object.freeze(files)
  }
}

export class ProjectManifestDetector implements IProjectManifestDetector {
  constructor(private readonly reader: IProjectManifestReader = new FilesystemProjectManifestReader()) { }

  projectId(source: SandboxSource): Promise<string> {
    return createSandboxProjectId(source)
  }

  async fingerprint(source: SandboxSource): Promise<string> {
    const files = await this.read(source)
    return createManifestFingerprint(toInputs(files))
  }

  async inspect(source: SandboxSource): Promise<SandboxManifestSnapshot> {
    const files = await this.read(source)
    const inputs = toInputs(files)
    const requirements = new Map<SupportedRuntime, Set<string>>()
    const managersByRuntime = new Map<SupportedRuntime, Set<PackageManager>>()
    const tools = new Set<string>()
    const conflicts: string[] = []
    const unsupportedManifests = Object.keys(files).filter(name => UNSUPPORTED_MANIFESTS.has(name)).sort()
    const required = new Set<RequiredConfigurationField>()

    for (const [name, content] of Object.entries(files)) {
      const manager = MANAGER_FILES[name]
      const managerRuntime = manager && runtimeForManager(manager)
      if (manager && managerRuntime) addManager(managersByRuntime, managerRuntime, manager)
      if (name === 'package.json') inspectPackageJson(content, requirements, tools, conflicts, required)
      else if (name === '.nvmrc' || name === '.node-version') addVersion(requirements, 'node', parsePinnedVersion(content), conflicts)
      else if (name === '.python-version') addVersion(requirements, 'python', parsePinnedVersion(content), conflicts)
      else if (name === 'pyproject.toml') inspectPyproject(content, requirements, managersByRuntime, conflicts, required)
      else if (name === 'Pipfile' || name === 'Pipfile.lock') addVersion(requirements, 'python', undefined, conflicts)
      else if (name === 'go.mod') addVersion(requirements, 'go', parseDirective(content, /^\s*go\s+([0-9]+(?:\.[0-9]+){0,2})\s*$/m), conflicts)
      else if (name === '.go-version') addVersion(requirements, 'go', parsePinnedVersion(content), conflicts)
      else if (name === 'Cargo.toml') addVersion(requirements, 'rust', parseDirective(content, /^\s*rust-version\s*=\s*["']([^"']+)["']/m), conflicts)
      else if (name === '.rust-toolchain' || name === '.rust-toolchain.toml') addVersion(requirements, 'rust', parsePinnedVersion(content), conflicts)
    }

    if (Object.keys(files).some(name => name === 'package.json')) {
      const declaredManager = packageManagerFromPackageJson(files['package.json'])
      if (declaredManager) addManager(managersByRuntime, 'node', declaredManager)
      else if (!managersByRuntime.has('node')) addManager(managersByRuntime, 'node', 'npm')
    }
    if (Object.keys(files).some(name => name === 'pyproject.toml') && !managersByRuntime.has('python')) {
      addManager(managersByRuntime, 'python', 'pip')
    }
    for (const [runtime, managers] of managersByRuntime) {
      if (managers.size > 1) {
        required.add('packageManager')
        conflicts.push(`Conflicting ${runtimeLabel(runtime)} package manager inputs.`)
      }
    }
    if (unsupportedManifests.length > 0) required.add('runtime')

    const runtimes: RuntimeRequirement[] = []
    for (const [name, versions] of [...requirements.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      if (versions.size > 1) {
        conflicts.push(`Conflicting ${runtimeLabel(name)} version pins.`)
        required.add('runtimeVersion')
        continue
      }
      const version = [...versions][0]
      if (!version) {
        required.add('runtimeVersion')
        continue
      }
      const manager = managerForRuntime(name, managersByRuntime)
      runtimes.push(Object.freeze({ name, version, ...(manager ? { packageManager: manager } : {}) }))
    }
    if (runtimes.length === 0 && unsupportedManifests.length === 0) required.add('runtime')

    const safeTools = [...tools].filter(isSafeName).sort().slice(0, 128)
    const summary = Object.freeze({
      runtimes: runtimes.map(runtime => `${runtime.name}@${runtime.version}`),
      tools: safeTools,
      conflicts: [...new Set(conflicts)].sort(),
      unsupportedManifests,
    })
    return Object.freeze({
      manifestFingerprint: createManifestFingerprint(inputs),
      inputs: Object.freeze(inputs),
      runtimes: Object.freeze(runtimes),
      tools: Object.freeze(safeTools),
      skills: Object.freeze([]),
      requiredFields: Object.freeze([...required].sort()),
      conflicts: Object.freeze([...new Set(conflicts)].sort()),
      unsupportedManifests: Object.freeze(unsupportedManifests),
      summary,
    })
  }

  private read(source: SandboxSource): Promise<Readonly<Record<string, string>>> {
    return source.kind === 'git-ref'
      ? this.reader.readGitRef(source.root, source.ref)
      : this.reader.read(source.root)
  }
}

function inspectPackageJson(
  content: string,
  requirements: Map<SupportedRuntime, Set<string>>,
  tools: Set<string>,
  conflicts: string[],
  required: Set<RequiredConfigurationField>,
): void {
  let manifest: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(content)
    if (!isRecord(parsed)) throw new Error('invalid')
    manifest = parsed
  } catch {
    required.add('runtime')
    conflicts.push('package.json could not be parsed.')
    return
  }
  const engines = isRecord(manifest.engines) ? manifest.engines : {}
  if (typeof engines.node === 'string') addVersion(requirements, 'node', parsePinnedVersion(engines.node), conflicts)
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    const values = manifest[section]
    if (isRecord(values)) for (const name of Object.keys(values)) if (KNOWN_SANDBOX_TOOLS.has(name)) tools.add(name)
  }
}

function inspectPyproject(
  content: string,
  requirements: Map<SupportedRuntime, Set<string>>,
  managers: Map<SupportedRuntime, Set<PackageManager>>,
  conflicts: string[],
  required: Set<RequiredConfigurationField>,
): void {
  const versionSpec = parseDirective(content, /^\s*requires-python\s*=\s*["']([^"']+)["']/m)
  addVersion(requirements, 'python', versionSpec ? parsePinnedVersion(versionSpec) : undefined, conflicts)
  if (/\[tool\.poetry\]/i.test(content)) addManager(managers, 'python', 'poetry')
  else if (/\[tool\.uv\]/i.test(content)) addManager(managers, 'python', 'uv')
  else addManager(managers, 'python', 'pip')
  if (versionSpec && !parsePinnedVersion(versionSpec)) required.add('runtimeVersion')
}

function packageManagerFromPackageJson(content: string): PackageManager | undefined {
  try {
    const manifest: unknown = JSON.parse(content)
    if (!isRecord(manifest) || typeof manifest.packageManager !== 'string') return undefined
    const name = manifest.packageManager.split('@')[0]
    return ['npm', 'pnpm', 'yarn', 'bun'].includes(name) ? name as PackageManager : undefined
  } catch { return undefined }
}

function addVersion(
  requirements: Map<SupportedRuntime, Set<string>>,
  runtime: SupportedRuntime,
  version: string | undefined,
  conflicts: string[],
): void {
  const versions = requirements.get(runtime) ?? new Set<string>()
  if (version) versions.add(version)
  else if (versions.size === 0) versions.add('')
  requirements.set(runtime, versions)
  if (versions.size > 1) conflicts.push(`Conflicting ${runtimeLabel(runtime)} version pins.`)
}

function addManager(managers: Map<SupportedRuntime, Set<PackageManager>>, runtime: SupportedRuntime, manager: PackageManager): void {
  const entries = managers.get(runtime) ?? new Set<PackageManager>()
  entries.add(manager)
  managers.set(runtime, entries)
}

function runtimeForManager(manager: PackageManager): SupportedRuntime {
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(manager)) return 'node'
  if (['pip', 'poetry', 'uv'].includes(manager)) return 'python'
  return manager === 'go' ? 'go' : 'rust'
}

function managerForRuntime(runtime: SupportedRuntime, managers: Map<SupportedRuntime, Set<PackageManager>>): PackageManager | undefined {
  const entries = managers.get(runtime)
  return entries?.size === 1 ? [...entries][0] : undefined
}

function parsePinnedVersion(value: string): string | undefined {
  const normalized = value.trim().replace(/^[v=^~]+/, '')
  const match = normalized.match(/^(\d+(?:\.\d+){0,2})(?:\s*)$/)
  return match?.[1]
}

function parseDirective(content: string, pattern: RegExp): string | undefined {
  return content.match(pattern)?.[1]
}

function runtimeLabel(runtime: SupportedRuntime): string {
  return runtime === 'node' ? 'Node.js' : runtime === 'python' ? 'Python' : runtime === 'go' ? 'Go' : 'Rust'
}

function toInputs(files: Readonly<Record<string, string>>): SandboxManifestInput[] {
  return Object.keys(files).sort().map(file => ({ path: file, sha256: createHash('sha256').update(files[file]).digest('hex') }))
}

function isSafeName(value: string): boolean {
  return value.length <= 128 && /^[A-Za-z0-9@][A-Za-z0-9._@/+:-]*$/.test(value)
}

function isSafeGitRef(value: string): boolean {
  return value.length > 0 && value.length <= 128 && /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(value)
    && !value.includes('..') && !value.split('/').includes('-')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function safeReadError(): Error {
  return new Error('Project manifest inputs could not be read safely.')
}
