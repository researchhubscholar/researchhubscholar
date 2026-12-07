# Contexto compacto e conferência de desfecho — 07/12/2026

## Implementado

`reading.results.v7.2-preserved-scientific-rules`, na branch de preview. A reserva continua em 10 mil tokens, no mesmo modelo/provedor. Não há migração de banco, publicação em produção ou integração ao manuscrito.

- Blocos completos de fonte em tuplas ID/página/texto, mantendo a sobreposição anterior e os mesmos IDs. Cada bloco mostrado é exatamente a citação recuperada pelo servidor. Testes verificam a igualdade de todos os blocos e sua cobertura integral; nenhum corte baseado no objetivo, DOI ou gabarito.
- Momento e intervalo usam índices inteiros por campo, vinculados ao checksum da seleção de fonte no conteúdo nativo. O esquema enumera somente os índices válidos ou null; o servidor verifica o checksum e recupera os mesmos fragmentos canônicos. O histórico conserva os IDs longos, raw, página e citação. Texto alterado ou checksum ausente/errado recusa o conteúdo indexado. O checksum detecta contexto obsoleto; não é autenticação ou prova de verdade científica.
- Instruções científicas da v6 preservadas em português, alterando somente a sintaxe de tuplas, índices inteiros e checksum de fonte. Permanecem os mesmos critérios de associação, sinais/unidades, n, diferenças entre tabelas/subamostras, contextos temporais, incertezas, fonte parcial e revisão humana. O idioma de saída do pesquisador continua definido pela preferência PT/ES. Os números/rótulos literais da publicação não são traduzidos.
- Conferência adicional envia apenas as linhas com descritor a conferir, seus campos preenchidos e a citação do valor, além dos candidatos completos. Retira metadados redundantes de posição e campos vazios; mantém até quatro candidatos por desfecho/unidade, quatro alvos, mesma página, raw imutável e abstenção. Os demais campos não podem ser alterados.
- Primeira chamada limitada a até 1.800 tokens de saída e calculada com margem estimada de 2.000 tokens para a conferência dentro da reserva existente. A chamada adicional continua decidida pelo consumo real já informado pelo provedor, com margem de 500 tokens e saída mínima de 256. Contexto excessivo pede menos páginas; consumo e falhas seguem registrados. A estimativa não garante espaço para qualquer número de candidatos ou tamanho de fonte.

## Medida técnica e testes

`docs/published-results-context-benchmark-20261207-v7.json` compara prompt + esquema com o commit v6 `ff69bf742de12d1dcfa32bb9abdcfb6453360be6`: a versão final v7.2 usa 15,6% a 29,6% menos caracteres nos mesmos sete artigos. Os 29,0% a 38,9% pertencem à v7 anterior, que não foi aprovada. Caracteres não são tokens reais. O prompt/esquema da conferência da falha registrada cai de 4.227 para 3.136 caracteres.

Os testes reproduzem o uso anterior de 7.434 tokens de entrada + 613 de saída: a conferência compacta cabe no saldo e restaura `running pain` via escolha do candidato permitido. Também verificam preservação dos blocos completos e cobertura integral das páginas, mesmos raw/página/citação entre índices e IDs canônicos, recusa de fonte alterada, limite de orçamento, falha e consumo combinado, sem ampliar reserva. Os provedores desses testes são simulados.

`npm run verify` passou na v7: lint, TypeScript, 99 scripts, build e smoke. Depois dos ajustes v7.1/v7.2, passaram os testes específicos, lint, TypeScript, build e smoke. A instalação e medição real da v7.2 estão concluídas abaixo. Respostas, falhas e abstenções anteriores foram preservadas; os gabaritos ficaram fixos e não houve seleção de melhores linhas entre rodadas.

## Iteração v7 preservada antes do ajuste

Commit `87e374e3ced89b85a0c6a57c5143ac352901009a`, preview READY `dpl_7X6ridDNgFCP7o9ZLMzpehDkRwBG`. Seis artigos concluídos, onze propostas pendentes: 60/62 campos preenchidos concordantes, duas omissões na segunda subamostra de osteoartrite (grupo e n propostos com IDs que não os contêm). Os dois desfechos de corrida vieram preenchidos, com 4.792 tokens versus 8.047 na v6. A conferência adicional de desfecho foi acionada no artigo de osteoartrite e coube no orçamento. Não declarar a rodada como melhora uniforme.

BMC falhou na primeira tentativa com `AI_NoObjectGeneratedError`, 3.308 tokens de entrada + 1.097 de saída, custo registrado e zero tokens debitados. Uma repetição, sem alteração de código/pergunta, concluiu. A meta-análise não foi processada: a requisição retornou 401, e a recarga exibiu a barreira de proteção da Vercel. O conector existente renovou o acesso temporário; a sessão ResearchHub Anthonny foi recuperada. Não houve alteração de proteção ou pedido enviado ao proprietário.

A versão v7.1 conservou os blocos completos e reforçou a escolha de trechos próprios para cabeçalho de grupo/n. Os índices inteiros, a conferência compacta e a reserva permaneceram. A versão v7 incompleta está em `tests/fixtures/published-results-live-pilot-20261207-v7-partial.json` e `docs/published-results-agreement-20261207-v7-partial.json`; não foi combinada com melhores linhas de outra rodada.

## Iteração v7.1 e decisão conservadora

