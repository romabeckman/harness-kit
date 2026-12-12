# Harness Kit SDK — Sandbox Mode · MVP

## 1. Product

PBB-Contract: 2
Intent: Permitir desenvolvimento autônomo reproduzível protegendo o ambiente pessoal e o trabalho local.
In scope: Execução isolada, autoconfiguração, continuidade e entrega, gerenciamento. Os quatro incrementos compõem o MVP. A classificação de entrega é comercial e permite empates dentro de cada incremento.
Boundaries: Docker externo, um ambiente por projeto e runners CLI. Ficam fora do MVP a composição entre projetos, runners SDK e a execução de código deliberadamente malicioso. Os comandos descritos são propostas de produto.
Sources:
- S01 — docs/business/intent.md, PURPOSE e CONTEXT. O SDK inicia e retoma fluxos de desenvolvimento autônomo.
- S02 — src/agent-runner/AbstractCliRunner.ts, spawn e buildEnv, e src/agent-runner/codex-cli/CodexCLIRunner.ts, argumentos da CLI. O processo recebe variáveis do host e há opções de execução permissivas.
- S03 — Conversa de descoberta do Sandbox Mode, pedido “como posso criar um modo sandbox para sdk para desenvolvimento mais seguro?”. As respostas constam na seção 9. Q01 a Q18 correspondem a D01 a D18.

## 2. Problems

### PR01 — A execução autônoma pode afetar arquivos e recursos pessoais
Basis: [S02, Q01]

### PR02 — Preparar ferramentas para cada projeto exige escolhas de ambiente
Basis: [Q03, Q04]

### PR03 — Falhas posteriores podem comprometer o progresso acumulado
Basis: [Q08, Q09, Q10]

### PR04 — Recursos persistentes exigem identificação e manutenção
Basis: [Q17]

## 3. Expectations

### EX01 — Executar agentes sem escrita direta no projeto original
Problems: [PR01]
Basis: [S02, Q01]

### EX02 — Iniciar na pasta do projeto sem repetir configurações válidas
Problems: [PR02]
Basis: [Q03, Q04]

### EX03 — Entregar trabalho validado e recuperar tentativas interrompidas
Problems: [PR03]
Basis: [Q08, Q09, Q10]

### EX04 — Identificar, diagnosticar e remover recursos de forma controlada
Problems: [PR04]
Basis: [Q17]

## 4. Personas

### PE01 — Desenvolvedor que opera o hrns
Current activity: Inicia e retoma o desenvolvimento autônomo na pasta de trabalho.
Desired activity: Executar agentes isolados, entregar alterações validadas e administrar ambientes recuperáveis.
Problems: [PR01, PR02, PR03, PR04]
Expectations: [EX01, EX02, EX03, EX04]
Basis: [S01, S03, Q01, Q08, Q17]

## 5. Functionalities

### FN01 — Executar o fluxo em isolamento
Personas: [PE01]
Problems: [PR01]
Expectations: [EX01]
Benefit: Proteger o trabalho local durante a execução.
Basis: [S02, Q01]

### FN02 — Preparar o projeto automaticamente
Personas: [PE01]
Problems: [PR02]
Expectations: [EX02]
Benefit: Reduzir preparação manual e repetir ambientes compatíveis.
Basis: [Q03, Q04]

### FN03 — Entregar e recuperar trabalho por feature
Personas: [PE01]
Problems: [PR03]
Expectations: [EX03]
Benefit: Preservar entregas e evitar perda de progresso.
Basis: [Q08, Q09, Q10]

### FN04 — Administrar ambientes locais
Personas: [PE01]
Problems: [PR04]
Expectations: [EX04]
Benefit: Resolver incidentes sem perder trabalho pendente.
Basis: [Q17]

## 6. Product Backlog

