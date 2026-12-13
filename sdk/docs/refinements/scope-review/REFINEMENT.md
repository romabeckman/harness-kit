# Harness Kit SDK — Cobertura do escopo e recuperação de omissões

## 1. Product

PBB-Contract: 2

Intent: Permitir que o operador saiba se o comportamento aprovado foi entregue e que o orchestrator recupere omissões comprovadas de forma autônoma.

In scope: Verificar cobertura planejada no BOOTSTRAP e cobertura efetiva após MEMORY. Incorporar complementos, controlar recorrência, preservar evidências e decidir se a execução pode seguir para DEPLOY.

Boundaries: BOOTSTRAP ocorre uma vez. A revisão global é obrigatória em todos os modos de desenvolvimento. Ficam fora melhorias não solicitadas, decisões de negócio inferidas pelo agente e a revisão humana posterior por Developer ou QA.

Sources:
- S01 — Pedido inicial do operador. “Problema a resolver é que ao concluir ficam faltando ou deixou de desenvolver partes do escopo original”.
- S02 — Alerta sobre recorrência. “outro problema que é sempre adicionar mais features sempre que passa pelo SCOPE_REVIEW”.
- S03 — Decisões da sessão de refinamento reproduzidas na seção 9, com as substituições identificadas em cada resposta.
- S04 — `docs/business/intent.md`, seções CONTEXT e BUSINESS OBJECTIVES. Execução autônoma, retomada e controle de entrega pelo operador.
- S05 — Fluxo anterior em `src/orchestrator/phases/TransitionHandler.ts` e `MemoryHandler.ts`. A fila esgotada conduz à memória e daí ao deploy.
- S06 — Referências do SDK em `src/orchestrator/utils/PhaseFileUtils.ts` (getPlanningSource), `src/orchestrator/HarnessOrchestrator.ts` (run), `src/settings/DefaultSettings.ts` (bootstrap) e `src/orchestrator/services/TddOutputService.ts` (arquivo temporário).

### Fluxo aprovado

Após o refinamento, quando habilitado, o BOOTSTRAP verifica a cobertura inicial. Cada feature percorre PLANNING, DEVELOPMENT e a política de REVIEW do modo selecionado. TRANSITION envia a próxima feature ao PLANNING. Quando a fila se esgota, MEMORY consolida o trabalho antes de SCOPE_REVIEW. Cada lote complementar volta ao PLANNING sem reinicializar o produto.

| Resultado da revisão | Features propostas | Efeito esperado |
|---|---|---|
| COMPLETE | Nenhuma | Seguir a política configurada de DEPLOY, inclusive quando desativado. |
| INCOMPLETE com saldo e correção inédita ou distinta | Uma ou mais válidas | Incorporar um lote, consumir um rework e voltar ao PLANNING. |
| INCOMPLETE sem saldo | Nenhuma | Registrar pendências, preservar o backlog e encerrar em HALTED sem deploy. |
| Pendência comprovada sem progresso possível | Nenhuma elegível | Registrar a recorrência, impedir repetição equivalente e encerrar incompleto sem deploy. |
| Falha técnica ou resultado inválido | Nenhum lote válido | Preservar a fase para resume. Não consumir rework por falha. |

Uma ambiguidade isolada fica registrada para revisão humana posterior e não impede a entrega. Uma pendência comprovada continua pendente mesmo quando não há outra estratégia elegível.

### Exemplo de comunicação da rodada

O agente grava `docs/product/.BACKLOG-<UUID>.json` no caminho fornecido pelo SDK. O exemplo assume que o domínio `report_management` já existe. O segundo objetivo menciona dois domínios, mas declara uma única dependência formal.

```json
{
  "status": "INCOMPLETE",
  "features": [
    {
      "title": "Exportar relatórios em CSV",
      "objectives": "Complementar @report_management com exportação CSV que preserve os filtros aplicados.",
      "domain": "report_export",
      "agent": "backend",
      "priority": "HIGH",
      "dependencies": ["report_management"]
    },
    {
      "title": "Disponibilizar exportação na tela de relatórios",
      "objectives": "Usar @report_export na tela de @report_management sem alterar a visualização atual.",
      "domain": "report_export_ui",
      "agent": "frontend",
      "priority": "HIGH",
      "dependencies": ["report_export"]
    }
  ]
}
```

