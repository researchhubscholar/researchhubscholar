# Correções da validação no Cloud Browser — 30/11/2026

Escopo: branch `preview/writing-stability`. Não promover para produção nesta etapa.

## Implementado

- Ficha de leitura: saída nativa estrita com os cinco destinos aceitos, confiança enumerada e campos obrigatórios. Instrução para priorizar o resultado primário, sem inventar dados. Reserva, liquidação financeira e modelo permanecem no fluxo existente; não acrescenta novas tentativas pagas.
- Manuscrito: serialização dos salvamentos; a inserção espera o autosave e preserva uma versão anterior antes de alterar o texto. Confere novamente o conteúdo após operações assíncronas e protege a ordem das fontes usada pela prévia.
- Novo manuscrito: tipo inicial herdado do desenho do projeto. O tipo de manuscritos existentes continua respeitando a decisão já salva.
- Citações: formatação por identidade da fonte e ordem de primeira aparição. Conversão das marcações gerenciadas entre numeração e autor/ano; bloqueio de conversões ambíguas e aviso para marcações sem fonte. Exportação usa texto e bibliografia formatados juntos. Não certifica conformidade integral com normas ou regras de periódicos.
- Extração: preserva `mm Hg` inteiro e reconhece expressões como `hazard ratio with intensive treatment, 0.75`, mantendo trechos literais e associações entre fragmentos pendentes de revisão humana.
- Revisões narrativas: seleção explícita das linhas da tabela durante a exportação. A referência pode continuar citada sem fazer parte da tabela. Aviso de ausência de resultados distingue uma tabela selecionada de uma base numérica ausente.
- Radar: link para Biblioteca preserva o projeto e mostra sua contagem.
- Ideias: separa critérios de inclusão/exclusão somente quando há dois rótulos explícitos. Conteúdo ambíguo é preservado integralmente; nenhuma decisão de elegibilidade é inferida.

## Instalação

Pendente de publicação e confirmação do deployment de preview deste commit. Sem migração de banco de dados.

## Validação local

Testes dedicados cobrem troca segura de números, marcadores repetidos/agrupados, conversão de ida e volta, fontes ambíguas/desconhecidas, tipo inicial, SPRINT, unidades, critérios PT/ES/EN, aviso da matriz e salvamentos concorrentes. O teste do componente real também reproduz inserção com autosave em andamento e verifica o snapshot anterior.

A suíte completa inicialmente retornou 87/92 aprovados, com os mesmos cinco testes já pendentes na base. O harness do teste `manuscript-safe-flow` foi atualizado nesta correção e passou, incluindo o novo cenário concorrente. Os quatro outros testes pendentes são `recharge-purchase-interface`, `financial`, `project-guide` e `migration-inventory`; não foram usados como evidência de validação dos fluxos que eles não conseguem executar.

Lint e tipos aprovados. Build final e smoke HTTP de rotas públicas/privadas, autenticação, API, redirects e headers aprovados. Validação no navegador ainda pendente neste documento. Resultados observados no deployment serão registrados no relatório de reteste.