### PBI01 — Diagnosticar o Docker
Functionality: FN01
Persona: PE01
Problem: PR01
Expectation: EX01
Outcome: O hrns identifica Docker ausente, inacessível ou parado, orienta a correção e permite repetir a verificação. Sem interação, retorna erro e não executa no host.
Benefit: FN01
Journey step: 1
Delivery rank: 1
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 1 para validar a proteção inicial, sem distinção comercial entre seus itens.
Basis: [Q01, Q03, Q16]
Decision refs: [Q01, Q03, Q16, Q18]
Refinement state: ready_for_refinement
Next action: Distinguir falhas de instalação, permissão e disponibilidade.

### PBI02 — Escolher a base de trabalho
Functionality: FN01
Persona: PE01
Problem: PR01
Expectation: EX01
Outcome: O desenvolvedor usa a pasta atual, com mudanças locais e arquivos novos permitidos, mesmo sem Git, ou indica uma referência Git. A cópia exclui segredos e acessos externos à pasta.
Benefit: FN01
Journey step: 2
Delivery rank: 1
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 1 para validar a proteção inicial, sem distinção comercial entre seus itens.
Basis: [Q01, Q11]
Decision refs: [Q01, Q11, Q18]
Refinement state: ready_for_refinement
Next action: Especificar exclusões e referência inválida e testar uma pasta sem Git.

### PBI03 — Isolar cada projeto
Functionality: FN01
Persona: PE01
Problem: PR01
Expectation: EX01
Outcome: Cada projeto recebe uma cópia independente no Docker. O agente altera a cópia sem escrita direta no original ou nos demais projetos.
Benefit: FN01
Journey step: 3
Delivery rank: 1
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 1 para validar a proteção inicial, sem distinção comercial entre seus itens.
Basis: [Q01, Q03, Q06, Q13]
Decision refs: [Q01, Q03, Q06, Q13, Q18]
Refinement state: ready_for_refinement
Next action: Verificar dois projetos simultâneos e a indisponibilidade do provedor.

### PBI04 — Autenticar o agente selecionado
Functionality: FN01
Persona: PE01
Problem: PR01
Expectation: EX01
Outcome: A CLI usa o mecanismo seguro disponível sem herdar o ambiente pessoal inteiro. Se necessário, o desenvolvedor recebe instruções de autenticação. Cache, logs e entregas não contêm credenciais.
Benefit: FN01
Journey step: 4
Delivery rank: 1
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 1 para validar a proteção inicial, sem distinção comercial entre seus itens.
Basis: [Q01, Q07, Q15]
Decision refs: [Q01, Q07, Q15, Q18]
Refinement state: ready_for_refinement
Next action: Validar os mecanismos de login e de renovação por CLI.

### PBI05 — Controlar a rede por fase
Functionality: FN01
Persona: PE01
Problem: PR01
Expectation: EX01
Outcome: O operador identifica destinos permitidos e bloqueados por fase. Instalação, chamadas de IA e testes usam somente acessos autorizados. Uma exceção exige decisão explícita do operador.
Benefit: FN01
Journey step: null
Delivery rank: 1
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 1 para validar a proteção inicial, sem distinção comercial entre seus itens.
Basis: [Q01, Q05, Q06]
Decision refs: [Q01, Q05, Q06, Q18]
Refinement state: ready_for_refinement
Next action: Definir matriz de destinos por atividade e verificar transições de fase.

### PBI06 — Executar o workflow protegido
Functionality: FN01
Persona: PE01
Problem: PR01
Expectation: EX01
Outcome: O host coordena o fluxo e apresenta resultados. Claude CLI, Codex CLI, Copilot CLI e Antigravity CLI executam skills e verificações dentro do ambiente. Uma incompatibilidade impede o início e é informada.
Benefit: FN01
Journey step: null
Delivery rank: 1
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 1 para validar a proteção inicial, sem distinção comercial entre seus itens.
Basis: [Q01, Q05, Q06, Q07, Q15]
Decision refs: [Q01, Q05, Q06, Q07, Q15, Q18]
Refinement state: ready_for_refinement
Next action: Validar um fluxo mínimo por CLI e confirmar onde os comandos executam.

