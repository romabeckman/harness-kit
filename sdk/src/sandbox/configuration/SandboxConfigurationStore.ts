import type { IFileStateManager } from '../../file-state/FileStateManager'
import { validateSandboxConfiguration } from './validateSandboxConfiguration'
import type { SandboxProjectConfiguration } from './types'

export interface ISandboxConfigurationStore {
  load(projectId: string, fingerprint?: string): Promise<SandboxProjectConfiguration | null>
  saveAtomic(config: SandboxProjectConfiguration): Promise<void>
  invalidate(projectId: string): Promise<void>
}

export class SandboxConfigurationStore implements ISandboxConfigurationStore {
  constructor(private readonly state: IFileStateManager, private readonly projectId?: string) { }

  async load(projectId: string, fingerprint?: string): Promise<SandboxProjectConfiguration | null> {
    if (this.projectId !== undefined && projectId !== this.projectId) return null
    try {
      const content = this.state.loadSandboxConfiguration()
      if (content === null) return null
      const candidate: unknown = JSON.parse(content)
      const result = validateSandboxConfiguration(candidate)
      if (!result.ok || result.value.projectId !== projectId
        || (fingerprint !== undefined && result.value.fingerprint !== fingerprint)) return null
      return result.value
    } catch {
      return null
    }
  }

  async saveAtomic(config: SandboxProjectConfiguration): Promise<void> {
    if (this.projectId !== undefined && config.projectId !== this.projectId) throw new Error('Sandbox configuration belongs to another project.')
    const result = validateSandboxConfiguration(config)
    if (!result.ok) throw new Error('Sandbox configuration is invalid and cannot be cached.')
    this.state.saveSandboxConfigurationAtomic(JSON.stringify(result.value, null, 2))
  }

  async invalidate(projectId: string): Promise<void> {
    if (this.projectId === undefined || projectId === this.projectId) this.state.clearSandboxConfiguration()
  }
}
