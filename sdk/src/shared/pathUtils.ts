import * as path from 'node:path'

export interface PathOperations {
  relative(from: string, to: string): string
  readonly sep: string
  isAbsolute(value: string): boolean
}

export function toForwardSlashes(value: string): string {
  return value.replace(/\\/g, '/')
}

/**
 * Checks lexical containment. Callers that need physical containment must
 * resolve and canonicalize both paths before calling this function.
 */
export function isPathContained(root: string, candidate: string, pathApi: PathOperations = path): boolean {
  const relative = pathApi.relative(root, candidate)
  return relative === '' || (
    !relative.startsWith(`..${pathApi.sep}`) &&
    relative !== '..' &&
    !pathApi.isAbsolute(relative)
  )
}
