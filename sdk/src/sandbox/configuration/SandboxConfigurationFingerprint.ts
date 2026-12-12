import { createHash } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import path from 'node:path'
import type { SandboxSource, SupportedCli } from '../types'
import type { SandboxRuntimePlan } from './types'

export function createSandboxConfigurationFingerprint(
  snapshot: Pick<SandboxRuntimePlan, 'runtimes' | 'tools' | 'skills'> & { readonly manifestFingerprint: string },
  runner: SupportedCli,
  baseImage: string,
  baseImageIdentity: string,
): string {
  const normalized = {
    schemaVersion: 3,
    manifestFingerprint: snapshot.manifestFingerprint,
    runner,
    baseImage: baseImage.trim().toLowerCase(),
    baseImageIdentity,
    runtimes: [...snapshot.runtimes].map(runtime => ({ ...runtime })).sort((a, b) => a.name.localeCompare(b.name)),
    tools: [...snapshot.tools].map(name => name.toLowerCase()).sort(),
    skills: [...snapshot.skills].map(name => name.toLowerCase()).sort(),
  }
  return sha256(JSON.stringify(normalized))
}

export function createManifestFingerprint(inputs: readonly { readonly path: string; readonly sha256: string }[]): string {
  return sha256(JSON.stringify([...inputs].sort((a, b) => a.path.localeCompare(b.path))))
}

export async function createSandboxProjectId(source: SandboxSource): Promise<string> {
  let root: string
  try { root = await realpath(path.resolve(source.root)) } catch { root = path.resolve(source.root) }
  return createHash('sha256').update(root.toLowerCase()).digest('hex').slice(0, 32)
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}
