# Plano de desenvolvimento do run-downstream — v1

Proposta para as skills do Harness. O SDK fica fora desta mudança.

## Objetivo

Reescrever `run-downstream` como ponto de entrada da equipe técnica. Conectar a intenção de negócio ao desenvolvimento, escolher a menor rota suficiente e reconciliar resultados. Preservar o uso independente das skills de execução.

## Limites da v1

Concentrar a jornada técnica em `skills/run-downstream/` e extrair o mapeamento local para a nova skill `skills/local-memory/`. Preservar os contratos de `tdd-orchestrator`, `scope-refinement`, `autonomous-orchestrator` e `project-memory`. Limitar as demais alterações à integração do cache, ao registro da skill, ao guia compartilhado e à entrada e encerramento do upstream. Preservar a descoberta de produto das fases 00–08.

## Fronteiras

- **Upstream** encerra após emitir o handoff verificado. Alinhar a [fase 09](../skills/run-upstream/references/phases/09-handoff.md) e o [contrato de handoff](../skills/run-upstream/references/handoff-contract.md). Preservar as fases 00–08. A aprovação do pacote não inicia desenvolvimento, mesmo com pedido de continuação na sessão de upstream.
- **Downstream** começa por invocação explícita de `run-downstream`. A equipe técnica pode usar outra sessão, identidade ou máquina. O pacote deve ser recuperável sem histórico da conversa.
- **Execução** pertence à skill selecionada. Somente [autonomous-orchestrator](../skills/autonomous-orchestrator/SKILL.md) controla o backlog operacional, a máquina de estados, os ciclos de revisão e o retrabalho da rota completa.
- **Memória** pertence a `project-memory` no projeto e a `business-memory` no negócio. A ponte transmite referências e evidências. Não mantém uma segunda cópia do checkpoint.

## Guia compartilhado de responsabilidades

Criar `skills/shared/workflow-boundaries.md` como referência única dos dois `SKILL.md`, sem novo agente ou skill. Consultar antes do bootstrap e quando mudar a intenção, inclusive na retomada. Classificar pelo resultado solicitado.

| Resultado pretendido | Responsável |
|---|---|
| Descoberta, Lean Inception, regras de negócio, prototipação para validação, PBB, prioridade comercial e handoff | `run-upstream` |
| Arquitetura da solução, refinamento técnico, implementação de design aprovado, correção, testes, revisão, implantação autorizada e reconciliação | `run-downstream` |
| Explicação ou consulta à memória autorizada | Ambas podem responder sem iniciar execução |

Se a intenção for ambígua, perguntar qual resultado o usuário deseja. Em pedido misto, separar as partes e prosseguir somente com o trabalho independente autorizado da competência atual. Se o pedido inteiro pertencer à outra skill, orientar antes de criar estado, escrever ou delegar. Preservar o progresso e aguardar invocação explícita. Nunca iniciar a outra skill automaticamente.

**Modelo de orientação**

> [Orientação de fluxo] <Resultado solicitado> pertence a <skill> porque <motivo específico>.
>
> Para prosseguir, invoque <comando com a change verificada, quando disponível>.
>
> <Trabalho preservado, pendência e condição de retomada, quando aplicável.>

**Aceite**

- Solicitar implementação no upstream indica `run-downstream` sem iniciar desenvolvimento. Pedir um protótipo para validar a experiência no downstream indica `run-upstream`. Implementar o protótipo aprovado permanece no downstream.
- Alterar uma regra de negócio durante a execução pausa a parte afetada e orienta revisão no upstream. Uma pergunta sobre a regra permite resposta direta.
- Verificar o acesso ao guia pelas duas skills nos pacotes instalados. O manifesto Gemini enumera skills por nome. Se algum pacote omitir `shared/`, usar um único arquivo em `skills/run-downstream/references/workflow-boundaries.md` e ajustar ambos os links sem duplicar o guia.

## Nova skill local-memory

Centralizar a resolução dos vínculos entre IDs de projeto, diretórios locais e raiz da Business Memory. Permitir uso independente para configurar uma máquina, verificar vínculos ou corrigir caminhos após mover um repositório, sem iniciar nenhuma jornada.

