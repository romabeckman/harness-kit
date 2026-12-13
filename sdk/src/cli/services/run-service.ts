import { existsSync } from "node:fs";
import { join } from "node:path";
import { HarnessOrchestrator } from "../../orchestrator/HarnessOrchestrator";
import { ChainBuilder } from "../../orchestrator/ChainBuilder";
import { CliCommand, Complexity, Phase, RunMode } from "../../orchestrator/types";
import { AgentRunnerFactory } from "../../agent-runner/AgentRunnerFactory";
import { HarnessSettings } from "../../settings/HarnessSettings";
import { StartupBanner } from "../../ui/StartupBanner";
import { AnsiHelpers } from "../../ui/AnsiHelpers";
import {
  DEFAULT_LINE_LENGTH,
  DEFAULT_SCORE,
  DEFAULT_REWORKS,
} from "../utils/constants";
import { ResetOptions, resetOptions } from "./reset-service";
import { parseRunArgs } from "../utils/run-args-parser";
import { selectAgentRunner } from "../utils/agent-selection";
import { DebugContext } from "../DebugContext";
import { FileStateManager } from "../../file-state/FileStateManager";
import type { Feature } from "../../file-state/types";
import { buildDevelopmentScopeFromRun } from "./qa/QaDevelopmentRenewal";
import { resolve } from "node:path";
import { DockerSandboxProvider } from "../../sandbox/DockerSandboxProvider";
import { CliCompatibilityProbe } from "../../sandbox/CliCompatibilityProbe";
import { DockerPreflight, type ReadySandbox } from "../../sandbox/DockerPreflight";
import { SandboxRunCoordinator, type SandboxRunContext } from "../../sandbox/SandboxRunCoordinator";
import { WorkspaceSnapshotService } from "../../sandbox/WorkspaceSnapshotService";
import { PhaseNetworkPolicy } from "../../sandbox/PhaseNetworkPolicy";
import { resolveSandboxNetworkAllowlist } from "../../sandbox/SandboxNetworkPresets";
import { SANDBOX_AUTH_ENVIRONMENT_KEYS, SandboxAuthBroker } from "../../sandbox/SandboxAuthBroker";
import type { IPhaseNetworkPolicy, ISandboxAuthBroker, SandboxNetworkDestination, SandboxSource, SupportedCli } from "../../sandbox/types";
import { dockerPreflightError, SandboxExecutionError, SandboxExecutionErrorCode } from "../../sandbox/errors";
import { ProjectManifestDetector } from "../../sandbox/configuration/ProjectManifestDetector";
import { SandboxConfigurationResolver } from "../../sandbox/configuration/SandboxConfigurationResolver";
import { isSupportedRuntimeVersion } from "../../sandbox/configuration/validateSandboxConfiguration";
import { SandboxConfigurationStore } from "../../sandbox/configuration/SandboxConfigurationStore";
import { SandboxConfigurationAiFallback } from "../../sandbox/configuration/SandboxConfigurationAiFallback";
import { SandboxImagePlanFactory } from "../../sandbox/configuration/SandboxImagePlanFactory";
import { DockerSandboxImageProvisioner, type ISandboxImageProvisioner } from "../../sandbox/configuration/DockerSandboxImageProvisioner";
import type { RequiredConfigurationField, SandboxConfigurationResolution } from "../../sandbox/configuration/types";
import { SandboxFeatureDeliverySession } from "../../sandbox/delivery/SandboxFeatureDeliverySession";
import { resolveSandboxDeliveryMode } from "../../sandbox/delivery/types";
import { SandboxDeliveryPrompt } from "../ui/SandboxDeliveryPrompt";
import type { SandboxRunManifest } from "../../sandbox/delivery/types";
import { SandboxRunRecoveryStore } from "../../sandbox/delivery/SandboxRunRecoveryStore";
import { SandboxRunOwnershipLock } from "../../sandbox/delivery/SandboxRunOwnershipLock";
import { SandboxNetworkEventStore } from "../../sandbox/management/SandboxNetworkEventStore";

export interface RunOptions {
  agentType?: string;
  model?: string;
  effort?: string;
}

export interface SandboxRunRuntime {
  readonly provider: Pick<DockerSandboxProvider, "diagnose"> & Partial<Pick<DockerSandboxProvider, "stop">>;
  readonly preflight: Pick<DockerPreflight, "execute">;
  readonly coordinator: Pick<SandboxRunCoordinator, "create" | "dispose"> & Partial<Pick<SandboxRunCoordinator, "preserve" | "resume">>;
  readonly authBroker: ISandboxAuthBroker;
  readonly networkPolicy: IPhaseNetworkPolicy;
  readonly image: string;
  readonly imageProvisioner?: ISandboxImageProvisioner;
  readonly configurationResolver?: (projectRoot: string, model?: string) => SandboxConfigurationResolver;
}

export interface RunServiceDependencies {
  readonly sandboxRuntime?: SandboxRunRuntime;
  readonly signal?: AbortSignal;
}

const SANDBOX_RUNNER_CHOICES = [
  { name: "claude-cli", value: "claude-cli" },
  { name: "codex-cli", value: "codex-cli" },
  { name: "copilot-cli", value: "copilot-cli" },
  { name: "antigravity-cli", value: "antigravity-cli" },
]