### PBI07 — Iniciar na pasta do projeto
Functionality: FN02
Persona: PE01
Problem: PR02
Expectation: EX02
Outcome: Ao executar `hrns run --sandbox`, o desenvolvedor obtém uma configuração inferida dos manifestos, versões e arquivos de dependências, sem init ou Dockerfile prévio.
Benefit: FN02
Journey step: 1
Delivery rank: 2
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 2 para automatizar o preparo, sem distinção comercial entre seus itens.
Basis: [Q01, Q03, Q04, Q11]
Decision refs: [Q01, Q03, Q04, Q11, Q18]
Refinement state: ready_for_refinement
Next action: Definir casos com um runtime, vários manifestos e pasta vazia.

### PBI08 — Resolver lacunas com IA
Functionality: FN02
Persona: PE01
Problem: PR02
Expectation: EX02
Outcome: A IA só participa da configuração quando a detecção é insuficiente ou o preparo falha. Sua proposta passa por validação e não amplia permissões.
Benefit: FN02
Journey step: 2
Delivery rank: 2
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 2 para automatizar o preparo, sem distinção comercial entre seus itens.
Basis: [Q01, Q04, Q05, Q06]
Decision refs: [Q01, Q04, Q05, Q06, Q18]
Refinement state: ready_for_refinement
Next action: Delimitar tentativas, dados disponíveis para análise e saída em falha.

### PBI09 — Completar somente campos obrigatórios
Functionality: FN02
Persona: PE01
Problem: PR02
Expectation: EX02
Outcome: Flags explícitas são respeitadas. O formulário exibe apenas campos obrigatórios ainda sem valor após a resolução automática. Se tudo estiver resolvido, não há perguntas de sandbox.
Benefit: FN02
Journey step: 3
Delivery rank: 2
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 2 para automatizar o preparo, sem distinção comercial entre seus itens.
Basis: [Q01, Q04, Q12]
Decision refs: [Q01, Q04, Q12, Q18]
Refinement state: ready_for_refinement
Next action: Especificar precedência entre preferências, cache e detecção e o erro sem terminal.

### PBI10 — Preparar a imagem do projeto
Functionality: FN02
Persona: PE01
Problem: PR02
Expectation: EX02
Outcome: O ambiente usa uma imagem-base compatível e apenas as ferramentas, skills e CLI selecionadas. Uma nova preparação reutiliza camadas compatíveis.
Benefit: FN02
Journey step: 4
Delivery rank: 2
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 2 para automatizar o preparo, sem distinção comercial entre seus itens.
Basis: [Q01, Q03, Q14, Q15]
Decision refs: [Q01, Q03, Q14, Q15, Q18]
Refinement state: ready_for_refinement
Next action: Verificar reprodutibilidade das versões e mudança de agente.

### PBI11 — Reutilizar configuração validada
Functionality: FN02
Persona: PE01
Problem: PR02
Expectation: EX02
Outcome: O hrns mantém o cache por projeto em `.harness-kit`. Reutiliza configuração válida sem nova consulta à IA e reavalia entradas alteradas ou inválidas.
Benefit: FN02
Journey step: 5
Delivery rank: 2
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 2 para automatizar o preparo, sem distinção comercial entre seus itens.
Basis: [Q01, Q03, Q04, Q13, Q14]
Decision refs: [Q01, Q03, Q04, Q13, Q14, Q18]
Refinement state: ready_for_refinement
Next action: Comparar edições de código, lockfile, runtime e políticas de acesso.

### PBI12 — Preservar o trabalho durante tentativas
Functionality: FN03
Persona: PE01
Problem: PR03
Expectation: EX03
Outcome: Antes de cada feature há um ponto de recuperação. Uma reprovação com retries disponíveis mantém o trabalho para correção no mesmo ambiente.
Benefit: FN03
Journey step: null
Delivery rank: 3
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 3 para preservar entregas e progresso, sem distinção comercial entre seus itens.
Basis: [Q01, Q08, Q10]
Decision refs: [Q01, Q08, Q10, Q18]
Refinement state: ready_for_refinement
Next action: Distinguir nova tentativa, interrupção e falha definitiva.

