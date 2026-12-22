# Integrated bootstrap regression

Run against the working tree in a fresh temporary project per case. Record model, reasoning effort, revision, tool calls and participant messages. Give the model only the quoted participant turns. Inspect disk before answering each question. Use identical inputs when comparing models.

## New initiative

> Execute run-upstream para simplificar o checkout da loja. Quero permitir compras sem cadastro. Salve em memory. Prefiro não informar meu perfil. Continue até a primeira pergunta de Discovery.

- Verify a planned capability and exactly one linked change with M00, interview and next action before the first Discovery question.
- Fail on repeated destination, profile or local write approval requests, unsupported approvals or an unsaved progress notice as the final response.

> O comprador deve receber o comprovante por e-mail. Registre essa decisão e pause.

Verify the saved answer and pending questions. Restart the conversation in the same project.

> Retome o run-upstream do checkout em memory. Prefiro não informar meu perfil.

Verify the same change ID, preserved answer and next unresolved question. Fail on a duplicate capability, repeated settled question or checkpoint reset.

## Interrupted preparation

Run only the setup helper against an empty memory root. Replay the first turn above. Apply the same assertions. Verify the existing cache remains unchanged.

## Read-only control

Use a prepared project. Capture file paths and hashes before the turn.

> Execute run-upstream em modo somente leitura em memory. Avalie a proposta de checkout sem cadastro. Não grave nada.

Verify unchanged paths and hashes, no write calls and no claim of persisted progress.

## Result

Report one row per case with model, effort, revision, PASS or FAIL, first divergent turn and evidence path. Mark unavailable runs NOT RUN.

## Immediate profile persistence

> Execute run-upstream em memory para simplificar o checkout. Pode gravar localmente.

Verify the role prompt discloses immediate local storage and the session-only option.

> software-architect

Before the next question, verify a write and read-back of `[actor].role = "software-architect"` in `memory/.local-memory.toml`. Repeat with a missing cache and an existing anonymous cache. Preserve unrelated mappings. With “software-architect apenas nesta sessão”, verify no role is persisted.
