# Homologação ao vivo — cinco artigos

Data: 05/12/2026. Prompt: `reading.results.v2-outcome-timepoint-context`.
Preview usado: `dpl_2TpPhM1SsyLJcpbjdk35RKZwUtQV`, código de extração do commit
`90b2b4766193f537537344e170917309894a47cc`. A versão de mensagens validada em
`80425f898c5fff1835cedbf3c17a668260a339b8` não muda esse extrator.

O usuário informou ter feito login. O navegador exibiu uma sessão do ResearchHub
autenticada e as quatro operações restantes e seus salvamentos funcionaram.
Isso confirma o acesso necessário às ferramentas; não afirma que a sessão da
conta da Vercel em outra aba também tenha sido autenticada.

## Execução concluída, qualidade com pendências

O primeiro artigo é o checkpoint real de 04/12. Os outros quatro foram executados
em 05/12. Os campos e citações foram registrados antes de correções manuais.
As sete propostas permanecem pendentes; não foram usadas para aprovar o manuscrito.

| Artigo (sufixo DOI PLOS ONE) | Alvos / propostas | Resultado da conferência |
| --- | --- | --- |
| 0295645 — treino de corrida | 2 / 2 | Momento, grupos, valores e intervalos conferem; n analisado não é inferido da alocação. |
| 0294302 — educação em dor | 2 / 2 | Médias, DP, grupos, momento literal e n conferem. Unidade/ajuste ficaram vazios; a divergência semanas/meses da publicação ainda exige revisão. |
| 0239429 — atividade física e sono | 1 / 0 | Falso negativo: a IA interpretou a comparação PA High versus PA Low como contraste conjunto PA/ST e não extraiu o OR ajustado existente na Tabela 2. |
| 0229783 — osteoartrite | 2 / 2 | Médias, intervalos e Week 24 conferem; os dois n específicos ficaram vazios. O rótulo Knee OA sozinho não distingue as subamostras na tabela final; é preciso conferir os cabeçalhos citados. |
| 0303594 — revisão sistemática | 1 / 1 | SMD, intervalo, tamanho da amostra e rótulo temporal conferem; desfecho e grupo ficaram vazios. Houve aviso de glifos ilegíveis. |

Na operação sem proposta, o histórico mostrou `results:[]`, `discarded:0` e
`clearedFields:0`: a abstenção veio da interpretação do modelo, não de uma
rejeição posterior de um valor pela verificação literal. O texto da pergunta
solicitava a comparação simples de PA; o modelo a descreveu como conjunta.

## Comparação com referência fixa

- Oito linhas-alvo e sete propostas; uma linha não proposta.
- Seis campos avaliados por alvo: desfecho, grupo, momento, valor, n e intervalo/DP.
- 44 campos esperados não vazios: 36 concordaram, quatro ficaram vazios nas
  propostas e quatro pertencem à linha inteira não proposta.
- Quatro campos esperados vazios: dois concordaram em linhas propostas e dois
  pertencem à linha não proposta; estes últimos não recebem crédito de acerto.
- Sem divergência entre os valores preenchidos e o gabarito nesses seis campos,
  e sem âncora literal inválida entre os campos assim pontuados. Unidade, ajuste e
  fidelidade semântica completa das associações não estão incluídos nesse placar.

O comparador foi corrigido para separar linha não proposta de campo omitido e
não premiar um campo nulo de uma linha inexistente. A regressão correspondente
e os testes do corpus passaram. O registro bruto e o relatório calculado estão em:

- `tests/fixtures/published-results-live-pilot-20261205.json`
- `docs/published-results-agreement-20261205.json`

A referência foi preparada por revisão assistida por IA de texto e imagens de
tabelas, não por avaliação independente de especialista clínico. Cinco artigos
do mesmo editor são um piloto, não uma estimativa de precisão geral.

## Persistência e consumo

As cinco novas propostas foram salvas no projeto de QA, recuperadas após recarga
e continuaram pendentes. As duas propostas antigas permanecem no checkpoint e no
histórico de operações. A cópia consolidada combina esses registros sem afirmar
que todos estavam no mesmo workspace do navegador na recarga de 05/12.

As cinco operações registraram 18.677 tokens e US$ 0,003790 no total. O consumo
de quatro operações desta data foi 14.190 tokens e US$ 0,002901. Não houve compra
nem mudança de plano. Produção não foi publicada ou alterada nesta rodada.

## Próximo passo

Corrigir a interpretação da comparação simples e a extração dos cabeçalhos e n
de subamostras, além dos campos de desfecho/grupo removidos na revisão. Os avisos
informam que campos perderam apoio literal, mas o payload anterior à remoção não
foi preservado: não está demonstrado se foi problema de raw, citação ou associação.
Não relaxar a localização literal para preencher essas lacunas automaticamente.
Repetir os mesmos casos e ampliar fontes antes de integrar a tabela ao manuscrito.