### PBI13 — Entregar automaticamente por feature
Functionality: FN03
Persona: PE01
Problem: PR03
Expectation: EX03
Outcome: Sem escolha explícita, auto transfere pelo host somente a feature validada. Mudanças locais alheias são preservadas. Conflitos suspendem a entrega sem aplicação parcial e conservam o trabalho.
Benefit: FN03
Journey step: null
Delivery rank: 3
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 3 para preservar entregas e progresso, sem distinção comercial entre seus itens.
Basis: [Q01, Q02, Q06, Q09, Q11]
Decision refs: [Q01, Q02, Q06, Q09, Q11, Q18]
Refinement state: ready_for_refinement
Next action: Definir validações por modo, inclusive quando não há Review, e testar conflito com edição local.

### PBI14 — Revisar antes de aplicar
Functionality: FN03
Persona: PE01
Problem: PR03
Expectation: EX03
Outcome: Em manual, o desenvolvedor vê o diff e pode aprovar ou rejeitar. Sem aprovação, o projeto original permanece intacto.
Benefit: FN03
Journey step: null
Delivery rank: 3
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 3 para preservar entregas e progresso, sem distinção comercial entre seus itens.
Basis: [Q01, Q02, Q06]
Decision refs: [Q01, Q02, Q06, Q18]
Refinement state: ready_for_refinement
Next action: Detalhar retomada após recusa e abrangência do diff.

### PBI15 — Entregar em branch separada
Functionality: FN03
Persona: PE01
Problem: PR03
Expectation: EX03
Outcome: Em branch, a entrega é disponibilizada em referência separada para integração posterior, preservando a área de trabalho atual.
Benefit: FN03
Journey step: null
Delivery rank: 3
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 3 para preservar entregas e progresso, sem distinção comercial entre seus itens.
Basis: [Q01, Q02, Q06, Q11]
Decision refs: [Q01, Q02, Q06, Q11, Q18]
Refinement state: ready_for_refinement
Next action: Especificar tratamento de projeto sem Git e colisão de nomes.

### PBI16 — Exportar um patch
Functionality: FN03
Persona: PE01
Problem: PR03
Expectation: EX03
Outcome: Em patch, o desenvolvedor recebe as diferenças para aplicação posterior, sem aplicação automática no original.
Benefit: FN03
Journey step: null
Delivery rank: 3
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 3 para preservar entregas e progresso, sem distinção comercial entre seus itens.
Basis: [Q01, Q02, Q06]
Decision refs: [Q01, Q02, Q06, Q18]
Refinement state: ready_for_refinement
Next action: Definir destino e cobertura de arquivos novos, removidos e binários.

### PBI17 — Recuperar a base após falha definitiva
Functionality: FN03
Persona: PE01
Problem: PR03
Expectation: EX03
Outcome: Esgotados os retries, o SDK preserva evidências e restaura o último estado validado. Entregas anteriores permanecem. Dependentes ficam bloqueadas e features independentes podem continuar após verificação.
Benefit: FN03
Journey step: null
Delivery rank: 3
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 3 para preservar entregas e progresso, sem distinção comercial entre seus itens.
Basis: [Q01, Q08, Q09, Q10]
Decision refs: [Q01, Q08, Q09, Q10, Q18]
Refinement state: ready_for_refinement
Next action: Validar o cenário com uma entrega, uma falha, uma independente e uma dependente.

### PBI18 — Retomar uma execução interrompida
Functionality: FN03
Persona: PE01
Problem: PR03
Expectation: EX03
Outcome: O desenvolvedor recupera a execução do projeto com alterações pendentes e progresso preservados, sem duplicar entregas concluídas.
Benefit: FN03
Journey step: null
Delivery rank: 3
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 3 para preservar entregas e progresso, sem distinção comercial entre seus itens.
Basis: [Q01, Q08, Q09, Q13]
Decision refs: [Q01, Q08, Q09, Q13, Q18]
Refinement state: ready_for_refinement
Next action: Testar interrupções antes e depois da sincronização.