Somente o SDK incorpora o lote ao `BACKLOG.md`. O arquivo temporário contém o resultado operacional, enquanto `docs/product/SCOPE_REVIEW.md` guarda a memória privada da fase. As decisões da seção 9 explicam a evolução do formato. Prevalece o fluxo acima.

## 2. Problems

### PR01 — O backlog termina com partes do escopo original ainda ausentes

Basis: [S01, S05]

### PR02 — Revisões sucessivas podem gerar trabalho repetido ou ampliar o escopo

Basis: [S02]

## 3. Expectations

### EX01 — Identificar omissões e distinguir entrega completa de escopo pendente

Problems: [PR01]

Basis: [S01, Q01, Q05]

### EX02 — Corrigir omissões sem repetir tentativas equivalentes ou ultrapassar o limite

Problems: [PR02]

Basis: [S02, Q04, Q06, Q07]

## 4. Personas

### PE01 — Desenvolvedor ou responsável pelo produto que opera o Harness Kit

Current activity: Delega a execução e precisa conferir o resultado para encontrar partes esquecidas.

Desired activity: Acompanhar o que foi coberto, permitir correções autônomas e retomar pendências sem perder o histórico.

Problems: [PR01, PR02]

Expectations: [EX01, EX02]

Basis: [S01, S02, S04]

## 5. Functionalities

### FN01 — Validar a cobertura do planejamento

Personas: [PE01]

Problems: [PR01]

Expectations: [EX01]

Benefit: Encontrar requisitos sem destino no backlog inicial.

Basis: [Q01, Q02, Q08, Q09, Q16]

### FN02 — Verificar a entrega global

Personas: [PE01]

Problems: [PR01]

Expectations: [EX01]

Benefit: Avaliar comportamentos observáveis após a consolidação da memória.

Basis: [Q01, Q03, Q12, Q13]

### FN03 — Recuperar comportamentos omitidos

Personas: [PE01]

Problems: [PR02]

Expectations: [EX02]

Benefit: Complementar a entrega sem desfazer avaliações anteriores.

Basis: [Q02]

### FN04 — Consultar o histórico de cobertura

Personas: [PE01]

Problems: [PR02]

Expectations: [EX02]

Benefit: Evitar a repetição de correções ou propostas já descartadas.

Basis: [Q10, Q11]

### FN05 — Controlar a conclusão e a retomada

Personas: [PE01]

Problems: [PR01, PR02]

Expectations: [EX01, EX02]

Benefit: Limitar correções e preservar a visibilidade sobre pendências.

Basis: [Q04, Q05]

## 6. Product Backlog

Os passos ordenam o uso dentro de cada funcionalidade. A prioridade comercial permanece pendente porque o refinamento definiu o comportamento e a sequência operacional sem comparar o valor de entrega dos itens.

### PBI01 — Conferir a cobertura planejada no início

Functionality: FN01

Persona: PE01

Problem: PR01

Expectation: EX01

Outcome: Na única execução do BOOTSTRAP, confrontar os requisitos aprovados com os PBIs e as features propostas. Cada comportamento elegível deve ter destino identificável. Distinguir omissão de adiamento, exclusão e alteração aprovada.

Benefit: Detectar uma obrigação perdida antes de iniciar desenvolvimento.

Journey step: 1

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S01, Q01, Q02, Q08, Q09, Q16]

Decision refs: [Q01, Q02, Q08, Q09, Q16]

Refinement state: ready_for_refinement

Next action: Validar um PBI agrupado com outros e um requisito ausente do refinamento.

### PBI02 — Revisar a entrega após a consolidação da memória

Functionality: FN02

Persona: PE01

Problem: PR01

Expectation: EX01

Outcome: Havendo próxima feature, TRANSITION mantém o fluxo para PLANNING. Esgotado o backlog, MEMORY encaminha para SCOPE_REVIEW em todos os modos, inclusive quando a gravação de memória for dispensada. A revisão considera o produto inteiro em cada rodada.

Benefit: Evitar que o fim da fila seja interpretado como prova de entrega.

Journey step: 1

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S01, Q01, Q02, Q03, Q12, Q13]

Decision refs: [Q01, Q02, Q03, Q12, Q13]

Refinement state: ready_for_refinement

Next action: Verificar o caminho com várias features e a execução quick.

### PBI03 — Determinar o que falta entregar

Functionality: FN02

Persona: PE01

Problem: PR01

Expectation: EX01

