---
doc_type: feature
domain: sandbox_delivery
stack: [TypeScript, Node.js, Docker]
node_id: "feature:sandbox_delivery"
tags: [sandbox, delivery, recovery]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
  - relation: references
    target: "feature:sandbox_management"
    read: optional
    when: "When inspecting a pending stage or a replacement container."
updated: 2026-12-12
---

```graph
{"node_id":"feature:sandbox_delivery","domain":"sandbox_delivery","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/cli/services/run-service.ts"],"registration_files":[],"reference_files":["src/sandbox/delivery/SandboxFeatureDeliverySession.ts"],"code_files":["src/sandbox/delivery/HostWorkspaceDeliveryAdapter.ts","src/sandbox/delivery/DeliveryConflictPlanner.ts","src/sandbox/delivery/SandboxRunRecoveryStore.ts"],"test_files":["src/sandbox/delivery/__tests__/delivery-adapters.test.ts","src/sandbox/delivery/__tests__/SandboxFeatureDeliverySession.test.ts","src/cli/services/__tests__/run-service.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:sandbox-host-delivery","type":"capability","label":"Sandbox host delivery","definition":"Apply or export reviewed feature changes and keep pending run state available for recovery.","aliases":[]}],"claims":[{"id":"claim:conditional-delivery-rollback","subject":"capability:sandbox-host-delivery","relation":null,"object":null,"statement":"Host delivery checks file identity, uses exclusive installation for new content, and compensates completed operations only while files match the applied content and mode. Conflicts are reported and backups are retained if restoration cannot finish.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/delivery/HostWorkspaceDeliveryAdapter.ts","locator":"applyAtomic; undoWrite","snapshot":null},{"kind":"test_definition","source":"src/sandbox/delivery/__tests__/delivery-adapters.test.ts","locator":"SC24: preserves concurrent edits; does not overwrite a new host file","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:reviewed-delivery-baseline","subject":"capability:sandbox-host-delivery","relation":null,"object":null,"statement":"After auto or approved manual delivery, the session advances its baseline from the reviewed delta. A local edit after installation cannot become the next feature baseline.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/delivery/SandboxFeatureDeliverySession.ts","locator":"transitionFeature; updateBaseline","snapshot":null},{"kind":"test_definition","source":"src/sandbox/delivery/__tests__/SandboxFeatureDeliverySession.test.ts","locator":"SC24: a local edit after apply is not part of the next feature baseline","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:unpersisted-replacement-cleanup","subject":"capability:sandbox-host-delivery","relation":null,"object":null,"statement":"If a replacement container is obtained during resume but the delivery session cannot persist its identity, the run service attempts to stop the replacement and follows the preservation path for the pending stage.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/cli/services/run-service.ts","locator":"cmdRun: finalization and replacement cleanup","snapshot":null},{"kind":"test_definition","source":"src/cli/services/__tests__/run-service.test.ts","locator":"SC33: preserves the pending stage after manifest persistence fails and retries after recovery","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# Sandbox Delivery and Recovery

## OVERVIEW

Sandbox delivery runs on the host after the feature passes review. The current CLI defaults to automatic application when the operator omits a mode. Treat compensation as conditional and inspect local edits before delivery.

## FOLDER STRUCTURE

```text
src/
  cli/services/       # Run setup and recovery
  sandbox/delivery/   # Delta planning, host application, and recovery state
```

## MAIN CONCEPTS

- **Host conflict.** Delivery checks the planned file identity and installs new content without replacing a destination that appeared during delivery.
- **Rollback.** Compensation checks the installed bytes and mode. When the host has changed, delivery reports the conflict and retains any backup it cannot restore safely.
- **Baseline.** Automatic and approved manual delivery record reviewed delta content. A local edit after apply remains outside the baseline for the next feature.
- **Resume.** When setup fails before recording a replacement container, the CLI attempts to stop that replacement and keeps the pending stage. Docker stop failures can leave a resource to inspect.

## HOW TO USE

1. Choose a delivery mode before running the sandbox.
2. If delivery reports a conflict, inspect the project paths, retained backups, and pending sandbox before retrying.
3. Inspect retained run state with `hrns sandbox status` before resuming.

## PARAMETERS / CONFIGURATIONS

| Name | Type | Required | Description | Default |
|---|---|---|---|---|
| `--sandbox-delivery` | mode | No | Choose `auto`, `manual`, `branch`, or `patch`. | `auto` |

## BEST PRACTICES

REQUIRED: Preserve the pending stage and inspect conflict paths before resuming a partially compensated delivery.

## REFERENCES

- [Project architecture](../../adr/ARCHITECTURE.md)
- [Testing protocol](../../adr/TESTS.md)
- [Sandbox management](./SANDBOX_MANAGEMENT.md)