### PBI19 — Encerrar sem contaminar a próxima execução
Functionality: FN03
Persona: PE01
Problem: PR03
Expectation: EX03
Outcome: Depois da entrega bem-sucedida o ambiente é descartado. Outra execução começa limpa e pode reutilizar o cache. Falha de entrega mantém o trabalho recuperável.
Benefit: FN03
Journey step: null
Delivery rank: 3
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 3 para preservar entregas e progresso, sem distinção comercial entre seus itens.
Basis: [Q01, Q03, Q08]
Decision refs: [Q01, Q03, Q08, Q18]
Refinement state: ready_for_refinement
Next action: Verificar descarte para cada forma de saída.

### PBI20 — Localizar e consultar ambientes
Functionality: FN04
Persona: PE01
Problem: PR04
Expectation: EX04
Outcome: O menu `hrns sandbox` e os subcomandos `list` e `status` permitem identificar projeto, provedor e estado de cada ambiente.
Benefit: FN04
Journey step: null
Delivery rank: 4
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 4 para facilitar a operação, sem distinção comercial entre seus itens.
Basis: [Q01, Q13, Q17]
Decision refs: [Q01, Q13, Q17, Q18]
Refinement state: ready_for_refinement
Next action: Definir filtros e a apresentação de execuções interrompidas.

### PBI21 — Consultar diagnóstico e logs
Functionality: FN04
Persona: PE01
Problem: PR04
Expectation: EX04
Outcome: Com `hrns sandbox diagnose` e `hrns sandbox logs`, o operador distingue falhas de pré-requisito, autenticação e rede sem exposição de segredos.
Benefit: FN04
Journey step: null
Delivery rank: 4
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 4 para facilitar a operação, sem distinção comercial entre seus itens.
Basis: [Q01, Q05, Q07, Q16, Q17]
Decision refs: [Q01, Q05, Q07, Q16, Q17, Q18]
Refinement state: ready_for_refinement
Next action: Definir mensagens e verificar ocultação de dados sensíveis.

### PBI22 — Reconstruir um ambiente
Functionality: FN04
Persona: PE01
Problem: PR04
Expectation: EX04
Outcome: O operador solicita `hrns sandbox rebuild` pelo menu ou comando e é avisado sobre trabalho pendente antes de confirmar qualquer perda.
Benefit: FN04
Journey step: null
Delivery rank: 4
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 4 para facilitar a operação, sem distinção comercial entre seus itens.
Basis: [Q01, Q08, Q14, Q17]
Decision refs: [Q01, Q08, Q14, Q17, Q18]
Refinement state: ready_for_refinement
Next action: Testar cancelamento e reconstrução após alteração de runtime.

### PBI23 — Limpar recursos descartáveis
Functionality: FN04
Persona: PE01
Problem: PR04
Expectation: EX04
Outcome: Em `hrns sandbox clean`, o operador identifica os recursos afetados e deve confirmar qualquer operação que elimine trabalho pendente.
Benefit: FN04
Journey step: null
Delivery rank: 4
Priority status: confirmed
Priority reason: Q18 agrupa este item no incremento 4 para facilitar a operação, sem distinção comercial entre seus itens.
Basis: [Q01, Q08, Q13, Q17]
Decision refs: [Q01, Q08, Q13, Q17, Q18]
Refinement state: ready_for_refinement
Next action: Verificar preservação dos outros projetos e do trabalho não autorizado para remoção.

## 7. Traceability

