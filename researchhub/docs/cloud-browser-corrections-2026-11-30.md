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

Correções principais instaladas no preview no commit `b853e74`, deployment `dpl_H6Rf7inQrCVh753Sy8xG9fhcDWzQ` confirmado como READY, sem promoção para produção. Sem migração de banco. O complemento abaixo está preparado para o próximo deployment de preview.

## Validação local

Testes dedicados cobrem troca segura de números, marcadores repetidos/agrupados, conversão de ida e volta, fontes ambíguas/desconhecidas, tipo inicial, SPRINT, unidades, critérios PT/ES/EN, aviso da matriz e salvamentos concorrentes. O teste do componente real também reproduz inserção com autosave em andamento e verifica o snapshot anterior.

A suíte completa inicialmente retornou 87/92 aprovados, com os mesmos cinco testes já pendentes na base. O harness do teste `manuscript-safe-flow` foi atualizado nesta correção e passou, incluindo o novo cenário concorrente. Os quatro outros testes pendentes são `recharge-purchase-interface`, `financial`, `project-guide` e `migration-inventory`; não foram usados como evidência de validação dos fluxos que eles não conseguem executar.

Lint e tipos aprovados. Build final e smoke HTTP de rotas públicas/privadas, autenticação, API, redirects e headers aprovados. Validação no navegador ainda pendente neste documento. Resultados observados no deployment serão registrados no relatório de reteste.

## Reteste no Cloud Browser

No preview b853e74: três solicitações de ficha concluídas com dois abstracts; introdução inserida na primeira tentativa, com nova versão Antes da IA e persistência após recarregar; numeração por primeira aparição, conversão de marcações para ABNT e retorno a Vancouver; dois DOCX baixados com uma linha de estudo selecionada e duas referências mantidas. HR primário 0,75 e unidades mm Hg identificados nos cartões. Critérios separados transferidos para um projeto de QA novo, que abriu manuscrito como Revisão. Link do Radar manteve o projeto e seus dois artigos na Biblioteca.

Os dois DOCX foram inspecionados no XML e em suas seis páginas renderizadas: sem cortes ou sobreposição observados. Não houve certificação de normas bibliográficas integrais ou revisão científica do conteúdo.

## Complemento identificado no reteste

O gerador compacto de ideias reutilizava critérios como limitações e métodos como recursos quando havia desenho específico. Esses campos passam a informar explicitamente que a análise específica está pendente, em PT/ES/EN, sem simular informação gerada ou aprovação ética. A função recebe o idioma efetivo da solicitação. Novos testes verificam que campos científicos distintos não são confundidos. Conteúdos históricos não são reescritos.

Instalação e reteste deste complemento serão registrados no relatório final, sem confundi-los com o reteste do preview b853e74 acima.

## Complemento de confiabilidade do desenho — 01/12/2026

A continuação do reteste encontrou uma geração rejeitada por formato de pesquisa incompatível (operação 4a4944f9-246b-4d8f-885b-b82479ed1600). Não foi tratada como sucesso nem convertida artificialmente em outro desenho. O esquema nativo passa a restringir `studyType` ao subtipo solicitado, com rótulos PT/ES/EN, ou aos tipos de revisão quando apenas a categoria foi escolhida. Pedidos ambíguos não recebem escolha arbitrária. Mantêm-se a validação científica posterior, a franquia, os limites e o modelo. Corrigido também o reconhecimento de “cualitativo” em espanhol. Identificador de prompt: `ideas.v8-native-design`.

Os testes verificam os onze desenhos nomeados nos três idiomas, compatibilidade com os limites de comprimento e rejeição de desenho alternativo. O relatório final registra implantação e reteste desta versão, separadamente dos anteriores.
