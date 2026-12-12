import { afterEach, describe, expect, it, vi } from 'vitest'
import { FileStateManager } from '../../../src/file-state/FileStateManager'
import { ProjectManifestDetector } from '../../../src/sandbox/configuration/ProjectManifestDetector'
import { SandboxConfigurationResolver } from '../../../src/sandbox/configuration/SandboxConfigurationResolver'
import { SandboxConfigurationStore } from '../../../src/sandbox/configuration/SandboxConfigurationStore'
import { SandboxImagePlanFactory } from '../../../src/sandbox/configuration/SandboxImagePlanFactory'
import { DockerSandboxImageProvisioner } from '../../../src/sandbox/configuration/DockerSandboxImageProvisioner'
import { LocalDockerCommandRunner, type IDockerCommandRunner } from '../../../src/sandbox/DockerSandboxProvider'
import { SandboxEnvironment } from '../helpers/SandboxEnvironment'
import { createSandboxConfigurationFixture, createSandboxFixture, isDockerEngineReady, type SandboxConfigurationFixture, type SandboxFixture } from '../../helpers/SandboxFixture'

describe('F002 sandbox configuration E2E', () => {
  let environment: SandboxEnvironment | undefined
  let fixture: SandboxFixture | undefined
  let configurationFixture: SandboxConfigurationFixture | undefined
  const preparedImages: string[] = []

  afterEach(async () => {
    for (const image of preparedImages.splice(0)) {
      await new LocalDockerCommandRunner().run(['image', 'rm', '--force', image], { timeoutMs: 30_000 }).catch(() => undefined)
    }
    if (environment) {
      await environment.cleanup()
      environment = undefined
    }
    if (fixture) {
      await fixture.dispose()
      fixture = undefined
    }
    if (configurationFixture) {
      await configurationFixture.dispose()
      configurationFixture = undefined
    }
  })

  it('SC21/SC22/SC29: infers and caches a project configuration, reuses it, then invalidates on an input change', async () => {
    environment = new SandboxEnvironment({ prefix: 'hrns-sandbox-config-e2e-' })
    const root = await environment.create()
    environment.writeProjectFile('package.json', JSON.stringify({
      packageManager: 'npm@10.8.0',
      engines: { node: '22' },
      dependencies: { vite: '^6.0.0' },
    }))
    environment.writeProjectFile('.nvmrc', '22\n')
    environment.writeProjectFile('package-lock.json', '{"lockfileVersion":3}')
    environment.writeProjectFile('.env', 'OPENAI_API_KEY=synthetic-fixture-only')

    const detector = new ProjectManifestDetector()
    const baseImageIdentity = `sha256:${'9'.repeat(64)}`
    const inspect = vi.spyOn(detector, 'inspect')
    const resolver = new SandboxConfigurationResolver({
      detector,
      store: new SandboxConfigurationStore(new FileStateManager({ productDir: `${root}/.harness-kit`, workingDir: root })),
      imagePlanFactory: new SandboxImagePlanFactory(),
      defaultBaseImage: 'harness-kit/sandbox:latest',
      baseImageIdentityResolver: { resolveBaseImageIdentity: vi.fn(async () => baseImageIdentity) },
    })
    const source = { kind: 'current-tree' as const, root }
    const first = await resolver.resolve({ source, flags: { runner: 'codex-cli' } })
    expect(first.kind).toBe('ready')
    if (first.kind !== 'ready') return
    expect(first.config.runtimePlan).toMatchObject({ runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }], tools: ['vite'] })
    let buildCount = 0
    const imageCommands = {
      run: vi.fn<IDockerCommandRunner['run']>(async (args, options) => {
        if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === first.config.imagePlan.baseImage) return { exitCode: 0, stdout: baseImageIdentity, stderr: '' }
        if (args[0] === 'image' && args[1] === 'inspect') return { exitCode: buildCount === 0 ? 1 : 0, stdout: buildCount === 0 ? '' : JSON.stringify({ 'org.harness-kit.plan': first.config.imagePlan.fingerprint, 'org.harness-kit.base-id': baseImageIdentity, 'org.harness-kit.component-source-id': 'none' }), stderr: '' }
        if (args[0] === 'run' && args.includes('--entrypoint') && args[args.indexOf('--entrypoint') + 1] !== 'sh') return { exitCode: 1, stdout: '', stderr: '' }
        if (args[0] === 'build') {
          buildCount++
          expect(options?.stdin).toContain('FROM node:22-bookworm-slim AS runtime_node')
        }
        if (args[0] === 'run') return { exitCode: 0, stdout: 'HARNESS_CONTENTS_OK', stderr: '' }
        return { exitCode: 0, stdout: '', stderr: '' }
      }),
    }
    const provisioner = new DockerSandboxImageProvisioner(imageCommands as IDockerCommandRunner)
    expect(await provisioner.provision(first.config.imagePlan)).toBe(first.config.imagePlan.preparedImage)
    const cached = environment.readSandboxConfiguration()
    expect(cached).not.toBeNull()
    expect(cached).not.toContain('synthetic-fixture-only')
    expect(cached).not.toContain('OPENAI_API_KEY')

    const repeated = await resolver.resolve({ source })
    expect(repeated).toMatchObject({ kind: 'ready', cacheHit: true })
    if (repeated.kind === 'ready') expect(await provisioner.provision(repeated.config.imagePlan)).toBe(first.config.imagePlan.preparedImage)
    expect(buildCount).toBe(1)
    expect(inspect).toHaveBeenCalledOnce()

    environment.writeProjectFile('package-lock.json', '{"lockfileVersion":4}')
    const refreshed = await resolver.resolve({ source })
    expect(refreshed.kind).toBe('ready')
    if (refreshed.kind === 'ready') expect(refreshed.config.manifestFingerprint).not.toBe(first.config.manifestFingerprint)
    expect(inspect).toHaveBeenCalledTimes(2)
  })

  it('SC24: ordinary project runs do not create sandbox configuration data', async () => {
    environment = new SandboxEnvironment({ prefix: 'hrns-sandbox-config-ordinary-' })
    await environment.create()
    environment.writeProjectFile('package.json', JSON.stringify({ engines: { node: '22' } }))
    expect(environment.readSandboxConfiguration()).toBeNull()
  })

  it('SC19/SC20/SC21/SC22: provisions selected missing components from a trusted source in real Docker', async context => {
    if (!await isDockerEngineReady()) context.skip()
    configurationFixture = await createSandboxConfigurationFixture()
    const provisioner = new DockerSandboxImageProvisioner(undefined, undefined, configurationFixture.componentImage)
    const baseImageIdentity = await provisioner.resolveBaseImageIdentity(configurationFixture.image)
    const plan = new SandboxImagePlanFactory().create({
      baseImage: configurationFixture.image,
      baseImageIdentity,
      runner: 'codex-cli',
      runtimes: [{ name: 'node', version: '22', packageManager: 'pnpm' }],
      tools: ['vite'],
      skills: ['fixture-skill'],
    })

    const before = await new LocalDockerCommandRunner().run([
      'run', '--rm', '--network', 'none', '--entrypoint', 'sh', configurationFixture.image,
      '-c', '! command -v codex && ! command -v pnpm && ! command -v vite && ! test -d "$(npm root -g)/vite" && ! test -f /opt/harness-kit/skills/fixture-skill/SKILL.md',
    ], { timeoutMs: 30_000 })
    expect(before.exitCode).toBe(0)

    const first = await provisioner.provision(plan)
    preparedImages.push(first)
    const second = await provisioner.provision(plan)
    expect(first).toBe(plan.preparedImage)
    expect(second).toBe(first)

    const inspected = await new LocalDockerCommandRunner().run([
      'run', '--rm', '--network', 'none', '--entrypoint', 'sh', first,
      '-c', 'command -v codex && pnpm --version && vite --version && test -d "$(npm root -g)/vite" && test -f /opt/harness-kit/skills/fixture-skill/SKILL.md',
    ], { timeoutMs: 30_000 })
    expect(inspected.exitCode).toBe(0)
    expect(inspected.stdout).toContain('/usr/local/bin/codex')
    expect(inspected.stdout).toContain('9.0.0')
    expect(inspected.stdout).toContain('synthetic vite fixture')
  }, 180_000)
})
