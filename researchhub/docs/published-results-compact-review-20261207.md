# Contexto compacto e conferência de desfecho — 07/12/2026

## Implementado

`reading.results.v7-compact-source-review`, na branch de preview. A reserva continua em 10 mil tokens, no mesmo modelo/provedor. Não há migração de banco, publicação em produção ou integração ao manuscrito.

- Blocos de fonte enviados uma vez, na ordem original, em tuplas ID/página/texto. Os IDs e as citações de servidor mantêm os trechos sobrepostos anteriores; testes reconstroem todo o texto de cada página e verificam que cada bloco cabe em sua citação. Nenhum corte baseado no objetivo, DOI ou gabarito.
- Momento e intervalo usam índices inteiros por campo, vinculados ao checksum da seleção de fonte no conteúdo nativo. O esquema enumera somente os índices válidos ou null; o servidor verifica o checksum e recupera os mesmos fragmentos canônicos. O histórico conserva os IDs longos, raw, página e citação. Texto alterado ou checksum ausente/errado recusa o conteúdo indexado. O checksum detecta contexto obsoleto; não é autenticação ou prova de verdade científica.
- Instruções de extração mais curtas, preservando os critérios de associação, sinais/unidades, n, diferenças entre tabelas/subamostras, contextos temporais, incertezas, fonte parcial e revisão humana. O idioma de saída do pesquisador continua definido pela preferência PT/ES. Os números/rótulos literais da publicação não são traduzidos.
- Conferência adicional envia apenas as linhas com descritor a conferir, seus campos preenchidos e a citação do valor, além dos candidatos completos. Retira metadados redundantes de posição e campos vazios; mantém até quatro candidatos por desfecho/unidade, quatro alvos, mesma página, raw imutável e abstenção. Os demais campos não podem ser alterados.
- Primeira chamada limitada a até 1.800 tokens de saída e calculada com margem estimada de 2.200 tokens para a conferência dentro da reserva existente. A chamada adicional continua decidida pelo consumo real já informado pelo provedor, com margem de 500 tokens e saída mínima de 256. Contexto excessivo pede menos páginas; consumo e falhas seguem registrados. A estimativa não garante espaço para qualquer número de candidatos ou tamanho de fonte.

## Medida técnica e testes

`docs/published-results-context-benchmark-20261207-v7.json` compara prompt + esquema com o commit v6 `ff69bf742de12d1dcfa32bb9abdcfb6453360be6`: 29,0% a 38,9% menos caracteres nos mesmos sete artigos. Caracteres não são tokens reais. O prompt/esquema da conferência da falha registrada cai de 4.227 para 3.136 caracteres.

Os testes reproduzem o uso anterior de 7.434 tokens de entrada + 613 de saída: a conferência compacta cabe no saldo e restaura `running pain` via escolha do candidato permitido. Também verificam reconstrução integral das páginas, mesmos raw/página/citação entre índices e IDs canônicos, recusa de fonte alterada, limite de orçamento, falha e consumo combinado, sem ampliar reserva. Os provedores desses testes são simulados.

`npm run verify` passou: lint, TypeScript, 99 scripts, build e smoke; os testes específicos da nova reserva também passaram. Instalação e medição real pendentes neste registro. Repetir os sete objetivos fixos uma vez e o caso da omissão separadamente; preservar respostas, falhas e abstenções sem alterar gabaritos ou selecionar melhores linhas de rodadas diferentes.