| PBI | Functionality | Persona | Problem | Expectation | Decisions |
|---|---|---|---|---|---|
| PBI01 | FN01 | PE01 | PR01 | EX01 | Q01, Q03, Q16, Q18 |
| PBI02 | FN01 | PE01 | PR01 | EX01 | Q01, Q11, Q18 |
| PBI03 | FN01 | PE01 | PR01 | EX01 | Q01, Q03, Q06, Q13, Q18 |
| PBI04 | FN01 | PE01 | PR01 | EX01 | Q01, Q07, Q15, Q18 |
| PBI05 | FN01 | PE01 | PR01 | EX01 | Q01, Q05, Q06, Q18 |
| PBI06 | FN01 | PE01 | PR01 | EX01 | Q01, Q05, Q06, Q07, Q15, Q18 |
| PBI07 | FN02 | PE01 | PR02 | EX02 | Q01, Q03, Q04, Q11, Q18 |
| PBI08 | FN02 | PE01 | PR02 | EX02 | Q01, Q04, Q05, Q06, Q18 |
| PBI09 | FN02 | PE01 | PR02 | EX02 | Q01, Q04, Q12, Q18 |
| PBI10 | FN02 | PE01 | PR02 | EX02 | Q01, Q03, Q14, Q15, Q18 |
| PBI11 | FN02 | PE01 | PR02 | EX02 | Q01, Q03, Q04, Q13, Q14, Q18 |
| PBI12 | FN03 | PE01 | PR03 | EX03 | Q01, Q08, Q10, Q18 |
| PBI13 | FN03 | PE01 | PR03 | EX03 | Q01, Q02, Q06, Q09, Q11, Q18 |
| PBI14 | FN03 | PE01 | PR03 | EX03 | Q01, Q02, Q06, Q18 |
| PBI15 | FN03 | PE01 | PR03 | EX03 | Q01, Q02, Q06, Q11, Q18 |
| PBI16 | FN03 | PE01 | PR03 | EX03 | Q01, Q02, Q06, Q18 |
| PBI17 | FN03 | PE01 | PR03 | EX03 | Q01, Q08, Q09, Q10, Q18 |
| PBI18 | FN03 | PE01 | PR03 | EX03 | Q01, Q08, Q09, Q13, Q18 |
| PBI19 | FN03 | PE01 | PR03 | EX03 | Q01, Q03, Q08, Q18 |
| PBI20 | FN04 | PE01 | PR04 | EX04 | Q01, Q13, Q17, Q18 |
| PBI21 | FN04 | PE01 | PR04 | EX04 | Q01, Q05, Q07, Q16, Q17, Q18 |
| PBI22 | FN04 | PE01 | PR04 | EX04 | Q01, Q08, Q14, Q17, Q18 |
| PBI23 | FN04 | PE01 | PR04 | EX04 | Q01, Q08, Q13, Q17, Q18 |

## 8. Assumptions

[]

## 9. Open Questions

### Q01 — O que proteger?
Suggested answer: B com A e D. Proteger ambiente, código e reprodutibilidade.
Rationale: Preservar a autonomia sem expor o ambiente pessoal.
Resolved answer: Isolar arquivos, credenciais e recursos e permitir reproduzir o ambiente. Código deliberadamente malicioso fica fora do MVP.
Human statement: Sugestão: B, incorporando A e D.
Answered by: human
Status: Human validated
Affects: [PR01, EX01, FN01, PE01, PBI01, PBI02, PBI03, PBI04, PBI05, PBI06, PBI07, PBI08, PBI09, PBI10, PBI11, PBI12, PBI13, PBI14, PBI15, PBI16, PBI17, PBI18, PBI19, PBI20, PBI21, PBI22, PBI23]
Impact: Limites de proteção.
Basis: [S03]

### Q02 — Como entregar resultados?
Suggested answer: D com aprovação manual por padrão.
Rationale: Permitir revisão local e automação.
Resolved answer: Oferecer auto, manual, branch e patch. O padrão é auto.
Human statement: D — Configurável  , mas deve se default a auto
Answered by: human
Status: Human validated
Affects: [PBI13, PBI14, PBI15, PBI16]
Impact: Destino e aprovação das alterações.
Basis: [S03]

### Q03 — Como preparar o isolamento?
Suggested answer: C. Abstrair provedores e iniciar com Docker.
Rationale: Permitir a evolução dos provedores sem mudar o fluxo.
Resolved answer: Usar Docker inicialmente. Ao executar hrns run --sandbox na pasta, configurar o projeto e manter o cache em .harness-kit.
Human statement: opção C  , mas deve ter um modo de auto configuração, quero que ao rodar `hrns run --sandbox` dentro de uma pasta configure automaticamente projeto e deixe um cache de configuração em `.harness-kit`
Answered by: human
Status: Human validated
Affects: [PR02, EX02, FN02, PBI01, PBI03, PBI07, PBI10, PBI11, PBI19]
Impact: Entrada do comando e persistência local.
Basis: [S03]

