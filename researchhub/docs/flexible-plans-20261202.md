# Planos flexíveis — implementação de 02/12/2026

Base: `ab63834b395bdf39108ba4c1576a949bd2603e65`, branch `preview/flexible-plans-20261202`.

## Regras implementadas

- Foco: R$ 99,99 / 3 meses / 500 mil tokens / 1 projeto ativo.
- Evolução: R$ 149,99 / 3 meses / 1 milhão / 2 projetos ativos / 1 orientador por conta.
- Jornada: R$ 219,99 / 6 meses / 1,5 milhão / 3 projetos ativos / 1 orientador por conta.
- Anuais e institucionais preservados. Escrever com IA usa a carteira em todos os planos.
- Flexíveis e Essencial: 20 gerações concluídas/dia UTC. Plus/Premium mantêm a política existente.
- Arquivamento libera vaga; reativação exige licença e vaga. Bloqueios também no banco, inclusive nas chamadas de salvamento existentes. Projetos e histórico são preservados.
- Autores com contratação individual paga e confirmada podem ler/exportar após vencimento; ferramentas de edição e IA exigem licença ativa.
- Mesma pessoa como orientador nos flexíveis; compartilhamento explícito em cada projeto. Convites pendentes também reservam a identidade. Comentários e histórico são preservados nas revogações.
- Franquia base e recargas separadas por período. Consumo liquidado usa primeiro a base; uma reserva pendente impede encerrar o saldo para recontratar.
- Desconto = preço de tabela × saldo base / franquia base × 20%, arredondado uma vez em centavos. Mesmo plano/conta, sem cupom, uma utilização por período. O saldo base anterior é encerrado e a nova base é integral.
- Pagamento só concede acesso após confirmação validada no webhook; duplicatas não concedem novos períodos ou saldo.
- PESQUISA100 restrito aos anuais no servidor.
- Interface e mensagens novas em português e espanhol.

Na primeira contratação flexível de uma conta antiga que já tenha projetos acima do limite, os mais recentes permanecem ativos; os demais são arquivados reversivelmente. Essa condição aparece no resumo da contratação. A migração não arquiva projetos de assinantes anuais existentes.

## Migração e configuração

Arquivo: `supabase/scholar_flexible_plans_20261202.sql`, inventariado por SHA-256. Inclui checagem anterior à DDL de 16 tabelas e 16 funções, interrupção diante de definições desconhecidas e duas consultas finais para conferir catálogo e configuração. Instalar por último após revisão das definições reais e dos pré-requisitos. Preview e produção do ResearchHub compartilham banco: um preview de frontend não isola as alterações SQL.

O projeto usa arquivos SQL revisados e manifesto próprio, sem instalação automática por push. Não executar o manifesto inteiro: contém históricos e operações específicas de contas. A migração preserva funções comerciais anuais anteriores sob nomes sem permissão de execução para clientes, acrescentando as regras dos flexíveis.

As vendas novas começam bloqueadas por `flexible_plans_enabled=false`. A configuração `flexible_recharge_rollover` começa sem decisão (`NULL`). Não ativar enquanto as regras comerciais abertas não forem confirmadas.

O código admite:

- `flexible_recharge_rollover=true`: preserva recargas restantes na próxima contratação;
- `false`: encerra o saldo de recargas junto com o período;
- `flexible_bonus_expiry_days=NULL`: bônus sem prazo de resgate;
- inteiro positivo: prazo de resgate em dias desde o encerramento do período.

Essas alternativas não equivalem a uma decisão comercial. A proposta em consulta é preservar recargas, bônus até utilização, pagamento único por Pix/cartão e recontratação após vencimento, sem recorrência automática. Mudanças de plano e contratação antecipada de flexíveis ficam indisponíveis nesta primeira versão. Direitos e comportamento de renovação dos anuais existentes continuam preservados.

Não há exclusão agendada de pesquisas ou novo prazo de retenção neste incremento.

## Validação

`tests/flexible-plans.cjs`: PostgreSQL descartável via PGlite, migração reaplicada, limites reais de projeto/RLS, arquivamento/reativação, edição negada em arquivo e após vencimento, bônus sem recargas, recarga paga idempotente, renovação com base nova, saldo preservado na configuração testada, liquidação real de uso, teto de 20/dia, Plus acima de 20/dia e convite da mesma pessoa em dois projetos.

`tests/recharge-purchase-interface.cjs`: tela real de recontratação recupera Foco de licença expirada, apresenta o desconto calculado pelo servidor e envia compra com pagamento único; licenças expiradas não aparecem nas opções de recarga.

`tests/token-recharge-checkout.cjs`: handler real de checkout com provedor simulado; valores e vigências de 3/6 meses, Pix/cartão e cobrança única; rejeição de parcelamento flexível. Testes existentes continuam cobrindo autenticação, pagamento confirmado e webhook.

`tests/free-advisor-access.cjs`: middleware real, acesso de leitura pós-vencimento baseado em histórico confirmado, falha de consulta fechada, bloqueio de ferramentas e redirecionamento de projeto arquivado.

`tests/account-deletion.cjs`: instala o esquema completo do manifesto e verifica novamente a exclusão operacional com seus controles de privacidade. As contas sintéticas que criam projetos receberam licenças ativas de teste para corresponder à política atual de edição.

Os substitutos de criptografia nos testes PGlite são apenas para hashing/aleatoriedade indisponíveis em WASM; o SQL de produção mantém pgcrypto. Pagamento externo e sessão real não são simulados como homologação ao vivo.

Verificação geral: `npm run verify` aprovado (lint, TypeScript, 94 scripts, build Next.js e smoke HTTP). Após os ajustes finais de teste, os cenários adicionais foram executados novamente de forma direcionada.

### Conferência pública no Cloud Browser

Preview `researchhubscholar-krsh69ob0-research-hub-scholar.vercel.app/planos`: seis planos, preços, vigências, tokens, orientação e regras de arquivo/bônus conferidos em PT e ES; seleção do Foco preservada no cadastro e no link para login. Nenhuma conta foi criada e nenhum pagamento iniciado. O idioma do preview voltou para português. O preview tem proteção Vercel; o acesso de revisão é temporário e não desativa a proteção do projeto.

## Estado de entrega

- Código: implementado nesta branch.
- SQL: preparado e testado localmente; instalação no ResearchHub real ainda não confirmada.
- Comercial: proposta complementar aguardando resposta do usuário.
- Homologação no navegador com contas reais e novo checkout: pendente após instalação e configuração.
- Produção: não promovida neste incremento.

A conexão Supabase disponível nesta sessão lista apenas os projetos Maltio; nenhum deles foi usado para ResearchHub. Confirmar o projeto correto e a definição instalada antes de qualquer SQL remoto.