Outcome: Comparar comportamentos aprovados com o que está disponível, independentemente do status COMPLETED. Investigar evidências insuficientes no código e nos testes. Registrar cobertura, pendência comprovada ou incerteza. Uma exclusão humana prevalece sobre o texto anterior.

Benefit: Resgatar omissões sem transformar dúvida em obrigação.

Journey step: 2

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S01, Q01, Q03, Q06, Q08, Q09, Q12, Q13, Q16]

Decision refs: [Q01, Q03, Q06, Q08, Q09, Q12, Q13, Q16]

Refinement state: ready_for_refinement

Next action: Comparar uma omissão inequívoca, uma exclusão deliberada e uma evidência contraditória.

### PBI04 — Selecionar correções que tragam progresso

Functionality: FN03

Persona: PE01

Problem: PR02

Expectation: EX02

Outcome: Confrontar candidatas com a origem, os achados anteriores e o comportamento já entregue. Rejeitar duplicatas e melhorias. Para reincidência, registrar causa e justificar a nova estratégia. Não abrir outra tarefa equivalente.

Benefit: Evitar trabalho repetido ou fora do escopo.

Journey step: 1

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S02, Q02, Q06, Q07, Q08, Q09, Q10, Q16]

Decision refs: [Q02, Q06, Q07, Q08, Q09, Q10, Q16]

Refinement state: ready_for_refinement

Next action: Verificar uma recorrência com nova evidência e outra sem progresso.

### PBI05 — Incorporar um lote de features complementares

Functionality: FN03

Persona: PE01

Problem: PR02

Expectation: EX02

Outcome: O agente entrega as propostas no JSON exclusivo da rodada. O SDK valida todas antes de publicar, preserva registros anteriores e gera IDs sequenciais. Converte domínios em dependências por ID. Uma retomada não duplica o lote nem a cobrança de rework.

Benefit: Manter o backlog consistente e retornar diretamente ao planejamento.

Journey step: 2

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S02, Q02, Q04, Q06, Q07, Q17, Q18, Q19, Q20, Q21, Q22, Q23, Q24, Q25]

Decision refs: [Q02, Q04, Q06, Q07, Q17, Q18, Q19, Q20, Q21, Q22, Q23, Q24, Q25]

Refinement state: ready_for_refinement

Next action: Verificar lote com referências internas, domínio duplicado, arquivo ausente e interrupção após a gravação.

### PBI06 — Planejar a correção com seu objetivo funcional

Functionality: FN03

Persona: PE01

Problem: PR02

Expectation: EX02

Outcome: Em toda invocação de PLANNING, carregar Objectives quando preenchido junto à fonte de planejamento e às dependências. Usar o objetivo no desenho tático e nos cenários de teste, sem consultar a memória privada da revisão. Manter o funcionamento com backlog legado.

Benefit: Preservar a intenção da correção até as tarefas de desenvolvimento.

Journey step: 3

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S02, Q02, Q08, Q19, Q20, Q24, Q25]

Decision refs: [Q02, Q08, Q19, Q20, Q24, Q25]

Refinement state: ready_for_refinement

Next action: Validar 1.000 e 1.001 caracteres, objetivo ausente em feature antiga e referência contextual sem dependência.

### PBI07 — Conservar evidências entre rodadas

Functionality: FN04

Persona: PE01

Problem: PR02

Expectation: EX02

Outcome: Manter a memória exclusiva em docs/product/SCOPE_REVIEW.md. O agente inicial cria o registro e o incremental reavalia o todo com base nele. Manter uma sessão compartilhada até o fim da execução. Após interrupção, escolher o agente pelo documento e iniciar nova sessão.

Benefit: Reconhecer achados anteriores sem depender da sessão do provedor.

Journey step: 1

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S02, Q03, Q06, Q07, Q10, Q11, Q13, Q14, Q15, Q16, Q19]

Decision refs: [Q03, Q06, Q07, Q10, Q11, Q13, Q14, Q15, Q16, Q19]

Refinement state: ready_for_refinement

Next action: Validar criação, atualização, compactação e retomada com histórico de rejeições.

### PBI08 — Limitar rodadas de complementação

Functionality: FN05

Persona: PE01

Problem: PR02

Expectation: EX02

Outcome: Permitir um limite próprio independente do retrabalho por feature. Com o padrão de dois, a avaliação inicial pode gerar um lote, a segunda pode gerar outro e a terceira apenas verifica o resultado. Um lote com várias features consome uma unidade.

