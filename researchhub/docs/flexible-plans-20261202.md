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

As vendas novas começam bloqueadas por `flexible_plans_enabled=false`. A configuração `flexible_recharge_rollover` começa sem decisão (`NULL`). Em 02/12/2026, o usuário confirmou as regras abaixo e executou o complemento no Supabase: recargas preservadas (`true`), bônus sem expiração (`NULL`) e vendas flexíveis ainda bloqueadas (`false`), conforme captura enviada na conversa.

O código admite:

- `flexible_recharge_rollover=true`: preserva recargas restantes na próxima contratação;
- `false`: encerra o saldo de recargas junto com o período;
- `flexible_bonus_expiry_days=NULL`: bônus sem prazo de resgate;
- inteiro positivo: prazo de resgate em dias desde o encerramento do período.

As decisões confirmadas são preservar recargas, bônus até utilização, pagamento único por Pix/cartão e recontratação após vencimento, sem recorrência automática. Mudanças de plano e contratação antecipada de flexíveis ficam indisponíveis nesta primeira versão. Direitos e comportamento de renovação dos anuais existentes continuam preservados.

Não há exclusão agendada de pesquisas ou novo prazo de retenção neste incremento.

## Validação

`tests/flexible-plans.cjs`: PostgreSQL descartável via PGlite, migração reaplicada, limites reais de projeto/RLS, arquivamento/reativação, edição negada em arquivo e após vencimento, bônus sem recargas, recarga paga idempotente, renovação com base nova, saldo preservado na configuração testada, liquidação real de uso, teto de 20/dia, Plus acima de 20/dia e convite da mesma pessoa em dois projetos. As compras agora atravessam os handlers reais de checkout e webhook, conectados ao SQL real por um adaptador de transporte. Apenas o provedor externo é simulado: pedido → preço do servidor → Pix/cartão com cobrança única → notificação autenticada → licença/carteira → recarga → vencimento → recontratação de R$ 91,99 com nova base e saldo extra preservado. Token de webhook incorreto, valor divergente e simples criação de checkout não concedem acesso; eventos duplicados não duplicam benefícios.

`tests/recharge-purchase-interface.cjs`: tela real de recontratação recupera Foco de licença expirada, apresenta o desconto calculado pelo servidor e envia compra com pagamento único; licenças expiradas não aparecem nas opções de recarga.

`tests/token-recharge-checkout.cjs`: handler real de checkout com provedor simulado; valores e vigências de 3/6 meses, Pix/cartão e cobrança única; rejeição de parcelamento flexível. Testes existentes continuam cobrindo autenticação, pagamento confirmado e webhook.

O teste integrado encontrou e reproduziu uma falha: pausar vendas flexíveis não impedia abrir checkout de um pedido criado anteriormente. O handler passou a verificar a flag comercial e a configuração de recargas antes de criar ou devolver um checkout. A regressão falhava com HTTP 200 e passou a exigir HTTP 503 sem chamada ao provedor.

`tests/document-center-export.cjs`: a central preserva exportação do manuscrito para o proprietário em modo de leitura, em PT/ES, sem oferecer IA. A página calcula essa permissão com a licença ativa e o estado de arquivamento; leituras não registram progresso de edição.

`tests/free-advisor-access.cjs`: middleware real, acesso de leitura pós-vencimento baseado em histórico confirmado, falha de consulta fechada, bloqueio de ferramentas e redirecionamento de projeto arquivado.

`tests/account-deletion.cjs`: instala o esquema completo do manifesto e verifica novamente a exclusão operacional com seus controles de privacidade. As contas sintéticas que criam projetos receberam licenças ativas de teste para corresponder à política atual de edição.

Os substitutos de criptografia nos testes PGlite são apenas para hashing/aleatoriedade indisponíveis em WASM; o SQL de produção mantém pgcrypto. Pagamento externo e sessão real não são simulados como homologação ao vivo.

Verificação geral: `npm run verify` aprovado (lint, TypeScript, 94 scripts, build Next.js e smoke HTTP). Após os ajustes finais de teste, os cenários adicionais foram executados novamente de forma direcionada.

### Conferência pública no Cloud Browser

