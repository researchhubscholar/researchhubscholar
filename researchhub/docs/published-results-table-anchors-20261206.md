# Extração de tabelas — rodada de correção v3

Data: 06/12/2026. Branch de preview; produção não alterada.

## Implementação

Prompt `reading.results.v3-table-anchors`, commit `7b35aa85300d352c3a87144f563ace6baf49894b`.

- Distingue contraste simples de exposição e contraste conjunto/interação, mesmo quando as duas tabelas aparecem na mesma página.
- Explicita rótulos literais para grupo/desfecho e citações contínuas; interpretação pertence à justificativa.
- Explicita que valor e n recebem somente o número literal; prefixos como `n =` permanecem na citação. Cabeçalhos de subamostras devem ser citados e sua natureza informada, sem presumir seguimento completo.
- A conferência literal mantém os mesmos critérios de aceitação. Campos removidos agora guardam motivo e proposta original limitada a campo/página/citação, até 16 campos por operação. Não há gravação da página inteira no histórico de entrada.
- Avisos em PT/ES identificam campo e motivo; campos recusados não são preenchidos por reparo automático.

## Verificação técnica

`npm run verify` passou: lint, TypeScript, 99 scripts de testes, build e smoke. Regressões cobrem n com prefixo inválido, n literal do cabeçalho, citação montada, proposta removida preservada e avisos PT/ES. Os testes locais usam provedor simulado e não medem qualidade real da IA.

## Rodada real v3 — não aprovada

Cinco novas operações, mesmas fontes e objetivos, sem edição de campos ou do gabarito: sete linhas para oito alvos. Dos 44 campos esperados preenchidos, 35 concordaram, três ficaram vazios e seis pertenciam à linha não aproveitada da revisão sistemática. Os quatro nulos esperados concordaram. Não houve conflito entre campos aproveitados e a referência; a rodada perdeu campos em relação à v2 e não é considerada melhoria de qualidade global.

- Recuperou a comparação simples PA High/Low e os dois n das subamostras.
- Bloqueou um intervalo de baseline que a IA associou à citação de Week 24.
- Na revisão, a IA mudou espaços dentro de uma citação e produziu uma linha extra para n. As propostas foram descartadas.
- No ensaio de corrida, as duas citações de desfecho combinaram frases não contíguas e foram removidas.

Backup baixado no navegador: `tests/fixtures/published-results-live-pilot-20261206-v3.json`; placar: `docs/published-results-agreement-20261206-v3.json`. Todos os resultados estão pendentes. Consumo: 25.766 tokens / US$ 0,004898. A maior rastreabilidade demonstrou as falhas; não as corrigiu por si só.

## Implementação v4 — seleção de trechos

`reading.results.v4-source-anchor-ids`: o servidor divide o texto normalizado recebido em trechos contínuos sobrepostos, com ID e página. Todas as páginas recebidas são cobertas, sem selecionar frases pelo gabarito. A IA fornece `{raw,anchorId}` para cada campo; o servidor recupera página e citação da fonte. IDs inexistentes, rótulos fora do trecho e números não literais continuam recusados. Respostas já verificadas no formato anterior permanecem compatíveis para conferência, histórico e testes.

Os trechos têm até 480 caracteres e podem abranger várias linhas de uma tabela. Isso evita a reescrita de citações, mas não comprova a associação correta entre coluna, grupo, momento e intervalo. A conferência visual continua necessária. O rótulo de n passou a “n publicado” em PT/ES, para não confundir um n de cabeçalho com prova de seguimento completo. Avisos de operação também aparecem quando nenhuma linha é aproveitada.

Regressões verificam recuperação exata de página/citação por ID, recusa de ID inventado ou rótulo ausente, cobertura integral do texto, e procura por token numérico completo quando uma ocorrência anterior é apenas fragmento. O primeiro fragmento não pode ocultar uma ocorrência posterior válida; o critério de token completo permanece.

## Rodada real v4 e refinamento v4.1

A v4 passou em `npm run verify` e foi instalada no preview `dpl_G8ZXP74cj49egoPTZiA5ytNaSACr`, commit `015fcb68716287c43aac4f5f0617b8f4a9c889f4`. Cinco novas operações reais: sete linhas, 37/44 campos preenchidos concordantes, um campo omitido e seis na linha não proposta. Os quatro nulos esperados concordaram. Sem conflito numérico nos seis campos pontuados, sem cópia de citação inválida.