function parseSandboxAllowlist(values: readonly string[]): Array<{ phase: string; destinations: SandboxNetworkDestination[] }> {
  const entries = new Map<string, SandboxNetworkDestination[]>()
  for (const value of values) {
    const separator = value.indexOf("=")
    if (separator <= 0 || separator === value.length - 1) {
      throw new Error("Invalid --sandbox-allow value. Use phase=https://host[:port].")
    }
    const phase = value.slice(0, separator)
    const rawDestination = value.slice(separator + 1)
    const url = new URL(rawDestination.includes("://") ? rawDestination : `https://${rawDestination}`)
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      throw new Error("Invalid --sandbox-allow destination. Provide only an HTTP(S) host and optional port.")
    }
    const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80
    const destinations = entries.get(phase) ?? []
    destinations.push({ host: url.hostname, port, protocol: "tcp" })
    entries.set(phase, destinations)
  }
  return [...entries.entries()].map(([phase, destinations]) => ({ phase, destinations }))
}

function createDefaultSandboxRuntime(parsed: ReturnType<typeof parseRunArgs>, projectRoot: string): SandboxRunRuntime {
  const provider = new DockerSandboxProvider()
  const compatibility = new CliCompatibilityProbe(provider)
  const preflight = new DockerPreflight(provider, compatibility)
  const implicitImage = "node:22-bookworm-slim"
  const configuredImage = parsed.sandboxImage ?? process.env.HARNESS_SANDBOX_IMAGE
  const image = configuredImage ?? implicitImage
  const imageProvisioner = new DockerSandboxImageProvisioner(undefined, undefined, process.env.HARNESS_SANDBOX_COMPONENT_SOURCE_IMAGE, configuredImage ? undefined : implicitImage)
  const explicitAllowlist = parseSandboxAllowlist(parsed.sandboxAllow ?? [])
  const onBlock = (event: import("../../sandbox/PhaseNetworkPolicy").SandboxNetworkBlockEvent) => {
    new SandboxNetworkEventStore(projectRoot).record(event)
    const destination = event.destination.port
      ? `${event.destination.host}:${event.destination.port}`
      : event.destination.host
    console.error(`Sandbox network blocked (${event.phase}): ${destination}`)
  }
  const onProxyFailure = (event: import("../../sandbox/PhaseNetworkPolicy").SandboxProxyFailureEvent) => {
    new SandboxNetworkEventStore(projectRoot).recordProxyFailure(event)
  }
  let activeNetworkPolicy = new PhaseNetworkPolicy({ allowlist: explicitAllowlist, onBlock, onProxyFailure })
  let decidedRunner: SupportedCli | undefined
  let boundRunId: string | undefined
  const networkPolicy: IPhaseNetworkPolicy = {
    resolve: phase => activeNetworkPolicy.resolve(phase),
    authorize: (phase, destination) => activeNetworkPolicy.authorize(phase, destination),
    recordBlock: (phase, destination) => activeNetworkPolicy.recordBlock(phase, destination),
    recordProxyFailure: (phase, reason) => activeNetworkPolicy.recordProxyFailure(phase, reason),
    bindRunId: runId => { boundRunId = runId; activeNetworkPolicy.bindRunId(runId) },
  }
  const selectedAuthNames = parsed.sandboxAuthEnv ?? []
  const authBroker = new SandboxAuthBroker({
    environmentAllowlist: Object.fromEntries(Object.entries(SANDBOX_AUTH_ENVIRONMENT_KEYS).map(([runner, keys]) => [
      runner,
      keys.filter(key => selectedAuthNames.includes(key)),
    ])),
    getGrant: async runner => {
      const allowed = new Set(SANDBOX_AUTH_ENVIRONMENT_KEYS[runner])
      if (selectedAuthNames.some(key => !allowed.has(key))) {
        throw new Error("The selected credential environment variable is not supported by this runner.")
      }
      const env: Record<string, string> = {}
      for (const key of selectedAuthNames) {
        const value = process.env[key]
        if (value) env[key] = value
      }
      if (!Object.keys(env).length) return undefined
      if (!explicitAllowlist.length && decidedRunner !== runner) {
        // A runner change always resets prior permission before asking again.
        activeNetworkPolicy = new PhaseNetworkPolicy({ allowlist: [], onBlock, onProxyFailure })
        activeNetworkPolicy.bindRunId(boundRunId)
        decidedRunner = runner
        if (process.stdin.isTTY && process.stdout.isTTY) {
          const preset = resolveSandboxNetworkAllowlist(runner, true, [])
          const destinations = preset[0]?.destinations.map(item => `${item.host}:${item.port}/tcp`).join(", ") ?? "none"
          const phases = preset.map(item => item.phase).join(", ")
          const { confirm } = await import("@inquirer/prompts")
          const approved = await confirm({
            message: `Allow ${runner} sandbox API access to ${destinations} for phases ${phases}?`,
            default: false,
          })
          if (approved) {
            activeNetworkPolicy = new PhaseNetworkPolicy({ allowlist: preset, onBlock, onProxyFailure })
            activeNetworkPolicy.bindRunId(boundRunId)
          }
        }
      }
      return { runner, env }
    },
  })
  const coordinator = new SandboxRunCoordinator(
    preflight,
    new WorkspaceSnapshotService(),
    provider,
    authBroker,
    networkPolicy,
  )
  const configurationResolver = (projectRoot: string, model?: string) => new SandboxConfigurationResolver({
    detector: new ProjectManifestDetector(),
    store: new SandboxConfigurationStore(new FileStateManager({
      productDir: join(projectRoot, ".harness-kit"),
      workingDir: projectRoot,
    })),
    proposal: new SandboxConfigurationAiFallback({ preflight, coordinator, image, model, prepareImage: async (runner, signal) => {
      const baseImageIdentity = await imageProvisioner.resolveBaseImageIdentity(image, signal)
      const plan = new SandboxImagePlanFactory().create({ baseImage: image, baseImageIdentity, runner, runtimes: [{ name: 'node', version: '22', packageManager: 'npm' }], tools: [], skills: [] })
      return imageProvisioner.provision(plan, signal)
    } }),
    defaultBaseImage: image,
    baseImageIdentityResolver: imageProvisioner,
  })
  return { provider, preflight, coordinator, authBroker, networkPolicy, image, imageProvisioner, configurationResolver }
}

