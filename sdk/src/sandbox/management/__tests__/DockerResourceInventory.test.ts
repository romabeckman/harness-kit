import { describe, expect, it } from 'vitest'
import type { DockerCommandOptions, DockerCommandOutput, IDockerCommandRunner } from '../../DockerSandboxProvider'
import { DockerResourceInventory } from '../DockerResourceInventory'

class FakeDocker implements IDockerCommandRunner {
  readonly calls: string[][] = []
  readonly responses: DockerCommandOutput[] = []
  async run(args: readonly string[], _options?: DockerCommandOptions): Promise<DockerCommandOutput> {
    this.calls.push([...args])
    return this.responses.shift() ?? { exitCode: 0, stdout: '', stderr: '' }
  }
}

describe('DockerResourceInventory', () => {
  it('discovers only verified labels and exposes project-prefix candidates as untrusted', async () => {
    const docker = new FakeDocker()
    docker.responses.push(
      { exitCode: 0, stdout: [
        JSON.stringify({ ID: 'a'.repeat(64), Names: 'harness-project-1-run-1', Image: 'alpine:3.20', Status: 'Up 5 minutes', Labels: 'com.harnesskit.owner=harness-kit,com.harnesskit.resource=sandbox,com.harnesskit.project-id=project-1,com.harnesskit.run-id=run-1' }),
        JSON.stringify({ ID: 'b'.repeat(64), Names: 'harness-project-1-legacy', Image: 'unknown', Status: 'Exited (0)', Labels: '' }),
        JSON.stringify({ ID: 'c'.repeat(64), Names: 'other-project-run', Image: 'alpine', Status: 'Up', Labels: 'com.harnesskit.owner=harness-kit,com.harnesskit.resource=sandbox,com.harnesskit.project-id=project-2,com.harnesskit.run-id=run-2' }),
      ].join('\n'), stderr: '' },
      { exitCode: 0, stdout: '', stderr: '' },
    )
    const result = await new DockerResourceInventory(docker).listCandidates(['project-1'])
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({ verified: true, verifiedBy: 'labels', projectId: 'project-1', runId: 'run-1' })
    expect(result[1]).toMatchObject({ verified: false, verifiedBy: 'none' })
  })

  it('refuses to remove a prefix-only candidate even when addressed by its displayed name', async () => {
    const docker = new FakeDocker()
    docker.responses.push({ exitCode: 0, stdout: JSON.stringify({ Id: 'd'.repeat(64), Name: 'harness-project-1-old', Internal: true, Labels: {}, Containers: {} }), stderr: '' })
    const candidate = {
      kind: 'network' as const, id: 'd'.repeat(64), name: 'harness-project-1-old', state: 'unknown' as const,
      verified: false, verifiedBy: 'none' as const,
    }
    await expect(new DockerResourceInventory(docker).removeOwned(candidate, candidate.name)).rejects.toThrow(/ownership/i)
    expect(docker.calls.some(call => call.includes('rm'))).toBe(false)
  })
})