Benefit: Controlar custo e impedir ciclos indefinidos.

Journey step: 1

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S02, Q02, Q04, Q05, Q07, Q17, Q21, Q23]

Decision refs: [Q02, Q04, Q05, Q07, Q17, Q21, Q23]

Refinement state: ready_for_refinement

Next action: Comparar os limites padrão, herdado e explícito e conferir o consumo após resume.

### PBI09 — Encerrar com resultado verificável

Functionality: FN05

Persona: PE01

Problem: PR01

Expectation: EX01

Outcome: Com cobertura completa, seguir à fase DEPLOY e respeitar a configuração de entrega. Com lacunas comprovadas ao esgotar o limite ou sem progresso possível, registrar escopo incompleto e impedir deploy. Incerteza sem evidência de obrigação fica disponível para revisão humana posterior.

Benefit: Distinguir entrega verificada de encerramento com pendências.

Journey step: 2

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S01, Q01, Q02, Q04, Q05, Q06, Q07, Q12, Q16, Q18, Q21, Q23]

Decision refs: [Q01, Q02, Q04, Q05, Q06, Q07, Q12, Q16, Q18, Q21, Q23]

Refinement state: ready_for_refinement

Next action: Validar os resultados da tabela de transições, inclusive a última rodada bem-sucedida.

### PBI10 — Retomar a revisão interrompida

Functionality: FN05

Persona: PE01

Problem: PR01

Expectation: EX01

Outcome: Depois de falha técnica, hrns run com resume retorna à fase SCOPE_REVIEW, com sessão nova, histórico recuperado e orçamento preservado. Depois de esgotar o limite, permitir continuação mediante aumento explícito sem zerar o consumo.

Benefit: Retomar o trabalho sem repetir o Bootstrap ou perder correções.

Journey step: 3

Delivery rank: null

Priority status: pending

Priority reason: S03 define a operação, sem estabelecer prioridade comercial relativa para este resultado.

Basis: [S01, Q04, Q05, Q10, Q14, Q15, Q17, Q18, Q20, Q22, Q23]

Decision refs: [Q04, Q05, Q10, Q14, Q15, Q17, Q18, Q20, Q22, Q23]

Refinement state: ready_for_refinement

Next action: Simular parada antes e depois de incorporar o lote e distinguir falha de limite funcional.

## 7. Traceability

| PBI | Functionality | Persona | Problem | Expectation | Decisions |
|---|---|---|---|---|---|
| PBI01 | FN01 | PE01 | PR01 | EX01 | Q01, Q02, Q08, Q09, Q16 |
| PBI02 | FN02 | PE01 | PR01 | EX01 | Q01, Q02, Q03, Q12, Q13 |
| PBI03 | FN02 | PE01 | PR01 | EX01 | Q01, Q03, Q06, Q08, Q09, Q12, Q13, Q16 |
| PBI04 | FN03 | PE01 | PR02 | EX02 | Q02, Q06, Q07, Q08, Q09, Q10, Q16 |
| PBI05 | FN03 | PE01 | PR02 | EX02 | Q02, Q04, Q06, Q07, Q17, Q18, Q19, Q20, Q21, Q22, Q23, Q24, Q25 |
| PBI06 | FN03 | PE01 | PR02 | EX02 | Q02, Q08, Q19, Q20, Q24, Q25 |
| PBI07 | FN04 | PE01 | PR02 | EX02 | Q03, Q06, Q07, Q10, Q11, Q13, Q14, Q15, Q16, Q19 |
| PBI08 | FN05 | PE01 | PR02 | EX02 | Q02, Q04, Q05, Q07, Q17, Q21, Q23 |
| PBI09 | FN05 | PE01 | PR01 | EX01 | Q01, Q02, Q04, Q05, Q06, Q07, Q12, Q16, Q18, Q21, Q23 |
| PBI10 | FN05 | PE01 | PR01 | EX01 | Q04, Q05, Q10, Q14, Q15, Q17, Q18, Q20, Q22, Q23 |

## 8. Assumptions

[]

## 9. Open Questions

As 25 perguntas foram respondidas. As sugestões registram as alternativas originais. Quando uma resposta revisa parte de uma decisão, os demais requisitos permanecem vigentes.

### Q01 — Quando realizar a revisão de cobertura?

Suggested answer: D. Na geração do backlog e ao esgotá-lo.

Rationale: Previne perdas na decomposição e detecta omissões na entrega sem repetir a análise global por feature.