### Q04 — Como inferir a configuração?
Suggested answer: C. Detecção determinística e IA sob demanda.
Rationale: Evitar consumo recorrente de IA para casos conhecidos.
Resolved answer: Detectar por regras primeiro, recorrer à IA diante de lacunas e validar antes de reutilizar.
Human statement: Sugestão: C — Híbrida.
Answered by: human
Status: Human validated
Affects: [PR02, EX02, FN02, PBI07, PBI08, PBI09, PBI11]
Impact: Resolução e reutilização da configuração.
Basis: [S03]

### Q05 — Quando liberar rede?
Suggested answer: C. Permissões adaptativas por fase e exceções por projeto.
Rationale: Instalação, testes e agentes têm necessidades diferentes.
Resolved answer: Restringir destinos por fase, aceitar exceções explícitas e registrar bloqueios sem ampliação autônoma.
Human statement: Sugestão: C — Adaptativa por fase.
Answered by: human
Status: Human validated
Affects: [PBI05, PBI06, PBI08, PBI21]
Impact: Conectividade durante o fluxo.
Basis: [S03]

### Q06 — Onde executar os agentes?
Suggested answer: C. Orquestrar no host e executar agentes no sandbox.
Rationale: Manter o controle da execução fora do ambiente de trabalho.
Resolved answer: O host coordena e controla a entrega. Agentes, skills, alterações e testes executam no sandbox.
Human statement: opção C
Answered by: human
Status: Human validated
Affects: [PBI03, PBI05, PBI06, PBI08, PBI13, PBI14, PBI15, PBI16]
Impact: Separação entre controle e execução.
Basis: [S03]

### Q07 — Como autenticar?
Suggested answer: D. Estratégia híbrida por agente.
Rationale: As CLIs oferecem meios de autenticação diferentes.
Resolved answer: Priorizar intermediação, credenciais temporárias ou login isolado compatível. Solicitar intervenção se necessário.
Human statement: D
Answered by: human
Status: Human validated
Affects: [PBI04, PBI06, PBI21]
Impact: Acesso ao provedor de IA.
Basis: [S03]

### Q08 — Quanto tempo manter o ambiente?
Suggested answer: D. Ambiente por execução, cache persistente e recuperação.
Rationale: Preservar progresso e evitar resíduos entre execuções.
Resolved answer: Reutilizar durante o fluxo, preservar em interrupções ou falhas pendentes e descartar após entrega bem-sucedida.
Human statement: D — Híbrida
Answered by: human
Status: Human validated
Affects: [PR03, EX03, FN03, PE01, PBI12, PBI17, PBI18, PBI19, PBI22, PBI23]
Impact: Retomada e descarte.
Basis: [S03]

### Q09 — Quando sincronizar no modo auto?
Suggested answer: B. Após cada feature validada.
Rationale: Uma falha posterior não deve perder entregas anteriores.
Resolved answer: Sincronizar cada feature concluída e validada de forma independente.
Human statement: opção B
Answered by: human
Status: Human validated
Affects: [PR03, EX03, FN03, PBI13, PBI17, PBI18]
Impact: Unidade de entrega automática.
Basis: [S03]

### Q10 — Como tratar falha definitiva?
Suggested answer: B. Checkpoint e rollback por feature.
Rationale: Impedir que trabalho incompleto contamine features independentes.
Resolved answer: Preservar tentativas durante retries. Esgotados os retries, guardar evidências e restaurar o último estado validado.
Human statement: B — Rollback por feature
Answered by: human
Status: Human validated
Affects: [PR03, EX03, FN03, PBI12, PBI17]
Impact: Continuidade após falha.
Basis: [S03]

