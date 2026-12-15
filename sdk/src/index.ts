// ─── Public API ──────────────────────────────────────────────────────────────
// HarnessOrchestrator — main entry point
export { HarnessOrchestrator } from './downstream/orchestrator/HarnessOrchestrator'
export type { HarnessOrchestratorOptions } from './downstream/orchestrator/HarnessOrchestrator'
export { ChainBuilder } from './downstream/orchestrator/ChainBuilder'

// Orchestrator types
export { Phase, CliCommand } from './downstream/orchestrator/types'
export type {
  OrchestratorConfig,
  OrchestratorState,
  PhaseTransition,
} from './downstream/orchestrator/types'
export { SteeringAnalyzer } from './downstream/orchestrator/SteeringAnalyzer'
export type { SteeringAction } from './downstream/orchestrator/SteeringAnalyzer'

// Agent runner interface and null implementation
export type { IAgentRunner } from './infrastructure/agent-runner/IAgentRunner'
export { NullAgentRunner } from './infrastructure/agent-runner/NullAgentRunner'
export { Runner } from './infrastructure/agent-runner/types'
export type { AgentInvocation, AgentOutput, ContextPayload, OpenCodeRunnerConfig } from './infrastructure/agent-runner/types'

// Agent runner — ClaudeCLIRunner (default, uses local claude CLI)
export { ClaudeCLIRunner } from './infrastructure/agent-runner/claude-cli/ClaudeCLIRunner'

// Agent runner — ClaudeSDKRunner (CI/CD, requires ANTHROPIC_API_KEY)
export { ClaudeSDKRunner } from './infrastructure/agent-runner/claude-sdk/ClaudeSDKRunner'
export { AgentRunnerError, AgentRunnerErrorCode } from './infrastructure/agent-runner/AgentRunnerError'
export type { AgentRunnerConfig } from './infrastructure/agent-runner/claude-sdk/AgentRunnerConfig'

// Modular runner registry & factory, and built-in runners
export { AgentRunnerRegistry } from './infrastructure/agent-runner/AgentRunnerRegistry'
export type { RunnerRegistration } from './infrastructure/agent-runner/AgentRunnerRegistry'
export { AgentRunnerFactory } from './infrastructure/agent-runner/AgentRunnerFactory'
export { AbstractCliRunner } from './infrastructure/agent-runner/AbstractCliRunner'
export { DebugContext } from './shared/DebugContext'
export { AntigravityCLIRunner } from './infrastructure/agent-runner/antigravity-cli/AntigravityCLIRunner'
export { CopilotSDKRunner } from './infrastructure/agent-runner/copilot-sdk/CopilotSDKRunner'
export type { CopilotSDKRunnerConfig } from './infrastructure/agent-runner/copilot-sdk/CopilotSDKRunner'
export { CursorSDKRunner } from './infrastructure/agent-runner/cursor-sdk/CursorSDKRunner'
export type { CursorSDKRunnerConfig } from './infrastructure/agent-runner/cursor-sdk/CursorSDKRunner'
export { KiroCLIRunner } from './infrastructure/agent-runner/kiro-cli/KiroCLIRunner'
export { CodexCLIRunner } from './infrastructure/agent-runner/codex-cli/CodexCLIRunner'
export { OpenCodeCLIRunner } from './infrastructure/agent-runner/opencode-cli/OpenCodeCliRunner'

// File state types
export type {
  Feature,
  Task,
  BootstrapConfig,
  FeatureStatus,
  TaskStatus,
  CurrentPhase,
  DecisionEntry,
} from './infrastructure/file-state/types'

// FileStateManager (implementation + interface)
export { FileStateManager } from './infrastructure/file-state/FileStateManager'
export type { IFileStateManager, FileStateManagerOptions } from './infrastructure/file-state/FileStateManager'

// Validation gate
export { ValidationGate } from './downstream/validation-gate/ValidationGate'
export { Verdict } from './downstream/validation-gate/types'
export type { ValidationScores, VerdictResult } from './downstream/validation-gate/types'

// JSON extraction protocol
export { JsonExtractionProtocol } from './shared/json-extraction/JsonExtractionProtocol'
export { isExtractionError, isExtractionResult } from './shared/json-extraction/types'
export type { ExtractionResult, ExtractionError, ExtractionOutcome } from './shared/json-extraction/types'

// Telemetry
export { TokenLedger } from './downstream/telemetry/TokenLedger'
export type { TokenEntry, TokenReport } from './downstream/telemetry/TokenLedger'
export type { TokenUsage } from './infrastructure/agent-runner/types'

// Context assembler
export { ContextAssembler } from './downstream/context-assembler/ContextAssembler'
export type {
  PlanningPayload,
  DevelopmenPayload,
  ReviewPayload,
  MemoryPayload,
} from './downstream/context-assembler/types'
export {
  readTddOutput,
  summarizeTddOutput,
} from './downstream/orchestrator/utils/PhaseFileUtils'
export type {
  TddOutput,
  TddOutputSummary,
} from './downstream/orchestrator/utils/PhaseFileUtils'

// HTTP Server
export { HttpServer, startHttpServer } from './downstream/server'
export { HttpServerError } from './downstream/server/types'
export type {
  HttpServerConfig,
  HealthStatusVo,
  OpenApiSpec,
  OrchestrationJob,
  JobStatus,
  RunRequestDto,
  RunRequestDtoExtended,
  RunResponseDto,
  JobStatusDto,
} from './downstream/server'

// Diagnose
export { DiagnoseService } from './downstream/diagnose/DiagnoseService'
export { JsonlSessionLedger } from './downstream/diagnose/JsonlSessionLedger'
export { SessionIdGenerator } from './downstream/diagnose/SessionIdGenerator'
export { TraceDirectoryScanner } from './downstream/diagnose/TraceDirectoryScanner'
export { MetaHarnessAgentAdapter } from './downstream/diagnose/MetaHarnessAgentAdapter'
export { CandidateReader } from './downstream/diagnose/CandidateReader'
export { CandidatePromotionService } from './downstream/diagnose/CandidatePromotionService'
export { DiagnoseReportRenderer } from './downstream/diagnose/DiagnoseReportRenderer'
export { DiagnosePaths } from './downstream/diagnose/utils/DiagnosePaths'
export type {
  SessionStatus,
  SessionSnapshot,
  DiagnoseSessionRecord,
  DiagnoseSettings,
  CandidateReportInfo,
  DiagnoseReportData,
  ISessionLedger,
  ITraceDirectoryScanner,
  IMetaHarnessAgentAdapter,
} from './downstream/diagnose/types'

// Independent runtime QA
export { AccessibilityDriver, CliDriver, McpClientDriver, MobileWebDriver, QaAgenticOrchestrator, QaExploratoryService, QaPhase, QaService, QaRunStore, QaVerdictPolicy, QaAuthConfigStore, CurlDriver, PlaywrightDriver, WebSocketDriver } from './downstream/qa'
export type { QaAgenticOrchestratorOptions, QaAgenticRequest, QaBrowserAction, QaBrowserWaitState, QaBugReport, QaCliRequest, QaDriver, QaErrorReport, QaEvidence, QaExploratoryOptions, QaExploratoryPlanReport, QaExploratoryReport, QaExploratoryTotals, QaFinalReport, QaHttpRequest, QaMcpRequest, QaPlan, QaPlanInput, QaProfile, QaRun, QaScenario, QaScenarioResult, QaScenarioStatus, QaSuccessCriterionReport, QaVerdict, QaWebSocketRequest, QaAuthMode, QaAuthProfileDescription, QaResolvedAuth } from './downstream/qa'
