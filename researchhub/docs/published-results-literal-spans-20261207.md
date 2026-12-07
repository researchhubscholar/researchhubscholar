# Intervalos e momentos literais — 07/12/2026

## Implementado

`reading.results.v6-literal-time-intervals`, na branch de preview. Os campos momento e intervalo/DP da saída nativa passam a selecionar um ID de fragmento literal do campo correspondente. O servidor recupera raw, página e citação do texto recebido. Os outros seis campos preservam o formato anterior; a conferência adicional de desfecho/unidade da v5 continua limitada aos mesmos descritores.

O índice cobre formas temporais e numéricas explícitas, sem usar DOI, gabarito, valores esperados ou conversão de unidades. Inclui rótulos de visita e subgrupo, durações, intervalos impressos, parênteses numéricos, ± e dispersões com rótulo explícito. Não interpreta por si só IC/DP/IQR, coluna, população, estatística ou associação com o valor: essas relações continuam dependentes da extração e da conferência humana. Formatos não cobertos ficam vazios para revisão; não se promete cobertura universal.

Definições temporais com símbolo de substituição ilegível não são oferecidas, nem seus limites isolados. O rótulo legível do subgrupo continua disponível. Há aviso determinístico com página e texto original, sem inferir desigualdade. A ausência de aviso não certifica que não existam outras falhas de OCR ou inconsistências no artigo.

IDs são delimitados por campo, digest do arquivo, conteúdo normalizado da página e posição. IDs desconhecidos, de outro campo ou de fonte alterada são recusados. O índice tem limite de 512 fragmentos; excesso é recusado na validação, antes da reserva. As mesmas reservas, modelo, provedor e chaves são preservados. O texto original e os formatos legados dos projetos continuam legíveis; novas seleções são auditadas no histórico. Resultados permanecem pendentes e a integração ao manuscrito não foi ativada.

## Verificação técnica

Testes de cobertura dos sete PDFs fixos, sinais e pontuação, intervalos entre colchetes, ±, PT/ES, definição ilegível e limites, IDs de outro campo/fonte, alteração de texto e limite do índice. A API simulada deve resolver os IDs e preservar o consumo existente. A reserva de 10 mil tokens deve comportar os sete objetivos sem ser ampliada.

`npm run verify` passou: lint, TypeScript, 99 scripts, build e smoke. Os testes do provedor são simulados e não medem a qualidade real do modelo.

Instalar somente no preview e executar os mesmos sete objetivos uma vez, sem correção manual ou alteração dos gabaritos. Conservar o backup e comparar os seis campos pontuados com as referências fixas. Repetir separadamente os dois artigos com falhas anteriores de intervalo/momento para observar estabilidade; não combinar melhores linhas de rodadas diferentes.

## Instalado e validado no preview

Commit funcional `eca4c77d2ff565d011e9e8c9cd0320344fe5d3c3`, deployment `dpl_BFztHXEBDfz5SbTQ3Hdb6P3u263X` (READY, target preview). Nove operações de extração reais executadas no Cloud Browser com o modelo configurado `gpt-6-luna`: sete objetivos fixos e uma repetição previamente prevista dos dois casos com falhas. Histórico confirmou versão v6 e modo IA ativa. Nenhum gabarito, objetivo ou campo de resultado foi alterado para melhorar o placar.

| Rodada | Linhas propostas / alvo | Campos preenchidos concordantes / esperados | Omitidos | Conflitos |
| --- | ---: | ---: | ---: | ---: |
| Cinco artigos anteriores | 8 / 8 | 43 / 44 | 1 | 0 |
| BMC e Frontiers | 4 / 4 | 24 / 24 | 0 | 0 |
| Sete artigos combinados | 12 / 12 | 67 / 68 | 1 | 0 |
| Repetição separada: osteoartrite e meta-análise | 3 / 3 | 18 / 18 | 0 | 0 |

Nos sete artigos, os 23 campos de intervalo/DP e momento que deveriam estar preenchidos concordaram; o único momento que deveria permanecer vazio também permaneceu vazio. Não houve linha extra, tipo de medida errado ou âncora inválida nos seis campos pontuados. Os quatro nulos esperados do conjunto anterior foram preservados. Unidade, ajuste e associação semântica integral continuam fora do placar principal.

Os dois IC de osteoartrite vieram como `(2.9–3.4)` e `(2.4–3.5)`, sem prefixo recomposto. Na meta-análise, momento `medium-term` e IC `[-0.63, -0.04]`, com aviso determinístico da definição `> 8 weeks to � 16 weeks`. Esses campos se mantiveram corretos na segunda extração dos mesmos artigos. Não inferir uma precisão geral a partir de duas repetições no conjunto já conhecido; a referência visual é assistida por IA, sem validação independente de especialista.

As doze propostas da rodada principal foram salvas e recuperadas após recarga. A repetição foi baixada separadamente; depois a rodada principal foi restaurada, salva e recarregada. Todas as propostas permanecem pendentes e nenhuma linha da repetição substituiu uma linha da rodada principal. Não há migração de banco, publicação em produção ou integração automática ao manuscrito.

### Conferência adicional observada com provedor real

Na repetição da meta-análise, a unidade `SMD` veio inicialmente associada a `p13a8`, que não contém o rótulo. A chamada adicional escolheu `p13a7`, único candidato oferecido, mantendo raw e os outros campos. O histórico registra `anchorReview.status=completed`, candidato e ID de resposta do provedor; a interface exibiu o aviso de troca de apoio. O consumo combinado registrado foi 5.840 tokens de entrada + 520 de saída = 6.360, dentro da mesma reserva. Isso observa uma execução real do caminho adicional; não prova sua confiabilidade geral.

### Pendências preservadas

- Na segunda comparação de corrida, `running pain` foi associado ao trecho errado e removido. A conferência adicional ficou `skipped_budget`: 7.434 tokens de entrada e 613 de saída já consumidos, e o prompt adicional não coube no saldo. O intervalo e o momento dessa linha conferiram. A omissão não foi corrigida manualmente nem por uma nova tentativa escolhida pelo resultado.
- O artigo de educação em dor preservou `Post intervention`, sem converter semanas/meses. A divergência entre as duas unidades na publicação ainda não recebeu aviso específico da IA.
- Nas duas subamostras de osteoartrite, o grupo continua escrito `Knee OA`; o contexto de subamostra depende da citação. A apresentação pode ser mais clara sem concatenar rótulos ausentes da fonte.
- O índice aumentou o consumo: 53.651 tokens / US$ 0,007021 nos sete artigos, ante 32.985 / US$ 0,005075 na v5. A repetição separada consumiu 15.415 tokens / US$ 0,002021. A maior operação ficou em 9.942 tokens, próxima da reserva de 10 mil. É preciso compactar o contexto e preservar espaço para a conferência de descritores antes de expandir a leitura. Nenhum limite foi ampliado.

## Próximo passo

Compactar os índices e resolver a omissão de desfecho que não pôde passar pela conferência adicional, medir avisos de inconsistência e melhorar a distinção de subamostras. Depois homologar a passagem **somente de resultados conferidos** ao manuscrito, preservando citações, páginas, alertas e ausências explícitas. A estabilização dos intervalos/momentos foi observada neste piloto; a extração completa ainda tem as limitações acima.

Registros: `tests/fixtures/published-results-live-pilot-20261207-v6.json`, `tests/fixtures/published-results-live-pilot-20261207-v6-repeat.json` e `docs/published-results-agreement-20261207-v6.json`.
