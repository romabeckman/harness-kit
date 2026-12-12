import { join, resolve } from 'node:path'
import { realpath } from 'node:fs/promises'
import { SandboxRunRecoveryStore } from '../../sandbox/delivery/SandboxRunRecoveryStore'
import { SandboxRunOwnershipLock } from '../../sandbox/delivery/SandboxRunOwnershipLock'
import { DockerSandboxProvider, LocalDockerCommandRunner } from '../../sandbox/DockerSandboxProvider'
import { WorkspaceSnapshotService } from '../../sandbox/WorkspaceSnapshotService'
import { FileStateManager } from '../../file-state/FileStateManager'
import { SandboxRecoveryInventory } from '../../sandbox/management/SandboxRecoveryInventory'
import { DockerResourceInventory } from '../../sandbox/management/DockerResourceInventory'
import { SandboxResourceInventory } from '../../sandbox/management/SandboxResourceInventory'
import { SandboxManagementService } from '../../sandbox/management/SandboxManagementService'
import { SandboxDiagnosticsService, EnvironmentAuthHealthDiagnostics } from '../../sandbox/management/SandboxDiagnosticsService'
import { SandboxRebuildService } from '../../sandbox/management/SandboxRebuildService'
import { SandboxCleanService } from '../../sandbox/management/SandboxCleanService'
import { SandboxNetworkEventStore } from '../../sandbox/management/SandboxNetworkEventStore'
import type { IManagementConfirmation, SandboxManagementOutput } from '../../sandbox/management/ports'
import type { ManagementPlan } from '../../sandbox/management/types'
import type { SandboxRebuildResult } from '../../sandbox/management/SandboxRebuildService'
import type { SandboxCleanResult } from '../../sandbox/management/SandboxCleanService'

export interface SandboxManagementCliDependencies {
  readonly management: Pick<SandboxManagementService, 'list' | 'status'>
  readonly diagnostics: Pick<SandboxDiagnosticsService, 'diagnose' | 'logs'>
  readonly rebuild: Pick<SandboxRebuildService, 'rebuild'>
  readonly clean: Pick<SandboxCleanService, 'preview' | 'execute'>
  readonly confirmation?: IManagementConfirmation
  readonly output?: SandboxManagementOutput
  readonly signal?: AbortSignal
  readonly interactive?: boolean
  readonly selectMenu?: () => Promise<SandboxCommand>
  readonly inputRunId?: () => Promise<string>
}

export type SandboxCommand = 'list' | 'status' | 'diagnose' | 'logs' | 'rebuild' | 'clean'

interface ParsedSandboxArgs {
  readonly command?: SandboxCommand
  readonly runId?: string
  readonly confirmationToken?: string
  readonly projectPath?: string
  readonly help: boolean
}

export const SANDBOX_COMMAND_HELP = `
USAGE
  hrns sandbox [list|status|diagnose|logs|rebuild|clean] [--project <path>] [--run <id>] [--confirm <token>]

COMMANDS
  list       Show recovery manifests and owned Docker resources in the current project
  status     Inspect one run without changing resources
  diagnose   Check Docker, runner authentication and recorded network blocks
  logs       Show a bounded, redacted tail of a managed container log
  rebuild    Reconnect or recreate a container against its retained stage
  clean      Preview exact managed resources; delete only after confirming the token

SAFETY
  Unknown resources are read-only. Pending stages remain until explicitly confirmed and ownership is verified.
  A confirmation token is bound to the exact project, run and resource list shown by the preview.
`

