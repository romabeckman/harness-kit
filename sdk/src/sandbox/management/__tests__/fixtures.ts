import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { SandboxRunManifest } from '../../delivery/types'
import type { ManagedDockerResource } from '../types'

export function makeRoot(prefix = 'sandbox-management-'): string {
  return mkdtempSync(path.join(os.tmpdir(), prefix))
}

export function makeManifest(root: string, overrides: Partial<SandboxRunManifest> = {}): SandboxRunManifest {
  const projectRoot = path.join(root, 'project')
  const stage = path.join(root, 'stage')
  mkdirSync(projectRoot, { recursive: true })
  mkdirSync(stage, { recursive: true })
  writeFileSync(path.join(projectRoot, 'sentinel.txt'), 'unchanged')
  return {
    schemaVersion: 1,
    projectId: 'project-1',
    runId: 'run-1',
    sourceRoot: projectRoot,
    workspace: {
      runId: 'run-1',
      projectId: 'project-1',
      hostStage: stage,
      containerRoot: '/workspace',
      sourceDigest: 'a'.repeat(64),
      exclusions: { files: 0, directories: 0 },
    },
    sandbox: {
      id: '0123456789abcdef0123456789abcdef',
      projectId: 'project-1',
      containerRoot: '/workspace',
      networkName: 'harness-project-1-net',
      image: 'alpine:3.20',
    },
    image: 'alpine:3.20',
    runner: 'claude-cli',
    deliveryMode: 'auto',
    baselineRoot: stage,
    status: 'pending',
    activeFeatureId: 'F001',
    checkpoints: [],
    deliveries: [],
    createdAt: '2026-12-12T00:00:00.000Z',
    updatedAt: '2026-12-12T00:00:00.000Z',
    ...overrides,
  }
}

export function ownedContainer(overrides: Partial<ManagedDockerResource> = {}): ManagedDockerResource {
  return {
    kind: 'container',
    id: '0123456789abcdef0123456789abcdef',
    name: 'harness-project-1-run-1',
    state: 'running',
    owner: 'harness-kit',
    projectId: 'project-1',
    runId: 'run-1',
    verified: true,
    verifiedBy: 'labels',
    ...overrides,
  }
}
