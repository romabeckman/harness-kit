import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { writeFileAtomically } from '../AtomicFileWriter'

const { rename, remove } = vi.hoisted(() => ({ rename: vi.fn(), remove: vi.fn() }))
vi.mock('node:fs', async importOriginal => {
  const actual = await importOriginal<typeof import('node:fs')>()
  rename.mockImplementation(actual.renameSync)
  remove.mockImplementation(actual.rmSync)
  return { ...actual, renameSync: rename, rmSync: remove }
})

describe('writeFileAtomically', () => {
  let directory: string | undefined

  afterEach(async () => {
    rename.mockClear()
    remove.mockClear()
    const actual = await vi.importActual<typeof import('node:fs')>('node:fs')
    if (directory) actual.rmSync(directory, { recursive: true, force: true })
    directory = undefined
  })

  function existingFile(): string {
    directory = mkdtempSync(join(tmpdir(), 'atomic-file-writer-'))
    const filePath = join(directory, 'state.json')
    writeFileSync(filePath, 'previous bytes')
    return filePath
  }

  it('replaces the destination using a unique temporary file', () => {
    const filePath = existingFile()
    writeFileAtomically(filePath, '{"state":"new"}\n')

    expect(readFileSync(filePath, 'utf8')).toBe('{"state":"new"}\n')
    expect(basename(rename.mock.calls[0][0] as string)).toMatch(/^state\.json\.[0-9a-f-]+\.tmp$/)
    expect(readdirSync(directory!)).toEqual(['state.json'])
  })

  it('keeps existing bytes, cleans up the temporary file, and propagates ordinary rename errors', () => {
    const filePath = existingFile()
    rename.mockImplementationOnce(() => {
      throw Object.assign(new Error('replacement denied'), { code: 'EIO' })
    })

    expect(() => writeFileAtomically(filePath, 'new bytes')).toThrow('replacement denied')
    expect(readFileSync(filePath, 'utf8')).toBe('previous bytes')
    expect(readdirSync(directory!)).toEqual(['state.json'])
  })

  it('uses the optional Windows copy fallback for EPERM and still cleans the temporary file', () => {
    const filePath = existingFile()
    rename.mockImplementationOnce(() => {
      throw Object.assign(new Error('locked destination'), { code: 'EPERM' })
    })

    writeFileAtomically(filePath, 'replacement bytes', { allowWindowsCopyFallback: true })

    expect(readFileSync(filePath, 'utf8')).toBe('replacement bytes')
    expect(readdirSync(directory!)).toEqual(['state.json'])
  })

  it('preserves the rename error when temporary file cleanup also fails', () => {
    const filePath = existingFile()
    const originalError = Object.assign(new Error('rename failed'), { code: 'EIO' })
    rename.mockImplementationOnce(() => { throw originalError })
    remove.mockImplementationOnce(() => { throw new Error('cleanup failed') })

    expect(() => writeFileAtomically(filePath, 'new bytes')).toThrow(originalError)
    expect(readFileSync(filePath, 'utf8')).toBe('previous bytes')
  })

  it('reports a successful Windows copy even when temporary file cleanup fails', () => {
    const filePath = existingFile()
    rename.mockImplementationOnce(() => {
      throw Object.assign(new Error('locked destination'), { code: 'EBUSY' })
    })
    remove.mockImplementationOnce(() => { throw new Error('cleanup failed') })

    expect(() => writeFileAtomically(filePath, 'new bytes', { allowWindowsCopyFallback: true })).not.toThrow()
    expect(readFileSync(filePath, 'utf8')).toBe('new bytes')
  })
})
