# Refinamento de ideias sem navegação automática

Ao concluir Refine e buscar literatura, a página salvava a proposta original e redirecionava automaticamente para o Radar. Isso retirava o pesquisador de Ideias antes de revisar e aplicar o refinamento.

O refinamento continua utilizando o endpoint existente, com a mesma consulta à literatura e contabilização de IA. A resposta fica no painel da proposta em Ideias, expandido para revisão. Aplicar refinamento altera a proposta em tela; Validar no Radar permanece uma ação separada que salva a versão escolhida antes de navegar. Respostas e erros de uma requisição iniciada em outra conta são descartados.

Regressão reproduzida antes da correção: ao concluir o refinamento, o teste registrou uma navegação onde esperava zero. Após a correção, a interface real compilada passou em português e espanhol: ausência de navegação e de handoff automático, resultado disponível, aplicação explícita, salvamento da versão refinada antes de validar, clique duplo, falha de refinamento e troca de conta durante a requisição. O backend de literatura não foi alterado.

Nenhuma migração de banco nem mudança de planos, pagamentos, cupons ou sinalizadores comerciais é necessária para esta correção.
