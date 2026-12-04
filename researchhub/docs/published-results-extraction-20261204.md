# Extração de resultados publicados — segundo incremento

Data: 04/12/2026. Base: a63f90e3b7e51f28d7a7fb401886db9a536580a6.

## Implementado

- `/resultados/extracao?projeto=...`: ambiente vinculado a um projeto do autor,
  acessível a partir da matriz de revisões. A rota herda autenticação e licença.
- `/dados-resultados-preview/artigos`: leitura/conferência manual de PDFs reais
  com cópias JSON e exportação; disponível somente fora de produção.
- Fonte local em PDF digital ou PDF/resumo de artigo da Biblioteca vinculado ao projeto.
- Até 10 MB por PDF, 40 páginas e 18 mil caracteres por leitura, com intervalo
  escolhido e cobertura explícita. Não há OCR de escaneados.
- SHA-256 do arquivo original, páginas físicas, trechos literais e deslocamentos
  no texto normalizado recebido. Relações de células/cabeçalhos não são atestadas
  automaticamente. O PDF original local não é persistido por este módulo;
  trechos, identificador e decisões são salvos no projeto.
- Extração por pergunta/desfecho no modo `reading/results_extraction`, usando
  provedor, franquia, limite diário e liquidação já existentes.
- Esquema nativo estrito com até dois resultados por operação. Campos:
  desfecho, grupo, momento, valor, n analisado, unidade, dispersão/intervalo e ajuste/modelo.
- Números mantidos na grafia da fonte, incluindo sinais, espaços e desigualdades.
  Não se calculam ou convertem estimativas neste incremento.
- Resultado sem valor literal verificável é descartado; campos sem apoio são
  mantidos como ausentes. A verificação literal não atesta interpretação científica.
- Conferência humana dos vínculos entre campos e aceitação explícita de ausências.
  Uma extração com ausências pode ser apresentada com “não informado”, mas não é
  marcada como completa para comparação quantitativa.
- Edições e mudanças no texto-fonte invalidam confirmações anteriores.
- Identificador de estudo editável para relacionar diferentes publicações.
- Reutilização de uma extração já disponível para o mesmo conteúdo/desfecho,
  evitando nova chamada paga acidental.
- Word/Excel somente com extrações conferidas, cobertura e fonte de cada campo.
- Cópia JSON de recuperação de até 10 MB; reabrir uma cópia exige nova conferência. O limite de salvamento do projeto continua em 1,5 MB.
- Persistência opcional no JSON `reviewEvidence` de `scholar_project_results`,
  usando a revisão otimista e RLS já existentes. Preserva dataset, notas, análises
  e demais propriedades atuais. Conflito de gravação mantém o rascunho.
- Mudança de conta limpa o estado e descarta respostas tardias.
- Histórico da operação de IA registra metadados/cobertura, sem duplicar todas
  as páginas no input_snapshot. O resultado estruturado permanece no artefato.
- PT/ES e indicação de consumo da operação.

## Instalação

Não exige migração SQL nova. O salvamento depende do módulo de resultados e
`scholar_save_results` já instalados. A publicação deste incremento começa
em preview, preservando o domínio de produção.

## Validação técnica

- `tests/published-results.cjs`: fonte publicada sob CC BY, localização literal,
  números com sinal e zero, páginas incorretas, dados ausentes, esquema nativo,
  remoção de propostas não sustentadas, confirmação, mudanças de fonte e cópias.
- `tests/published-results-interface.cjs`: eventos do componente real em PT/ES,
  caminhos manual/IA, downloads OOXML, cópia JSON, preservação de dados anteriores,
  conflitos de revisão, falha de carga, reutilização e mudança de conta.
- `tests/published-results-api.cjs`: handler HTTP real com banco/provedor substituídos,
  reserva e liquidação como `reading`, formato nativo, conferência de trechos,
  histórico mínimo, propriedade de projeto/artigo e tratamento de falha com consumo.
- O corpus de PDF usa de Souza Júnior et al., PLoS ONE 19(1):e0295645 (2024),
  DOI 10.1371/journal.pone.0295645, licença CC BY. Pequenos trechos do PDF são
  guardados em `tests/fixtures/published-results-source.json`, com atribuição.
- O PDF original de 15 páginas foi processado com PDF.js 4.10, incluindo espaços
  entre sinal negativo e valor e entre T e o momento: essas grafias são preservadas.

### Homologação no Cloud Browser em 04/12/2026

- Commit funcional validado: `96fe786801f5903d3eda63c3cf5487b2121c93d9`.
  Preview `dpl_AUc5v3VmHLk1DEk4E1JvHBtUoBda`; produção preservada.
- `npm run verify` passou: lint, tipos, 98 scripts, build e smoke das rotas.
- O navegador leu as páginas 1 e 2 do PDF publicado de 15 páginas e exibiu
  cobertura parcial e SHA-256 `46dedef50adc1baedd754bca56c13963b757408858a4abe90f9958cb10cad124`.
- Valor manual `999`, ausente do trecho, bloqueou a confirmação; o valor literal
  negativo `− 3.2` foi localizado. A conferência e a tabela preservaram `T 24`.
- Word, Excel e JSON foram baixados. O JSON foi reimportado e os dados retornaram
  pendentes de conferência. A interface em espanhol manteve o texto-fonte original.
- Uma sessão autenticada abriu o projeto já destinado a QA, carregou seu workspace,
  importou a fonte real e salvou os dados remotamente.
- A operação real `05dbdbe8-b173-4b62-8d24-add05e1825bb` propôs duas comparações
  em dor durante a corrida: Impact x Control (`− 3.2`, IC95% `− 5.1` a `− 1.3`)
  e Cadence x Control (`− 2.9`, IC95% `− 4.8` a `− 1.0`). A interface informou
  4.027 tokens e US$ 0,000772. Os valores, grupos, desfecho e intervalos coincidiram
  com os trechos da página 1; todas as propostas começaram pendentes.
- Limitação observada: o momento ficou vazio nas duas propostas, apesar de estar
  no texto. Foi preenchido manualmente como `T 24`, com trecho literal de apoio,
  antes da confirmação. O número de participantes na alocação não foi usado como
  n analisado no seguimento; n, unidade e ajuste permaneceram explicitamente ausentes
  nesta leitura parcial, após conferência.
- A confirmação exigiu novas marcações para cada resultado. O registro manual
  duplicado foi rejeitado; somente as duas comparações revisadas apareceram na tabela.
- O salvamento e uma nova carga recuperaram fonte, campos, rejeição e as duas
  confirmações. Word, Excel e JSON também foram baixados do projeto autenticado.

Este caso confirma o funcionamento integrado da leitura, chamada real, conferência,
persistência e downloads. Não estima sensibilidade ou precisão geral da IA. A
leitura de PDF/resumo já armazenado na Biblioteca e as relações visuais de células
de tabelas ainda precisam de cobertura em um corpus maior.

## Limites e próximo passo

O incremento prepara uma tabela de extração, com decisões do autor. Não executa
metanálise, avaliação automática de risco de viés, OCR ou exportação direta ao
manuscrito. A cópia JSON é uma recuperação de rascunho, não uma assinatura de
aprovação nem uma trilha de auditoria imutável.

O próximo ciclo deve usar um corpus maior com gabarito humano, medir acerto por
campo e associação entre grupo/desfecho/momento/n, e ampliar a extração de tabelas
preservando linhas/cabeçalhos. Depois, integrar saídas conferidas ao manuscrito.
