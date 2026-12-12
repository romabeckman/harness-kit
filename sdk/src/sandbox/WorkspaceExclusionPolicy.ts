import path from 'node:path'
import { findSensitiveGitPaths } from '../orchestrator/utils/GitSensitiveFiles'

const additionalSensitivePatterns = [
  /(^|\/)\.ssh(\/|$)/i,
  /(^|\/)\.gnupg(\/|$)/i,
  /(^|\/)\.netrc$/i,
  /(^|\/)\.npmrc$/i,
  /(^|\/)\.pypirc$/i,
  /(^|\/)\.pgpass$/i,
  /(^|\/)\.docker\/config\.json$/i,
  /(^|\/)\.kube\/config$/i,
  /(^|\/)\.config\/gcloud\/application_default_credentials\.json$/i,
  /(^|\/)\.config\/gh\/hosts\.ya?ml$/i,
]

export class WorkspaceExclusionPolicy {
  shouldExclude(relativePath: string): boolean {
    const normalizedPath = relativePath
      .replace(/\\/g, '/')
      .replace(/^\.\//, '')
      .replace(/\/$/, '')
      .toLowerCase()

    if (!normalizedPath) return false

    const segments = normalizedPath.split('/')
    if (segments.includes('.git')) return true
    if (normalizedPath === 'docs/product' || normalizedPath.startsWith('docs/product/')) return true
    if (findSensitiveGitPaths([normalizedPath]).length > 0) return true

    return additionalSensitivePatterns.some(pattern => pattern.test(normalizedPath))
  }

  isWithinRoot(root: string, candidate: string): boolean {
    const absoluteRoot = path.resolve(root)
    const absoluteCandidate = path.resolve(candidate)
    const relativePath = path.relative(absoluteRoot, absoluteCandidate)

    return relativePath === ''
      || (relativePath !== '..'
        && !relativePath.startsWith(`..${path.sep}`)
        && !path.isAbsolute(relativePath))
  }
}