Recuperou todos os campos pontuados da revisão e de osteoartrite; manteve o ensaio de corrida. Faltou Control no ensaio de educação em dor. No transversal, a IA escreveu o rótulo composto não contíguo “PA High” e escolheu o trecho numérico para a unidade OR, que não estava ali: ambos foram removidos. A presença das citações exatas não resolveu essas duas falhas de geração. Backup e placar têm sufixo `20261206-v4`.

A v4.1 mantém o mesmo mecanismo e exige cobrir todos os alvos explicitamente pedidos, avisando qual não foi extraído. Para cabeçalho e rótulo separados, pede somente o rótulo contíguo com um trecho que contenha seu contexto. Não aceita concatenação nem preenche campos por reparo silencioso. A v4.1 foi instalada no preview `dpl_9dohVzdFSzEtD44rG3EeLE78BTsj`, commit `25cc24bbf19cd180dd4d5b03cd2d9a30af70854a`. Lint, TypeScript, testes direcionados de extração/API/corpus, build e smoke passaram depois do ajuste de prompt. O mecanismo/interface da v4 já havia passado pelos 99 scripts completos; eles não foram repetidos integralmente para as duas instruções adicionais.

## Rodada final v4.1 — ganho medido, revisão ainda necessária

Cinco novas operações reais no navegador, mesmas fontes, páginas, perguntas e gabarito, sem editar ou confirmar campos. As oito propostas foram salvas e recuperadas após recarregar. Todas continuam pendentes.

| Rodada | Linhas / 8 | Concordantes / 44 esperados preenchidos | Campos omitidos nas propostas | Campos em linhas não propostas | Nulos concordantes / 4 |
| --- | ---: | ---: | ---: | ---: | ---: |
| v2 — 04/05 de dezembro | 7 | 36 | 4 | 4 | 2 |
| v3 — 06 de dezembro | 7 | 35 | 3 | 6 | 4 |
| v4 — 06 de dezembro | 7 | 37 | 1 | 6 | 4 |
| v4.1 — 06 de dezembro | 8 | 43 | 1 | 0 | 4 |

Na v4.1, os seis campos pontuados são desfecho, grupo, momento, valor, n e intervalo/DP. Não houve valor preenchido conflitante com a referência, medida incorreta ou âncora literal inválida nesses campos. O desfecho da segunda comparação de corrida ficou vazio: a IA escolheu `p1a7`, cujo texto começa depois do rótulo “running pain”. O valor, o grupo, T 24 e o intervalo dessa linha conferem. O campo não foi preenchido por aproximação nem por copiar a outra linha.

A unidade OR do transversal também foi removida por apontar ao trecho errado; ela e o detalhamento do ajuste não fazem parte desse placar. Os dois rótulos de osteoartrite voltaram a ser Knee OA; as citações distinguem subamostras, mas a apresentação principal ainda pode explicitar melhor esse contexto. A divergência semanas/meses do ensaio de educação em dor não recebeu aviso específico da IA. Por isso, 43/44 não significa qualidade completa, nem 8/8 linhas significa oito resultados aprovados.

Consumo final: 23.825 tokens / US$ 0,003551. Backups e placares preservados com sufixos `20261206-v3`, `20261206-v4` e `20261206-v41`. O teste real de interface em espanhol preservou sete propostas pendentes da rodada v4 e manteve Word/Excel bloqueados; o idioma foi restaurado para PT antes da rodada final.

Esta referência de cinco artigos do mesmo editor foi revista com assistência de IA e usada para ajustar o extrator. Não é avaliação independente nem amostra de validação externa.

## Próximo passo

Resolver a seleção de trecho para rótulos e unidades sem concatenação ou preenchimento por inferência, melhorar a apresentação de subamostras e medir alertas de inconsistência da fonte. Depois testar fontes de outras editoras, com gabarito preparado antes das chamadas e conferência independente, antes de integrar a tabela ao manuscrito.

Sem pooling, OCR, aprovação automática ou publicação em produção.