function resolveSandboxProjectRoot(cwd: string, parsed: ReturnType<typeof parseRunArgs>, manifest?: SandboxRunManifest): string {
  if (manifest) return resolve(manifest.sourceRoot)
  const control = new FileStateManager({ productDir: join(cwd, 'docs', 'product'), workingDir: cwd })
  const configured = parsed.projectPaths.length
    ? parsed.projectPaths
    : (control.existBootstrapConfig() ? control.loadBootstrapConfig().projectPaths : [])
  return resolve(cwd, configured?.[0] ?? '.')
}

async function completeSandboxRequiredInputs(
  fields: readonly RequiredConfigurationField[],
  signal?: AbortSignal,
): Promise<Partial<Record<RequiredConfigurationField, string>>> {
  if (signal?.aborted) throw new Error("Sandbox configuration was cancelled.")
  const { input, select } = await import("@inquirer/prompts")
  const values: Partial<Record<RequiredConfigurationField, string>> = {}
  for (const field of fields) {
    if (signal?.aborted) throw new Error("Sandbox configuration was cancelled.")
    if (field === "runner") {
      values.runner = await select({ message: "Select sandbox CLI runner:", choices: SANDBOX_RUNNER_CHOICES, default: "claude-cli" }, { signal })
    } else if (field === "runtime") {
      values.runtime = await select({
        message: "Select a supported project runtime:",
        choices: ["node", "python", "go", "rust"].map(value => ({ name: value, value })),
      }, { signal })
    } else if (field === "runtimeVersion") {
      values.runtimeVersion = await input({
        message: "Enter a numeric runtime version (e.g. 22 or 3.12):",
        validate: (value: string) => isSupportedRuntimeVersion(value)
          || "Enter a version number such as 22 or 3.12. Tags like latest and version ranges are unsupported.",
      }, { signal })
    } else if (field === "packageManager") {
      values.packageManager = await select({
        message: "Select the required package manager:",
        choices: ["npm", "pnpm", "yarn", "bun", "pip", "poetry", "uv", "go", "cargo"].map(value => ({ name: value, value })),
      }, { signal })
    }
  }
  return values
}

function resolveSandboxConfigurationError(result: SandboxConfigurationResolution): Error {
  return new Error(result.kind === "ready" ? "Sandbox configuration is already resolved." : result.message)
}

async function ensureDockerReady(
  provider: Pick<DockerSandboxProvider, "diagnose">,
): Promise<void> {
  let result = await provider.diagnose()
  while (result.state !== "ready") {
    console.error(`${result.message ?? "Docker is unavailable."}\n${result.guidance ?? ""}`)
    const interactive = process.stdin.isTTY && process.stdout.isTTY && process.env.NODE_ENV !== "test"
    if (!interactive) throw dockerPreflightError(result.state, result.guidance)
    const { confirm } = await import("@inquirer/prompts")
    if (!await confirm({ message: "After correcting Docker, recheck now?", default: true })) {
      throw dockerPreflightError(result.state, result.guidance)
    }
    result = await provider.diagnose()
  }
}

export type RunAction = "reset" | "resume"

export function hasCompletedAllFeatures(features: ReadonlyArray<Pick<Feature, "status">>): boolean {
  return features.length > 0 && features.every(feature => feature.status === "COMPLETED")
}

interface ResolvedMode {
  complexity: Complexity
  skipValidation: boolean
  skipMemory: boolean
  enableRefinement: boolean
}

/**
 * Maps `--mode` to the complexity level and skip flags it implies.
 *
 * Individual `--skip-*` flags passed at the CLI are OR'd on top of these
 * defaults inside `cmdRun`, so the user can always add extra skips.
 */
