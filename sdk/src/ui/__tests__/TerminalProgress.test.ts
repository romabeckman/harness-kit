import { afterEach, describe, expect, it, vi } from 'vitest'
import { TerminalProgress } from '../TerminalProgress'

describe('TerminalProgress concurrent spinners', () => {
  afterEach(() => {
    TerminalProgress.stopSpinner()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('keeps showing the remaining agent when either concurrent agent finishes', () => {
    vi.useFakeTimers()
    const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
    const first = TerminalProgress.startSpinner('REVIEW', 'first agent')
    const second = TerminalProgress.startSpinner('REVIEW', 'second agent')
    TerminalProgress.stopSpinner(second)
    vi.advanceTimersByTime(80)
    expect(write.mock.calls.some(([text]) => String(text).includes('first agent'))).toBe(true)
    write.mockClear()
    TerminalProgress.stopSpinner(first)
    vi.advanceTimersByTime(160)
    expect(write.mock.calls.some(([text]) => String(text).includes('agent'))).toBe(false)
  })

  it('keeps the second agent visible when the first finishes first', () => {
    vi.useFakeTimers()
    const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
    const first = TerminalProgress.startSpinner('REVIEW', 'first agent')
    const second = TerminalProgress.startSpinner('REVIEW', 'second agent')
    TerminalProgress.stopSpinner(first)
    vi.advanceTimersByTime(80)
    expect(write.mock.calls.some(([text]) => String(text).includes('second agent'))).toBe(true)
    TerminalProgress.stopSpinner(second)
  })
})
