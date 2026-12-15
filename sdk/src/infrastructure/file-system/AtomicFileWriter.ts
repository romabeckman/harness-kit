import { randomUUID } from 'node:crypto'
import { copyFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'

export interface AtomicFileWriteOptions {
  allowWindowsCopyFallback?: boolean
}

export function writeFileAtomically(
  filePath: string,
  content: string,
  options: AtomicFileWriteOptions = {}
): void {
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`

  try {
    writeFileSync(temporaryPath, content, 'utf8')
    try {
      renameSync(temporaryPath, filePath)
    } catch (error) {
      if (options.allowWindowsCopyFallback && isWindowsReplacementError(error)) {
        copyFileSync(temporaryPath, filePath)
      } else {
        throw error
      }
    }
  } finally {
    try {
      rmSync(temporaryPath, { force: true })
    } catch {
      // Cleanup must not change the result of replacing the destination.
    }
  }
}

function isWindowsReplacementError(error: unknown): boolean {
  return error !== null && typeof error === 'object' &&
    'code' in error && (error.code === 'EPERM' || error.code === 'EBUSY')
}