export function resolveMode(mode?: RunMode): ResolvedMode {
  switch (mode) {
    case RunMode.QUICK:
      return { complexity: Complexity.LOW, skipValidation: true, skipMemory: false, enableRefinement: false }
    case RunMode.FAST:
      return { complexity: Complexity.LOW, skipValidation: false, skipMemory: false, enableRefinement: false }
    case RunMode.THINKING:
      return { complexity: Complexity.LOW, skipValidation: false, skipMemory: false, enableRefinement: true }
    case RunMode.DEEP_THINKING:
      return { complexity: Complexity.HIGH, skipValidation: false, skipMemory: false, enableRefinement: true }
    default:
      return { complexity: Complexity.AUTO, skipValidation: false, skipMemory: false, enableRefinement: true }
  }
}

async function promptForMode(parsedMode?: RunMode): Promise<RunMode> {
  if (parsedMode) return parsedMode;
  const { select } = await import("@inquirer/prompts");
  return select({
    message: "Select execution mode:",
    choices: [
      { name: "quick", value: RunMode.QUICK, description: "Bootstrap → Planning → Development → Memory → Deploy (skips Review)\n\n💡 Tip: Quick execution for bug fixes and small tasks." },
      { name: "fast", value: RunMode.FAST, description: "Bootstrap → Planning → Development → Review → Memory → Deploy\n\n💡 Tip: Use when business requirements are already detailed, for example with the pbb-design skill or another refinement method." },
      { name: "Thinking", value: RunMode.THINKING, description: "Refinement → Bootstrap → Planning → Development → Review → Memory → Deploy\n\n💡 Tip: Starts with business refinement, asks questions, and creates a detailed document with key decisions." },
      { name: "Deep Thinking", value: RunMode.DEEP_THINKING, description: "Refinement → Bootstrap → Planning (Deep Thinking) → Development → Review → Memory → Deploy\n\n💡 Tip: Adds development planning documents and uses more tokens; choose for multiple mapped projects (web and API, or multiple microservices)." },
    ],
    default: RunMode.THINKING,
  });
}

async function determineAction(parsedAction?: RunAction, hasExistingSession?: boolean): Promise<RunAction> {
  if (!hasExistingSession) return "reset";
  if (parsedAction) return parsedAction;
  const { select } = await import("@inquirer/prompts");
  return select({
    message: "What would you like to do?",
    choices: [
      { name: "resume — continue from last session", value: "resume" },
      { name: "reset  — discard current session and start a new cycle", value: "reset" },
    ],
  });
}

export async function resolveResetOptions(
  cwd: string,
  parsed: ReturnType<typeof parseRunArgs>
): Promise<{ optionsReset: ResetOptions; steeringMessage: string }> {
  if (parsed.runId !== undefined && parsed.scope !== undefined) {
    throw new Error("Use either --scope or --run, not both.");
  }
  const hasCliResetArgs =
    parsed.scope !== undefined ||
    parsed.runId !== undefined ||
    parsed.projectPaths.length > 0 ||
    parsed.score !== undefined ||
    parsed.reworks !== undefined;

  if (hasCliResetArgs) {
    const optionsReset = {
      scope: parsed.runId !== undefined
        ? buildDevelopmentScopeFromRun(cwd, parsed.runId)
        : parsed.scope ?? "",
      projectPaths: parsed.projectPaths.length > 0 ? parsed.projectPaths : [cwd],
      score: parsed.score ?? DEFAULT_SCORE,
      reworks: parsed.reworks ?? DEFAULT_REWORKS,
      steeringMessage: parsed.steeringMessage ?? "",
    };
    return { optionsReset, steeringMessage: optionsReset.steeringMessage };
  } else {
    const optionsReset = await resetOptions(cwd);
    let steeringMessage = optionsReset.steeringMessage;
    if (parsed.steeringMessage !== undefined) {
      steeringMessage = parsed.steeringMessage;
      optionsReset.steeringMessage = steeringMessage;
    }
    return { optionsReset, steeringMessage };
  }
}

async function resolveResumeOptions(parsed: ReturnType<typeof parseRunArgs>): Promise<string> {
  if (parsed.steeringMessage !== undefined) return parsed.steeringMessage;
  const { input } = await import("@inquirer/prompts");
  return input({
    message: "Steering rules or state overrides (optional):",
    default: "",
  });
}

/**
 * Ordered pipeline of phases eligible for resume rollback.
 * Only these phases support "continue or go back" during resume.
 */
const RESUMABLE_PHASES: readonly Phase[] = [
  Phase.PLANNING,
  Phase.DEVELOPMENT,
  Phase.REVIEW,
] as const;

export interface ResumePhaseChoice {
  name: string;
  value: Phase;
}

/**
 * Pure function: given the current phase, returns the list of choices
 * (continue at current phase + earlier resumable phases), or null if
 * the phase is not in the resumable set.
 */
export function buildResumePhaseChoices(currentPhase: Phase): ResumePhaseChoice[] | null {
  const idx = RESUMABLE_PHASES.indexOf(currentPhase);
  if (idx === -1) return null;

  const choices: ResumePhaseChoice[] = [
    { name: `Continue at ${currentPhase}`, value: currentPhase },
  ];

  // Add earlier phases in reverse order (most recent first)
  for (let i = idx - 1; i >= 0; i--) {
    choices.push({
      name: `Go back to ${RESUMABLE_PHASES[i]}`,
      value: RESUMABLE_PHASES[i],
    });
  }

  return choices;
}

