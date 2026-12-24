# Derived PBB views

Use only requested records and their linked context from the verified canvas or supplied backlog. For combined requests render after successful authoring. Never change records, assign IDs or persist a second canvas. If the source is unavailable, report the missing source and scope.

| Request | Standalone response in the product language |
| --- | --- |
| Visual Canvas | Under `## PBB Canvas`, render a Mermaid flowchart from product through problems, expectations, personas and functionalities to PBIs. Use IDs and short labels. Draw only supported links. Group by functionality for large scopes. Fall back to a table with the same columns when diagrams are unsupported. |
| User stories | Under `## User stories`, render one row per PBI in `PBI | As a | I want | So that` using persona, action/outcome and resolved benefit. |
| ARO | Under `## ARO`, render `PBI | Action | Result | Object` from the item title and outcome. |

Resolve inherited benefits through the parent functionality. Mark missing values unknown and qualify provisional claims with their decision IDs. For orchestrated requests preserve the JSON contract. Return source locators in `evidence` and missing inputs in `gaps`. The caller renders the requested view using this table at participant response time.
