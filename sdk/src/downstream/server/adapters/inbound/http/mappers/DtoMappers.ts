import { resolve, isAbsolute, basename } from 'node:path'
import { existsSync, readFileSync, statSync } from 'node:fs'
import type { OrchestratorConfig } from '../../../../../orchestrator/types'
import { resolveMode } from '../../../../../orchestrator/resolveMode'
import { HttpServerError } from '../../../../domain/types'
import type { RunRequestDtoExtended } from '../dto/RunRequestDto'
import { Runner } from '../../../../../../infrastructure/agent-runner/types'
import { RunMode } from '../../../../../orchestrator/types'

const VALID_RUNNERS = Object.values(Runner) as string[]

function isValidRunner(agent?: string): boolean {
  if (!agent || agent.trim() === '') return false
  return VALID_RUNNERS.includes(agent.trim().toLowerCase())
}

function ensureEnvLoaded(): void {
  const envFile = resolve(process.cwd(), '.env')
  if (!existsSync(envFile)) return

  const MAX_ENV_FILE_SIZE = 64 * 1024 // 64KB max
  const stat = statSync(envFile, { throwIfNoEntry: false })
  if (!stat || stat.size > MAX_ENV_FILE_SIZE) return

  try {
    const content = readFileSync(envFile, 'utf-8')
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx > 0) {
        const k = trimmed.slice(0, eqIdx).trim()
        let v = trimmed.slice(eqIdx + 1).trim()
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
          v = v.slice(1, -1)
        }
        if (!process.env[k]) {
          process.env[k] = v
        }
      }
    }
  } catch { }
}

export class DtoMappers {
  static toOrchestratorConfig(
    dto: RunRequestDtoExtended,
    overrideWorkspacePath?: string
  ): OrchestratorConfig {
    if ('autoEvaluateDreaming' in dto) {
      throw new HttpServerError(400, 'AUTO_EVALUATE_DREAMING_NOT_ALLOWED', 'Automatic Dreaming evaluation cannot be set in HTTP requests.')
    }
    if ('enableDreaming' in dto) {
      throw new HttpServerError(400, 'DREAMING_NOT_ALLOWED', 'Dreaming cannot be enabled in HTTP requests.')
    }
    if ((dto as any).refine !== undefined || dto.enableRefinement !== undefined) {
      throw new HttpServerError(
        400,
        'REFINE_NOT_ALLOWED',
        'The refine parameter cannot be set in HTTP mode. Refinement is fixed to false.'
      )
    }

    if ((dto as any).gitUrl !== undefined) {
      throw new HttpServerError(
        400,
        'GIT_URL_NOT_ALLOWED',
        'The gitUrl parameter cannot be set in request body. Project gitUrl must be configured in environment.'
      )
    }

    if ((dto as any).branch !== undefined) {
      throw new HttpServerError(
        400,
        'BRANCH_NOT_ALLOWED',
        'The branch parameter cannot be set in HTTP request body. Branch name is auto-generated from jobId.'
      )
    }

    if ((dto as any).skipDeploy !== undefined) {
      throw new HttpServerError(400, 'SKIP_DEPLOY_NOT_ALLOWED', 'The skipDeploy parameter cannot be set in HTTP request body.')
    }

    if (dto.mode === 'deep_thinking') {
      throw new HttpServerError(
        400,
        'INTERACTIVE_MODE_NOT_ALLOWED',
        'Interactive mode deep_thinking is not allowed in background HTTP execution.'
      )
    }

    if (dto.mode !== undefined && dto.mode !== RunMode.FAST) {
      throw new HttpServerError(400, 'INVALID_MODE', 'HTTP execution mode is fixed to fast.')
    }
    if (dto.skipValidation !== undefined || dto.skipMemory !== undefined) {
      throw new HttpServerError(400, 'MODE_OVERRIDE_NOT_ALLOWED', 'Fast mode validation and memory phases cannot be overridden in HTTP requests.')
    }
    if (dto.score !== undefined && (typeof dto.score !== 'number' || !Number.isFinite(dto.score) || dto.score < 0.1 || dto.score > 1)) {
      throw new HttpServerError(400, 'INVALID_SCORE', 'Score must be a number between 0.1 and 1.')
    }
    if (dto.reworks !== undefined && (typeof dto.reworks !== 'number' || !Number.isInteger(dto.reworks) || dto.reworks < 1 || dto.reworks > 10)) {
      throw new HttpServerError(400, 'INVALID_REWORKS', 'Reworks must be an integer between 1 and 10.')
    }
    if (dto.steeringMessage !== undefined && typeof dto.steeringMessage !== 'string') {
      throw new HttpServerError(400, 'INVALID_STEERING_MESSAGE', 'Steering message must be a string.')
    }

    const idempotencyKey = dto.idempotencyKey
    if (!idempotencyKey || typeof idempotencyKey !== 'string' || idempotencyKey.trim() === '') {
      throw new HttpServerError(
        400,
        'MISSING_IDEMPOTENCY_KEY',
        "Parameter 'idempotencyKey' is required and must be a non-empty string."
      )
    }

    const scope = dto.scope
    if (!scope || typeof scope !== 'string' || scope.trim() === '') {
      throw new HttpServerError(
        400,
        'MISSING_SCOPE_PARAMETER',
        "Parameter 'scope' is required and must be a non-empty string."
      )
    }

    const MAX_SCOPE_LENGTH = 10_000
    if (scope.length > MAX_SCOPE_LENGTH) {
      throw new HttpServerError(400, 'SCOPE_TOO_LONG', `Scope text exceeds maximum allowed length of ${MAX_SCOPE_LENGTH} characters.`)
    }

    const selectedAgent = dto.agent
    if (!selectedAgent || typeof selectedAgent !== 'string' || selectedAgent.trim() === '') {
      throw new HttpServerError(
        400,
        'MISSING_AGENT_PARAMETER',
        `Parameter 'agent' is required. Valid agents: ${VALID_RUNNERS.join(', ')}`
      )
    }

    if (!isValidRunner(selectedAgent)) {
      throw new HttpServerError(
        400,
        'INVALID_AGENT',
        `Agent '${selectedAgent}' is invalid. Valid agents: ${VALID_RUNNERS.join(', ')}`
      )
    }

    const resolvedWorkspaces = overrideWorkspacePath
      ? [resolve(overrideWorkspacePath)]
      : this.resolveWorkspacePaths(dto)

    if (Array.isArray(dto.project) && dto.project.length > 1) {
      throw new HttpServerError(400, 'MULTIPLE_PROJECTS_NOT_SUPPORTED', 'HTTP jobs currently support one project per isolated worktree.')
    }

    const modeConfig = resolveMode(RunMode.FAST)

    return {
      scope: scope.trim(),
      score: dto.score,
      initialRules: dto.steeringMessage?.trim() || undefined,
      projectPaths: resolvedWorkspaces,
      complexity: modeConfig.complexity,
      reworks: dto.reworks ?? 2,
      skipValidation: modeConfig.skipValidation,
      skipMemory: modeConfig.skipMemory,
      // The server owns branch-specific deployment after checking completion.
      skipDeploy: true,
      enableRefinement: false,
      enableDreaming: false,
    }
  }

