---
id: package-relocation-installed-smoke
source_hypothesis_id: package-relocation-installed-smoke
revision: 1
status: ready
profile: packaging
tags: [package, smoke, packaging]
affected_features: ["feature:sdk_package"]
---

## Target and prerequisites

- Target: Clean-built `@romabeckman/hrns` tarball (`npm pack`) unpacked/installed into an isolated directory outside the repository.
- Prerequisites: `npm run build` completed cleanly; `dist/index.js`, `dist/cli/run.js`, `dist/server/index.js`, and `dist/downstream/orchestrator/prompts/` present.

## Scenario steps (Given / When / Then)

1. **Given** a fresh tarball built from `sdk/` via `npm pack`, **When** unpacked into a separate directory with runtime dependencies, **Then** `require('@romabeckman/hrns')` loads the public facade with non-empty exports.
2. **Given** the same isolated install, **When** running `node <pkg>/dist/cli/run.js --help`, **Then** the CLI prints the usage banner and exits `0` (and `dist/server/index.js` resolves).

## Verified runtime evidence

- 2026-12-17 Mode D verification: `npm pack` produced `romabeckman-hrns-0.12.0.tgz` (516.4 kB, 947 files); isolated unpack verified `EXPORTS: 57` and `dist/cli/run.js --help` output (`@romabeckman/harness-kit — autonomous orchestrator`, exit 0).
