import { describe, expect, it, vi } from 'vitest'
import type { IDockerCommandRunner } from '../../DockerSandboxProvider'
import { SandboxImagePlanFactory } from '../SandboxImagePlanFactory'
import { createDockerfile, DockerSandboxImageProvisioner } from '../DockerSandboxImageProvisioner'

const baseImage = 'harness-kit/sandbox:latest'
const baseImageIdentity = `sha256:${'a'.repeat(64)}`

function plan(overrides: { tools?: string[]; skills?: string[]; runtimes?: any[] } = {}) {
  return new SandboxImagePlanFactory().create({
    baseImage,
    baseImageIdentity,
    runner: 'codex-cli',
    runtimes: overrides.runtimes ?? [{ name: 'node', version: '22', packageManager: 'npm' }],
    tools: overrides.tools ?? ['vite'],
    skills: overrides.skills ?? ['sandbox-test'],
  })
}

describe('DockerSandboxImageProvisioner', () => {
  it.each([
    ['failed to resolve source metadata for docker.io/library/node:26.8-bookworm-slim: not found', 'node:26.8-bookworm-slim'],
    ['npm error code E404', 'npm installation'],
    ['x509: certificate signed by unknown authority', 'certificate'],
    ['dial tcp: lookup registry: no such host', 'network'],
  ])('reports a safe build diagnostic for %s', async (detail, expected) => {
    const selected = plan({ runtimes: [{ name: 'node', version: '26.8' }], tools: [], skills: [] })
    const run: IDockerCommandRunner['run'] = async args => {
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === baseImage) {
        return { exitCode: 0, stdout: baseImageIdentity, stderr: '' }
      }
      if (args[0] === 'build') return { exitCode: 1, stdout: '', stderr: detail + ' synthetic-secret' }
      return { exitCode: 0, stdout: 'v22.0.0', stderr: '' }
    }
    const failure = new DockerSandboxImageProvisioner({ run }).provision(selected)
    await expect(failure).rejects.toThrow(expected)
    await expect(failure).rejects.not.toThrow('synthetic-secret')
  })

  it('SC19/SC20/SC21/SC22: pins an immutable base, validates selected image contents and reuses the cached layer', async () => {
    const selected = plan()
    let built = false
    const run = vi.fn<IDockerCommandRunner['run']>(async args => {
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === baseImage) {
        return { exitCode: 0, stdout: baseImageIdentity, stderr: '' }
      }
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === selected.preparedImage) {
        return built
          ? { exitCode: 0, stdout: JSON.stringify({ 'org.harness-kit.plan': selected.fingerprint, 'org.harness-kit.base-id': baseImageIdentity, 'org.harness-kit.component-source-id': 'none' }), stderr: '' }
          : { exitCode: 1, stdout: '', stderr: '' }
      }
      if (args[0] === 'run' && args.includes('--entrypoint') && args[args.indexOf('--entrypoint') + 1] === 'node') {
        return { exitCode: 0, stdout: 'v22.18.0', stderr: '' }
      }
      if (args[0] === 'build') {
        built = true
        return { exitCode: 0, stdout: '', stderr: '' }
      }
      if (args[0] === 'run') return { exitCode: 0, stdout: 'HARNESS_CONTENTS_OK', stderr: '' }
      return { exitCode: 0, stdout: '', stderr: '' }
    })
    const provisioner = new DockerSandboxImageProvisioner({ run } as IDockerCommandRunner)

    const firstImage = await provisioner.provision(selected)
    const reusedImage = await provisioner.provision(selected)

    expect(firstImage).toBe(selected.preparedImage)
    expect(reusedImage).toBe(firstImage)
    expect(run.mock.calls.filter(([args]) => args[0] === 'build')).toHaveLength(1)
    const runtimeProbes = run.mock.calls.filter(([args]) => args[0] === 'run' && args.includes('--entrypoint') && args[args.indexOf('--entrypoint') + 1] === 'node')
    expect(runtimeProbes.length).toBeGreaterThanOrEqual(1)
    const buildCall = run.mock.calls.find(([args]) => args[0] === 'build')!
    expect(buildCall[1]?.stdin).toContain(`FROM ${`harness-kit/sandbox-base:${'a'.repeat(64)}`}`)
    expect(buildCall[1]?.stdin).toContain(`org.harness-kit.base-id="${baseImageIdentity}"`)
    expect(buildCall[1]?.stdin).not.toContain('FROM node:22-bookworm-slim AS runtime_node')
    const validation = run.mock.calls.filter(([args]) => args[0] === 'run' && args.includes('--entrypoint') && args[args.indexOf('--entrypoint') + 1] === 'sh')
    expect(validation).toHaveLength(3)
    for (const [args] of validation) {
      expect(args).toContain('none')
      expect(args).toContain('codex')
      expect(args).toContain('npm')
      expect(args).toContain('vite')
      expect(args).toContain('sandbox-test')
      expect(args).not.toContain('--mount')
    }
  })

  it('SC19/SC20: rejects a cached image whose planned tool is absent', async () => {
    const selected = plan()
    const run = vi.fn<IDockerCommandRunner['run']>(async args => {
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === baseImage) {
        return { exitCode: 0, stdout: baseImageIdentity, stderr: '' }
      }
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === selected.preparedImage) {
        return { exitCode: 0, stdout: JSON.stringify({ 'org.harness-kit.plan': selected.fingerprint, 'org.harness-kit.base-id': baseImageIdentity, 'org.harness-kit.component-source-id': 'none' }), stderr: '' }
      }
      if (args[0] === 'run') return { exitCode: 42, stdout: 'MISSING:tool:vite', stderr: 'synthetic validator failure' }
      return { exitCode: 0, stdout: '', stderr: '' }
    })
    const provisioner = new DockerSandboxImageProvisioner({ run } as IDockerCommandRunner)

    await expect(provisioner.provision(selected)).rejects.toThrow(/selected runner, runtime, package manager, tool, or skill/i)

    const validation = run.mock.calls.find(([args]) => args[0] === 'run')?.[0]
    expect(validation).toContain('--network')
    expect(validation).toContain('none')
    expect(validation).toContain('codex')
    expect(validation).toContain('npm')
    expect(validation).toContain('vite')
    expect(validation).toContain('sandbox-test')
    expect(validation).not.toContain('--mount')
  })

  it('SC19: fails closed when the selected base image ID changes before provisioning', async () => {
    const selected = plan()
    const run = vi.fn<IDockerCommandRunner['run']>().mockResolvedValue({ exitCode: 0, stdout: `sha256:${'b'.repeat(64)}`, stderr: '' })
    const provisioner = new DockerSandboxImageProvisioner({ run } as IDockerCommandRunner)

    await expect(provisioner.provision(selected)).rejects.toThrow(/changed after configuration/i)
    expect(run).toHaveBeenCalledOnce()
  })

  it('SC19: fails closed when a Docker runtime image layer cannot be built', async () => {
    const selected = plan({ runtimes: [{ name: 'python', version: '3.12', packageManager: 'pip' }] })
    const run = vi.fn<IDockerCommandRunner['run']>(async args => {
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === baseImage) return { exitCode: 0, stdout: baseImageIdentity, stderr: '' }
      if (args[0] === 'image' && args[1] === 'inspect') return { exitCode: 1, stdout: '', stderr: '' }
      if (args[0] === 'run' && args.includes('--entrypoint') && args[args.indexOf('--entrypoint') + 1] === 'sh') return { exitCode: 0, stdout: 'HARNESS_COMPONENTS_OK', stderr: '' }
      if (args[0] === 'run') return { exitCode: 1, stdout: '', stderr: '' }
      if (args[0] === 'build') return { exitCode: 1, stdout: '', stderr: 'synthetic build failure' }
      return { exitCode: 0, stdout: '', stderr: '' }
    })
    const provisioner = new DockerSandboxImageProvisioner({ run } as IDockerCommandRunner)

    await expect(provisioner.provision(selected)).rejects.toThrow(/image layer/i)
    expect(run.mock.calls.some(([args]) => args[0] === 'build')).toBe(true)
  })

  it('SC19: emits only pinned runtime stages for runtimes not already in the base', () => {
    const selected = plan({ runtimes: [
      { name: 'node', version: '22' },
      { name: 'python', version: '3.12' },
      { name: 'go', version: '1.23' },
      { name: 'rust', version: '1.82' },
    ], tools: [], skills: [] })
    const dockerfile = createDockerfile(selected)

    expect(dockerfile).toContain('FROM node:22-bookworm-slim AS runtime_node')
    expect(dockerfile).toContain('FROM python:3.12-slim AS runtime_python')
    expect(dockerfile).toContain('FROM golang:1.23-bookworm AS runtime_go')
    expect(dockerfile).toContain('FROM rust:1.82-bookworm AS runtime_rust')
    expect(dockerfile).toContain('COPY --from=runtime_go /usr/local/go /usr/local/go')
    expect(dockerfile).toContain('COPY --from=runtime_rust /usr/local/rustup /usr/local/rustup')
  })

  it('SC19/SC20: copies only planned missing components from a pinned trusted source image', async () => {
    const selected = plan({ runtimes: [{ name: 'node', version: '22', packageManager: 'pnpm' }] })
    let built = false
    const sourceImage = 'harness-kit/components:test'
    const sourceIdentity = `sha256:${'d'.repeat(64)}`
    let componentProbeCount = 0
    const run = vi.fn<IDockerCommandRunner['run']>(async args => {
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === baseImage) {
        return { exitCode: 0, stdout: baseImageIdentity, stderr: '' }
      }
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === sourceImage) {
        return { exitCode: 0, stdout: sourceIdentity, stderr: '' }
      }
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === selected.preparedImage) {
        return built
          ? { exitCode: 0, stdout: JSON.stringify({ 'org.harness-kit.plan': selected.fingerprint, 'org.harness-kit.base-id': baseImageIdentity, 'org.harness-kit.component-source-id': sourceIdentity }), stderr: '' }
          : { exitCode: 1, stdout: '', stderr: '' }
      }
      if (args[0] === 'run' && args.includes('--entrypoint') && args[args.indexOf('--entrypoint') + 1] === 'node') {
        return { exitCode: 0, stdout: 'v22.18.0', stderr: '' }
      }
      if (args[0] === 'run' && args.includes('--entrypoint') && args[args.indexOf('--entrypoint') + 1] === 'sh') {
        componentProbeCount++
        if (componentProbeCount > 1) return { exitCode: 0, stdout: 'HARNESS_CONTENTS_OK', stderr: '' }
        return { exitCode: 42, stdout: 'MISSING:runner:codex\nMISSING:tool:vite\nMISSING:package-manager:pnpm\nMISSING:skill:sandbox-test\n', stderr: '' }
      }
      if (args[0] === 'build') {
        built = true
        return { exitCode: 0, stdout: '', stderr: '' }
      }
      if (args[0] === 'run') return { exitCode: 0, stdout: 'HARNESS_CONTENTS_OK', stderr: '' }
      return { exitCode: 0, stdout: '', stderr: '' }
    })
    const provisioner = new DockerSandboxImageProvisioner({ run } as IDockerCommandRunner, 15 * 60_000, sourceImage)

    await provisioner.provision(selected)

    const buildCall = run.mock.calls.find(([args]) => args[0] === 'build')!
    expect(buildCall[1]?.stdin).toContain(`FROM harness-kit/sandbox-components:${'d'.repeat(64)} AS harness_components`)
    expect(buildCall[1]?.stdin).toContain('COPY --from=harness_components /opt/harness-kit/components/runners/codex-cli/rootfs/ /')
    expect(buildCall[1]?.stdin).toContain('COPY --from=harness_components /opt/harness-kit/components/package-managers/pnpm/rootfs/ /')
    expect(buildCall[1]?.stdin).toContain('COPY --from=harness_components /opt/harness-kit/components/tools/vite/rootfs/ /')
    expect(buildCall[1]?.stdin).toContain('COPY --from=harness_components /opt/harness-kit/components/skills/sandbox-test/rootfs/ /')
    expect(buildCall[1]?.stdin).not.toContain('/components/tools/unselected-tool/rootfs/')
    expect(run.mock.calls.some(([args]) => args[0] === 'image' && args[1] === 'tag' && args.includes(sourceIdentity))).toBe(true)
  })
})

  it('bootstraps the default base on first use, then resolves its immutable identity', async () => {
    let pulled = false
    const run = vi.fn<IDockerCommandRunner['run']>(async args => {
      if (args[0] === 'pull') { pulled = true; return { exitCode: 0, stdout: '', stderr: '' } }
      return pulled ? { exitCode: 0, stdout: baseImageIdentity, stderr: '' } : { exitCode: 1, stdout: '', stderr: '' }
    })
    const provisioner = new DockerSandboxImageProvisioner({ run }, undefined, undefined, 'node:22-bookworm-slim')
    expect(await provisioner.resolveBaseImageIdentity('node:22-bookworm-slim')).toBe(baseImageIdentity)
    expect(run.mock.calls.map(([args]) => args[0])).toEqual(['image', 'pull', 'image'])
  })

  it('installs missing selected npm components without requiring a component source', async () => {
    const selected = plan({ tools: ['vite'], skills: [] })
    let built = false
    const run = vi.fn<IDockerCommandRunner['run']>(async args => {
      if (args[0] === 'image' && args[1] === 'inspect' && args.at(-1) === baseImage) return { exitCode: 0, stdout: baseImageIdentity, stderr: '' }
      if (args[0] === 'image' && args[1] === 'inspect') return built ? { exitCode: 0, stdout: JSON.stringify({ 'org.harness-kit.plan': selected.fingerprint, 'org.harness-kit.base-id': baseImageIdentity, 'org.harness-kit.component-source-id': 'none' }), stderr: '' } : { exitCode: 1, stdout: '', stderr: '' }
      if (args[0] === 'run' && args.includes('node')) return { exitCode: 0, stdout: 'v22.0.0', stderr: '' }
      if (args[0] === 'run' && !built) return { exitCode: 42, stdout: 'MISSING:runner:codex\nMISSING:tool:vite\n', stderr: '' }
      if (args[0] === 'build') built = true
      return { exitCode: 0, stdout: 'HARNESS_CONTENTS_OK', stderr: '' }
    })
    await new DockerSandboxImageProvisioner({ run }).provision(selected)
    const dockerfile = run.mock.calls.find(([args]) => args[0] === 'build')?.[1]?.stdin
    expect(dockerfile).toContain('@openai/codex')
    expect(dockerfile).toContain('vite')
    expect(dockerfile).toContain('npm install')
  })