Resolved answer: Validar o planejamento no BOOTSTRAP inicial e a entrega após cada esgotamento do backlog.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI01, PBI02, PBI03, PBI09]

Impact: Frequência das duas verificações.

### Q02 — Como tratar as lacunas identificadas na revisão final?

Suggested answer: D. Criar features complementares e pedir intervenção diante de ambiguidades.

Rationale: Preserva as avaliações das features concluídas.

Resolved answer: Executar BOOTSTRAP uma vez. Sem próxima feature, TRANSITION segue para MEMORY e depois SCOPE_REVIEW. Adicionar complementos e voltar ao PLANNING ou encerrar pelo fluxo de entrega. Q16 revê a intervenção humana.

Human statement: D, BootstrapHandler executa somente uma vez. Ao SCOPE_REVIEW executar e identificar lacunas e adicionar novas features volta a fase de planejamento, se não finaliza. Deve executar após memory, memory consolida toda informação até o momento e então passa para SCOPE_REVIEW.

Answered by: human

Status: Human validated

Affects: [PBI01, PBI02, PBI04, PBI05, PBI06, PBI08, PBI09]

Impact: Ordem das fases e preservação do trabalho.

### Q03 — Qual deve ser a abrangência da análise do SCOPE_REVIEW?

Suggested answer: D. Análise progressiva com investigação dirigida.

Rationale: Evita carregar o projeto inteiro quando há evidência suficiente.

Resolved answer: Confrontar escopo, refinamento, backlog e memória. Consultar código e testes para esclarecer cobertura ausente, parcial, ambígua ou contraditória. Usar modelo e esforço efetivos de bootstrap por provedor, inclusive personalizações. Separar os reworks globais.

Human statement: D e outro ponto importante, o rework exclusivo para SCOPE_REVIEW evitando loop infinitos e usar mesma configuração do bootstrap mapeado em DefaultSettings.ts

Answered by: human

Status: Human validated

Affects: [PBI02, PBI03, PBI07]

Impact: Profundidade da revisão e perfil de execução.

### Q04 — Como configurar o limite de reworks do SCOPE_REVIEW?

Suggested answer: D. Flag própria com fallback para maxReworks.

Rationale: Permite controlar o custo global separadamente.

Resolved answer: Usar --scope-review-reworks, depois --reworks ou maxReworks efetivo, com padrão 2. Persistir contador independente. Cada lote incorporado consome uma unidade, independentemente do número de features.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI05, PBI08, PBI09, PBI10]

Impact: Orçamento por execução retomável.

### Q05 — O que fazer quando o limite de reworks do SCOPE_REVIEW for atingido e ainda existirem lacunas?

Suggested answer: D. Interromper sem deploy e permitir retomada com limite maior.

Rationale: Evita sinalizar sucesso indevido.

Resolved answer: Exibir escopo incompleto e pendências, impedir deploy e preservar histórico e consumo para resume com novo limite explícito.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI08, PBI09, PBI10]

Impact: Resultado da entrega incompleta.

### Q06 — Qual deve ser a fronteira de atuação do SCOPE_REVIEW?

Suggested answer: D. Exigir necessidade, rastreabilidade e deduplicação semântica.

Rationale: Evita a expansão artificial do backlog.

Resolved answer: Aceitar requisitos explícitos ou implicitamente indispensáveis com origem e ausência comprovadas. Excluir preferências técnicas, melhorias e otimizações não solicitadas. Comparar com implementação, features e histórico. Zero lacunas é válido.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI03, PBI04, PBI05, PBI07, PBI09]

Impact: Elegibilidade de complementos.

### Q07 — Como tratar uma lacuna recorrente?

Suggested answer: D. Reavaliar evidência, causa e estratégia.

Rationale: Evita repetir uma correção sem progresso.

Resolved answer: Manter a identidade da lacuna. Encerrar resolução ou falso positivo com justificativa. Só admitir nova correção com evidência concreta e estratégia distinta. Sem progresso, cessar tentativas equivalentes e preservar a pendência comprovada.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI04, PBI05, PBI07, PBI08, PBI09]

Impact: Recorrência e interrupção por falta de progresso.

### Q08 — Qual deve ser a fonte de verdade do escopo?

Suggested answer: D. Hierarquia com decisões humanas e escopo original antes do refinamento.

Rationale: Impede que documentos gerados expandam o pedido.

