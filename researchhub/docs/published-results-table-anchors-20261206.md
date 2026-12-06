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

Homologação real da v4 pendente neste registro; repetir novamente os mesmos cinco casos. Sem pooling, OCR, aprovação automática ou publicação em produção.
