import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CodexCLIRunner } from '../codex-cli/CodexCLIRunner'
import { ClaudeSDKRunner } from '../claude-sdk/ClaudeSDKRunner'
import { CopilotSDKRunner } from '../copilot-sdk/CopilotSDKRunner'
import { CursorSDKRunner } from '../cursor-sdk/CursorSDKRunner'

const mocks = vi.hoisted(() => ({ spawn: vi.fn(), create: vi.fn(), start: vi.fn() }))
vi.mock('cross-spawn', () => ({ default: mocks.spawn }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create: mocks.create } } }))
vi.mock('@github/copilot-sdk', () => ({ CopilotClient: class { start = mocks.start }, approveAll: vi.fn() }))
vi.mock('@cursor/sdk', () => ({ Agent: { create: mocks.create } }))

describe('model requirement', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.ANTHROPIC_API_KEY = 'test'
    process.env.CURSOR_API_KEY = 'test'
  })

  it.each([
    ['codex-cli', () => new CodexCLIRunner()],
    ['claude-sdk', () => new ClaudeSDKRunner()],
    ['copilot-sdk', () => new CopilotSDKRunner()],
    ['cursor-sdk', () => new CursorSDKRunner()],
  ] as const)('%s rejects missing and blank models before launching', async (_name, create) => {
    for (const model of [undefined, '', '   ']) {
      await expect(create().run({ agent: '', mode: 'autonomous', model })).rejects.toMatchObject({
        code: 'MISSING_MODEL',
      })
    }
    expect(mocks.spawn).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.start).not.toHaveBeenCalled()
  })
})
