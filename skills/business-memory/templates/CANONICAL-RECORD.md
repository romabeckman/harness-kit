# Refund eligibility

```memory
{"id":"rule:payment-refund","type":"rule","scopes":["payment","order"],"tags":["refund"],"edges":[{"target":"capability:payment","relation":"governs"}],"routing":{"payment":{"read":"must"},"order":{"read":"optional","when":"Change affects payment refunds"}}}
```

## PURPOSE
Which business decisions this rule informs.

## KNOWLEDGE
- **R1** `[Effective]`: Refund requests within 7 calendar days of settlement are eligible for automated reversal.
- **R2** `[Pending delivery: change:chg-004]`: Partial refunds must preserve original tax proration and block duplicate reversal IDs.
- **R3** `[Exception]`: Chargeback-locked transactions cannot be refunded through self-service.
- *Prior baseline*: `wave1-rev-101` required manual finance ticket approval for all partial refunds.

## EVIDENCE
- `repo:<repository>@<revision>:<path>#<record-id>` — what this source supports.

## OPEN QUESTIONS
Material gaps only; omit if none.

## REFERENCES
- `[Related canonical record](relative/path.md)`