Preview `researchhubscholar-krsh69ob0-research-hub-scholar.vercel.app/planos`: seis planos, preços, vigências, tokens, orientação e regras de arquivo/bônus conferidos em PT e ES; seleção do Foco preservada no cadastro e no link para login. Nenhuma conta foi criada e nenhum pagamento iniciado. O idioma do preview voltou para português. O preview tem proteção Vercel; o acesso de revisão é temporário e não desativa a proteção do projeto.

## Estado de entrega

- Código: implementado nesta branch.
- SQL: usuário executou manualmente no ResearchHub e enviou resultados das consultas finais; o agente não inspecionou diretamente todas as funções do banco remoto.
- Comercial: regras complementares confirmadas; vendas flexíveis continuam desativadas.
- Cloud Browser: arquivamento e reativação passaram com o banco atualizado; manuscrito protegido para leitura quando arquivado. Após o usuário fechar as confirmações nativas, o mouse continuou com timeout de CDP. Uma aba nova e ativação do botão pelo teclado permitiram baixar o Word pela central de documentos, ainda com o projeto arquivado. O DOCX de 8.722 bytes abriu no parser, com pacote XML íntegro, oito seções e duas referências com DOI. Depois, o projeto SPRINT voltou ao estado ativo; oito seções e 3.282 caracteres foram comparados por igualdade integral com o original e os campos voltaram à edição. O endereço temporário de homologação foi restaurado ao deployment anterior.
- Compra e recontratação: fluxo integrado aprovado com PostgreSQL e handlers reais em ambiente descartável, com provedor de pagamento simulado. Não houve cobrança externa, confirmação real do Asaas nem concessão de uma licença flexível comercial nesta rodada.
- Produção: não promovida neste incremento.

A conexão Supabase disponível nesta sessão lista apenas os projetos Maltio; nenhum deles foi usado para ResearchHub. Confirmar o projeto correto e a definição instalada antes de qualquer SQL remoto.

## Validação real do Asaas e compra restrita de QA — 03/12/2026

Conta Asaas do ResearchHub autenticada por formulário seguro e SMS. Webhook `ResearchHub Produção` ativo, sem eventos penalizados, API v3, envio sequencial e destino `https://researchhub.com.br/api/asaas/webhook`. Os quatro eventos `CHECKOUT_CREATED`, `CHECKOUT_CANCELED`, `CHECKOUT_EXPIRED` e `CHECKOUT_PAID` estão selecionados. Nenhuma configuração do webhook foi alterada.

O pagamento real anterior do Essencial, R$ 5,99 em 23/11/2026, tinha resposta `activated: true`. Sua confirmação foi reenviada pelo próprio Asaas em 03/12/2026 às 10:30 (horário mostrado no painel), com HTTP 200 e `alreadyProcessed: true`. Isso comprova entrega real e reconhecimento da duplicata; não é uma nova compra flexível e não criou cobrança.

Para a primeira compra flexível sem abrir vendas gerais, foi preparada a migração `supabase/scholar_20261203133739_flexible_checkout_qa.sql`. Ela valida os hashes das três funções comerciais antes de alterar qualquer definição, cria uma lista privada de autorização com prazo, mantém os preços e as regras existentes e não inclui nenhuma conta por padrão. O operador pode autorizar uma conta confirmada para Foco; a autorização é removida após a ativação paga. Clientes não acessam a lista, não podem autorizar outras contas, e o pedido/checkout/webhook usam o mesmo controle no servidor. `flexible_plans_enabled` permanece falso durante todo o fluxo de QA.

Testes integrados incluem recusa de conta não autorizada, permissão expirada, plano diferente, RPC indisponível, permissões de banco e remoção da autorização após pagamento, além de reafirmar que a flag pública não mudou. `npm run verify` aprovado novamente: 94 scripts, lint, tipos, build e smoke HTTP. Migração preparada e testada; instalação remota e pagamento real de um flexível continuam pendentes. Não reaplicar a migração base por cima deste complemento: seu bloqueio por hash rejeita definições posteriores para preservar alterações revisadas.


## Desconto privado para homologação — 03/12/2026

O usuário recusou pagar R$99,99 pela homologação e o pedido foi cancelado pela interface. Depois, aprovou o teste Foco por R$5,00 (95% de desconto após arredondamento), exclusivo da conta escolhida e uma ativação. Não foi autorizado desconto geral para clientes nem uso de PESQUISA100 nos flexíveis.

