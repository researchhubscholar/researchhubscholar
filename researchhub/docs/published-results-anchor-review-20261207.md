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

Instalada no preview `dpl_Fom2gncnuw58GQW4a6Z4W8764Pvw`, commit `8c77e3e70875869a72a702014c9be9a70281537d`. Sete novas operações reais executadas no Cloud Browser; a versão v5 e o modo IA ativa foram conferidos no histórico. O gabarito externo permaneceu o fixado antes dessas chamadas.

As doze propostas foram salvas no projeto de QA e recuperadas após recarga; todas seguem pendentes. Nenhum campo foi editado ou confirmado para compor os resultados abaixo. Word/Excel continuam dependentes da conferência humana.

| Conjunto | Linhas propostas / alvo | Campos não vazios concordantes / esperados | Omitidos | Divergência de texto |
| --- | ---: | ---: | ---: | ---: |
| Cinco artigos anteriores | 8 / 8 | 41 / 44 | 2 | 1 |
| BMC e Frontiers | 4 / 4 | 24 / 24 | 0 | 0 |
| Combinado | 12 / 12 | 65 / 68 | 2 | 1 |

Os quatro nulos esperados do corpus anterior permaneceram vazios. Não houve linha extra ou tipo de medida errado. Nos seis campos pontuados não houve âncora literal inválida após a filtragem. O único conflito de comparação automática é o texto temporal descrito abaixo, não uma divergência entre estimativas numéricas preenchidas. Unidade, detalhamento do ajuste e associação semântica integral não são medidos por esse placar.

- Corrida: os dois desfechos, grupos, T 24, valores e IC conferiram. O desfecho Cadence que antes estava vazio já veio apoiado na primeira resposta.
- Transversal: OR, grupo e IC conferiram; a unidade OR que antes foi retirada também veio com apoio literal na primeira resposta.
- BMC: duas médias de repouso às 24 h, DP e n=45 corretos; não foram confundidos com movimento ou consumo de morfina.
- Frontiers: médias/DP de AP e PP aos 12 meses corretos, n de cabeçalho preservado; não foram substituídos por mudanças ajustadas.
- Educação em dor: ambas as médias, grupos, momento, DP e n conferiram. A divergência semanas/meses da publicação não recebeu aviso específico da IA.
- Osteoartrite: as duas médias, n, grupos e Week 24 conferiram, mas os IC foram propostos como textos recompostos “95% CI 2.9–3.4” e “95% CI 2.4–3.5”. Como não aparecem literalmente nos trechos, ficaram vazios. Intervalos numéricos não passam pelo reparo de descritores.
- Revisão: valor, n, desfecho, grupo e IC conferiram. O momento veio como a definição literal “> 8 weeks to � 16 weeks”, com aviso do glifo ilegível, em lugar do rótulo de referência “medium-term”. O comparador conservador marca a diferença; o símbolo ilegível não foi inferido.

**Não houve melhora uniforme no conjunto anterior:** a rodada v4.1 tinha 43/44 campos concordantes; esta teve 41/44, apesar de recuperar os dois campos originalmente pendentes. A execução única mostra variabilidade de geração. Não transformar o acerto nas quatro linhas novas em estimativa de precisão clínica geral.

### Limite da validação da segunda tentativa

Nenhuma das sete chamadas reais gerou erro elegível de desfecho/unidade nessa rodada: o bloco adicional não foi acionado e não consumiu tokens. A recuperação com duas chamadas simuladas ao provedor foi testada com os erros reais da rodada anterior; a seleção adicional **ainda não foi observada com o provedor real**. Não atribuir os acertos desta execução à segunda tentativa.

Consumo das sete operações: 32.985 tokens / US$ 0,005075. O código de extração não foi alterado após ver as quatro linhas novas.

Arquivos preservados:

- `tests/fixtures/published-results-live-pilot-20261207-v5.json`: cópia original recuperada no navegador, metadados e diagnóstico.
- `docs/published-results-agreement-20261207-v5.json`: comparação separada do conjunto anterior e das outras editoras.

## Próximo passo

Reduzir a recomposição de intervalos e momentos, mantendo a seleção de evidência literal e a revisão humana. Medir os avisos de inconsistência e a apresentação de subamostras; observar o caminho adicional com provedor real quando houver uma ocorrência elegível, sem forçar erros nem repetir chamadas até obter um placar favorável. Ainda não liberar esta evolução em produção ou integrar automaticamente ao manuscrito.