function logOrchestrationStart(
  action: RunAction,
  optionsReset: ResetOptions | null,
  steeringMessage: string,
  modeLabel: RunMode | string,
  complexity: Complexity,
  skipValidation: boolean,
  skipMemory: boolean,
  skipDeploy: boolean
) {
  console.log("\n── Starting orchestration ──────────────────────────────");
  if (action === "reset") {
    console.log(
      `  scope:  ${optionsReset?.scope.slice(0, DEFAULT_LINE_LENGTH)}${optionsReset?.scope ? (optionsReset.scope.length > DEFAULT_LINE_LENGTH ? "…" : "") : ""}`,
    );
    console.log(`  paths:  ${optionsReset?.projectPaths?.join(", ")}`);
    console.log(`  score:  ${optionsReset?.score}`);
    console.log(`  reworks: ${optionsReset?.reworks}`);
  } else {
    console.log("  resuming from existing session");
  }
  if (steeringMessage) {
    console.log(
      `  steering:  ${steeringMessage.slice(0, DEFAULT_LINE_LENGTH)}${steeringMessage.length > DEFAULT_LINE_LENGTH ? "…" : ""}`,
    );
  }
  console.log(`  mode:        ${modeLabel}`);
  console.log(`  complexity:  ${complexity}`);
  if (skipValidation) {
    console.log(`  skip-validation: true  (Phase REVIEW skipped)`);
  }
  if (skipMemory) {
    console.log(`  skip-memory: true  (Phase MEMORY skipped)`);
  }
  if (skipDeploy) {
    console.log(`  skip-deploy: true  (Phase DEPLOY skipped)`);
  }
  console.log("────────────────────────────────────────────────────────\n");
}

async function applySteeringRules(
  orchestrator: HarnessOrchestrator,
  options: RunOptions,
  steeringMessage: string
) {
  if (!steeringMessage.trim()) return;

  if (options.agentType === "antigravity-cli") {
    console.log(`\n${AnsiHelpers.green("✓")} Applying steering rule directly for antigravity-cli...`);
    const actions = [{ type: "add_rule" as const, rule: steeringMessage }];
    orchestrator.applySteeringActions(actions);
    console.log();
  } else {
    console.log("\nAnalyzing steering message...");
    const { SteeringAnalyzer } = require("../../orchestrator/SteeringAnalyzer") as typeof import("../../orchestrator/SteeringAnalyzer");
    const steeringRunner = { run: (invocation: Parameters<HarnessOrchestrator['invokeAgent']>[0]) => orchestrator.invokeAgent(invocation) };
    const actions = await SteeringAnalyzer.analyze(steeringMessage, steeringRunner);
    if (actions.length > 0) {
      console.log(`${AnsiHelpers.green("✓")} Applying ${actions.length} steering action(s)...`);
      orchestrator.applySteeringActions(actions);
      console.log();
    } else {
      console.log("No actionable steering instructions detected.\n");
    }
  }
}

