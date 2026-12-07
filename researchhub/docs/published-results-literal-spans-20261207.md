# Intervalos e momentos literais — 07/12/2026

## Implementado

`reading.results.v6-literal-time-intervals`, na branch de preview. Os campos momento e intervalo/DP da saída nativa passam a selecionar um ID de fragmento literal do campo correspondente. O servidor recupera raw, página e citação do texto recebido. Os outros seis campos preservam o formato anterior; a conferência adicional de desfecho/unidade da v5 continua limitada aos mesmos descritores.

O índice cobre formas temporais e numéricas explícitas, sem usar DOI, gabarito, valores esperados ou conversão de unidades. Inclui rótulos de visita e subgrupo, durações, intervalos impressos, parênteses numéricos, ± e dispersões com rótulo explícito. Não interpreta por si só IC/DP/IQR, coluna, população, estatística ou associação com o valor: essas relações continuam dependentes da extração e da conferência humana. Formatos não cobertos ficam vazios para revisão; não se promete cobertura universal.

Definições temporais com símbolo de substituição ilegível não são oferecidas, nem seus limites isolados. O rótulo legível do subgrupo continua disponível. Há aviso determinístico com página e texto original, sem inferir desigualdade. A ausência de aviso não certifica que não existam outras falhas de OCR ou inconsistências no artigo.

IDs são delimitados por campo, digest do arquivo, conteúdo normalizado da página e posição. IDs desconhecidos, de outro campo ou de fonte alterada são recusados. O índice tem limite de 512 fragmentos; excesso é recusado na validação, antes da reserva. As mesmas reservas, modelo, provedor e chaves são preservados. O texto original e os formatos legados dos projetos continuam legíveis; novas seleções são auditadas no histórico. Resultados permanecem pendentes e a integração ao manuscrito não foi ativada.

## Verificação técnica

Testes de cobertura dos sete PDFs fixos, sinais e pontuação, intervalos entre colchetes, ±, PT/ES, definição ilegível e limites, IDs de outro campo/fonte, alteração de texto e limite do índice. A API simulada deve resolver os IDs e preservar o consumo existente. A reserva de 10 mil tokens deve comportar os sete objetivos sem ser ampliada.

`npm run verify` passou: lint, TypeScript, 99 scripts, build e smoke. Os testes do provedor são simulados e não medem a qualidade real do modelo.

Instalar somente no preview e executar os mesmos sete objetivos uma vez, sem correção manual ou alteração dos gabaritos. Conservar o backup e comparar os seis campos pontuados com as referências fixas. Repetir separadamente os dois artigos com falhas anteriores de intervalo/momento para observar estabilidade; não combinar melhores linhas de rodadas diferentes.

## Instalação e validação real

Pendentes no momento deste registro. Implementado, instalado e validado são estados distintos. Não há migração de banco ou publicação em produção.
