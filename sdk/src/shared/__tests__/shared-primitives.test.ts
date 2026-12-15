import { describe, expect, it } from 'vitest'
import { isRecord, isStringRecord } from '../recordGuards'
import { isPathContained, toForwardSlashes } from '../pathUtils'
import { stripUtf8Bom } from '../text'

describe('shared primitives', () => {
  it('recognizes plain records and string records', () => {
    expect(isRecord({})).toBe(true)
    expect(isRecord(null)).toBe(false)
    expect(isRecord([])).toBe(false)
    expect(isStringRecord({ name: 'sdk' })).toBe(true)
    expect(isStringRecord({ name: 1 })).toBe(false)
  })

  it('strips only a leading UTF-8 BOM', () => {
    expect(stripUtf8Bom('\uFEFF{"ok":true}')).toBe('{"ok":true}')
    expect(stripUtf8Bom('a\uFEFFb')).toBe('a\uFEFFb')
    expect(stripUtf8Bom('plain text')).toBe('plain text')
  })

  it('normalizes Windows separators without changing POSIX paths', () => {
    expect(toForwardSlashes('docs\\product\\state.json')).toBe('docs/product/state.json')
    expect(toForwardSlashes('docs/product/state.json')).toBe('docs/product/state.json')
  })

  it('checks lexical containment without accepting sibling prefixes', () => {
    const root = 'workspace/project'
    expect(isPathContained(root, root)).toBe(true)
    expect(isPathContained(root, 'workspace/project/.worktrees/feature')).toBe(true)
    expect(isPathContained(root, 'workspace/project-old/.worktrees/feature')).toBe(false)
    expect(isPathContained(root, 'workspace')).toBe(false)
  })
})