export async function cmdRun(
  cwd: string,
  runArgs: string[],
  isFromInit?: boolean,
  dependencies: RunServiceDependencies = {},
): Promise<void> {
  const parsed = parseRunArgs(runArgs)
  if ((parsed.sandboxDelivery !== undefined || parsed.sandboxRunId !== undefined) && !parsed.sandbox) {
    throw new Error("--sandbox-delivery and --sandbox-run require --sandbox.")
  }
  if (parsed.debug) {
    DebugContext.enable()
  }

  const options: RunOptions = {
    agentType: parsed.agentType,
    model: parsed.model,
    effort: parsed.effort,
  }

  let recoveryManifest: SandboxRunManifest | undefined
  let sandboxRunOwnership: SandboxRunOwnershipLock | undefined
  if (parsed.sandboxRunId && parsed.action === 'reset') {
    throw new Error("--sandbox-run cannot be combined with --reset.")
  }
  if (parsed.sandboxRunId || (parsed.sandbox && parsed.action === 'resume')) {
    const controlState = new FileStateManager({ productDir: join(cwd, "docs", "product"), workingDir: cwd })
    const configuredPaths = parsed.projectPaths.length
      ? parsed.projectPaths
      : (controlState.existBootstrapConfig() ? controlState.loadBootstrapConfig().projectPaths : [])
    const selectedRoot = resolve(cwd, configuredPaths?.[0] ?? ".")
    const recoveryState = new FileStateManager({ productDir: join(selectedRoot, "docs", "product"), workingDir: selectedRoot })
    const recoveryStore = new SandboxRunRecoveryStore(recoveryState)
    if (parsed.sandboxRunId) recoveryManifest = (await recoveryStore.load(parsed.sandboxRunId)) ?? undefined
    else {
      const pending = await recoveryStore.listPending()
      if (pending.length > 1) throw new Error("Multiple pending sandbox runs exist. Select one with --sandbox-run <runId>.")
      recoveryManifest = pending[0]
      if (recoveryManifest) parsed.sandboxRunId = recoveryManifest.runId
    }
    if (parsed.sandboxRunId && (!recoveryManifest || recoveryManifest.status !== "pending")) {
      throw new Error(`No pending sandbox run ${parsed.sandboxRunId} exists for the selected project.`)
    }
    if (recoveryManifest && resolve(recoveryManifest.sourceRoot) !== selectedRoot) {
      throw new Error("The selected sandbox recovery run belongs to a different project root.")
    }
    if (recoveryManifest) {
      parsed.agentType = recoveryManifest.runner
      parsed.action = "resume"
    }
  }

  let sandboxRuntime: SandboxRunRuntime | undefined
  let sandboxReady: ReadySandbox | undefined
  let sandboxAuthGrant: Awaited<ReturnType<ISandboxAuthBroker["prepare"]>> | undefined
  if (parsed.sandbox) {
    sandboxRuntime = dependencies.sandboxRuntime ?? createDefaultSandboxRuntime(parsed, resolveSandboxProjectRoot(cwd, parsed, recoveryManifest))
    if (recoveryManifest) {
      await ensureDockerReady(sandboxRuntime.provider)
      sandboxReady = await sandboxRuntime.preflight.execute({ runner: recoveryManifest.runner, image: recoveryManifest.image })
      sandboxAuthGrant = await sandboxRuntime.authBroker.prepare(recoveryManifest.runner)
    } else if (!sandboxRuntime.configurationResolver) {
      await ensureDockerReady(sandboxRuntime.provider)
      options.agentType = await selectAgentRunner(options.agentType, { choices: SANDBOX_RUNNER_CHOICES })
      sandboxReady = await sandboxRuntime.preflight.execute({
        runner: options.agentType,
        image: sandboxRuntime.image,
      })
      try {
        sandboxAuthGrant = await sandboxRuntime.authBroker.prepare(sandboxReady.runner)
      } catch (error) {
        if ((error as { code?: string })?.code === SandboxExecutionErrorCode.AUTH_REQUIRED) {
          const acceptedNames = SANDBOX_AUTH_ENVIRONMENT_KEYS[sandboxReady.runner].join(", ")
          throw new SandboxExecutionError(
            SandboxExecutionErrorCode.AUTH_REQUIRED,
            `No runner-scoped sandbox authentication grant is available. Set one supported environment variable and pass its name with --sandbox-auth-env (${acceptedNames}), or provide isolated CLI login through the SDK auth broker.`,
          )
        }
        throw error
      }
    }
  }

  const settings = HarnessSettings.load(cwd)
  const productDir = join(cwd, "docs", "product")
  const fsm = new FileStateManager({
    productDir,
    workingDir: cwd,
  })
  const bootConfig = fsm.existBootstrapConfig() ? fsm.loadBootstrapConfig() : undefined
  const hasExistingSession = bootConfig && fsm.existScope() && bootConfig.projectPaths && bootConfig.projectPaths.length > 0

  console.log(
    "\n" +
    StartupBanner.render(process.stdout.columns || DEFAULT_LINE_LENGTH) +
    "\n",
  )

  parsed.mode = await promptForMode(parsed.mode);

  const resolved = resolveMode(parsed.mode)
  const complexity = parsed.complexity ?? resolved.complexity
  const skipValidation = resolved.skipValidation || !!parsed.skipValidation
  const skipMemory = resolved.skipMemory || !!parsed.skipMemory
  const enableRefinement = resolved.enableRefinement || !!parsed.refine
  // Delivery and host Git mutations are deferred to F003 for sandbox runs.
  const skipDeploy = !!parsed.skipDeploy || !!parsed.sandbox

  const action = await determineAction(parsed.action, !!hasExistingSession);

  let steeringMessage = "";
  let optionsReset: ResetOptions | null = null;

  if (action === "reset") {
    const resetResult = await resolveResetOptions(cwd, parsed);
    optionsReset = resetResult.optionsReset;
    steeringMessage = resetResult.steeringMessage;
  }

  let sandboxContext: SandboxRunContext | undefined
  let sandboxFeatureDelivery: SandboxFeatureDeliverySession | undefined
  let sandboxSourceRoot: string | undefined
  let sandboxFinalized = false
  if (parsed.sandbox) {
    const configuredPaths = optionsReset?.projectPaths?.length
      ? optionsReset.projectPaths
      : (bootConfig?.projectPaths?.length ? bootConfig.projectPaths : [cwd])
    if (configuredPaths.length !== 1) {
      throw new Error("F001 sandbox mode runs one project per invocation. Run each project separately.")
    }
    const sourceRoot = resolve(cwd, configuredPaths[0])
    sandboxSourceRoot = sourceRoot
    const source: SandboxSource = parsed.sandboxRef
      ? { kind: "git-ref", root: sourceRoot, ref: parsed.sandboxRef }
      : { kind: "current-tree", root: sourceRoot }
    if (recoveryManifest) {
      if (!sandboxRuntime!.coordinator.resume) throw new Error("The selected sandbox runtime does not support recovery.")
      if (resolve(recoveryManifest.sourceRoot) !== resolve(sourceRoot)) {
        throw new Error("The pending sandbox run belongs to a different project root.")
      }
      try {
        sandboxRunOwnership = await SandboxRunOwnershipLock.acquire(sourceRoot, recoveryManifest.runId)
        const state = new FileStateManager({ productDir: join(sourceRoot, "docs", "product"), workingDir: sourceRoot })
        const latest = await new SandboxRunRecoveryStore(state).load(recoveryManifest.runId)
        if (!latest || latest.status !== "pending") {
          throw new Error(`No pending sandbox run ${recoveryManifest.runId} exists for the selected project.`)
        }
        if (resolve(latest.sourceRoot) !== resolve(sourceRoot)
          || latest.runner !== sandboxReady!.runner || latest.image !== sandboxReady!.image) {
          throw new Error("Sandbox recovery state changed while acquiring run ownership.")
        }
        recoveryManifest = latest
        sandboxContext = await sandboxRuntime!.coordinator.resume({
          runner: recoveryManifest.runner,
          image: recoveryManifest.image,
          sourceRoot,
          workspace: recoveryManifest.workspace,
          prepared: sandboxReady!,
          authGrant: sandboxAuthGrant!,
          sandbox: recoveryManifest.sandbox,
        })
      } catch (error) {
        await sandboxRunOwnership?.release()
        sandboxRunOwnership = undefined
        await sandboxRuntime!.authBroker.revoke?.(sandboxAuthGrant!)
        throw error
      }
    } else if (sandboxRuntime!.configurationResolver) {
      await ensureDockerReady(sandboxRuntime!.provider)
      const flags = {
        runner: options.agentType,
        baseImage: parsed.sandboxImage,
        runtime: parsed.sandboxRuntime,
        packageManager: parsed.sandboxPackageManager,
      }
      const provided: Partial<Record<RequiredConfigurationField, string>> = {}
      let resolution: SandboxConfigurationResolution
      let activeResolver: SandboxConfigurationResolver | undefined
      let attempts = 0
      const interactive = process.stdin.isTTY && process.stdout.isTTY
      do {
        const selectedRunner = flags.runner ?? provided.runner ?? "claude-cli"
        const model = options.model ?? settings.resolve(selectedRunner, "planning").model
        activeResolver = sandboxRuntime!.configurationResolver(sourceRoot, model)
        resolution = await activeResolver.resolve({ source, flags, provided, signal: dependencies.signal })
        if (resolution.kind === "ready") break
        if (resolution.kind === "failed") throw resolveSandboxConfigurationError(resolution)
        if (!interactive) throw resolveSandboxConfigurationError(resolution)
        if (++attempts > 5) throw new Error("Sandbox configuration still has required inputs after prompting.")
        const missing = resolution.fields.filter(field => provided[field] === undefined)
        if (missing.length === 0) throw resolveSandboxConfigurationError(resolution)
        Object.assign(provided, await completeSandboxRequiredInputs(missing, dependencies.signal))
      } while (true)

      if (resolution.kind !== "ready") throw resolveSandboxConfigurationError(resolution)
      options.agentType = resolution.config.runner
      let plannedImage: string
      try {
        plannedImage = sandboxRuntime!.imageProvisioner
          ? await sandboxRuntime!.imageProvisioner.provision(resolution.config.imagePlan, dependencies.signal)
          : resolution.config.imagePlan.preparedImage
      } catch (initialError) {
        const safeInitialError = initialError instanceof SandboxExecutionError ? initialError : new SandboxExecutionError(
          SandboxExecutionErrorCode.IMAGE_BUILD_FAILED,
          "Sandbox image preparation failed before project execution.",
        )
        if (!activeResolver?.resolvePreparationFailure || dependencies.signal?.aborted) throw safeInitialError
        const recovery = await activeResolver.resolvePreparationFailure(source, resolution.config, "IMAGE_BUILD_FAILED", dependencies.signal)
        if (recovery.kind !== "ready") throw safeInitialError
        resolution = recovery
        try {
          plannedImage = sandboxRuntime!.imageProvisioner
            ? await sandboxRuntime!.imageProvisioner.provision(recovery.config.imagePlan, dependencies.signal)
            : recovery.config.imagePlan.preparedImage
        } catch (error) {
          throw error instanceof SandboxExecutionError ? error : new SandboxExecutionError(
            SandboxExecutionErrorCode.IMAGE_BUILD_FAILED,
            "Sandbox image preparation failed after configuration recovery.",
          )
        }
      }
      sandboxReady = await sandboxRuntime!.preflight.execute({ runner: resolution.config.runner, image: plannedImage })
      try {
        sandboxAuthGrant = await sandboxRuntime!.authBroker.prepare(sandboxReady.runner)
      } catch (error) {
        if ((error as { code?: string })?.code === SandboxExecutionErrorCode.AUTH_REQUIRED) {
          const acceptedNames = SANDBOX_AUTH_ENVIRONMENT_KEYS[sandboxReady.runner].join(", ")
          throw new SandboxExecutionError(
            SandboxExecutionErrorCode.AUTH_REQUIRED,
            `No runner-scoped sandbox authentication grant is available. Set one supported environment variable and pass its name with --sandbox-auth-env (${acceptedNames}), or provide isolated CLI login through the SDK auth broker.`,
          )
        }
        throw error
      }
      sandboxContext = await sandboxRuntime!.coordinator.create({
        runner: resolution.config.runner,
        image: plannedImage,
        source,
        prepared: sandboxReady,
        authGrant: sandboxAuthGrant,
        interactive,
      })
    } else {
      sandboxContext = await sandboxRuntime!.coordinator.create({
        runner: sandboxReady!.runner,
        image: sandboxRuntime!.image,
        source,
        prepared: sandboxReady,
        authGrant: sandboxAuthGrant,
        interactive: process.stdin.isTTY && process.stdout.isTTY,
      })
    }
  }

  try {
  if (sandboxContext && !sandboxRunOwnership) {
    sandboxRunOwnership = await SandboxRunOwnershipLock.acquire(sandboxSourceRoot!, sandboxContext.workspace.runId)
  }
  logOrchestrationStart(
    action,
    optionsReset,
    steeringMessage,
    parsed.mode ?? RunMode.THINKING,
    complexity,
    skipValidation,
    skipMemory,
    skipDeploy
  );

  if (action === "reset" && existsSync(productDir) && !isFromInit) {
    const { rmSync } = await import("node:fs");
    rmSync(productDir, { recursive: true, force: true });
  }

  options.agentType = await selectAgentRunner(options.agentType)

  const agentRunner = AgentRunnerFactory.create({
    type: options.agentType,
    model: options.model,
    effort: options.effort,
    ...(sandboxContext ? { processExecutor: sandboxContext.processExecutor } : {}),
  })

  const orchestrator = new HarnessOrchestrator({
    scope: optionsReset?.scope ?? "",
    projectPaths: sandboxContext ? [sandboxContext.workspace.hostStage] : optionsReset?.projectPaths ?? [],
    score: optionsReset?.score ?? DEFAULT_SCORE,
    reworks: optionsReset?.reworks ?? DEFAULT_REWORKS,
    productDir,
    agentRunner,
    settings,
    initialRules: steeringMessage.length > 0 ? steeringMessage : undefined,
    complexity,
    chain: ChainBuilder.buildDefault(),
    cliCommand: isFromInit ? CliCommand.INIT : CliCommand.RUN,
    skipValidation,
    skipMemory,
    skipDeploy,
    enableRefinement,
    enableDreaming: parsed.mode === RunMode.DEEP_THINKING || !!parsed.enableDreaming,
    ...(sandboxContext && sandboxSourceRoot ? {
      featureDelivery: sandboxFeatureDelivery = recoveryManifest
        ? await SandboxFeatureDeliverySession.resume({
          projectRoot: sandboxSourceRoot,
          sourceRoot: sandboxSourceRoot,
          run: sandboxContext,
          mode: parsed.sandboxDelivery ?? recoveryManifest.deliveryMode,
          manualApproval: new SandboxDeliveryPrompt(),
          signal: dependencies.signal,
        }, recoveryManifest)
        : await SandboxFeatureDeliverySession.create({
        projectRoot: sandboxSourceRoot,
        sourceRoot: sandboxSourceRoot,
        run: sandboxContext,
        mode: resolveSandboxDeliveryMode(parsed.sandboxDelivery),
        manualApproval: new SandboxDeliveryPrompt(),
        signal: dependencies.signal,
      }),
    } : {}),
  });

  if (action === "resume") {
    steeringMessage = await resolveResumeOptions(parsed);

    const state = orchestrator.getState();
    console.log(
      `\n${AnsiHelpers.blue("►")} ${AnsiHelpers.dim("Current State:")} ${AnsiHelpers.cyan(state.currentPhase)}`,
    );
    if (state.activeFeatureId) {
      console.log(
        `  ${AnsiHelpers.dim("Active Feature:")} ${state.activeFeatureId}`,
      );
    }

    await applySteeringRules(orchestrator, options, steeringMessage);
  }

  await orchestrator.run();
  console.log(hasCompletedAllFeatures(fsm.loadBacklog())
    ? "\n✓ All features completed."
    : "\n⚠ Pipeline halted before all features completed.");
  orchestrator.tokenReport();
  if (sandboxFeatureDelivery) {
    sandboxFinalized = await sandboxFeatureDelivery.finalize(hasCompletedAllFeatures(fsm.loadBacklog()))
  }
  } finally {
    try {
      if (sandboxContext) {
        // A replacement is resumable only after its identity is durable.
        if (recoveryManifest && !sandboxFeatureDelivery && sandboxContext.sandbox.id !== recoveryManifest.sandbox.id) {
          await sandboxRuntime!.provider.stop?.(sandboxContext.sandbox).catch(() => undefined)
        }
        if (sandboxFinalized) await sandboxRuntime!.coordinator.dispose(sandboxContext)
        else if (sandboxRuntime!.coordinator.preserve) await sandboxRuntime!.coordinator.preserve(sandboxContext)
        else await sandboxRuntime!.authBroker.revoke?.(sandboxContext.authGrant)
      }
    } finally {
      await sandboxRunOwnership?.release()
    }
  }
}
