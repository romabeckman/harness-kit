import type { FeatureDelta } from './types'

export function renderFeatureDelta(delta: FeatureDelta): string {
  return delta.operations.map(operation => {
    const label = operation.kind.toUpperCase()
    if (operation.binary) return `${label} ${operation.path} (binary)`
    const before = operation.before?.toString('utf8') ?? ''
    const after = operation.after?.toString('utf8') ?? ''
    return `${label} ${operation.path}\n${before ? `--- before ---\n${before}` : ''}${after ? `\n+++ after +++\n${after}` : ''}`
  }).join('\n\n')
}
