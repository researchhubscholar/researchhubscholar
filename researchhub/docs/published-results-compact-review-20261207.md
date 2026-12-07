# Contexto compacto e conferência de desfecho — 07/12/2026

## Implementado

`reading.results.v7.2-preserved-scientific-rules`, na branch de preview. A reserva continua em 10 mil tokens, no mesmo modelo/provedor. Não há migração de banco, publicação em produção ou integração ao manuscrito.

- Blocos completos de fonte em tuplas ID/página/texto, mantendo a sobreposição anterior e os mesmos IDs. Cada bloco mostrado é exatamente a citação recuperada pelo servidor. Testes verificam a igualdade de todos os blocos e sua cobertura integral; nenhum corte baseado no objetivo, DOI ou gabarito.
- Momento e intervalo usam índices inteiros por campo, vinculados ao checksum da seleção de fonte no conteúdo nativo. O esquema enumera somente os índices válidos ou null; o servidor verifica o checksum e recupera os mesmos fragmentos canônicos. O histórico conserva os IDs longos, raw, página e citação. Texto alterado ou checksum ausente/errado recusa o conteúdo indexado. O checksum detecta contexto obsoleto; não é autenticação ou prova de verdade científica.
- Instruções científicas da v6 preservadas em português, alterando somente a sintaxe de tuplas, índices inteiros e checksum de fonte. Permanecem os mesmos critérios de associação, sinais/unidades, n, diferenças entre tabelas/subamostras, contextos temporais, incertezas, fonte parcial e revisão humana. O idioma de saída do pesquisador continua definido pela preferência PT/ES. Os números/rótulos literais da publicação não são traduzidos.
- Conferência adicional envia apenas as linhas com descritor a conferir, seus campos preenchidos e a citação do valor, além dos candidatos completos. Retira metadados redundantes de posição e campos vazios; mantém até quatro candidatos por desfecho/unidade, quatro alvos, mesma página, raw imutável e abstenção. Os demais campos não podem ser alterados.
- Primeira chamada limitada a até 1.800 tokens de saída e calculada com margem estimada de 2.000 tokens para a conferência dentro da reserva existente. A chamada adicional continua decidida pelo consumo real já informado pelo provedor, com margem de 500 tokens e saída mínima de 256. Contexto excessivo pede menos páginas; consumo e falhas seguem registrados. A estimativa não garante espaço para qualquer número de candidatos ou tamanho de fonte.

## Medida técnica e testes

`docs/published-results-context-benchmark-20261207-v7.json` compara prompt + esquema com o commit v6 `ff69bf742de12d1dcfa32bb9abdcfb6453360be6`: 29,0% a 38,9% menos caracteres nos mesmos sete artigos. Caracteres não são tokens reais. O prompt/esquema da conferência da falha registrada cai de 4.227 para 3.136 caracteres.

Os testes reproduzem o uso anterior de 7.434 tokens de entrada + 613 de saída: a conferência compacta cabe no saldo e restaura `running pain` via escolha do candidato permitido. Também verificam preservação dos blocos completos e cobertura integral das páginas, mesmos raw/página/citação entre índices e IDs canônicos, recusa de fonte alterada, limite de orçamento, falha e consumo combinado, sem ampliar reserva. Os provedores desses testes são simulados.

`npm run verify` passou: lint, TypeScript, 99 scripts, build e smoke; os testes específicos da nova reserva também passaram. Instalação e medição real pendentes neste registro. Repetir os sete objetivos fixos uma vez e o caso da omissão separadamente; preservar respostas, falhas e abstenções sem alterar gabaritos ou selecionar melhores linhas de rodadas diferentes.

## Iteração v7 preservada antes do ajuste

Commit `87e374e3ced89b85a0c6a57c5143ac352901009a`, preview READY `dpl_7X6ridDNgFCP7o9ZLMzpehDkRwBG`. Seis artigos concluídos, onze propostas pendentes: 60/62 campos preenchidos concordantes, duas omissões na segunda subamostra de osteoartrite (grupo e n propostos com IDs que não os contêm). Os dois desfechos de corrida vieram preenchidos, com 4.792 tokens versus 8.047 na v6. A conferência adicional de desfecho foi acionada no artigo de osteoartrite e coube no orçamento. Não declarar a rodada como melhora uniforme.

BMC falhou na primeira tentativa com `AI_NoObjectGeneratedError`, 3.308 tokens de entrada + 1.097 de saída, custo registrado e zero tokens debitados. Uma repetição, sem alteração de código/pergunta, concluiu. A meta-análise não foi processada: a requisição retornou 401, e a recarga exibiu a barreira de proteção da Vercel. O conector existente renovou o acesso temporário; a sessão ResearchHub Anthonny foi recuperada. Não houve alteração de proteção ou pedido enviado ao proprietário.

A versão v7.1 conserva os blocos completos e reforça a escolha de trechos próprios para cabeçalho de grupo/n. Os índices inteiros, a conferência compacta e a reserva permanecem. A versão v7 incompleta está em `tests/fixtures/published-results-live-pilot-20261207-v7-partial.json` e `docs/published-results-agreement-20261207-v7-partial.json`; não será combinada com melhores linhas de outra rodada. A próxima medição deve executar novamente os sete objetivos na v7.1.

## Iteração v7.1 e decisão conservadora

A v7.1 recuperou ambos os desfechos de corrida, com 5.317 tokens, mas a segunda operação propôs OR 0.55 e IC 0.45–0.71, de outra tabela, para o pedido que esperava 0.64 e 0.55–0.76. O apoio era literal e a escolha semântica estava errada: a conferência literal não prova pertinência. A rodada foi interrompida e preservada em `tests/fixtures/published-results-live-pilot-20261207-v71-partial.json`. Não declarar a extração aprovada.

A v7.2 restaura integralmente as instruções científicas em português da v6, com apenas as alterações de sintaxe exigidas pela representação compacta. Mantém a sobreposição completa e a conferência adicional compacta. A margem estimada da primeira chamada fica em 2.000 tokens, suficiente no teste reproduzido da falha, com consumo real governando a chamada adicional e sem ampliar a reserva. Essa alteração comporta as instruções anteriores e a saída mínima de 1.000 tokens nos sete objetivos. Instalação e rodada completa da v7.2 pendentes neste registro.