Resolved answer: Decisões humanas explícitas posteriores prevalecem. REFINEMENT.md tem precedência sobre SCOPE.md. Backlog, memória, código e testes fornecem evidências. Uma feature criada autonomamente não autoriza outra por si só.

Human statement: `REFINEMENT.md`  tem prioridade sobre `SCOPE.md`, na fase de PlanningHandler o escopo é refinado com humano e documento `REFINEMENT.md`  é gerado

Answered by: human

Status: Human validated

Affects: [PBI01, PBI03, PBI04, PBI06]

Impact: Precedência das fontes.

### Q09 — Como tratar requisitos presentes no SCOPE.md e ausentes no REFINEMENT.md?

Suggested answer: D. Recuperar omissões inequívocas sem conflito.

Rationale: Protege contra perda durante o refinamento.

Resolved answer: Respeitar remoções, adiamentos e alterações humanas. Recuperar requisito original claramente omitido e compatível. Usar SCOPE.md quando não houver refinamento. Tratar ambiguidade conforme Q16.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI01, PBI03, PBI04]

Impact: Reconciliação de divergências.

### Q10 — Como persistir o resultado do SCOPE_REVIEW?

Suggested answer: D. Documento incremental consolidado.

Rationale: Permite reconhecer decisões e lacunas após resume.

Resolved answer: Manter docs/product/SCOPE_REVIEW.md com resumo, matriz de cobertura, registro de lacunas, correções, candidatos rejeitados e histórico das rodadas.

Human statement: D salvando dentro da pasta `docs/product`

Answered by: human

Status: Human validated

Affects: [PBI04, PBI07, PBI10]

Impact: Continuidade da avaliação.

### Q11 — Como controlar o crescimento do SCOPE_REVIEW.md?

Suggested answer: D. Compactar antes de arquivar, com limite de 20 mil caracteres por documento.

Rationale: Retém contexto útil nas revisões seguintes.

Resolved answer: Somente SCOPE_REVIEW cria, atualiza, compacta e arquiva sua memória. Preservar integralmente pendências e recorrências, resumir resoluções e rejeições com IDs, motivos e referências recuperáveis. Arquivar detalhes antigos se a compactação não bastar.

Human statement: D gerenciado somente na fase SCOPE_REVIEW

Answered by: human

Status: Human validated

Affects: [PBI07]

Impact: Tamanho e responsabilidade pela memória.

### Q12 — Em quais modos de execução o SCOPE_REVIEW deverá ser executado?

Suggested answer: D. Ativar por padrão com opção de desativar.

Rationale: A sugestão permitia reduzir custo sob escolha do operador.

Resolved answer: Obrigatório em todos os modos de desenvolvimento, inclusive quick, sem flag de desativação. A política de deploy existente continua válida.

Human statement: em todos os modos de execução, essa é uma fase qualidade de entrega

Answered by: human

Status: Human validated

Affects: [PBI02, PBI03, PBI09]

Impact: Garantia de qualidade em todos os modos.

### Q13 — Quem deverá executar o SCOPE_REVIEW?

Suggested answer: D. Segundo agente adversarial quando houver candidatas.

Rationale: A sugestão buscava contestar expansões de escopo.

Resolved answer: Selecionar um dos dois agentes por rodada. Sem SCOPE_REVIEW.md, o inicial cria a matriz. Com o documento, o incremental revisita o escopo inteiro, compara correções e atualiza a memória. Prompts distintos e mesmo perfil de bootstrap.

Human statement: 2 agentes, primeiro quando não há documento `SCOPE_REVIEW.md` e segundo agent para quando existir o documento `SCOPE_REVIEW.md`. Aqui a sessão deve ser salva e reutilizada

Answered by: human

Status: Human validated

Affects: [PBI02, PBI03, PBI07]

Impact: Escolha do agente pela existência da memória.

### Q14 — Como compartilhar a sessão entre os dois agentes?

Suggested answer: D. Sessão persistente recuperável pelo documento.

Rationale: A continuidade reduz repetição de contexto.

Resolved answer: Guardar a sessão somente em memória durante a execução, como em executeDevelopment. Ao interromper, iniciar nova sessão na retomada e recuperar o contexto documental.

Human statement: sessão somente durante a execução, se interromper deve começar uma nova. exemplo emDevelopmentHandler.ts em executeDevelopment que guarda a sessão

Answered by: human

Status: Human validated