A v7.1 recuperou ambos os desfechos de corrida, com 5.317 tokens, mas a segunda operação propôs OR 0.55 e IC 0.45–0.71, de outra tabela, para o pedido que esperava 0.64 e 0.55–0.76. O apoio era literal e a escolha semântica estava errada: a conferência literal não prova pertinência. A rodada foi interrompida e preservada em `tests/fixtures/published-results-live-pilot-20261207-v71-partial.json`. Não declarar a extração aprovada.

A v7.2 restaura integralmente as instruções científicas em português da v6, com apenas as alterações de sintaxe exigidas pela representação compacta. Mantém a sobreposição completa e a conferência adicional compacta. A margem estimada da primeira chamada fica em 2.000 tokens, suficiente no teste reproduzido da falha, com consumo real governando a chamada adicional e sem ampliar a reserva. Essa alteração comporta as instruções anteriores e a saída mínima de 1.000 tokens nos sete objetivos.

## Instalado e validado no preview

Commit funcional `70ca6118ffd8e21c9007a93ac3ceef7b1ecf1946`, deployment `dpl_HwcAcS8AchUYCzwvPqcj1792wPRg` verificado READY, sem destino de produção. Foram executados os sete objetivos fixos, com as mesmas páginas, perguntas e referências; depois, o caso de corrida foi repetido separadamente. Nenhum campo foi corrigido manualmente ou confirmado para melhorar a comparação.

| Rodada | Propostas | Campos preenchidos concordantes | Vazios esperados preservados | Omissões / conflitos / sem apoio |
| --- | ---: | ---: | ---: | ---: |
| v6, sete artigos | 12/12 | 67/68 | 4/4 | 1 / 0 / 0 |
| v7.2, cinco artigos anteriores | 8/8 | 44/44 | 4/4 | 0 / 0 / 0 |
| v7.2, dois artigos adicionais | 4/4 | 24/24 | 0/0 | 0 / 0 / 0 |
| v7.2, conjunto completo | 12/12 | 68/68 | 4/4 | 0 / 0 / 0 |
| v7.2, repetição de corrida | 2/2 | 10/10 | 2/2 | 0 / 0 / 0 |

Na rodada principal, a operação `381575fd-c07a-4777-94d4-37541622c473` acionou a conferência adicional: `running pain` da segunda comparação foi associado ao candidato permitido `p1a6`, em vez do bloco inicial `p1a7`. O histórico registra `anchorReview.status=completed`, 6.118 tokens de entrada e 576 de saída, total 6.694. Na repetição `57176fe1-db14-49a9-a350-7acfc5e7545d`, a mesma correção ocorreu novamente: 6.114 + 555 = 6.669 tokens. Não houve ampliação da reserva de 10 mil tokens nem troca do modelo `gpt-6-luna`.

| Consumo dos sete artigos | v6 | v7.2 | Redução |
| --- | ---: | ---: | ---: |
| Tokens reais registrados | 53.651 | 36.546 | 31,88% |
| Custo estimado em US$ | 0,007021 | 0,005151 | 26,63% |

A comparação inclui as chamadas adicionais dentro de cada operação. A repetição é separada desses totais: 6.669 tokens e US$ 0,000889 estimados. O custo é a estimativa registrada, não uma fatura.

Os arquivos `tests/fixtures/published-results-live-pilot-20261207-v72.json`, `tests/fixtures/published-results-live-pilot-20261207-v72-repeat.json` e `docs/published-results-agreement-20261207-v72.json` preservam a rodada, a repetição e a avaliação. Após limpeza do workspace, a cópia principal foi baixada novamente do projeto salvo. A cópia original da repetição não estava disponível: seus campos e citações exatos foram recuperados do histórico renderizado da geração, com posições na mesma página normalizada. O arquivo identifica expressamente essa reconstrução; não é apresentado como o backup original nem como uma nova execução de IA.

O Cloud Browser confirmou novamente as sete fontes e 12 propostas salvas, todas pendentes. O acesso temporário ao preview protegido foi renovado pelo conector existente, sem alterar a proteção ou enviar solicitação ao proprietário. A recuperação e o arquivamento não executaram novas chamadas à IA.

Após o arquivamento final, passaram novamente `published-results-corpus.cjs`, `published-results.cjs`, `published-results-api.cjs` e `published-results-interface.cjs`, além de `git diff --check`. As novas verificações comparam o relatório aos arquivos, preservam o histórico das rodadas que falharam, validam as citações recuperadas da repetição e impedem misturar operações ou alterar as perguntas fixas.

## Limites e próxima etapa

O resultado mede concordância com referências fixas conferidas visualmente com apoio de IA; não é validação independente por especialista nem estimativa de acurácia clínica geral. Foram pontuados seis campos: desfecho, grupo, momento, valor, n e incerteza. Unidade e ajuste não integram os 68 campos. Apoio literal não garante que toda associação entre linha, coluna, população e estimativa esteja correta.

Continuam necessários a revisão humana das propostas, a distinção de subamostras de osteoartrite que aparecem com o mesmo rótulo de grupo na interface e o cuidado com inconsistências da publicação entre semanas e meses. O aviso específico dessa última inconsistência ainda não é automático. O símbolo ilegível na definição temporal da meta-análise permanece sinalizado, sem inventar desigualdade.

Esta entrega está implementada, instalada e validada no piloto em preview. A integração ao manuscrito e a publicação em produção não foram realizadas. Próxima etapa: integrar somente resultados conferidos ao manuscrito, preservando fonte, página e decisão do pesquisador.
