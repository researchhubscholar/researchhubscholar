# Extração publicada — precisão e conferência

Data: 04/12/2026. Base: `598b2d46f4ad1069565f4f28a8f2ab3154b337b8`.

## Implementado

- Prompt `reading.results.v2-outcome-timepoint-context`: procurar o momento de
  cada valor na frase completa e em cabeçalhos; preservar espaços, idioma e
  rótulos, sem deduzir datas da pergunta, converter semanas em meses ou confundir
  a publicação com o seguimento.
- Citações por campo de até 700 caracteres, com localização literal já existente.
  Campos diferentes podem citar cabeçalhos e páginas diferentes, desde que a
  relação com o resultado seja sustentada e conferida pelo pesquisador.
- Orientações para distinguir média/mediana, DP/EP/IC, n de grupo/total/casos/eventos,
  OR bruto/ajustado e modelo de p-valor/ajuste da estimativa extraída.
- Avisos de extração limitados, persistidos em cada proposta, preservados na cópia
  JSON e nas exportações. Divergências na publicação exigem conferência: não são
  corrigidas silenciosamente. Texto com glifos ilegíveis apresenta aviso próprio.
- Interface PT/ES distingue campo não extraído de ausência comprovada no artigo.
  A confirmação humana continua obrigatória por resultado.
- Não há nova migração SQL nem alteração de franquia, licença ou provedor.

## Referência fixa para o piloto

`tests/fixtures/published-results-corpus.json` reúne cinco fontes reais CC BY,
oito linhas de referência, DOI, hash integral do PDF, página física e trechos.
O gabarito foi preparado por revisão assistida por IA do texto e da imagem das
tabelas, antes das chamadas ao vivo. Não é uma avaliação independente feita por
especialista clínico. As ambiguidades da fonte estão registradas por caso.

| DOI PLOS ONE | Caso | Objetivo da conferência |
| --- | --- | --- |
| 10.1371/journal.pone.0295645 | Ensaio de treino de corrida | Duas comparações, números negativos e momento compartilhado na frase |
| 10.1371/journal.pone.0294302 | Ensaio de educação em dor | Média e DP por grupo; divergência semanas/meses na própria publicação |
| 10.1371/journal.pone.0239429 | Estudo transversal de sono | OR ajustado, coluna correta, n ambíguo e ausência de seguimento |
| 10.1371/journal.pone.0229783 | Acompanhamento de osteoartrite | Duas subamostras, média versus mediana e n específico |
| 10.1371/journal.pone.0303594 | Revisão sistemática e metanálise | Subgrupo temporal, tamanho da amostra e desigualdade ilegível na camada de texto |

O avaliador `scripts/evaluate-published-results.cjs` compara uma cópia JSON
baixada **antes de correções manuais** com seis campos de referência: desfecho,
grupo, momento, valor, n analisado e dispersão/intervalo. Separa concordância,
omissão, divergência, campo sem âncora e abstenção. Confere ainda o tipo de medida.
Equivalência textual conservadora não substitui adjudicação semântica das diferenças.

## Validação

- Testes de regressão: referências literais e páginas, momento omitido, n total
  indevidamente usado como n do grupo, mediana em lugar de média, avisos limitados,
  exportação PT/ES, recuperação sem aprovação automática e eventos da interface.
- Piloto com modelo ao vivo e leitura do PDF/resumo da Biblioteca: registrar após
  homologação no preview. Os testes com respostas controladas não são esses testes.
- Produção não é publicada nesta etapa.

## Limites

Cinco artigos do mesmo editor são um piloto pequeno. O fluxo não atesta relações
geométricas entre células, não executa OCR, não verifica confiabilidade metodológica
dos artigos e não combina resultados. Depois desse piloto, ampliar formatos e
submeter a referência a revisão independente antes de estimar precisão geral.