  static resolveWorkspacePaths(dto: RunRequestDtoExtended, allowedWorkspaces?: string[]): string[] {
    const rawProjects = dto.project
    const projectList: string[] = typeof rawProjects === 'string'
      ? [rawProjects]
      : (Array.isArray(rawProjects) ? rawProjects : [])

    const cleanProjects = projectList.filter((p) => typeof p === 'string' && p.trim() !== '')

    if (cleanProjects.length === 0) {
      throw new HttpServerError(
        400,
        'MISSING_PROJECT_PARAMETER',
        "Parameter 'project' is required and must contain at least 1 project."
      )
    }

    const paths: string[] = []
    for (const proj of cleanProjects) {
      if (proj.includes('..')) {
        throw new HttpServerError(
          400,
          'PATH_TRAVERSAL_DETECTED',
          `Path traversal detected in project parameter: '${proj}'`
        )
      }

      const fromEnv = this.resolveProjectFromEnv(proj, allowedWorkspaces)
      if (fromEnv?.path) {
        paths.push(resolve(fromEnv.path))
      } else {
        throw new HttpServerError(
          400,
          'PROJECT_NOT_FOUND',
          `Project identifier '${proj}' is not registered in server environment variables.`
        )
      }
    }

    return paths
  }

  static resolveWorkspacePath(dto: RunRequestDtoExtended, allowedWorkspaces?: string[]): string {
    const paths = this.resolveWorkspacePaths(dto, allowedWorkspaces)
    return paths[0]
  }

  static resolveProjectFromEnv(
    projectName?: string,
    allowedWorkspaces?: string[]
  ): { path: string; gitUrl?: string; baseBranch?: string } | null {
    ensureEnvLoaded()

    if (!projectName || typeof projectName !== 'string' || projectName.trim() === '') return null
    const name = projectName.trim()
    const lowerName = name.toLowerCase()

    const normalize = (p: string) => (isAbsolute(p) ? p : resolve(p))

    // 1. PROJECT_MAPPINGS env var
    if (process.env.PROJECT_MAPPINGS) {
      try {
        const cleanStr = process.env.PROJECT_MAPPINGS.trim()
        const mappings = JSON.parse(cleanStr)
        if (mappings && typeof mappings === 'object') {
          if (mappings[name]) {
            const entry = mappings[name]
            if (typeof entry === 'string') return { path: normalize(entry) }
            if (typeof entry === 'object' && typeof entry.path === 'string') {
              return { path: normalize(entry.path), gitUrl: entry.gitUrl, baseBranch: entry.baseBranch }
            }
          }
          for (const key of Object.keys(mappings)) {
            if (key.toLowerCase() === lowerName) {
              const entry = mappings[key]
              if (typeof entry === 'string') return { path: normalize(entry) }
              if (typeof entry === 'object' && typeof entry.path === 'string') {
                return { path: normalize(entry.path), gitUrl: entry.gitUrl, baseBranch: entry.baseBranch }
              }
            }
          }
        }
      } catch {
        console.warn('[DtoMappers] Invalid JSON format in PROJECT_MAPPINGS environment variable')
      }
    }

    // 2. PROJECT_<NAME>_PATH env var
    const envPrefix = `PROJECT_${name.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`
    const pathEnv = process.env[`${envPrefix}_PATH`]
    const gitUrlEnv = process.env[`${envPrefix}_GIT_URL`]
    const baseBranchEnv = process.env[`${envPrefix}_BASE_BRANCH`]

    if (pathEnv) {
      return { path: normalize(pathEnv), gitUrl: gitUrlEnv, baseBranch: baseBranchEnv }
    }

    return null
  }
}