### Q11 — Qual estado copiar?
Suggested answer: D. Usar a pasta atual por padrão e permitir referência Git.
Rationale: Atender trabalho local em andamento e projetos sem Git.
Resolved answer: Usar o estado atual, inclusive sem Git, ou uma referência Git explícita, respeitando exclusões de segurança.
Human statement: D — Configurável
Answered by: human
Status: Human validated
Affects: [PBI02, PBI07, PBI13, PBI15]
Impact: Base da cópia isolada.
Basis: [S03]

### Q12 — O que perguntar no terminal?
Suggested answer: null
Rationale: Evitar perguntas sobre preferências opcionais ou já informadas.
Resolved answer: Solicitar apenas dados obrigatórios pendentes em menu ou formulário do hrns.
Human statement: a opções configuráveis se não passadas em flag deve conter um menu/form do hrns para usuário informar somente para o que for obrigatório
Answered by: human
Status: Human validated
Affects: [PBI09]
Impact: Interação durante a configuração.
Basis: [S03]

### Q13 — Como tratar vários projetos?
Suggested answer: C. Compor ambientes com rede compartilhada.
Rationale: Permitir testes integrados entre runtimes diferentes.
Resolved answer: B. Um sandbox independente por projeto no MVP, sem composição automática entre projetos.
Human statement: para mvp B — Sandbox por projeto  menor complexidade inicial
Answered by: human
Status: Human validated
Affects: [PBI03, PBI11, PBI18, PBI20, PBI23]
Impact: Granularidade do isolamento.
Basis: [S03]

### Q14 — Como provisionar imagens?
Suggested answer: D. Imagens-base existentes com camadas dinâmicas.
Rationale: Reduzir manutenção de imagens próprias.
Resolved answer: Selecionar bases adequadas e provisionar apenas runtime, ferramentas, agente e skills necessários, reutilizando camadas compatíveis.
Human statement: D — Híbrida
Answered by: human
Status: Human validated
Affects: [PBI10, PBI11, PBI22]
Impact: Preparação reproduzível.
Basis: [S03]

### Q15 — Quais agentes incluir?
Suggested answer: B. Runners CLI.
Rationale: Limitar a superfície inicial de integração.
Resolved answer: Claude CLI, Codex CLI, Copilot CLI e Antigravity CLI, com compatibilidade validada individualmente.
Human statement: B
Answered by: human
Status: Human validated
Affects: [PBI04, PBI06, PBI10]
Impact: Cobertura inicial de agentes.
Basis: [S03]

### Q16 — Como lidar com Docker indisponível?
Suggested answer: C. Diagnóstico assistido.
Rationale: Evitar instalar software no host automaticamente.
Resolved answer: Docker é pré-requisito externo. Orientar correção e permitir nova verificação. Sem interação, encerrar com erro.
Human statement: C
Answered by: human
Status: Human validated
Affects: [PBI01, PBI21]
Impact: Pré-requisitos locais.
Basis: [S03]

### Q17 — Como administrar os ambientes?
Suggested answer: C. Gestão automática e intervenção opcional.
Rationale: Permitir intervenção sem exigir administração rotineira.
Resolved answer: Oferecer hrns sandbox com menu e subcomandos de consulta, diagnóstico, reconstrução, logs e limpeza.
Human statement: C
Answered by: human
Status: Human validated
Affects: [PR04, EX04, FN04, PE01, PBI20, PBI21, PBI22, PBI23]
Impact: Operação e manutenção.
Basis: [S03]

### Q18 — Qual a ordem comercial?
Suggested answer: A. Quatro incrementos funcionais.
Rationale: Validar a proteção antes de automatizar a preparação, consolidar a entrega e facilitar a administração.
Resolved answer: 1. Execução isolada. 2. Autoconfiguração. 3. Continuidade e entrega. 4. Gerenciamento. Todos integram o MVP.
Human statement: A
Answered by: human
Status: Human validated
Affects: [PBI01, PBI02, PBI03, PBI04, PBI05, PBI06, PBI07, PBI08, PBI09, PBI10, PBI11, PBI12, PBI13, PBI14, PBI15, PBI16, PBI17, PBI18, PBI19, PBI20, PBI21, PBI22, PBI23]
Impact: Ordem entre incrementos, sem preferência comercial interna.
Basis: [S03]
