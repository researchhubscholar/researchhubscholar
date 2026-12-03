# Dados e Resultados — primeiro incremento

Data: 03/12/2026. Base: b9ed9bf8906d940dc57e23b7e3dfe8ed3bb12f41.

## Escopo

Protótipo funcional em `/dados-resultados-preview`, com PT/ES e identidade do ResearchHub.
Disponível no ambiente de preview; a rota responde 404 em `VERCEL_ENV=production`.
O protótipo usa somente exemplos fictícios, mantém decisões em memória e não lê projetos,
não chama IA e não grava no Supabase. Recarregar reinicia os exemplos.

Implementado:
- Contrato tipado que separa resultados agregados publicados e registros individuais.
- Objetivos, documentos relacionados ao mesmo estudo, resultado/grupo/momento/n/unidade
  e localização da fonte de cada valor.
- Conferência lado a lado, edição, aprovação explícita e rejeição com razão.
- Aprovação invalidada por edição dos campos ou mudança da versão da fonte.
- Coleta com 120 registros, dicionário, qualidade, edição e exclusão.
- Preservação do valor recebido e das ausências; códigos categóricos não viram medidas.
- Conferência da base e tabela descritiva por turno usando o motor `describe` existente.
- Rastreamento dos registros/linhas e versão usados no cálculo.
- Sinalização de análise desatualizada após edição, bloqueando a exportação.
- Exportações reais DOCX/XLSX dos exemplos, com origem e cobertura da revisão.

O corpus de revisão contém 3 estudos e 4 documentos, incluindo seguimento do mesmo
estudo. São 6 valores propostos: um grupo foi trocado intencionalmente e um n não
foi reportado. Os documentos são tabelas fictícias estruturadas, sem PDF real.
Os campos/cálculos desta versão são restritos aos exemplos descritos.

## Conferência reproduzível

### Revisão
1. Abrir Conferência: estudo B aparece com grupo incompatível com a fonte.
2. Confirmar extração permanece bloqueado.
3. Usar valores da fonte corrige o grupo e mantém o valor pendente de confirmação.
4. Confirmar: o valor passa à tabela de Resultados e pode ser rastreado de volta.
5. Escolher estudo C: n ausente permanece pendente, mesmo que se digite um n inventado.
6. Alterar um valor conferido: a aprovação é removida.
7. Fontes mostra 4 documentos e 3 estudos; o seguimento A não aumenta a contagem de estudos.

### Coleta
1. Escolher Coleta retrospectiva e abrir Conferência.
2. Corrigir linha 21 para P020, linha 36 para turno 1 e linha 51 para espera 62.
3. Manter vazios os tempos das linhas 71 e 91.
4. Confirmar a conferência e aceitação explícita das ausências.
5. Preparar a tabela em Resultados: manhã n=60, média=33,7; tarde n=58,
   média=40,258620689655174, 2 ausentes. Referência independente Python statistics.
6. Exportar Word/Excel e consultar versão/linhas no histórico do cálculo.
7. Abrir um registro pela origem, alterar um valor e retornar a Resultados:
   sinalizar desatualização e bloquear exportação até conferir e recalcular.

## Validação

`tests/research-data-prototype.cjs` exercita o contrato e os eventos do componente
real em PT/ES, incluindo arquivos OOXML e restrição de ambiente.
Registrar separadamente execução da suíte completa, build e teste no navegador
na entrega. Testes com dados fictícios não homologam extração científica real.

## Próximo incremento

Conectar leitura de documentos reais à extração estruturada por desfecho, com
localização da evidência, cobertura e conferência. Preparar um corpus pequeno
com gabarito humano antes de ampliar formatos ou automatizar sínteses.

Persistência por projeto, auditoria durável, segundo extrator independente,
importação XLSX, formulários configuráveis e síntese estatística serão incrementos
específicos. Nenhuma migração de banco é exigida neste protótipo.
