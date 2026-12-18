# Selective review

1. Start from the supplied case path, changed component, configuration key, rule ID or error signature. Use [Lookup](../SKILL.md#lookup) to locate candidates. Without a usable selector, request scope interactively or return a pending scope decision autonomously. Skip absent directories. Never scan all cases at routine closeout.
2. Check the affected versions, environments and existing references against current evidence. Ask whether a new participant would still need the diagnostic to select a corrective action. A local fix, a successful retry, inactivity or age alone cannot retire a case.
3. Apply the first supported disposition below. For partial coverage, preserve the useful branches and narrow their applicability. If evidence conflicts, preserve the file and identify the missing verification.

| Lifecycle | Evidence required | Action |
| --- | --- | --- |
| `active` | A supported environment still benefits from the check | Keep the case. Update only materially changed guidance. |
| `promoted` | A verified canonical document or automated check covers every applicable branch and guides recovery | Cite the source and verify its instructions. Route any missing knowledge to its authorized owner before promotion. |
| `superseded` | Another applicable diagnostic covers every useful branch | Verify the successor path and merge any unique checks first. Prevent circular references. |
| `obsolete` | The trigger is eliminated across all supported environments | Cite the removal or version boundary and the confirming check. |

## Retire a case

- Apply the [selected mode](../SKILL.md#select-the-mode). Removal requires authorization covering deletion, a recoverable immutable revision containing the exact original file, and resolution of live references. Verify the repository, path and content at that revision. Preserve uncommitted changes. Never commit or publish to manufacture recovery evidence.
- Check known inbound links in affected records. Redirect them to verified guidance within the owning writer's authority. If references cannot be verified or repaired, retain the file. Recheck the file for concurrent changes immediately before removal. Delete only the reviewed file when every gate passes.
- If retirement is proven but removal is pending, keep the file. With metadata write authority, set `Lifecycle` to the supported disposition and add the reason, evidence and replacement locator when applicable under `Evidence`. Reuse existing entries on replay. With read-only access report the proposed change. Reassess retained cases on the next matching event and restore `active` when the diagnostic becomes applicable again.
- Report the action actually taken and the recovery locator for any removal. Keep approval decisions and unsupported operations pending in the caller's existing record. Never create an archive directory, index or periodic cleanup job.