| Responsável | Contrato |
|---|---|
| `local-memory` | Resolver e verificar caminhos, ler e escrever os dois caches, proteger a exclusão do Git e apontar vínculos ausentes, conflitantes ou desatualizados. |
| `business-memory` | Manter a identidade federada, as relações entre mudanças e projetos e a política de perfil. Fornecer os IDs e repositórios esperados. Delegar a persistência das preferências já validadas pelo protocolo de ator. |
| `project-memory` | Manter arquitetura, testes, documentação e índices técnicos do projeto. |
| `run-upstream` e `run-downstream` | Solicitar a resolução na entrada, apresentar escolhas e obter decisões. A jornada determina o escopo e verifica a autoridade para cada ação. |

### Operações propostas

| Operação | Entrada e efeito |
|---|---|
| `resolve` | A partir da raiz autorizada e de eventuais IDs esperados, retornar caminhos candidatos e lacunas sem gravar. Funciona antes de a raiz de negócio ser conhecida. |
| `check` | Validar caches, identidade disponível e coerência entre os sentidos. Distinguir vínculo ausente de conflito e não alterar arquivos. |
| `setup` | Criar apenas o cache e a proteção de Git autorizados para uma raiz já validada. Preservar preferências existentes. |
| `link` | Registrar ou corrigir uma associação confirmada, conferir ambos os lados e relatar persistência parcial. Não alterar outros projetos. |

Na implementação, manter a seleção de operação em `skills/local-memory/SKILL.md`, os esquemas TOML e de resposta JSON em `references/` e as operações determinísticas em `scripts/`. Documentar a operação, os caminhos resolvidos por ID, as evidências de identidade, as lacunas e os arquivos alterados no resultado. O resolvedor nunca seleciona uma change nem concede acesso. Se a entrada for um projeto sem vínculo, devolver a lacuna ao chamador sem depender de uma consulta prévia à Business Memory.

## Bootstrap compartilhado — vínculo local nos dois sentidos

Permitir que uma pessoa abra o frontend, o backend ou a própria Business Memory e recupere o contexto sem depender da sessão de quem preparou o handoff. As duas jornadas usam o mesmo resolvedor. O downstream acrescenta a seleção dos projetos de execução. A consulta ao guia de responsabilidades precede qualquer configuração.

### Contrato proposto para os arquivos locais

