---
doc_type: feature
domain: package
stack: [TypeScript, Node.js]
node_id: "feature:sdk_package"
tags: [package, npm, build, exports]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
updated: "2026-12-14"
---

```graph
{"node_id":"feature:sdk_package","domain":"package","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/index.ts","src/frontend/cli/run.ts"],"registration_files":["package.json","scripts/build-compatibility-entries.cjs","scripts/clean-dist.cjs"],"reference_files":[],"code_files":["tsconfig.json","tsconfig.build.json","src/downstream/orchestrator/utils/PromptTemplate.ts"],"test_files":["tests/unit/t01-scaffold.test.ts","tests/unit/t15-public-api.test.ts","tests/unit/t35-source-reorganization.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"contract:npm-package-surface","type":"contract","label":"SDK package surface","definition":"Package metadata that selects the published version, public entry, and included files.","aliases":[]},{"id":"capability:package-distribution","type":"capability","label":"SDK package distribution","definition":"Build and expose the npm package's public API and command-line entries.","aliases":[]},{"id":"rule:prepublish-hook","type":"rule","label":"Prepublish hook","definition":"The package manifest's configured build and test sequence for the prepublishOnly lifecycle script.","aliases":[]},{"id":"contract:package-build","type":"contract","label":"Package build inputs and output","definition":"The TypeScript build configuration and package script that produce the distribution files.","aliases":[]}],"claims":[{"id":"claim:package-version-and-exports","subject":"contract:npm-package-surface","relation":null,"object":null,"statement":"package.json sets version 0.12.0, exposes dist/index.js and dist/index.d.ts from the root export, and allows dist plus README.md in the package.","kind":"observation","status":"supported","evidence":[{"kind":"configuration","source":"package.json","locator":"version, exports['.'], and files","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:package-public-entries","subject":"capability:package-distribution","relation":"exposes","object":"contract:npm-package-surface","statement":"The root export selects dist/index.js for require and dist/index.d.ts for types; hrns and harness-kit both select dist/cli/run.js, with dist/server/index.js retained as the direct server entry.","kind":"observation","status":"supported","evidence":[{"kind":"configuration","source":"package.json","locator":"exports['.'] and bin","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:prepublish-script","subject":"capability:package-distribution","relation":"constrained_by","object":"rule:prepublish-hook","statement":"The prepublishOnly script is configured as npm run build && npm test.","kind":"observation","status":"supported","evidence":[{"kind":"configuration","source":"package.json","locator":"scripts.prepublishOnly","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:build-distribution","subject":"capability:package-distribution","relation":"depends_on","object":"contract:package-build","statement":"The build removes the previous dist directory, runs TypeScript compilation, then generates dist/cli/run.js and dist/server/index.js compatibility wrappers and copies phase prompts to dist/downstream/orchestrator/prompts; tsconfig.build.json scopes compilation to src and excludes tests.","kind":"observation","status":"supported","evidence":[{"kind":"configuration","source":"package.json","locator":"scripts.build","snapshot":null},{"kind":"configuration","source":"tsconfig.build.json","locator":"compilerOptions.rootDir, compilerOptions.outDir, include, exclude","snapshot":null},{"kind":"code","source":"scripts/clean-dist.cjs","locator":"dist cleanup before compilation","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# SDK PACKAGE
Defines the publication surface of `@romabeckman/hrns` for npm.

## OVERVIEW
The package manifest sets `@romabeckman/hrns` to version `0.12.0`. Its exports map exposes the compiled CommonJS entry and declarations; the publish allowlist contains `dist` and `README.md`.

## FOLDER STRUCTURE

```text
sdk/
+-- src/
|   +-- frontend/cli/    # CLI implementation
|   +-- downstream/      # Orchestrator and HTTP server
|   +-- infrastructure/  # Runners, persisted state, and settings
|   +-- shared/          # Cross-layer helpers
|   +-- index.ts         # Stable public facade
+-- scripts/build-compatibility-entries.cjs # Generates legacy dist entry paths
```

The npm config with prepublishOnly gate is package.json. tsconfig.build.json is scoped to src/**/* and excludes tests. The build removes the previous dist directory before compilation, copies prompts to dist/downstream/orchestrator/prompts and generates dist/cli/run.js and dist/server/index.js compatibility entries. README.md provides package documentation.

## MAIN CONCEPTS

### Package configuration
- **Exports Map**: Exposes a single `.` entry, forcing callers through the public index.
- **Files Whitelist**: Explicitly lists `dist` and `README.md` to prevent publishing test artifacts.

## HOW TO CONFIGURE PACKAGE EXPORTS

### Prerequisites
1. Ensure the build pipeline works correctly, including copying phase prompt templates to `dist/downstream/orchestrator/prompts` and generating the direct CLI and server entries.
2. Ensure you have `package.json` properly configured.

### Steps
1. Add explicit `exports` map.
2. Define the `files` array.

**CORRECT:** single "." entry — forces callers through the public index.

```json
{"exports":{".":{"require":"./dist/index.js","types":"./dist/index.d.ts"}}}
```

**WRONG:** no exports field — allows deep imports to private modules.

```json
{"main":"dist/index.js"}
```

## PARAMETERS / CONFIGURATIONS

| Name | Type | Required | Description | Default |
|------|------|----------|-------------|---------|
| `name` | string | Yes | Scoped package name for npm registry | `@romabeckman/hrns` |
| `version` | string | Yes | Manifest package version | `0.12.0` |
| `exports["."].require` | string | Yes | CJS entry via `exports` map | `./dist/index.js` |
| `files` | string[] | Yes | Tarball whitelist | `["dist", "README.md"]` |

## BEST PRACTICES
REQUIRED: Keep `exports` map as the authoritative entry point.
REQUIRED: Add new public exports only through `src/index.ts`.
PROHIBITED: Committing the `dist/` directory to source control.

## REFERENCES
- [**SDK_CORE.md**](../orchestration/SDK_CORE.md): Public API surface compiled into `dist/`.
- [**SDK_STATE.md**](../orchestration/SDK_STATE.md): High-level state mutation methods included in the published package.
- [**SDK_AGENT_RUNNER.md**](../agents/SDK_AGENT_RUNNER.md): Agent Runner error types included in the published package.
- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): CJS-only exports boundary decision.
- [**TESTS.md**](../../adr/TESTS.md): Testing strategy and commands.
