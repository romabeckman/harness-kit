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

export interface RunOptions {
  agentType?: string;
  model?: string;
  effort?: string;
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

export async function cmdRun(cwd: string, runArgs: string[], isFromInit?: boolean): Promise<void> {
  const parsed = parseRunArgs(runArgs)
  if (parsed.debug) {
    DebugContext.enable()
  }

  const options: RunOptions = {
    agentType: parsed.agentType,
    model: parsed.model,
    effort: parsed.effort,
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
  const skipDeploy = !!parsed.skipDeploy

  const action = await determineAction(parsed.action, !!hasExistingSession);

  let steeringMessage = "";
  let optionsReset: ResetOptions | null = null;

  if (action === "reset") {
    const resetResult = await resolveResetOptions(cwd, parsed);
    optionsReset = resetResult.optionsReset;
    steeringMessage = resetResult.steeringMessage;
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
  })

  const orchestrator = new HarnessOrchestrator({
    scope: optionsReset?.scope ?? "",
    projectPaths: optionsReset?.projectPaths ?? [],
    score: optionsReset?.score ?? DEFAULT_SCORE,
    reworks: optionsReset?.reworks ?? parsed.reworks ?? DEFAULT_REWORKS,
    scopeReviewReworks: parsed.scopeReviewReworks ?? parsed.reworks ?? optionsReset?.reworks,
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
  if (fsm.existBootstrapConfig() && fsm.loadBootstrapConfig().currentPhase === Phase.SCOPE_REVIEW) {
    console.log("\nScope review pending. Deployment did not run.");
  } else console.log(hasCompletedAllFeatures(fsm.loadBacklog())
    ? "\n✓ All features completed."
    : "\n⚠ Pipeline halted before all features completed.");
  orchestrator.tokenReport();
}
