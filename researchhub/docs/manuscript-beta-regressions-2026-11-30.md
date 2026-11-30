# Correções do Beta de manuscrito em 30 de novembro de 2026

Correções motivadas por três pares de manuscritos inteiramente fictícios testados
no preview. Não há migração SQL, mudança de plano, alteração de configuração de
produção ou edição automática dos dados/manuscritos do pesquisador.

## Implementado

- Conferências textuais restritas para variação relativa com base inicial explícita,
  contagem de estudos versus relatórios, frequência de estudos versus participantes,
  N completo versus incluídos, manutenção além do acompanhamento e equivalência
  contradita pelas limitações do próprio manuscrito. As regras se abstêm quando
  não há suporte textual suficiente ou a interpretação é ambígua.
- As conferências são mescladas no servidor ao relatório da IA, preservando trechos
  literais. Não validam eficácia clínica, dados primários ou trabalhos reais.
- Índice de passagens com IDs verificados; os IDs são resolvidos exclusivamente
  para a origem/campo correspondente. Citações inventadas continuam rejeitadas.
- Erros distintos não são descartados apenas por compartilhar os mesmos trechos.
  O pesquisador pode consultar o título e o motivo de uma proposta não incorporada.
  O resumo do relatório não mantém uma conclusão descartada na conferência.
- A alegação de que falta declarar simulação no resumo é rejeitada quando essa
  declaração já aparece no texto disponível.
- Word omite a triagem completamente vazia e identifica a origem das contagens
  de uma triagem preenchida. Registros incluídos na coleta e N completo das
  análises ficam separados; fluxos antigos recebem os rótulos de apresentação
  atuais sem alteração dos registros. A figura informa válidos, ausentes e total.
- Contador de seções e indicação de resumo iniciado usam texto presente, em vez
  de limites arbitrários de palavras. Informações do motor de cálculo deixam a
  tabela científica no Word; continuam disponíveis nas saídas técnicas.

## Validado localmente

`manuscript-beta-regressions.cjs` reproduz os seis erros encontrados no preview e
os três controles coerentes. Verifica paridade entre Panorama/foco, cálculo de
50% de 4 para 6, ausência de denominador, base zero, arredondamento, subgrupos,
dois problemas nos mesmos trechos, origem de IDs e declaração de simulação.

`manuscript-beta-export-regressions.cjs` confere as seções dos três controles,
zero válido e grupos codificados, seis observações completas entre sete incluídas,
ausências, fluxos históricos, legendas e triagem vazia/preenchida.

Lint, tipos, build e smoke passaram. Foram executadas 91 entradas de testes:
86 passaram e cinco falhas já existiam no commit-base `54ace35`. Todas foram
reproduzidas em uma worktree sem as alterações:

- `recharge-purchase-interface.cjs`: botão não localizado pelo harness.
- `financial.cjs`: dependência `manuscript-native-output` não prevista no harness.
- `project-guide.cjs`: dependência `ideas/translation` não prevista no harness.
- `manuscript-safe-flow.cjs`: componente Beta não previsto no harness.
- `migration-inventory.cjs`: inventário de migrações já divergente.

Essas falhas não foram removidas nem tratadas como testes aprovados. Não houve
ampliação do escopo para compras ou migrações.

## Instalação e validação no preview

Publicação e reteste autenticado devem ser registrados separadamente da
implementação. Repetir os mesmos controles e versões com erros, conferir os
três DOCX e restaurar os conteúdos após os testes. A matriz de evidências com
artigos vinculados e referências bibliográficas continua sendo uma validação
adicional; os testes sintéticos não a certificam.
