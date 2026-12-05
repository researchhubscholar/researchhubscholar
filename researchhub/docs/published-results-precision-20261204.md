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

## Homologação parcial registrada

- Preview funcional: `dpl_2TpPhM1SsyLJcpbjdk35RKZwUtQV`, commit
  `90b2b4766193f537537344e170917309894a47cc`, sem publicação em produção.
- O corpus de cinco PDFs foi processado com PDF.js e importado no navegador como
  fontes com hash, texto e páginas físicas. Os quatro casos de tabela tiveram
  conferência visual das páginas usadas no gabarito. Isso não equivale a cinco
  extrações do modelo ao vivo: somente uma delas foi concluída.
- A operação real `35a91b8d-2702-48a5-a54e-43fd8356c585` gerou duas propostas
  para o artigo e0295645. Ambas trouxeram `T 24`, sem correção manual. Desfecho,
  grupo, valor, momento e intervalo concordaram com a referência: 10/10 campos
  presentes avaliados; o n analisado permaneceu vazio nos dois resultados.
  A interface informou 4.487 tokens e US$ 0,000889.
- A cópia `tests/fixtures/published-results-live-pilot-20261204.json` preserva
  as fontes e os campos/trechos lidos pela interface, com decisões pendentes.
  O checkpoint distingue um caso concluído de quatro ainda não concluídos.
  A equivalência desse piloto não é uma estimativa de precisão geral.
- Na Biblioteca da mesma conta de QA, um PDF publicado foi salvo e carregado
  na extração: páginas 1 e 2 de 15, com o mesmo SHA-256. O resumo já salvo do
  SPRINT foi carregado separadamente como somente resumo, sem página de PDF.
  Esse teste ocorreu no preview anterior, cujo adaptador da Biblioteca é o mesmo.
- A tentativa seguinte de IA (e0294302) retornou 401; o salvamento também recebeu
  uma resposta de acesso inesperada. A renovação do link viabilizou o primeiro caso,
  mas não resolveu o acesso de forma duradoura. A conta conectada à Vercel mostrou
  falta de acesso direto ao preview; a solicitação de login foi interrompida.
  A causa final da falha das requisições não foi demonstrada por logs de aplicação.
- Verificação integral final executada na Vercel para o commit
  `80425f898c5fff1835cedbf3c17a668260a339b8`: `npm run verify` passou,
  incluindo lint, tipos, os 99 scripts, build e smoke das rotas. Preview final
  `dpl_D3mkhpD7z3ViPir5aADR6S7RyzsX`, estado READY e target de preview.
- A regressão de erro estruturado passou: o rascunho é preservado e a mensagem
  não exibe “[object Object]”. A versão final dessa mensagem foi validada pelos
  testes; não houve nova sessão de navegador após a interrupção da autenticação.
- O executor local falhou ao reiniciar. Os ajustes finais e o checkpoint foram
  recuperados e salvos diretamente no GitHub; a verificação remota acima cobriu
  essa versão final. Produção permaneceu sem alterações.

Atualização de 05/12: o acesso necessário voltou a funcionar e os quatro casos
restantes foram executados. A rodada consolidada está em
`published-results-live-20261205.md`: sete propostas para oito alvos, com um falso
negativo e quatro campos omitidos em propostas existentes. O próximo passo é
corrigir a leitura das tabelas e repetir os mesmos casos antes de integrar ao manuscrito.