export async function cmdSandbox(
  cwd: string,
  args: string[],
  dependencies?: SandboxManagementCliDependencies,
): Promise<number> {
  let parsed = parseSandboxArgs(args)
  const root = await realpath(resolve(cwd, parsed.projectPath ?? '.'))
  const deps = dependencies ?? createDefaultDependencies(root)
  if (parsed.help) {
    write(deps, SANDBOX_COMMAND_HELP)
    return 0
  }
  if (!parsed.command) {
    if (!deps.interactive) {
      write(deps, SANDBOX_COMMAND_HELP)
      return 0
    }
    const command = deps.selectMenu ? await deps.selectMenu() : await selectSandboxCommand(deps.signal)
    parsed = { ...parsed, command }
  }
  const command = parsed.command!
  const runId = ['status', 'diagnose', 'logs', 'rebuild'].includes(command)
    ? parsed.runId ?? (deps.interactive ? await promptForRunId(deps) : undefined)
    : parsed.runId
  if (['status', 'diagnose', 'logs', 'rebuild'].includes(command) && !runId) {
    throw new Error(`hrns sandbox ${command} requires --run <id>.`)
  }
  switch (command) {
    case 'list': {
      const summaries = await deps.management.list(root, deps.signal)
      write(deps, JSON.stringify(summaries, null, 2))
      return 0
    }
    case 'status': {
      const summary = await deps.management.status(root, runId!, deps.signal)
      write(deps, JSON.stringify(summary, null, 2))
      return 0
    }
    case 'diagnose': {
      const summary = await deps.management.status(root, runId!, deps.signal)
      const diagnostics = await deps.diagnostics.diagnose(root, summary, summary.runner, deps.signal)
      write(deps, JSON.stringify(diagnostics, null, 2))
      return 0
    }
    case 'logs': {
      const summary = await deps.management.status(root, runId!, deps.signal)
      const logs = await deps.diagnostics.logs(summary, deps.signal)
      write(deps, logs.lines.join('\n'))
      if (logs.omitted > 0) write(deps, `[${logs.omitted} log line(s) omitted or redacted]`)
      return 0
    }
    case 'rebuild': {
      let result = await deps.rebuild.rebuild(root, runId!, parsed.confirmationToken, deps.signal)
      if (result.status === 'confirmation-required' && deps.interactive && deps.confirmation) {
        const token = await deps.confirmation.confirm(result.plan, deps.signal)
        if (token) result = await deps.rebuild.rebuild(root, runId!, token, deps.signal)
      }
      renderRebuildResult(deps, result)
      return 0
    }
    case 'clean': {
      const plan = await deps.clean.preview(root, runId, deps.signal)
      write(deps, JSON.stringify(plan, null, 2))
      if (!parsed.confirmationToken && deps.interactive && deps.confirmation && plan.requiresConfirmation) {
        const token = await deps.confirmation.confirm(plan, deps.signal)
        if (token) {
          const result = await deps.clean.execute(root, plan, token, deps.signal)
          renderCleanResult(deps, result)
        }
        return 0
      }
      if (parsed.confirmationToken) {
        const result = await deps.clean.execute(root, plan, parsed.confirmationToken, deps.signal)
        renderCleanResult(deps, result)
      } else if (plan.requiresConfirmation) {
        write(deps, `Preview only. Re-run with --confirm ${plan.confirmationToken} to remove these exact resources.`)
      } else {
        write(deps, 'No verified disposable resources were found.')
      }
      return 0
    }
  }
  throw new Error('Unsupported sandbox management command.')
}

export async function dispatchSandboxCommand(
  cwd: string,
  args: string[],
  dependencies?: SandboxManagementCliDependencies,
): Promise<number> {
  return cmdSandbox(cwd, args, dependencies)
}

