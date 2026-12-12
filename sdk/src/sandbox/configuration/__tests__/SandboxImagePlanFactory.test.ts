import { describe, expect, it } from 'vitest'
import { SandboxImagePlanFactory } from '../SandboxImagePlanFactory'

describe('SandboxImagePlanFactory', () => {
  it('SC19: plans only selected supported runner, runtime layers, tools and skills', () => {
    const factory = new SandboxImagePlanFactory()
    const plan = factory.create({
      baseImage: 'harness-kit/sandbox:latest',
      baseImageIdentity: `sha256:${'a'.repeat(64)}`,
      runner: 'codex-cli',
      runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }],
      tools: ['vite'],
      skills: ['sandbox-test'],
    })
    expect(plan).toMatchObject({ runner: 'codex-cli', baseImage: 'harness-kit/sandbox:latest', preparedImage: `harness-kit/sandbox-config:${plan.fingerprint.slice(0, 32)}`, runtimes: [{ name: 'node', version: '22' }], tools: ['vite'], skills: ['sandbox-test'] })
  })

  it('SC19: rejects unsupported runner, image and runtime before F001 execution', () => {
    const factory = new SandboxImagePlanFactory()
    const identity = `sha256:${'a'.repeat(64)}`
    expect(() => factory.create({ baseImage: 'harness-kit/sandbox:latest', baseImageIdentity: identity, runner: 'cursor-cli', runtimes: [{ name: 'node', version: '22' }], tools: [], skills: [] })).toThrow(/supported/i)
    expect(() => factory.create({ baseImage: '-bad-image', baseImageIdentity: identity, runner: 'codex-cli', runtimes: [{ name: 'node', version: '22' }], tools: [], skills: [] })).toThrow(/image/i)
    expect(() => factory.create({ baseImage: 'harness-kit/sandbox:latest', baseImageIdentity: identity, runner: 'codex-cli', runtimes: [{ name: 'java', version: '21' }], tools: [], skills: [] } as any)).toThrow(/runtime/i)
    expect(() => factory.create({ baseImage: 'harness-kit/sandbox:latest', baseImageIdentity: identity, runner: 'codex-cli', runtimes: [{ name: 'node', version: '22|touch /tmp/pwned' }], tools: [], skills: [] })).toThrow(/runtime/i)
    expect(() => factory.create({ baseImage: 'harness-kit/sandbox:latest', baseImageIdentity: identity, runner: 'codex-cli', runtimes: [{ name: 'node', version: '22+metadata' }], tools: [], skills: [] })).toThrow(/runtime/i)
    expect(() => factory.create({ baseImage: 'harness-kit/sandbox:latest', baseImageIdentity: 'latest', runner: 'codex-cli', runtimes: [{ name: 'node', version: '22' }], tools: [], skills: [] })).toThrow(/immutable/i)
    expect(() => factory.create({ baseImage: 'harness-kit/sandbox:latest', baseImageIdentity: identity, runner: 'codex-cli', runtimes: [{ name: 'node', version: '22' }], tools: ['../../host'], skills: [] })).toThrow(/invalid/i)
  })

  it('SC22: produces the same plan fingerprint for compatible reusable layers', () => {
    const factory = new SandboxImagePlanFactory()
    const input = { baseImage: 'harness-kit/sandbox:latest', baseImageIdentity: `sha256:${'a'.repeat(64)}`, runner: 'codex-cli' as const, runtimes: [{ name: 'node' as const, version: '22' }], tools: ['npm'], skills: [] }
    expect(factory.create(input).fingerprint).toBe(factory.create(input).fingerprint)
    expect(factory.create({ ...input, runtimes: [{ name: 'node', version: '20' }] }).fingerprint).not.toBe(factory.create(input).fingerprint)
    expect(factory.create({ ...input, baseImageIdentity: `sha256:${'b'.repeat(64)}` }).fingerprint).not.toBe(factory.create(input).fingerprint)
  })
})
