# Encerramento das quatro pendências de testes — 01/12/2026

Escopo: branch `preview/writing-stability`. Correções nos ambientes de teste e no inventário de SQL; não há alteração de regras comerciais, telas ou código de execução da aplicação.

| Pendência | Causa | Correção e evidência |
| --- | --- | --- |
| `recharge-purchase-interface` | Estados React eram preenchidos por índices de hooks antigos. | O teste executa os efeitos reais de autenticação, carregamento das licenças e cotação, com banco/pagamento simulados. Confere licença, quantidade, recálculo, cotação indisponível, pagamentos desativados, usuário sem sessão e retorno somente com confirmação de cumprimento do pedido. |
| `financial` | Helper científico importado pelo handler compartilhado não era resolvido no harness. | Resolução compartilhada e explícita dos módulos reais sem efeitos na importação. Permanecem os testes de saldo, custo em falhas, reserva atômica, limites, recarga idempotente e permissões. |
| `project-guide` | O harness não acompanhava as dependências do handler compartilhado. | Usa o mesmo resolvedor explícito; banco e provedor continuam simulados por cenário. Confere isolamento por conta/projeto, privacidade, histórico, recusa/erro e idioma. |
| `migration-inventory` | `scholar_campaign_coupon_window.sql` não constava no manifesto. | Arquivo incluído como schema, com SHA-256 e dependência de `scholar_campaigns.sql`. O teste do banco descartável instala o manifesto completo e reaplica o SQL da janela do cupom. |

Nenhum teste foi removido ou ignorado, e nenhuma validação da aplicação foi afrouxada para obter aprovação. Dependências desconhecidas continuam causando erro no harness.

## Estados de validação

- **Implementado:** correções de testes, resolvedor compartilhado e inventário.
- **Validado isoladamente:** as quatro pendências passaram; o ensaio PostgreSQL de instalação/reaplicação também passou.
- **Verificação completa:** `npm run verify` aprovado, com lint, TypeScript, 92/92 scripts de teste, build e smoke HTTP.
- **Instalação:** commit e deployment de preview serão identificados no relatório atualizado após confirmação. Nenhum SQL foi executado em banco real nesta correção; a presença no manifesto não comprova instalação anterior no Supabase.

O resultado encerra estas quatro pendências técnicas. Não substitui homologação de pagamento real, permissões entre contas reais, colaboração com orientador e demais verificações manuais de lançamento.