| Local | Conteúdo | Quem gerencia |
|---|---|---|
| `<projeto>/.local-memory.toml` | Caminho para a Business Memory e ID federado do próprio projeto | `local-memory` |
| `<business-root>/.local-memory.toml` | Preferências locais existentes e caminhos por ID federado | `local-memory` |
| `00-project-status/projects/<project-key>.md` | Identidade compartilhada, repositório e referências técnicas conforme o [contrato de federação](../skills/business-memory/references/STATE-RULES.md#project-record-and-federation) | `business-memory` pelo fluxo existente |

Exemplo proposto para `pedidos-web/.local-memory.toml` em uma máquina com três repositórios irmãos.

```toml
[business_memory]
path = "../business-memory"

[project]
id = "project:pedidos-web"
```

Trecho correspondente em `business-memory/.local-memory.toml`, preservando a tabela opcional de perfil e as demais chaves existentes.

```toml
[projects."project:pedidos-web"]
path = "../pedidos-web"

[projects."project:pedidos-api"]
path = "../pedidos-api"
```

Proposta para a v1: um vínculo ativo por raiz de projeto. Resolver cada caminho em relação ao arquivo que o contém. Preferir caminhos relativos, aceitar absolutos quando necessário, inclusive entre volumes. Não criar configuração global. Não gravar credenciais, dados pessoais, mudança ativa ou permissões nos vínculos. Excluir os dois caches do Git e dos índices compartilhados.

### Ordem de descoberta e decisões

1. **Identificar a entrada.** Localizar a raiz autorizada do projeto a partir da pasta aberta, inclusive em subpastas. Usar os limites do workspace e os indicadores do projeto. Em monorepo com mais de uma raiz plausível, pedir a seleção. Nunca criar um cache acidental em `src/`.
2. **Resolver a Business Memory antes do perfil.** Priorizar destino explícito ou arquivo de mudança, contexto verificado da sessão, raiz de negócio aberta e, por fim, vínculo local do projeto. Verificar acesso e orientação da raiz de negócio. Um `docs/.digest.md` técnico não comprova essa identidade. Se houver conflito, distinguir uso nesta sessão de substituição persistente. Não sobrescrever o vínculo por inferência.
3. **Recuperar a entrada sem cache.** Se faltar a raiz, perguntar onde está a Business Memory. Aceitar um caminho local ou fonte já acessível. No downstream, oferecer trabalho independente quando o escopo permitir. Uma `change` indisponível continua pendente. Não inicializar uma nova memória dentro do código para contornar a ausência. No upstream, preservar a preparação existente para criação intencional.
4. **Ler a memória.** Validar o cache da raiz de negócio se existir. Reutilizar perfil, recusa ou preferência de não responder segundo o [protocolo de ator](../skills/business-memory/references/INDEX-RULES.md#local-actor-role). O perfil é opcional. A ausência do cache não impede consulta. No downstream, validar a mudança informada ou apresentar as elegíveis relacionadas ao projeto. Se a associação for inconclusiva, pedir seleção sem descartar outras mudanças.
5. **Resolver apenas os projetos necessários.** Usar os IDs da mudança e do escopo selecionado. Comparar cada registro federado com o checkout atual, destinos fornecidos e mapeamentos válidos. Conferir identidade do repositório, referências técnicas e revisão quando disponível. Se faltar identidade, pedir confirmação. Não associar por nome de pasta apenas.
6. **Completar caminhos ausentes.** Solicitar uma raiz comum autorizada ou caminhos individuais. Examinar somente candidatos pertinentes no diretório indicado. Se faltar um checkout, informar qual repositório obter ou conectar. Para projeto novo, resolver o destino e a criação autorizada antes de registrar o vínculo. Não clonar, escolher branch ou criar diretórios automaticamente.
7. **Confirmar separadamente os efeitos.** Exibir ID, caminho resolvido, função do projeto e lacunas. Permitir uso somente nesta sessão. Distinguir guardar vínculos, autorizar desenvolvimento nos destinos e sincronizar resultados. Reutilizar decisões explícitas válidas. A seleção do frontend como ponto de entrada não autoriza escrita no backend.
8. **Persistir e verificar.** Delegar a `local-memory` apenas as operações locais autorizadas. Validar cada destino antes de gravar e reler os vínculos nos dois sentidos. O desenvolvimento mantém a raiz de negócio como entrada somente leitura. O responsável pelo estado operacional, quando necessário, deve ser um projeto autorizado. Prosseguir para a verificação arquitetural por projeto.

### Exemplo de primeira execução a partir do frontend

> Abri o projeto `pedidos-web` e encontrei sua memória técnica. Onde está a Business Memory da equipe? Vou usá-la para identificar as mudanças disponíveis e os projetos envolvidos.

Após selecionar `change:cancelamento-pedido` e localizar os dois repositórios, apresentar a decisão de persistência.

> Conferi os repositórios `pedidos-web` e `pedidos-api`. A mudança exige os dois. Deseja guardar os vínculos locais para iniciar pelo frontend ou pelo backend nas próximas sessões? Também posso usar os caminhos apenas nesta sessão.

Na execução seguinte, informar os vínculos reaproveitados, pedir somente dados ou autorizações ausentes e pular a entrevista arquitetural onde as definições forem suficientes.

### Compatibilidade e recuperação

Extrair a lógica de [local_memory.py](../skills/business-memory/scripts/local_memory.py) para a nova skill. Manter o caminho antigo como adaptador de compatibilidade, preservando argumentos, JSON e códigos de saída da inicialização e de `--check`. Substituir o [protocolo atual do cache](../skills/business-memory/references/INDEX-RULES.md#local-user-cache) por uma referência à nova skill. Manter o catálogo de papéis na origem. Separar a resolução de caminhos da validação de perfil para impedir dependência circular. Validar que o setup independente da Business Memory continua funcionando.

| Condição | Resultado esperado |
|---|---|
| Cache antigo apenas com perfil ou vazio | Aceitar sem migração obrigatória. Adicionar apenas os vínculos confirmados, preservando outras preferências. |
| Diretório movido, ID divergente ou destino inacessível | Invalidar somente a associação afetada. Mostrar o conflito e solicitar correção ou uso temporário. |
| Cache inválido, rastreado pelo Git, apontado por link simbólico ou sem proteção adequada | Preservar o arquivo, ignorar seus valores e explicar a recuperação. Não seguir caminhos não autorizados. |
| Consulta, simulação ou recusa de persistência | Não alterar caches, regras de exclusão, índices ou estado de desenvolvimento. |
| Falha na segunda gravação ou alteração concorrente | Gravar atomicamente por arquivo, comparar a versão lida e verificar o resultado. Informar qual lado ficou pendente. Na repetição, completar apenas o lado ausente após revalidação. |
| Checkout independente sem Business Memory | Continuar pelo escopo técnico autorizado, sem vínculo fictício ou sincronização de negócio. |

## Jornada mínima

| Etapa | Ação | Saída |
|---|---|---|
| Bootstrap | Resolver início ou retomada, origem, projetos e permissões. Reutilizar o cache local como pista e perguntar apenas o que faltar. Perfil opcional. Aplicar a [validação de destinos](../skills/run-downstream/references/development-workspace.md) antes de gravar ou delegar. | Projetos autorizados separados da memória de negócio |
| Análise | Recuperar o escopo, avaliar impacto técnico, decisões pendentes, risco e dependências. Reaproveitar análises válidas. | Critérios de aceite, referências, rota recomendada e motivo |
| Execução | Delegar apenas o trabalho necessário pela matriz abaixo. Respeitar limites de análise ou planejamento sem iniciar código. | Evidência verificável ou pendência identificada |
| Reconciliação | Conferir o resultado com o aceite e registrar o que resta por projeto e PBI, quando aplicável. | Resultado técnico, situação da memória e próxima ação |

Não exigir oficina de arquitetura, planejamento formal, criação de `docs/product/` ou confirmação repetida para uma correção já autorizada e bem definida.

### Contexto e arquitetura sob demanda

Para uma `change`, recuperar a revisão pelo grafo da Business Memory e aplicar a elegibilidade do handoff. Usar a síntese da Lean Inception para entender objetivo, MVP e restrições. Ler apenas os PBIs selecionados pelo [contrato do PBB](../skills/pbb-design/references/output-contract.md), regras, evidências e protótipos aplicáveis. Manter itens adiados fora da execução. Uma chamada direta com ID não autoriza preencher lacunas de negócio. Para escopo técnico independente, dispensar change, PBB e sincronização de negócio.

Em cada projeto, consultar `docs/.digest.md` → `docs/.graph.json` → `must_read` e opcionais aplicáveis → ADRs e fontes direcionadas quando necessário. Ausência de documento opcional não bloqueia nem reduz a avaliação.

| Cenário | Decisão antes de executar |
|---|---|
| Projeto novo | Recuperar restrições estratégicas do upstream. Definir no downstream a solução mínima, stack, testes e destinos. |
| Módulo ou manutenção | Herdar arquitetura e testar o impacto local. Reabrir somente decisões afetadas. |
| Serviço, microserviço ou função | Verificar contratos, dados, consumidores e implantação, inclusive quando o repositório é novo em um ecossistema existente. |
| Vários projetos | Identificar entregas independentes e as que exigem coordenação, ordem de implantação ou aceite conjunto. |

### Etapa 01 — Verificação arquitetural por projeto

O `run-downstream` conduz a verificação e as perguntas durante a análise, antes da escolha da rota. Executar a verificação inclusive na retomada. Pular a entrevista quando as decisões aplicáveis já estiverem resolvidas. A mesma regra vale para TDD direto.

1. Identificar a raiz autorizada de cada projeto, o componente afetado e onde executar os testes. Perguntar pelo destino apenas se ausente ou ambíguo.
2. Usar a leitura seletiva acima. Confrontar as restrições e decisões aprovadas da Business Memory com a memória técnica do projeto. Consultar `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md`, manifestos e configurações relevantes quando necessário. Verificar se a orientação abrange o componente e permanece compatível com o projeto.
3. Aplicar a tabela por projeto e por assunto. Resolver decisões compartilhadas uma vez. Não transferir padrões do backend para o frontend por inferência.

| Evidência | Ação do downstream |
|---|---|
| Arquitetura e testes definidos, atuais e aplicáveis | Informar o que será reutilizado e seguir para a seleção da rota sem pedir reconfirmação. |
| Falta um arquivo, mas a decisão está comprovada | Reutilizar a decisão e indicar a lacuna documental. Não repetir a entrevista. |
| Definição parcial | Perguntar apenas pelo ponto que altera a execução. Preservar as demais escolhas. |
| Projeto sem definições | Conduzir perguntas progressivas sobre restrições, stack, organização do código, integrações, persistência e estratégia de testes conforme o escopo. |
| Fontes divergentes ou mudança estrutural solicitada | Mostrar as evidências e o impacto. Resolver a divergência com o responsável antes de prosseguir na parte afetada. |

Para cada pergunta, apresentar recomendação fundamentada, alternativa viável e efeito da escolha conforme o protocolo de comunicação. Distinguir proposta de decisão aprovada. Uma decisão que altera o comportamento aprovado volta ao responsável de negócio.

O [project-memory](../skills/project-memory/SKILL.md) pode ser chamado de forma independente. Encaminhar a ele as decisões técnicas aprovadas para persistência autorizada por projeto, distinguindo arquitetura planejada de implementação observada. Usar `memory-setup` apenas quando for necessário coordenar a inicialização ampla. Em análise sem escrita, informar o que ficou pendente. O `scope-refinement` coordena o refinamento do escopo quando a rota exigir e recebe as decisões já resolvidas.

**Cenário de aceite**

> [Etapa 01 — Análise] O backend já documenta arquitetura e testes. Vou reutilizar essas definições. No frontend, a arquitetura está definida, mas falta decidir como validar a integração com a API.
>
> Recomendo um teste de contrato porque os dois projetos evoluem separadamente. Um teste ponta a ponta também valida a jornada, mas exige os dois ambientes disponíveis. Qual abordagem deseja adotar para essa integração?

## Seleção da rota

Aplicar em ordem por entrega verificável. A quantidade de arquivos, a tecnologia e o nome do componente são indícios insuficientes. Explicar a recomendação em uma frase. Respeitar a escolha explícita da equipe quando os pré-requisitos e as revisões obrigatórias forem atendidos.

| Ordem | Condição | Rota |
|---|---|---|
| 0 | Falta autorização, existe conflito de revisão ou o resultado de negócio está indefinido | Suspender a parte afetada e identificar a decisão necessária. Prosseguir apenas com escopo independente autorizado. |
| 1 | Há dependências entre entregas, aceite integrado complexo, ciclos de revisão independente necessários ou alto impacto com recuperação difícil | **Completa** — `autonomous-orchestrator` |
| 2 | Uma entrega delimitada exige esclarecer desenho técnico, contrato, exceções ou cenários de teste | **Refinada** — `scope-refinement` → `tdd-orchestrator` |
| 3 | Resultado, limites, arquitetura aplicável e forma de verificar estão claros. Impacto localizado e reversível. | **Direta** — `tdd-orchestrator` |

Se a evidência for insuficiente para classificar, consultar a dependência específica ou perguntar pela decisão que mudaria a rota. Não escalar por mera ausência de documentação opcional.

### Exemplos e testes de aceitação da seleção

| Caso | Resultado esperado |
|---|---|
| Bug reproduzível com comportamento esperado revisado | Direta, com teste de regressão |
| Function, nanosserviço ou integração com contrato fechado e padrão de projeto conhecido | Direta, com verificação do contrato |
| Consulta de banco localizada sem alteração de esquema | Direta |
| Integração isolada com política de retentativas e idempotência a definir tecnicamente | Refinada |
| Migração destrutiva com múltiplos consumidores e implantação em etapas | Completa, com revisão e plano de recuperação |
| Front-end e back-end com mudança de API e aceite ponta a ponta | Completa, com refinamento interno por feature |
| Dois serviços sem dependência, contrato compartilhado alterado ou aceite conjunto | Classificar separadamente. Permitir duas rotas diretas se ambas forem elegíveis. |
| Regra de cobrança contestada, mesmo em uma única função | Suspender a regra até decisão de negócio |

### Compatibilidade com as skills atuais

- **Direta.** O [TDD interativo](../skills/tdd-orchestrator/references/INTERACTIVE.md) aceita o requisito revisado. O [TDD autônomo](../skills/tdd-orchestrator/references/AUTONOMOUS.md) exige tarefas e especificações 003/004 válidas. Reutilizá-las se atuais. Se a execução sem interação for obrigatória e elas faltarem, usar a rota refinada. Não fabricar especificações vazias. Avaliar um contrato direto autônomo em evolução separada.
- **Refinada.** [scope-refinement](../skills/scope-refinement/SKILL.md) assume modo autônomo quando chamado por `run-downstream`. Conduzir as decisões com a equipe antes da delegação. Fornecer escopo, projetos, domínio e regras. Conferir as recomendações geradas contra as decisões aprovadas e validar tarefas e cenários antes do TDD. Devolver divergências materiais à equipe.
- **Completa.** Preparar o escopo e as referências para o motor. Deixar a escolha entre `resume` e `reset` na entrada do próprio motor. Avisar sobre o efeito de `reset` em `docs/product/` antes da delegação. A escolha da rota não autoriza apagar estado. Reutilizar o refinamento interno da fase A.

Preservar as verificações e o encerramento do [TDD](../skills/tdd-orchestrator/SKILL.md). No modo interativo, aproveitar o relatório de memória e avaliação já produzido. No autônomo sem motor, atribuir ao downstream o encaminhamento da revisão pós-aceite e da documentação. Na rota completa, consumir os resultados do motor. Nenhuma rota concede autorização de deploy.

## Comunicação e decisão com a equipe

Adotar a mesma dinâmica das [mensagens do upstream](../skills/run-upstream/templates/participant-messages.md). Manter o upstream intacto nesta etapa. Na implementação, concentrar os formatos próprios em `skills/run-downstream/templates/participant-messages.md` e deixar no ponto de entrada apenas a seleção do formato. Os exemplos abaixo ilustram a experiência esperada.

Antes da preparação, perguntar somente pelos dados de entrada ausentes, sem rótulo de etapa. Depois, usar o idioma do participante e identificar a etapa atual em cada mensagem. Ao concluir uma etapa, conservar seu rótulo até iniciar a seguinte.

| Momento | Mensagem ao participante | Quando aguardar |
|---|---|---|
| 00 — Preparação | Informar escopo, projetos, memória encontrada, limites de escrita e primeira verificação. | Falta destino, permissão ou escolha entre iniciar e retomar. |
| 01 — Análise | Apresentar a evidência decisiva, a rota recomendada, o modo, as verificações incluídas e o custo ou limite de cada alternativa viável. | A escolha ainda está aberta ou o pedido cobre somente análise. |
| 02 — Execução | Confirmar a escolha recebida, o que será alterado, quem executa e o próximo resultado observável. Comunicar marcos verificados, inclusive em modo autônomo. | Uma decisão nova muda o plano autorizado. |
| 03 — Reconciliação | Confrontar o resultado com o aceite. Separar testes, revisão, memória e implantação. Informar pendências e próxima ação. | Uma operação adicional depende de decisão ou autorização. |
| Retomada, erro ou pausa | Manter o rótulo da etapa afetada. Indicar último resultado verificado, impacto, trabalho preservado e ação de recuperação. | Apenas quando faltar informação ou decisão para prosseguir. |

### Regras de interação

- Por padrão, propor a execução e aguardar uma escolha antes da primeira alteração técnica. Uma escolha já explícita e compatível vale como confirmação. Informar como será executada e seguir sem perguntar de novo. Não interpretar silêncio, perfil ou aprovação do handoff como escolha.
- Distinguir **rota** (quais atividades serão executadas) de **modo** (quando o usuário participa). Oferecer combinações viáveis em linguagem simples, com a recomendada primeiro. Aceitar resposta livre, revisão do escopo ou pausa. Fazer uma pergunta por vez.
- Fundamentar a recomendação em um fato observado, explicar seu efeito e apontar o que justificaria outra rota. Distinguir requisito obrigatório de preferência técnica. Se faltar evidência, pedir o dado que muda a decisão.
- Em cada transição, informar o que terminou, o que vem a seguir e por quê. Agrupar conclusão e próxima decisão na mesma mensagem. Evitar narrar chamadas internas. Durante delegação sem retorno intermediário, informar previamente quando haverá nova atualização.
- Se mudar rota, autonomia, escopo, risco ou destino fora dos limites acordados, interromper a parte afetada antes da nova ação. Explicar a mudança e solicitar uma decisão. Respeitar escaladas previamente autorizadas dentro de limites explícitos. Registrar escolha e motivo na sessão e reutilizá-los na retomada se continuarem válidos.

### Exemplos de mensagens

**Recomendação e escolha**

> [Etapa 01 — Análise] Consegui reproduzir o erro no cálculo do desconto. A regra aprovada já define o valor esperado e a alteração fica em um único módulo.
>
> 1. Recomendo a correção direta com TDD interativo. Vou criar um teste de regressão, corrigir o cálculo e rodar a suíte. Essa rota dispensa o ciclo completo de revisão independente.
> 2. Se preferir execução sem interação, posso primeiro detalhar as tarefas e os cenários que o TDD autônomo exige. Esses documentos ainda não existem.
>
> Como prefere executar? Também podemos revisar o escopo antes de alterar o código.

**Confirmação e início**

> [Etapa 02 — Execução] Você escolheu a correção direta. Vou começar pelo teste que reproduz o desconto incorreto. Assim podemos verificar que a correção resolve o defeito observado. Volto com o resultado da validação ou antes, se o impacto mudar.

**Mudança de rota**

> [Etapa 02 — Execução] O teste revelou que o aplicativo e a API interpretam o desconto de formas diferentes. Preservei o teste e pausei a correção. Alterar apenas a API pode mudar o valor exibido no aplicativo.
>
> Recomendo a rota completa para validar os dois projetos em conjunto. Outra opção é manter a implementação pausada e revisar primeiro o contrato da API.
>
> Qual caminho prefere? A execução conjunta depende de autorização para atuar nos dois projetos.

**Conclusão**

> [Etapa 03 — Reconciliação] O teste de regressão e a suíte passaram. A correção atende ao valor aprovado. A memória técnica foi atualizada. A sincronização com a memória de negócio ficou pendente de autorização. Não houve implantação.

### Critérios de aceite da comunicação

- Pedido sem rota definida apresenta justificativa e opções antes de editar. Pedido com rota e modo válidos recebe confirmação informativa, sem pergunta repetida.
- Alteração material durante a execução preserva evidências e solicita decisão antes de ampliar o trabalho. Uma atualização normal prossegue sem aguardar resposta.
- Retomada reutiliza a escolha válida. Erro informa impacto e recuperação. Conclusão distingue resultados observados de ações pendentes.

## Acompanhamento e retomada

1. Manter no registro da sessão a origem e a revisão, PBIs, projetos, rota, justificativa e referências das evidências. Usar o estado do motor quando houver. Evitar um segundo controle de tarefas.
2. Se o TDD descobrir lacuna de desenho, preservar testes e alterações e encaminhar o trecho para refinamento. Se surgir dependência entre entregas ou risco elevado, reclassificar para a rota completa. Reutilizar evidências válidas e revalidar o trabalho em curso antes de continuar.
3. Na rota completa, verificar a revisão antes de delegar e reconciliar evidências quando o motor devolver o controle ou na retomada. Não prometer acompanhamento por feature nem interrupção automática durante o ciclo interno.
4. Ao retomar, verificar destinos, revisão e evidências. Se o negócio mudou, identificar PBIs afetados e impedir execução sobre critérios obsoletos. Não repetir entregas concluídas nem limpar estado por padrão.
5. Aplicar o [contrato de sincronização](../skills/business-memory/references/STATE-RULES.md#sync-and-slice-continuity) por entrega verificada. Sem autorização de escrita, informar sincronização pendente. Testes aprovados não comprovam implantação.

## Desenvolvimento de uma feature em dois projetos

Para `change:cancelamento-pedido`, iniciar em `pedidos-web` e recuperar `pedidos-api` pela federação. O exemplo pressupõe PBI pronto e uma alteração conjunta de contrato.

1. **Preparar.** Confirmar a revisão do handoff, o PBI, critérios de aceite, regras de cancelamento e referência visual. Identificar os dois checkouts e o projeto responsável pelo estado da rota completa.
2. **Analisar.** Reutilizar arquitetura e testes atuais. Comparar a operação da API, respostas de erro e estados da interface com o contrato esperado. Identificar quem consome a mudança e o que precisa ser validado em conjunto.
3. **Decidir.** Explicar por que o contrato compartilhado justifica a rota completa. Se a interface já estiver estável, reavaliar uma rota menor pela matriz. Registrar a escolha antes de alterar código.
4. **Delegar.** Entregar ao executor a seleção de PBIs, referências de origem, limites, raízes autorizadas e critérios por projeto. Na rota completa, deixar o motor definir tarefas, ordem e revisões. Não iniciar refinamento externo duplicado.
5. **Verificar o retorno.** Conferir evidência da regra no backend, comportamento visual no frontend e integração entre ambos. Se somente a API passou, manter a entrega conjunta pendente. Preservar os resultados válidos para retomada.
6. **Encerrar.** Relatar por PBI e projeto o resultado, a revisão testada, a situação da memória técnica e a implantação efetivamente observada. Sincronizar apenas o que tiver evidência e autorização.

## Sequência de implementação

Para cada alteração de script, escrever o teste primeiro, confirmar a falha esperada, implementar e executar a suíte afetada. Usar repositórios temporários para simular máquinas distintas, sem dados pessoais.

| Ordem | Entrega | Critério para avançar |
|---|---|---|
| 1 | Preparar cenários com memória de negócio, frontend e backend. Estender [test_local_memory.py](../skills/business-memory/tests/test_local_memory.py) e os testes de workspace do downstream. | Reproduzir ausência de cache, perfil legado, vínculos parciais e destino protegido. Registrar o comportamento atual antes da reescrita. |
| 2 | Criar `skills/local-memory/` com testes próprios, extrair o script e integrar o adaptador legado. Registrar a skill em `gemini-extension.json` e `GEMINI.md`. Verificar a descoberta pelos manifestos `plugin.json` que carregam o diretório de skills. | Executar a nova skill isoladamente e comparar o adaptador com os testes legados. Validar caminhos relativos e absolutos, identidade divergente, cache rastreado, alteração concorrente e recuperação parcial. Segunda execução sem mudanças não regrava arquivos. |
| 3 | Integrar o guia e a descoberta nas duas entradas. Encerrar o upstream na fase 09. | Verificar acesso ao guia nos pacotes, redirecionamento sem escrita, leitura a partir de subpasta e ausência de início automático após handoff. |
| 4 | Reescrever o Bootstrap do downstream, preservar o validador de workspace e integrar análise, perguntas e templates. | Iniciar pelo frontend sem cache, localizar backend, retomar por ele e perguntar apenas pelas lacunas. Confirmar que modo somente leitura preserva o conteúdo dos repositórios. |
| 5 | Integrar rotas direta e refinada. | Exercitar ausência de 003/004, seleção de modo, mudança de risco e execução sem backlog operacional. |
| 6 | Delegar a rota completa. Conferir diferenças antes de retirar scripts e modelos duplicados do downstream. | Validar entrada atual do motor, retomada sem reset implícito, ausência de refinamento duplicado e preservação do uso independente. |
| 7 | Reconciliar e homologar as três rotas em sessões separadas. | Verificar revisão divergente, entrega parcial, sincronização repetida, escopo independente e mensagens de conclusão. Conferir o diff contra os limites da v1. |
