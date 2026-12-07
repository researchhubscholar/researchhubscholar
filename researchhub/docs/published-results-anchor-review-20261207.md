# Conferência adicional de trechos — 07/12/2026

## Implementado

`reading.results.v5-bounded-anchor-review`, branch de preview. Não há publicação em produção ou migração de banco.

Depois da extração e da localização literal, a API pode fazer uma única seleção adicional para **desfecho e unidade** propostos com um ID existente que não contém o rótulo. A lista contém até quatro trechos da mesma página que contêm o mesmo raw, sem mudar sua escrita. O modelo pode selecionar apenas um desses IDs ou se abster. Campos numéricos, grupos, momentos, rótulos ausentes da fonte e linhas descartadas não entram nessa segunda tentativa.

Campos já aceitos permanecem idênticos. A seleção adicional passa novamente pela localização literal; não é prova de associação semântica. Histórico guarda IDs anterior, candidatos e selecionado; a interface avisa quando a IA escolheu outro apoio e mantém tudo pendente de conferência humana. Se houver orçamento insuficiente, prazo curto, erro ou decisão inválida, os campos continuam vazios.

As duas chamadas usam a mesma reserva de 10 mil tokens e o mesmo modelo/provedor configurado. O limite de saída da segunda chamada é calculado pelo saldo, com margem de 500 tokens. O consumo combinado é registrado inclusive se a conferência adicional falhar com uso conhecido ou se a persistência posterior falhar.

## Validação técnica

`npm run verify` passou: lint, TypeScript, os 99 scripts, build e smoke. Foi necessário registrar o novo helper puro no carregador dos testes do handler. Regressões verificam imutabilidade dos outros campos, rótulos inventados, IDs inválidos, fontes alteradas, limites de candidatos, orçamento insuficiente, falha de provedor e consumo combinado após falha de persistência. Provedores desses testes são simulados; não medem qualidade real da IA.

## Referência de outras editoras, fixada antes das novas chamadas

`tests/fixtures/published-results-external-corpus-20261207.json`: quatro linhas de duas tabelas originais em PDF, CC BY, BMC/Springer Nature e Frontiers. Referência por revisão assistida por IA de imagens e texto literal, sem avaliação independente de especialista. O PDF da JMIR inicialmente considerado retornou resposta sem arquivo; não foi substituído por uma transcrição em PDF nem usado como fonte integral.

- BMC: médias em repouso às 24 h, dois grupos; não confundir movimento, consumo de morfina, tempo de resgate e o n excluído desse outro desfecho.
- Frontiers: médias e DP aos 12 meses, AP/PP conforme o PDF; não substituir por mudanças ajustadas ou diferenças entre grupos. N é o publicado no cabeçalho, sem afirmar seguimento completo.

O corpus anterior de cinco artigos permanece separado. Seis campos pontuam a comparação automática: desfecho, grupo, momento, valor, n e intervalo/DP. Unidade e ajuste continuam registrados para conferência específica e não são abrangidos por esse placar. Não alterar gabaritos após ver respostas; conservar também falhas e abstenções.

## Instalação e homologação real

Pendentes neste registro. Repetir os cinco casos anteriores e executar os dois novos depois de instalar o preview. Confirmar versão no histórico, avisos, consumo, salvamento/recarga e decisões pendentes. Não usar a referência de quatro novas linhas para ajustar o extrator antes de registrar essa primeira execução.
