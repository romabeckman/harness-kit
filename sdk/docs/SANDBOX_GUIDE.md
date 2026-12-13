# Harness Kit Sandbox Guide

**Status: Alpha**

Sandbox mode runs a supported agent CLI in Docker against a staged copy of one project. The host still coordinates the workflow, records run state, and handles delivery. **The default delivery mode is `auto`, which can write feature changes back to the original project.** Choose `patch` to inspect text changes before applying them. The host still writes Harness Kit state and patch artifacts.

## How Docker isolates the run

```mermaid
flowchart TD
    subgraph host["User machine"]
        cli["Harness Kit CLI"]
        project["Original project"]
        stage["Temporary project copy"]
        delivery["Host delivery"]
        project -->|Copy eligible files| stage
        stage -->|Read feature changes| delivery
        delivery -->|Apply in auto or approved manual mode| project
    end
    subgraph docker["Docker environment"]
        engine["Docker Engine"]
        subgraph network["Internal Docker network"]
            agent["Agent container with /workspace"]
            proxy["Phase network proxy"]
            agent -->|Request network access| proxy
        end
        engine -->|Start container| agent
        engine -->|Start proxy| proxy
    end
    destination["Allowed external destination"]
    cli -->|Docker commands| engine
    stage <-->|Read-write bind mount| agent
    proxy -->|Forward allowed host and port| destination
```

- **Machine and containers.** The CLI runs on your machine and asks Docker to start the agent and proxy. On Windows with Docker Desktop in Linux container mode, these containers run in Docker Desktop's Linux environment.
- **Files.** The agent reads and writes the temporary copy through `/workspace`. The original project stays on the host. Harness Kit excludes Git metadata, `docs/product`, and recognized sensitive paths when staging. The host handles delivery and can export a patch or create a local branch.
- **Network.** The agent uses an internal Docker network. The proxy connects it to approved external destinations and checks the host and port against the current phase's rules. An unlisted destination is blocked.
- **Process privileges.** Docker drops Linux capabilities and disables privilege escalation for both containers. The CLI passes explicitly granted runner credentials to the agent process.

## Start your first run