Affects: [PBI07, PBI10]

Impact: Duração da sessão.

### Q15 — Como tratar a identidade da sessão entre os dois agentes?

Suggested answer: A. Compartilhar uma única sessão.

Rationale: Mantém o contexto entre revisões do mesmo produto.

Resolved answer: Compartilhar a sessão global entre agente inicial e incremental na mesma execução. Preservá-la nas transições entre features, sem vinculá-la ao ID ativo.

Human statement: A

Answered by: human

Status: Human validated

Affects: [PBI07, PBI10]

Impact: Continuidade entre rodadas.

### Q16 — Como tratar lacunas que exigem decisão humana?

Suggested answer: D. Prosseguir com lacunas comprovadas e parar quando restarem ambiguidades.

Rationale: Permitia prosseguir com trabalho independente.

Resolved answer: Manter o fluxo autônomo. Registrar incertezas para avaliação posterior com Developer ou QA, sem pedir decisão nem bloquear só por ambiguidade. Corrigir lacunas comprovadas até resolver ou atingir o limite, respeitando Q07. Substitui a intervenção de Q02, Q07 e Q09.

Human statement: Isso é problema semântico que em `SCOPE_REVIEW` e não poderá ser resolvido, dependendo da LLM em execução. o processo é autonomo e cabe o humano revisar posteriormente com developer ou qa.  `SCOPE_REVIEW` identifica as lacunas e adiciona features para resolver até não haver mais ou ao limite de 2 rework de escopo

Answered by: human

Status: Human validated

Supersedes: [Q02, Q07, Q09]

Affects: [PBI01, PBI03, PBI04, PBI07, PBI09]

Impact: Autonomia diante de incerteza semântica.

### Q17 — Como tratar falhas técnicas do próprio SCOPE_REVIEW?

Suggested answer: D. Usar o tratamento técnico existente, independente do rework.

Rationale: Uma falha técnica não entrega uma correção.

Resolved answer: Reutilizar as proteções do HarnessOrchestrator de 500 iterações globais e limite 3 de repetições consecutivas da fase. Sem política nova de retry. Persistir a fase antes de executar e retomá-la no resume sem consumir rework por erro.

Human statement: já existem limites no HarnessOrchestrator.ts, em caso de alguma falha técnica. no proximo `hrns` com resume continua da fase SCOPE_REVIEW.

Answered by: human

Status: Human validated

Affects: [PBI05, PBI08, PBI10]

Impact: Recuperação de falhas técnicas.

### Q18 — Quem será responsável por adicionar as features ao BACKLOG.md?

Suggested answer: D. SDK valida e incorpora propostas do agente de forma idempotente.

Rationale: Evita duplicar trabalho após uma interrupção.

Resolved answer: O agente escreve um arquivo diretamente. O SDK nunca usa a resposta textual da LLM para decidir a transição ou incorporar features. Preservar validação e idempotência conforme Q22 e Q23.

Human statement: D, agente não pode retornar output da LLM, sempre deve escrever um documento diretamente.

Answered by: human

Status: Human validated

Affects: [PBI05, PBI09, PBI10]

Impact: Canal de comunicação por arquivo.

### Q19 — Como estruturar o documento de comunicação entre agente e SDK?

Suggested answer: D. Arquivo SCOPE_REVIEW-OUTPUT.json separado e rastreável.

Rationale: Separava o resultado operacional da memória.

Resolved answer: A proposta intermediária de leitura direta de SCOPE_REVIEW.md pelo Planning foi substituída por Objectives. Adicionar a coluna opcional após Title em BACKLOG.md, até 1.000 caracteres, obrigatória para complementos. Carregá-la sempre que preenchida, inclusive em continuação. Aceitar backlogs antigos. SCOPE_REVIEW.md é exclusivo da revisão.

Human statement: Ao escrever **`SCOPE_REVIEW.md`**  na próxima execução do PlanningHandler.ts deve ler diretamente o documento + outros documentos para gerar tacticalDesignFile, **`SCOPE_REVIEW.md`** deve ser parecido com documento de rework. vamos no cenário mais simples e direto. | nesse caso para simplificar, vamos adicionar campo novo em BACKLOG.md para descrever os objetivos. essa nova coluna limitada a 1000 caracteres e preenchida na fase de **`SCOPE_REVIEW`**  assim será carregado sempre se houver informação. SCOPE_REVIEW.md vira uma memória da fase **`SCOPE_REVIEW`** somente. assim simplificamos a comunicação e desenvolvimento