function createDefaultDependencies(projectRoot: string): SandboxManagementCliDependencies {
  const root = resolve(projectRoot)
  const state = new FileStateManager({ productDir: join(root, 'docs', 'product'), workingDir: root })
  const recovery = new SandboxRunRecoveryStore(state)
  const recoveryInventory = new SandboxRecoveryInventory(state)
  const commands = new LocalDockerCommandRunner()
  const docker = new DockerResourceInventory(commands)
  const provider = new DockerSandboxProvider(commands)
  const stages = new WorkspaceSnapshotService()
  const inventory = new SandboxResourceInventory(recoveryInventory, docker)
  const management = new SandboxManagementService(inventory, recoveryInventory, stages)
  const diagnostics = new SandboxDiagnosticsService(provider, new EnvironmentAuthHealthDiagnostics(), new SandboxNetworkEventStore(root), docker)
  const rebuild = new SandboxRebuildService(recoveryInventory, stages, provider)
  const clean = new SandboxCleanService(management, recoveryInventory, inventory, docker, stages)
  return {
    management, diagnostics, rebuild, clean,
    interactive: process.stdin.isTTY && process.stdout.isTTY && process.env.NODE_ENV !== 'test',
    confirmation: {
      confirm: async (plan, signal) => {
        const { input } = await import('@inquirer/prompts')
        const answer = await input({ message: `Type the exact confirmation token ${plan.confirmationToken}:`, validate: value => value.trim() === plan.confirmationToken || 'The token does not match this preview.' }, { signal })
        return answer.trim()
      },
    },
  }
}

function parseSandboxArgs(args: readonly string[]): ParsedSandboxArgs {
  let index = 0
  const command = args[0] && isSandboxCommand(args[0]) ? args[0] : undefined
  if (command) index = 1
  let runId: string | undefined
  let confirmationToken: string | undefined
  let projectPath: string | undefined
  let help = false
  for (; index < args.length; index++) {
    const current = args[index]
    if (current === '--help' || current === '-h') { help = true; continue }
    if (current === '--run') {
      runId = args[++index]
      if (!runId || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(runId)) throw new Error('Provide a valid --run identifier.')
      continue
    }
    if (current === '--project') {
      projectPath = args[++index]
      if (!projectPath || projectPath.includes('\0')) throw new Error('Provide a valid --project path.')
      continue
    }
    if (current === '--confirm') {
      confirmationToken = args[++index]
      if (!confirmationToken || !/^[a-f0-9]{64}$/.test(confirmationToken)) throw new Error('Provide the exact confirmation token shown in the current preview.')
      continue
    }
    throw new Error(`Unknown hrns sandbox option: ${current}`)
  }
  return { command, runId, confirmationToken, projectPath, help }
}

function isSandboxCommand(value: string): value is SandboxCommand {
  return ['list', 'status', 'diagnose', 'logs', 'rebuild', 'clean'].includes(value)
}

async function selectSandboxCommand(signal?: AbortSignal): Promise<SandboxCommand> {
  const { select } = await import('@inquirer/prompts')
  const commands: SandboxCommand[] = ['list', 'status', 'diagnose', 'logs', 'rebuild', 'clean']
  return select<SandboxCommand>({
    message: 'Manage sandbox resources:',
    choices: commands.map(value => ({ name: value, value })),
  }, { signal })
}

async function promptForRunId(deps: SandboxManagementCliDependencies): Promise<string> {
  if (deps.inputRunId) return deps.inputRunId()
  const { input } = await import('@inquirer/prompts')
  return input({ message: 'Sandbox run ID:', validate: (value: string) => /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value.trim()) || 'Enter a valid run ID.' }, { signal: deps.signal })
}

function renderRebuildResult(deps: SandboxManagementCliDependencies, result: SandboxRebuildResult): void {
  if (result.status === 'confirmation-required') {
    write(deps, JSON.stringify(result.plan, null, 2))
    write(deps, `Rebuild may discard ephemeral container state. Re-run with --confirm ${result.plan.confirmationToken}.`)
  } else write(deps, `Sandbox run ${result.manifest.runId}: ${result.status}. Stage and manifest are preserved.`)
}

function renderCleanResult(deps: SandboxManagementCliDependencies, result: SandboxCleanResult): void {
  write(deps, JSON.stringify(result, null, 2))
}

function write(deps: SandboxManagementCliDependencies, message: string): void {
  (deps.output ?? consoleOutput).write(message)
}

const consoleOutput: SandboxManagementOutput = {
  write: message => console.log(message),
  error: message => console.error(message),
}