1. Open a terminal in the project root with a build of `hrns` that supports `--sandbox`. See the [SDK installation instructions](../README.md#installation) if you need to build the CLI.
2. Install and start Docker. Confirm that the current user can reach the engine with `docker info`.
3. For a first run, let the SDK prepare its default image. Docker needs access to the image registry and the build needs access to the package registry. If your team supplies a local base image, select it with `HARNESS_SANDBOX_IMAGE` or `--sandbox-image`.
4. Set `OPENAI_API_KEY` in your terminal for the example below. Pass the variable name to `--sandbox-auth-env`. For another runner, use one of its supported variables from the table below.

Run this command from the project root. Review the proposed API access when prompted. The example exports text changes as patches.

```sh
hrns run --sandbox --agent codex-cli --model gpt-6-luna --effort medium --sandbox-delivery patch --sandbox-auth-env OPENAI_API_KEY
```

On a new project, follow the orchestration setup prompts to provide a task scope. Sandbox autoconfiguration separately asks for any required values it cannot resolve. Use `hrns run --help` for orchestration options and `hrns sandbox --help` for management commands.

For a new HTML, CSS, and JavaScript project without a runtime manifest, choose `node` and enter `22` at the prompts. This example supplies the same choices directly and starts an interactive run from the current directory.

```powershell
hrns run --sandbox --agent codex-cli --model gpt-6-luna --effort medium --mode fast --scope "Build a responsive landing page in HTML, CSS, and JavaScript" --path . --sandbox-runtime node@22 --sandbox-package-manager npm --sandbox-delivery patch --sandbox-auth-env OPENAI_API_KEY
```

Sandbox runs skip the deploy phase automatically. You can include `--skip-deploy` in scripts that share flags with regular runs.

## Configure the project and image

Autoconfiguration reads supported files at the selected project root. It uses runtime pins and package-manager declarations or lockfiles to build a runtime and image plan. With `--sandbox-ref`, detection reads the chosen Git revision.

The runtime prompt accepts a numeric version such as `22` or `3.12`. If the selected base lacks that version, Docker must be able to obtain the runtime image. To use Python and pip with the default base, supply both flags.

```sh
hrns run --sandbox --agent codex-cli --sandbox-auth-env OPENAI_API_KEY --sandbox-runtime python@3.12 --sandbox-package-manager pip --sandbox-delivery patch
```

| Project runtime | Example inputs |
| --- | --- |
| Node.js | `package.json`, `.nvmrc`, `.node-version`, and npm, pnpm, Yarn, or Bun lockfiles |
| Python | `pyproject.toml`, `.python-version`, `requirements.txt`, `poetry.lock`, or `uv.lock` |
| Go | `go.mod`, `go.sum`, and `.go-version` |
| Rust | `Cargo.toml`, `Cargo.lock`, and `.rust-toolchain.toml` |

If required configuration remains unresolved, use an interactive terminal or provide the values explicitly. For example, this starts a new cycle for the current project with an explicit Node.js runtime, package manager, and local image. Use it in a fresh project directory or when you intend to reset the existing orchestration session. The Codex provider still needs rules for the destinations and phases it uses.

```sh
docker image inspect team/sandbox-codex:dev
hrns run --sandbox --reset --scope "Add input validation to the settings loader" --path . --mode fast --agent codex-cli --sandbox-image team/sandbox-codex:dev --sandbox-runtime node@22 --sandbox-package-manager npm --sandbox-auth-env OPENAI_API_KEY --sandbox-delivery patch
```

| Option | Effect |
| --- | --- |
| `--agent <runner>` | Selects a supported CLI runner. |
| `--sandbox-runtime <runtime>@<version>` | Sets a runtime with a numeric version, such as `node@22` or `python@3.12`. |
| `--sandbox-package-manager <manager>` | Resolves the package manager for a single-runtime plan. Accepted names include `npm`, `pnpm`, `yarn`, `bun`, `pip`, `poetry`, `uv`, `go`, and `cargo`. |
| `--sandbox-image <image>` | Selects a local base image for this invocation. It takes precedence over `HARNESS_SANDBOX_IMAGE`. |
| `--sandbox-ref <ref>` | Stages an existing local Git reference. Omitting the flag stages the current working tree, including eligible local edits. Git metadata, host orchestration state under `docs/product`, and recognized sensitive paths are excluded. |

The default base is `node:22-bookworm-slim`. The SDK inspects it locally, pulls it if needed, and uses its immutable image ID to prepare a project image. Explicit base images must already be available locally. The prepared image needs a POSIX shell, Node.js for the policy proxy, the selected runner and the planned runtimes. A trusted local `HARNESS_SANDBOX_COMPONENT_SOURCE_IMAGE` can provide components outside the automatic installation list. Docker build access is separate from the agent’s phase-specific permissions.

The SDK can install Codex CLI, Claude Code, or GitHub Copilot CLI in the default image. For Antigravity, supply a compatible image containing `agy` or a trusted component source. Automatic npm installation also covers pnpm, Yarn, Vite, Vitest, TypeScript, ESLint, Prettier, Jest, and tsx. Manage other project dependencies through the project's package manager.

The project cache lives at `.harness-kit/sandbox-config.json`. Recognized manifest changes or changes to the base image identity can invalidate reuse. Explicit image, runtime, and package-manager flags normally act as invocation overrides. Keep repeatable project defaults in recognized manifests and use `HARNESS_SANDBOX_IMAGE` for a persistent image selection in your environment.

To stage the last local commit, verify the ref and add `--sandbox-ref HEAD` to your run. This example uses the same Codex credential as the first run.

```sh
git rev-parse --verify "HEAD^{commit}"
hrns run --sandbox --sandbox-ref HEAD --agent codex-cli --sandbox-auth-env OPENAI_API_KEY --sandbox-delivery patch
```

## Configure credentials and network access

Supply a valid value in the host environment and use `--sandbox-auth-env <name>` to grant it to the selected runner. Repeat the flag if your runner needs more than one supported variable. The SDK also supports supplying a runner-scoped grant through the auth broker.

### Load a saved Windows credential

The SDK reads the environment of the process that launched it. A key saved in your Windows user profile can be missing from an already-open terminal. Run this in the same PowerShell session that will launch `hrns`. It loads the saved key if necessary and checks its presence without displaying its value.

```powershell
if ([string]::IsNullOrWhiteSpace($env:OPENAI_API_KEY)) {
    $env:OPENAI_API_KEY = [Environment]::GetEnvironmentVariable('OPENAI_API_KEY', 'User')
}
if ([string]::IsNullOrWhiteSpace($env:OPENAI_API_KEY)) {
    throw 'OPENAI_API_KEY is missing from this PowerShell session.'
}
hrns run --sandbox --agent codex-cli --sandbox-auth-env OPENAI_API_KEY --sandbox-delivery patch
```

### Select a runner and credential

| Runner | Supported credential variable names |
| --- | --- |
| `claude-cli` | `ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN` |
| `codex-cli` | `OPENAI_API_KEY` or `CODEX_API_KEY`. For `codex exec`, the SDK also supplies the granted `OPENAI_API_KEY` as `CODEX_API_KEY` when no explicit `CODEX_API_KEY` was granted. |
| `copilot-cli` | `GH_TOKEN`, `GITHUB_TOKEN` |
| `antigravity-cli` | `GEMINI_API_KEY`, `GOOGLE_API_KEY` |

If your terminal already has `CODEX_API_KEY`, you can grant it directly. Use the second example if you are running Claude Code with an Anthropic API key.

```sh
hrns run --sandbox --agent codex-cli --sandbox-auth-env CODEX_API_KEY --sandbox-delivery patch
hrns run --sandbox --agent claude-cli --sandbox-auth-env ANTHROPIC_API_KEY --sandbox-delivery patch
```

### Set phase-specific network rules

When you omit `--sandbox-allow`, an interactive session can ask for approval to contact the selected provider on port 443 during known agent phases. For Codex, the destination is `api.openai.com`. Without approval, network access defaults to denied. In non-interactive runs, supply explicit rules for every required phase.

Explicit rules replace the preset. Repeat `--sandbox-allow "phase=https://host:port"` for each destination and phase. For example, `--sandbox-allow "implementation=https://api.openai.com:443"` covers implementation alone. Use an HTTP or HTTPS origin without paths, queries, fragments or credentials. A block reports the phase and destination.

This PowerShell example sets explicit Codex API rules for configuration and the phases used in a fast run. Run the whole block so `@networkArgs` can pass all the rules to `hrns`. Adjust the list to match your workflow.

```powershell
$phases = @('configuration', 'bootstrap', 'bootstrap_project_memory', 'planning', 'implementation', 'review_tl', 'review_adv', 'memory')
$networkArgs = foreach ($phase in $phases) {
    '--sandbox-allow'
    "$phase=https://api.openai.com:443"
}
hrns run --sandbox --agent codex-cli --model gpt-6-luna --effort medium --mode fast --scope "Add a keyboard shortcut to the settings page" --path . --sandbox-runtime node@22 --sandbox-package-manager npm --sandbox-delivery patch --sandbox-auth-env OPENAI_API_KEY @networkArgs
```

## Choose how changes are delivered

| Mode | Result |
| --- | --- |
| `auto` | Default. Applies the feature delta to the host project at delivery. |
| `manual` | Presents the delta for approval before applying it to the host. An unapproved delivery stays pending. |
| `branch` | Creates a local Git branch reference named `harness-kit/sandbox/<run-id>/<feature-id>`. Requires a usable local Git repository. |
| `patch` | Exports a unified patch to `.harness-kit/deliveries/<run-id>/<feature-id>.patch`. Supports text changes. |

Normal deployment is skipped in sandbox runs. For a patch delivery, review the generated file and use `git apply --check` to verify that it matches your current tree before applying it. For example, replace `run-id` and `feature-id` with the IDs from your run.

```powershell
Get-ChildItem .harness-kit/deliveries -Recurse -Filter *.patch
$patchPath = '.harness-kit/deliveries/run-id/feature-id.patch'
Get-Content -LiteralPath $patchPath
git apply --check $patchPath
```

If you want the CLI to ask for approval before it applies a feature, select manual delivery.

```sh
hrns run --sandbox --agent codex-cli --sandbox-auth-env OPENAI_API_KEY --sandbox-delivery manual
```

## Inspect, resume, and clean up a run

Run the following from the same project directory. Replace `run-id` with the ID from `hrns sandbox list`.

```sh
hrns sandbox list
hrns sandbox status --run run-id
hrns sandbox diagnose --run run-id
hrns sandbox logs --run run-id
```

Use `--project ./path-to-project` with management commands to select a project from elsewhere. Diagnostics show Docker and authentication health and recorded network blocks. Logs are a bounded tail with known credential patterns redacted. Check the output before sharing it.

```powershell
hrns sandbox list --project "C:\Projects\My App"
hrns sandbox diagnose --project "C:\Projects\My App" --run run-id
```

To resume a pending run, supply its ID, the same runner's current credentials, and any phase rules it still needs. The run uses the retained stage and recorded image. This example resumes the Codex run from the quick start.

```sh
hrns run --sandbox --resume --sandbox-run run-id --sandbox-auth-env OPENAI_API_KEY
```

If the pending run needs its container reconnected or recreated, use `hrns sandbox rebuild --run run-id`. Rebuild requires a valid retained stage and may present a confirmation plan when the container is missing. Keep the stage and recovery record while you still need the work. Use `hrns sandbox clean --run run-id` to view eligible resources for cleanup. In an interactive terminal, review the plan before accepting the prompt. For a scripted cleanup, pass `--confirm` with the exact token from the current preview.

```sh
hrns sandbox rebuild --run run-id
hrns sandbox clean --run run-id
```

## Troubleshoot common failures

The CLI typically prints the message text. The table uses variable names or ellipses where a message includes run-specific details.

| Message or symptom | What to check |
| --- | --- |
| `Docker CLI is not installed.` | Install Docker and confirm `docker --version` works in the same terminal. |
| `Docker engine is not reachable.` | Start Docker Desktop or the Docker daemon and run `docker info`. |
| `Docker is installed but the current user cannot access it.` | Check the active Docker context and that your user has access to its engine. |
| `Sandbox configuration requires … Supply … or rerun in an interactive terminal.` | Check runtime pins and lockfile conflicts. Supply the flags named in the message or answer the required prompts. |
| `The selected Docker base image is unavailable or could not be prepared.` | Check Docker registry access. If you previously set `HARNESS_SANDBOX_IMAGE` to `harness-kit/sandbox:latest`, clear that override to enable automatic setup. In PowerShell, use `Remove-Item Env:HARNESS_SANDBOX_IMAGE` for the current session. |
| `Project manifest inputs could not be read.` | Check the selected root, Git reference and read permissions on project manifests. |
| `Sandbox configuration could not be saved.` | Check available disk space and write access to the project's `.harness-kit` directory. |
| `Sandbox image preparation failed after configuration recovery.` or an image compatibility error | Check the base and component images, required runtime versions, selected runner binary, and Node.js. If the CLI starts and fails on an unknown flag, check the vendor CLI version against the runner adapter. |
| `Docker could not build the requested sandbox runtime image layer.` | Use the image reference from the diagnostic to check registry access with `docker pull`. If the diagnostic mentions certificates, DNS, proxies, or npm, check that part of the build environment. |
| `No runner-scoped sandbox authentication grant is available.` | Check that the named variable is present in the current terminal. On Windows, load the saved user variable into your PowerShell session as shown above. Refresh expired grants before resuming. |
| `Not logged in. Run codex login or set CODEX_API_KEY.` | Check that you are using a current SDK build with Codex credential forwarding. Pass the name of a valid `OPENAI_API_KEY` or `CODEX_API_KEY` with `--sandbox-auth-env`. |
| `Sandbox network blocked (phase): destination` | Read the actual phase and destination in the message or run `diagnose`. Add a rule only if that phase needs the destination. |
| `Sanitized sandbox network events could not be verified.` | Run `hrns sandbox diagnose --run run-id`. A `proxy-audit-failed` entry means the SDK could not verify the proxy's logs or state. Check Docker health before retrying. |
| `proxy-start-failed` or `proxy-exited` in diagnostics | Check whether Docker can start the phase proxy and keep it running. If the agent also failed, use its original error alongside the recorded proxy status. |
| Only `.harness-kit` appears in `/workspace` during initial bootstrap | Compare the project source with the staged copy. A fresh project may have no application files yet. The host maintains orchestration state under `docs/product` separately. |
| `Invalid --sandbox-allow value. Use phase=https://host[:port].` | Check the equals sign, scheme, and host. Use a separate flag for each rule. |
| `Runner "…" is not supported in F001 sandbox mode.` | Select one of the four runners in the credential table. |
| `The requested Git reference could not be resolved in the selected local repository.` | Verify that the ref resolves to a commit in the selected project's local repository. |
| `Multiple pending sandbox runs exist. Select one with --sandbox-run <runId>.` | List the project's runs and resume by ID. |
| `The retained sandbox container no longer exists.` | Inspect the pending run and use `rebuild` after verifying the stage is available. If rebuild asks you to restore the stage, recover it before retrying. |
| `Sandbox delivery paused because these project paths changed locally: …` | Inspect the reported paths and compare the staged changes with your host edits. Preserve both versions and resolve the conflict before resuming. |
| `Patch export does not support binary files: …` | Use a delivery mode that supports binary changes, such as `manual` or `branch`, after reviewing the impact. |

## Developer reference

| Area | Code entry points |
| --- | --- |
| CLI arguments and run setup | [`run-args-parser.ts`](../src/cli/utils/run-args-parser.ts), [`run-service.ts`](../src/cli/services/run-service.ts) |
| Project detection, plan resolution, and provisioning | [`ProjectManifestDetector.ts`](../src/sandbox/configuration/ProjectManifestDetector.ts), [`SandboxConfigurationResolver.ts`](../src/sandbox/configuration/SandboxConfigurationResolver.ts), [`DockerSandboxImageProvisioner.ts`](../src/sandbox/configuration/DockerSandboxImageProvisioner.ts) |
| Stage creation, Docker execution, and network policy | [`SandboxRunCoordinator.ts`](../src/sandbox/SandboxRunCoordinator.ts), [`WorkspaceSnapshotService.ts`](../src/sandbox/WorkspaceSnapshotService.ts), [`DockerSandboxProvider.ts`](../src/sandbox/DockerSandboxProvider.ts), [`PhaseNetworkPolicy.ts`](../src/sandbox/PhaseNetworkPolicy.ts) |
| Feature delivery and retained-run commands | [`SandboxFeatureDeliverySession.ts`](../src/sandbox/delivery/SandboxFeatureDeliverySession.ts), [`sandbox-management-service.ts`](../src/cli/services/sandbox-management-service.ts) |

If you maintain a component source image, the provisioner copies missing components from `/opt/harness-kit/components/<kind>/<name>/rootfs/` inside that image. It checks the prepared image against the runtime plan before reuse. The plan records tool and skill names, so pin their versions when building your component image if reproducibility matters.

Run focused unit and end-to-end checks from the SDK checkout using the repository's check order.

```sh
npm install
npm run lint
npm run build
npm run typecheck
npm run test -- src/sandbox
npm run test:e2e -- sandbox
```

Docker-dependent cases skip when the engine is unavailable. Management tests can use a Docker command test double. For an integration report, include the runner, image reference, failed phase, exact error, and whether Docker-backed cases ran. Share sanitized diagnostics and use the installed vendor CLI version when investigating argument or protocol failures.

For implementation details, see [execution](feature/sandbox/ISOLATED_DOCKER_CLI_EXECUTION.md), [autoconfiguration](feature/sandbox/SANDBOX_AUTOCONFIGURATION.md), [delivery and recovery](feature/sandbox/SANDBOX_DELIVERY.md), and [management](feature/sandbox/SANDBOX_MANAGEMENT.md).
