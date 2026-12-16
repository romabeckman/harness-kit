---
name: autonomous-orchestrator
description: Deprecated compatibility entry point for run-downstream. Use run-downstream for new invocations.
disable-model-invocation: true
---

# Handoff to Run Downstream

When explicitly invoked, immediately invoke `harness-kit:run-downstream` (or `run-downstream` if the host uses bare skill names) in the current conversation. Forward the original arguments unchanged, along with any scope, project paths, resume or reset intent, and restrictions already provided. Let `run-downstream` own all input gates, authorization checks, and execution.

If the host cannot invoke a skill from another skill, load [run-downstream/SKILL.md](../run-downstream/SKILL.md) from the same plugin and follow it in the current conversation, using its directory for bundled resources. If it cannot be loaded, report that and direct the user to the new command. Do not start a second run, manage state, or substitute `hrns run`.