Answered by: human

Status: Human validated

Affects: [PBI05, PBI06, PBI07]

Impact: Contexto disponível ao planejamento.

### Q20 — Quem deve escrever as novas features no BACKLOG.md?

Suggested answer: D. Agente escreve diretamente e SDK compara antes e depois.

Rationale: Protege as features anteriores e valida as novas.

Resolved answer: A escrita direta foi aceita nesta etapa e substituída em Q22. Permanecem a preservação dos registros anteriores, IDs sequenciais, domínios únicos, dependências válidas, objetivos obrigatórios, estado NOT_STARTED, zero reworks e scores vazios.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI05, PBI06, PBI10]

Impact: Integridade do backlog oficial.

### Q21 — Como executar o SCOPE_REVIEW quando o limite de reworks estiver esgotado?

Suggested answer: D. Última avaliação diagnóstica com proteção do backlog.

Rationale: Verifica a última correção sem autorizar nova rodada.

Resolved answer: Executar avaliação final, registrar pendências na memória e verificar que o backlog permaneceu intacto. COMPLETE permite seguir para DEPLOY. INCOMPLETE impede deploy. O status operacional passa ao JSON em Q23.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI05, PBI08, PBI09]

Impact: Última verificação sem consumo adicional.

### Q22 — Como proteger o backlog contra alterações indevidas ou interrupções durante o SCOPE_REVIEW?

Suggested answer: D. Backup temporário em disco e restauração no resume.

Rationale: A sugestão protegia contra escrita parcial pelo agente.

Resolved answer: O SDK fornece um caminho temporário exclusivo. O agente propõe somente inclusões e o SDK incorpora o lote validado. Substitui a escrita direta de Q20. O formato Markdown temporário foi revisto em Q23.

Human statement: criar um .BACKLOG-{has}].md temporário e sdk via script adicionar. parecido com que ocorre em src\orchestrator\services\TddOutputService.ts: const temporaryPath = `${this.path}.${randomUUID()}.tmp`

Answered by: human

Status: Human validated

Supersedes: [Q20]

Affects: [PBI05, PBI10]

Impact: Separação entre proposta e publicação.

### Q23 — Qual formato utilizar no arquivo temporário?

Suggested answer: A. Markdown com todas as colunas e IDs gerados pelo agente.

Rationale: Reaproveitaria o parser do backlog.

Resolved answer: Usar .BACKLOG-<UUID>.json no diretório do produto, com status e features. SDK valida, resolve IDs, converte em Markdown, grava o lote e limpa o temporário em finally. Substitui apenas o formato de Q22 e o canal do status de Q21.

Human statement: nesse caso, um json. será mais simples de trabalhar um json temporário e popular no md. `const temporaryPath = join(productDir, `.BACKLOG-${randomUUID()}.json`)`

Answered by: human

Status: Human validated

Supersedes: [Q22, Q21]

Affects: [PBI05, PBI08, PBI09, PBI10]

Impact: Contrato temporário por rodada.

### Q24 — Como tratar dependências entre novas features da mesma rodada?

Suggested answer: C. Usar domain e resolver IDs no SDK.

Rationale: Permite referenciar features ainda sem ID definitivo.

Resolved answer: Usar domain único por feature. Resolver dependencies contra domínios existentes e do mesmo lote, convertendo-os em IDs no Markdown. Objectives pode contextualizar outros domínios.

Human statement: C, domain é único para cada feature. Mas o atributo objectives pode referencias outro domain e relacionar a dependencia

Answered by: human

Status: Human validated

Affects: [PBI05, PBI06]

Impact: Relações entre features.

### Q25 — Como tratar referências a domínios dentro de objectives?

Suggested answer: D. Validar @domain e reservar dependencies para relações formais.

Rationale: Evita dependências artificiais.

Resolved answer: O SDK valida cada @domain contra os domínios conhecidos, inclusive os do lote. Somente dependencies define a ordem formal. Uma referência contextual pode aparecer sem dependência correspondente.

Human statement: D

Answered by: human

Status: Human validated

Affects: [PBI05, PBI06]

Impact: Separação entre contexto e ordem de execução.

## Frontend Screens & Visualization

Não há telas novas de frontend neste escopo. O operador acompanha pelo fluxo do orchestrator o resultado da cobertura, os reworks utilizados e as pendências que impediram o deploy.