Complemento: `supabase/scholar_20261203144751_flexible_qa_discount.sql`. A migração preserva as funções anteriores de pedido e concessão e altera somente a cotação, com preflight por hash antes de DDL. Acrescenta preço privado opcional de 500 centavos à autorização existente. Não autoriza contas por padrão. O preço só se aplica ao primeiro Foco, com e-mail confirmado, autorização válida, catálogo original e vendas gerais fechadas. Bônus de recontratação continua separado; cupons continuam bloqueados nos flexíveis. A ativação paga consome a autorização existente e preserva três meses, 500 mil tokens e os demais direitos do Foco.

O SQL operacional privado deve verificar conta confirmada, ausência de licença e de pedido individual pendente; autorizar por 48 horas; confirmar o valor de R$5 e vendas gerais falsas. Instalar o complemento não cria pedido, cobrança ou licença. O identificador pessoal fica fora do repositório.

Validado em PostgreSQL descartável com handlers reais e provedor externo simulado: preço R$5, campos monetários auditáveis, três meses e 500 mil tokens, evento duplicado, vencimento da autorização, isolamento de outra conta/plano, cupom rejeitado, impossibilidade de repetir desconto na recontratação e rollback do arquivo operacional em conta ausente, licenciada ou com pedido pendente. Não equivale à confirmação de novo pagamento real.

Também corrigido o rótulo do resumo para Plano flexível / Plan flexible nos flexíveis. Os anuais conservam o rótulo de licença anual. Essa correção está no novo código; o preview imutável de checkout real anterior mantém sua versão original.

A criação de checkout já suporta o preço persistido pelo novo SQL; a confirmação em produção utiliza o mesmo handler/RPC. É possível concluir o teste no preview configurado `researchhubscholar-q8otsl655-research-hub-scholar.vercel.app`, sem ampliar novamente o escopo das credenciais. Primeiro o usuário precisa executar o novo SQL no Supabase do ResearchHub. Nenhuma nova cobrança foi criada nesta etapa e nenhum pagamento foi feito pelo agente. Vendas gerais continuam desativadas; não publicar/promover ainda.


## Publicação autorizada para teste pelo site oficial — 03/12/2026

O usuário autorizou publicar os novos planos em produção para percorrer a compra desde o catálogo e aplicar um cupom que deixe o Foco em R$5,00. Essa autorização substitui a orientação anterior de manter toda a versão somente em preview. As vendas gerais dos flexíveis continuam fechadas até finalizar a homologação.

O cupom `TESTEFOCO95` é opcional na interface e validado no servidor. Apenas a primeira compra Foco da conta confirmada e autorizada recebe o desconto de R$94,99; tabela R$99,99; total R$5,00; três meses; 500 mil tokens. A autorização é consumida na ativação paga. Não se aplica a outro plano, conta, recarga ou recontratação, não acumula com bônus e não altera PESQUISA100. Saber o código não autoriza outras contas.

Complemento genérico: `supabase/scholar_20261203194827_flexible_qa_coupon.sql`. Preflight por hash da cotação e criação de pedido aceita tanto a autorização de checkout original quanto o complemento de desconto automático anterior; a partir daqui, o desconto requer o cupom digitado. O pedido persiste `coupon_code`, e o checkout valida também plano, modo, preço, desconto, total e franquia do teste antes de criar ou retomar cobrança. O arquivo operacional é privado, fora do repositório, com a conta escolhida, prazo de 48 horas e validações de primeira compra/ausência de pedido pendente. Instalar o complemento não cria cobrança nem licença.

Validações: handlers de checkout/webhook e PostgreSQL descartável, interface real de contratação com cupom levado à cotação e ao pedido, rejeição de outro usuário/plano/valor/franquia, idempotência e preservação dos direitos. O arquivo exato de instalação também foi executado em dois estados anteriores de banco, com e sem desconto automático instalado, incluindo rollback em conta ausente, licenciada ou com pedido pendente. A versão instalada no banco remoto continua dependendo da execução manual pelo usuário.

A produção antes desta publicação aponta para `dpl_AUs8YxKMFgAmKnefj48J77WUfXVz` (base `ab63834b395bdf39108ba4c1576a949bd2603e65`). A nova versão parte dessa base homologada, preservando o Escrever com IA e incorporando os planos atuais. Não substituir pela main antiga nem pelo conceito de preços. Publicar a origem revisada e validada da branch de planos.
