"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { downloadBinary, wordDocument, workbook } from "@/lib/exports/ooxml";
import {
  confirmCollection, decideReview, editRecord, editReview, excludeRecord, isApproved, isCurrent,
  qualityIssues, reviewIssues, reviewSummary, runDescriptive, applySourceValues,
  type AnalysisSnapshot, type RecordValues, type ReportedValue, type ReviewIssue,
} from "@/lib/research-data/model";
import { collectionSample, reviewSample } from "@/lib/research-data/samples";
import s from "./prototype.module.css";

type Stage = "overview" | "sources" | "review" | "results";
type Journey = "review" | "collection";

export default function DataResultsPrototype() {
  const { locale, setLocale } = useLanguage();
  const es = locale === "es";
  const t = (pt: string, spanish: string) => es ? spanish : pt;
  const fmt = (value: number | null) => value === null ? "—" : value.toLocaleString(es ? "es" : "pt-BR", { maximumFractionDigits: 2 });
  const group = (value: string) => value === "intervention" ? t("Intervenção", "Intervención") : value === "comparator" ? "Comparador" : value === "1" ? t("Manhã", "Mañana") : value === "2" ? t("Tarde", "Tarde") : value;
  const [journey, setJourney] = useState<Journey>("review");
  const [stage, setStage] = useState<Stage>("overview");
  const [review, setReview] = useState(() => reviewSample(locale));
  const [collection, setCollection] = useState(collectionSample);
  const [selectedResult, setSelectedResult] = useState("result-4");
  const [selectedRecord, setSelectedRecord] = useState("record-20");
  const [onlyAlerts, setOnlyAlerts] = useState(true);
  const [missingConfirmed, setMissingConfirmed] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisSnapshot | null>(null);
  const [notice, setNotice] = useState("");
  const summary = reviewSummary(review);
  const issues = useMemo(() => qualityIssues(collection), [collection]);
  const blocked = issues.filter(issue => issue.severity === "block");
  const missing = issues.filter(issue => issue.severity === "missing");
  const activeRecords = collection.records.filter(row => row.review !== "excluded");
  const reviewedBase = activeRecords.length > 0 && activeRecords.every(row => row.review === "approved");
  const currentAnalysis = isCurrent(analysis, collection);
  const result = review.results.find(row => row.id === selectedResult)!;
  const cell = review.cells.find(row => row.id === result.cellId)!;
  const document = review.documents.find(row => row.id === cell.documentId)!;
  const resultIssues = reviewIssues(result, review);
  const record = collection.records.find(row => row.id === selectedRecord)!;
  const reviewIssueText: Record<ReviewIssue, string> = {
    source: t("Fonte incompleta", "Fuente incompleta"), context: t("Contexto diferente da fonte", "Contexto distinto de la fuente"),
    group: t("O grupo difere da fonte", "El grupo difiere de la fuente"), timepoint: t("O momento difere da fonte", "El momento difiere de la fuente"),
    metric: t("A medida difere da fonte", "La medida difiere de la fuente"), value: t("Confira o valor na fonte", "Revisa el valor en la fuente"),
    unit: t("Confira a unidade", "Revisa la unidad"), denominator: t("O n analisado está ausente ou difere da fonte", "El n analizado falta o difiere de la fuente"),
  };
  const qualityText = (code: string) => ({ duplicate: t("Código duplicado", "Código duplicado"), code: t("Código fora do padrão", "Código fuera del formato"),
    group: t("Grupo não previsto", "Grupo no previsto"), range: t("Valor fora da faixa", "Valor fuera del rango"), missing: t("Não informado", "No informado") }[code] || code);
  const stateLabel = (state: string) => ({ pending: t("Pendente", "Pendiente"), approved: t("Conferido", "Verificado"), rejected: t("Rejeitado", "Rechazado"), excluded: t("Excluído", "Excluido") }[state] || state);
  const changeStage = (next: Stage) => { setStage(next); setNotice(""); };
  const editValue = (patch: Partial<ReportedValue>) => { setReview(value => editReview(value, result.id, patch)); setNotice(""); };
  function editValues(patch: Partial<RecordValues>) {
    setCollection(value => editRecord(value, record.id, patch)); setMissingConfirmed(false); setNotice("");
  }
  function reset() {
    setReview(reviewSample(locale)); setCollection(collectionSample()); setAnalysis(null); setStage("overview");
    setSelectedResult("result-4"); setSelectedRecord("record-20"); setMissingConfirmed(false); setNotice(t("Demonstração reiniciada.", "Demostración reiniciada."));
  }
  function exportResults(kind: "word" | "excel") {
    const rows: unknown[][] = journey === "review" ? [
      [t("Estudo", "Estudio"), t("Grupo", "Grupo"), t("Semanas", "Semanas"), "n", t("Média de dor · 0–10", "Media de dolor · 0–10"), t("Fonte", "Fuente")],
      ...summary.approved.map(row => { const source = review.cells.find(item => item.id === row.cellId)!; return [row.studyId, group(row.group), row.timepoint, row.denominator, row.value, `${source.documentId} · p. ${source.page} · ${source.table} · ${source.id}`]; }),
    ] : analysis && currentAnalysis ? [
      [t("Turno", "Turno"), t("Registros", "Registros"), t("n com medida", "n con medida"), t("Ausentes", "Ausentes"), t("Média · min", "Media · min"), t("DP · min", "DE · min"), t("Mediana · min", "Mediana · min")],
      ...analysis.groups.map(row => [group(row.group), row.total, row.n, row.missing, fmt(row.mean), fmt(row.sd), fmt(row.median)]),
    ] : [];
    if (rows.length < 2) return;
    const title = t("Dados e Resultados — demonstração fictícia", "Datos y Resultados — demostración ficticia");
    const provenance = journey === "review" ? [
      [t("Cobertura", "Cobertura"), `${summary.approved.length} ${t("valores conferidos", "valores verificados")} / ${review.results.length}; ${summary.pending} ${t("pendentes", "pendientes")}; ${summary.rejected} ${t("rejeitados", "rechazados")}`],
      ...summary.approved.map(row => { const source = review.cells.find(item => item.id === row.cellId)!; const doc = review.documents.find(item => item.id === source.documentId)!; return [row.id, `${doc.title}; ${doc.version}; ${source.quote}; p. ${source.page}; ${source.table}; ${source.row}; ${source.column}`]; }),
    ] : [
      [t("Arquivo", "Archivo"), collection.source.name], [t("Versão da fonte", "Versión de la fuente"), collection.source.version],
      [t("Revisão dos dados", "Revisión de datos"), collection.revision], [t("Rotina", "Rutina"), analysis!.engine],
      [t("Registros excluídos", "Registros excluidos"), analysis!.excluded],
      ...analysis!.rowSources.map(row => [row.recordId, `${t("Linha", "Fila")} ${row.sourceRow}`]),
      ...collection.records.filter(row => row.review === "excluded").map(row => [row.id, row.reason]),
    ];
    const note = t("Exemplo fictício. A conferência desta demonstração não representa extração de um artigo real. Valores ausentes permanecem ausentes. A apresentação é descritiva.", "Ejemplo ficticio. La verificación de esta demostración no representa extracción de un artículo real. Los valores ausentes permanecen ausentes. La presentación es descriptiva.");
    try {
      if (kind === "word") downloadBinary(wordDocument([{ text: title, style: "title" }, { text: note }, { table: rows }, { text: t("Origem dos resultados", "Origen de los resultados"), heading: true }, { table: provenance }], locale), "researchhub-dados-demo.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      else downloadBinary(workbook([{ name: t("Resultados", "Resultados"), rows }, { name: t("Fontes", "Fuentes"), rows: provenance }]), "researchhub-dados-demo.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      setNotice(t("Arquivo da demonstração preparado.", "Archivo de la demostración preparado."));
    } catch { setNotice(t("Não foi possível preparar o arquivo. Tente novamente.", "No se pudo preparar el archivo. Inténtalo de nuevo.")); }
  }

  return <article className={s.root}>
    <div className={s.previewBar}><span>{t("Protótipo · dados fictícios", "Prototipo · datos ficticios")}</span><a className={s.textButton} href="/dados-resultados-preview/artigos">{t("Explorar PDFs reais", "Explorar PDF reales")}</a><div><button type="button" onClick={() => setLocale("pt-BR")} aria-pressed={!es}>PT</button><button type="button" onClick={() => setLocale("es")} aria-pressed={es}>ES</button><button type="button" onClick={reset}>{t("Reiniciar demonstração", "Reiniciar demostración")}</button></div></div>
    <header className={s.hero}><p className={s.eyebrow}>{t("Meu projeto / Dados e Resultados", "Mi proyecto / Datos y Resultados")}</p><h1>{t("Da fonte ao resultado.", "De la fuente al resultado.")}</h1><p>{t("Organize o que sua pesquisa encontrou. Confira a origem, acompanhe as pendências e prepare resultados que respondam aos seus objetivos.", "Organiza lo que encontró tu investigación. Revisa el origen, sigue los pendientes y prepara resultados que respondan a tus objetivos.")}</p></header>
    <div className={s.journeys} aria-label={t("Escolher exemplo", "Elegir ejemplo")}>
      <button type="button" aria-pressed={journey === "review"} onClick={() => { setJourney("review"); changeStage("overview"); }}><span className={s.eyebrow}>{t("Evidências publicadas", "Evidencias publicadas")}</span><strong>{t("Revisão de literatura", "Revisión de literatura")}</strong><span>{t("3 estudos · 4 documentos · 6 valores propostos", "3 estudios · 4 documentos · 6 valores propuestos")}</span></button>
      <button type="button" aria-pressed={journey === "collection"} onClick={() => { setJourney("collection"); changeStage("overview"); }}><span className={s.eyebrow}>{t("Dados da minha pesquisa", "Datos de mi investigación")}</span><strong>{t("Coleta retrospectiva", "Recogida retrospectiva")}</strong><span>{t("120 registros · espera por turno · base fictícia", "120 registros · espera por turno · base ficticia")}</span></button>
    </div>
    <div className={s.workbench}>
      <nav className={s.steps} aria-label={t("Etapas de Dados e Resultados", "Etapas de Datos y Resultados")}>
        {([
          ["overview", t("Visão geral", "Vista general"), t("Objetivos e próximos passos", "Objetivos y próximos pasos")],
          ["sources", journey === "review" ? t("Fontes", "Fuentes") : t("Preparar coleta", "Preparar recogida"), journey === "review" ? t("Documentos por estudo", "Documentos por estudio") : t("Variáveis e significado", "Variables y significado")],
          ["review", t("Conferência", "Verificación"), journey === "review" ? t("Valor ao lado da fonte", "Valor junto a la fuente") : t("Qualidade dos registros", "Calidad de los registros")],
          ["results", t("Resultados", "Resultados"), t("Tabelas e origem dos números", "Tablas y origen de los números")],
        ] as const).map(([key, title, subtitle]) => <button type="button" key={key} aria-current={stage === key ? "step" : undefined} onClick={() => changeStage(key)}><strong>{title}</strong><span>{subtitle}</span></button>)}
        <p>{t("Este ambiente usa apenas exemplos. As decisões duram até recarregar a página. A demonstração não consome IA.", "Este entorno solo usa ejemplos. Las decisiones duran hasta recargar la página. La demostración no consume IA.")}</p>
      </nav>
      <div className={s.content}>
        <div className={s.sectionHead}><div><p className={s.eyebrow}>{journey === "review" ? t("Revisão · intervenção e dor", "Revisión · intervención y dolor") : t("Estudo original · tempo de espera", "Estudio original · tiempo de espera")}</p><h2>{stage === "overview" ? t("O que já podemos responder?", "¿Qué podemos responder?") : stage === "sources" ? journey === "review" ? t("Uma pesquisa, várias fontes", "Una investigación, varias fuentes") : t("Defina o significado dos dados", "Define el significado de los datos") : stage === "review" ? t("Confira antes de usar", "Verifica antes de usar") : t("Resultados com origem visível", "Resultados con origen visible")}</h2></div><span className={s.tag}>{journey === "review" ? `${summary.approved.length}/6 ${t("conferidos", "verificados")}` : `${activeRecords.filter(row => row.review === "approved").length}/120 ${t("conferidos", "verificados")}`}</span></div>
        {notice && <p className={s.notice} role="status">{notice}</p>}

        {stage === "overview" && <>
          <p className={s.intro}>{journey === "review" ? t("Cada objetivo reúne os resultados dos estudos, os valores conferidos e as informações que ainda precisam de atenção.", "Cada objetivo reúne los resultados de los estudios, los valores verificados y la información que necesita atención.") : t("A base está organizada por registros individuais. Confira os alertas e as ausências antes de preparar a descrição da amostra.", "La base está organizada por registros individuales. Revisa las alertas y las ausencias antes de preparar la descripción de la muestra.")}</p>
          {journey === "review" ? review.objectives.map(objective => { const item = reviewSummary(review, objective.id); return <section className={s.objective} key={objective.id}><div><p className={s.eyebrow}>{objective.timepoint === "12" ? t("Objetivo principal", "Objetivo principal") : t("Objetivo secundário", "Objetivo secundario")}</p><h3>{t("Descrever a dor em", "Describir el dolor a las")} {objective.timepoint} {t("semanas", "semanas")}</h3><p>{item.approved.length} {t("valores conferidos", "valores verificados")} · {item.pending} {t("pendentes", "pendientes")} · {item.contributingStudies} {t("estudos com valores conferidos", "estudios con valores verificados")}</p></div><button className={s.secondary} type="button" onClick={() => { setSelectedResult(review.results.find(row => row.objectiveId === objective.id && !isApproved(row, review) && row.review !== "rejected")?.id || review.results.find(row => row.objectiveId === objective.id)!.id); changeStage("review"); }}>{t("Conferir evidências", "Verificar evidencias")}</button></section>; }) : <section className={s.objective}><div><p className={s.eyebrow}>{t("Objetivo principal", "Objetivo principal")}</p><h3>{t("Descrever o tempo de espera por turno", "Describir el tiempo de espera por turno")}</h3><p>{collection.records.length} {t("registros recebidos", "registros recibidos")} · {new Set(blocked.map(issue => issue.recordId)).size} {t("registros com inconsistências", "registros con inconsistencias")} · {missing.filter(issue => issue.field === "wait").length} {t("sem medida de espera", "sin medida de espera")}</p></div><button className={s.secondary} type="button" onClick={() => changeStage("review")}>{t("Conferir base", "Verificar base")}</button></section>}
          <section className={s.nextAction}><div><p className={s.eyebrow}>{t("Próximo passo sugerido", "Próximo paso sugerido")}</p><h3>{journey === "review" ? t("Confira a relação entre valor e grupo", "Verifica la relación entre valor y grupo") : t("Revise as inconsistências da coleta", "Revisa las inconsistencias de la recogida")}</h3><p>{journey === "review" ? t("O estudo B contém uma troca de grupo proposital. O estudo C não informa o n analisado. Veja como a conferência trata cada situação.", "El estudio B contiene un intercambio de grupo intencional. El estudio C no informa el n analizado. Comprueba cómo se trata cada situación.") : t("Há um código duplicado, um grupo inesperado e um tempo negativo. Duas medidas ausentes devem permanecer identificadas como ausentes.", "Hay un código duplicado, un grupo inesperado y un tiempo negativo. Dos medidas ausentes deben permanecer identificadas como ausentes.")}</p></div><button className={s.primary} type="button" onClick={() => changeStage("review")}>{t("Abrir conferência", "Abrir verificación")}</button></section>
        </>}

        {stage === "sources" && (journey === "review" ? <>
          <p className={s.intro}>{t("Quatro documentos representam três estudos. A publicação de acompanhamento do estudo A permanece vinculada à mesma pesquisa.", "Cuatro documentos representan tres estudios. La publicación de seguimiento del estudio A permanece vinculada a la misma investigación.")}</p>
          {["A", "B", "C"].map(study => <section className={s.sourceStudy} key={study}><h3>{t("Estudo", "Estudio")} {study}</h3>{review.documents.filter(doc => doc.studyId === study).map(doc => <div className={s.sourceRow} key={doc.id}><div><strong>{doc.id === "doc-a-followup" ? t("Publicação de acompanhamento · 24 semanas", "Publicación de seguimiento · 24 semanas") : t("Publicação principal · 12 semanas", "Publicación principal · 12 semanas")}</strong><span>{t("Documento fictício", "Documento ficticio")} · {doc.version}</span></div><button type="button" className={s.textButton} onClick={() => { setSelectedResult(review.results.find(row => review.cells.find(source => source.id === row.cellId)?.documentId === doc.id)!.id); changeStage("review"); }}>{t("Ver valores", "Ver valores")}</button></div>)}</section>)}
        </> : <>
          <p className={s.intro}>{t("Uma linha representa um atendimento fictício. Os códigos de grupo são categorias e os tempos usam minutos.", "Una fila representa una atención ficticia. Los códigos de grupo son categorías y los tiempos usan minutos.")}</p>
          <div className={s.tableScroll}><table><caption>{t("Dicionário da coleta de exemplo", "Diccionario de la recogida de ejemplo")}</caption><thead><tr>{[t("Variável", "Variable"), t("Significado", "Significado"), t("Tipo e regra", "Tipo y regla")].map(title => <th key={title}>{title}</th>)}</tr></thead><tbody><tr><td>code</td><td>{t("Código de pesquisa", "Código de investigación")}</td><td>{t("P001…P120 · único", "P001…P120 · único")}</td></tr><tr><td>group</td><td>{t("Turno do atendimento", "Turno de atención")}</td><td>{t("Categoria · 1 = manhã; 2 = tarde", "Categoría · 1 = mañana; 2 = tarde")}</td></tr><tr><td>wait</td><td>{t("Tempo de espera", "Tiempo de espera")}</td><td>{t("Número · minutos · 0 a 600", "Número · minutos · 0 a 600")}</td></tr><tr><td>age</td><td>{t("Idade", "Edad")}</td><td>{t("Número · anos · 18 a 100", "Número · años · 18 a 100")}</td></tr></tbody></table></div>
          <p className={s.footnote}>{t("A entrada desta versão é um conjunto fictício pronto para explorar. Importação de arquivos próprios e edição do formulário pertencem à próxima etapa.", "La entrada de esta versión es un conjunto ficticio listo para explorar. La importación de archivos propios y la edición del formulario pertenecen a la próxima etapa.")}</p>
        </>)}

        {stage === "review" && journey === "review" && <>
          <label className={s.selectLabel}>{t("Resultado para conferir", "Resultado para verificar")}<select value={result.id} onChange={event => { setSelectedResult(event.target.value); setNotice(""); }}>{review.results.map(row => <option key={row.id} value={row.id}>{t("Estudo", "Estudio")} {row.studyId} · {group(row.group)} · {row.timepoint} {t("semanas", "semanas")} · {stateLabel(isApproved(row, review) ? "approved" : row.review === "approved" ? "pending" : row.review)}</option>)}</select></label>
          <div className={s.compare}>
            <section className={s.sourcePanel}><p className={s.eyebrow}>{t("Fonte fictícia · conteúdo de referência", "Fuente ficticia · contenido de referencia")}</p><h3>{t("Estudo", "Estudio")} {document.studyId} · {document.id === "doc-a-followup" ? t("acompanhamento", "seguimiento") : t("publicação principal", "publicación principal")}</h3><p className={s.sourceLocation}>{t("Página", "Página")} {cell.page} · {t("Tabela", "Tabla")} {cell.table} · {document.version}</p><blockquote>{cell.quote}</blockquote><div className={s.tableScroll}><table><caption>{t("Recorte da tabela fictícia", "Recorte de la tabla ficticia")}</caption><thead><tr><th>{t("Grupo", "Grupo")}</th><th>{t("Semanas", "Semanas")}</th><th>n</th><th>{t("Média", "Media")}</th></tr></thead><tbody>{review.cells.filter(source => source.documentId === document.id).map(source => <tr key={source.id} data-selected={source.id === cell.id}><td>{group(source.group)}</td><td>{source.timepoint}</td><td>{source.denominator ?? t("Não informado", "No informado")}</td><td>{fmt(source.value)}</td></tr>)}</tbody></table></div><p className={s.footnote}>{t("Nesta etapa, a fonte é um exemplo estruturado. A leitura e extração de PDFs reais será conectada no próximo incremento.", "En esta etapa, la fuente es un ejemplo estructurado. La lectura y extracción de PDF reales se conectará en el próximo incremento.")}</p></section>
            <section className={s.extraction}><p className={s.eyebrow}>{t("Campos para conferência", "Campos para verificación")}</p><h3>{t("Dor · escala de 0 a 10", "Dolor · escala de 0 a 10")}</h3><div className={s.fields}>
              <label>{t("Grupo", "Grupo")}<select value={result.group} onChange={event => editValue({ group: event.target.value })}><option value="intervention">{group("intervention")}</option><option value="comparator">Comparador</option></select></label>
              <label>{t("Momento · semanas", "Momento · semanas")}<select value={result.timepoint} onChange={event => editValue({ timepoint: event.target.value })}><option>12</option><option>24</option></select></label>
              <label>{t("Média reportada", "Media publicada")}<input type="number" step="any" value={result.value ?? ""} onChange={event => editValue({ value: event.target.value === "" ? null : Number(event.target.value) })}/></label>
              <label>{t("n analisado", "n analizado")}<input type="number" min="1" step="1" value={result.denominator ?? ""} onChange={event => editValue({ denominator: event.target.value === "" ? null : Number(event.target.value) })}/></label>
              <label>{t("Unidade / escala", "Unidad / escala")}<input value={result.unit} onChange={event => editValue({ unit: event.target.value })}/></label>
            </div><div aria-live="polite">{resultIssues.length ? <div className={s.warning}>{resultIssues.map(issue => <p key={issue}>{reviewIssueText[issue]}</p>)}</div> : <p className={s.ready}>{t("Campos compatíveis com a fonte. Confira o contexto antes de confirmar.", "Campos compatibles con la fuente. Revisa el contexto antes de confirmar.")}</p>}</div>
              <div className={s.actions}><button type="button" className={s.primary} disabled={!!resultIssues.length || isApproved(result, review)} onClick={() => { setReview(value => decideReview(value, result.id, "approved")); setNotice(t("Extração conferida nesta demonstração.", "Extracción verificada en esta demostración.")); }}>{isApproved(result, review) ? t("Extração conferida", "Extracción verificada") : t("Confirmar extração", "Confirmar extracción")}</button><button type="button" className={s.secondary} onClick={() => { setReview(value => applySourceValues(value, result.id)); setNotice(t("Valores da fonte aplicados para nova conferência.", "Valores de la fuente aplicados para nueva verificación.")); }}>{t("Usar valores da fonte", "Usar valores de la fuente")}</button><button type="button" className={s.textButton} disabled={result.review === "rejected"} onClick={() => { setReview(value => decideReview(value, result.id, "rejected", t("Rejeitado pelo usuário na demonstração", "Rechazado por el usuario en la demostración"))); setNotice(t("Extração rejeitada; permanece fora dos resultados.", "Extracción rechazada; permanece fuera de los resultados.")); }}>{t("Rejeitar extração", "Rechazar extracción")}</button></div>
            </section>
          </div>
        </>}

        {stage === "review" && journey === "collection" && <>
          <div className={s.qualitySummary}><span><strong>{collection.records.length}</strong>{t("registros", "registros")}</span><span><strong>{new Set(blocked.map(issue => issue.recordId)).size}</strong>{t("com inconsistências", "con inconsistencias")}</span><span><strong>{missing.length}</strong>{t("campos não informados", "campos no informados")}</span></div>
          <div className={s.recordTools}><label><input type="checkbox" checked={onlyAlerts} onChange={event => setOnlyAlerts(event.target.checked)}/>{t("Mostrar apenas registros com alertas", "Mostrar solo registros con alertas")}</label><span>{t("Versão dos dados", "Versión de datos")} {collection.revision}</span></div>
          <div className={s.recordGrid}><div className={s.recordList} aria-label={t("Registros da coleta", "Registros de la recogida")}>{collection.records.filter(row => !onlyAlerts || issues.some(issue => issue.recordId === row.id)).map(row => <button key={row.id} type="button" aria-pressed={row.id === record.id} onClick={() => setSelectedRecord(row.id)}><strong>{row.values.code}</strong><span>{t("Linha", "Fila")} {row.sourceRow} · {issues.filter(issue => issue.recordId === row.id).map(issue => qualityText(issue.code)).join(" · ") || stateLabel(row.review)}</span></button>)}{onlyAlerts && !issues.length && <p>{t("Nenhum alerta pendente.", "Ninguna alerta pendiente.")}</p>}</div>
            <section className={s.extraction}><p className={s.eyebrow}>{t("Registro selecionado", "Registro seleccionado")} · {t("linha", "fila")} {record.sourceRow}</p><h3>{record.values.code}</h3><div className={s.fields}>{([
              ["code", t("Código de pesquisa", "Código de investigación")], ["group", t("Turno · 1 = manhã; 2 = tarde", "Turno · 1 = mañana; 2 = tarde")], ["wait", t("Espera · minutos", "Espera · minutos")], ["age", t("Idade · anos", "Edad · años")],
            ] as const).map(([field, label]) => <label key={field}>{label}<input disabled={record.review === "excluded"} value={record.values[field]} maxLength={20} onChange={event => editValues({ [field]: event.target.value })}/><span className={s.original}>{t("Recebido", "Recibido")}: {record.original[field] || t("não informado", "no informado")}</span></label>)}</div>
              <p className={s.footnote}>{t("Roteiro fictício: linha 21 → P020; linha 36 → turno 1; linha 51 → 62 minutos. Os vazios das linhas 71 e 91 permanecem sem informação.", "Guion ficticio: fila 21 → P020; fila 36 → turno 1; fila 51 → 62 minutos. Los vacíos de las filas 71 y 91 permanecen sin información.")}</p><button type="button" className={s.textButton} disabled={record.review === "excluded"} onClick={() => { setCollection(value => excludeRecord(value, record.id, t("Excluído após conferência na demonstração", "Excluido tras verificación en la demostración"))); setMissingConfirmed(false); }}>{t("Excluir este registro da análise", "Excluir este registro del análisis")}</button>
            </section>
          </div>
          <section className={s.confirmBase}><label><input type="checkbox" checked={missingConfirmed} onChange={event => setMissingConfirmed(event.target.checked)}/><span>{t("Conferi os registros e aceito apresentar as ausências de cada variável. Campos vazios permanecerão ausentes.", "Verifiqué los registros y acepto mostrar las ausencias de cada variable. Los campos vacíos permanecerán ausentes.")}</span></label><button type="button" className={s.primary} disabled={!!blocked.length || !missingConfirmed || !activeRecords.length || reviewedBase} onClick={() => { setCollection(value => confirmCollection(value, missingConfirmed)); setNotice(t("Base conferida. Você pode preparar os resultados.", "Base verificada. Puedes preparar los resultados.")); }}>{reviewedBase ? t("Base conferida", "Base verificada") : t("Confirmar conferência da base", "Confirmar verificación de la base")}</button>{!!blocked.length && <p className={s.footnote}>{t("Corrija ou exclua os registros com inconsistências para continuar.", "Corrige o excluye los registros con inconsistencias para continuar.")}</p>}</section>
        </>}

        {stage === "results" && <>
          {journey === "review" ? <>
            <p className={s.intro}>{t("Somente valores conferidos aparecem abaixo. Cada linha mantém seu estudo, grupo, momento e fonte. As pendências continuam visíveis.", "Solo los valores verificados aparecen abajo. Cada fila conserva estudio, grupo, momento y fuente. Los pendientes siguen visibles.")}</p>
            <p className={s.coverage}>{summary.approved.length} {t("conferidos", "verificados")} · {summary.pending} {t("pendentes", "pendientes")} · {summary.rejected} {t("rejeitados", "rechazados")}</p>
            {!summary.approved.length ? <div className={s.empty}><h3>{t("Sua tabela começa na conferência", "Tu tabla comienza en la verificación")}</h3><p>{t("Confira um valor e ele aparecerá aqui com a origem preservada.", "Verifica un valor y aparecerá aquí con su origen preservado.")}</p><button type="button" className={s.primary} onClick={() => changeStage("review")}>{t("Conferir primeiro resultado", "Verificar primer resultado")}</button></div> : <div className={s.tableScroll}><table><caption>{t("Dor reportada por estudo e momento · dados fictícios", "Dolor publicado por estudio y momento · datos ficticios")}</caption><thead><tr>{[t("Estudo", "Estudio"), t("Grupo", "Grupo"), t("Semanas", "Semanas"), "n", t("Média · 0–10", "Media · 0–10"), t("Origem", "Origen")].map(title => <th key={title}>{title}</th>)}</tr></thead><tbody>{summary.approved.map(row => { const source = review.cells.find(item => item.id === row.cellId)!; return <tr key={row.id}><td>{row.studyId}</td><td>{group(row.group)}</td><td>{row.timepoint}</td><td>{row.denominator}</td><td>{fmt(row.value)}</td><td><button className={s.textButton} type="button" onClick={() => { setSelectedResult(row.id); changeStage("review"); }}>{t("Ver fonte", "Ver fuente")} · p. {source.page}</button></td></tr>; })}</tbody></table></div>}
            <p className={s.footnote}>{t("A tabela apresenta resultados publicados lado a lado. Síntese estatística combinada exige avaliação de comparabilidade. A conferência é uma decisão nesta demonstração, com um único usuário.", "La tabla presenta resultados publicados en paralelo. La síntesis estadística combinada exige evaluar la comparabilidad. La verificación es una decisión en esta demostración, con un solo usuario.")}</p>
          </> : <>
            <p className={s.intro}>{t("Descrição do tempo de espera por turno. Cada média usa os registros conferidos com medida disponível, preservando os valores ausentes.", "Descripción del tiempo de espera por turno. Cada media usa los registros verificados con medida disponible, conservando los valores ausentes.")}</p>
            {analysis && !currentAnalysis && <p className={s.warning} role="status">{t("Os dados mudaram desde a última análise. Confira a base e recalcule antes de exportar.", "Los datos cambiaron desde el último análisis. Verifica la base y recalcula antes de exportar.")}</p>}
            <div className={s.actions}><button type="button" className={s.primary} disabled={!reviewedBase || currentAnalysis} onClick={() => { setAnalysis(runDescriptive(collection)); setNotice(t("Tabela calculada a partir da versão conferida.", "Tabla calculada a partir de la versión verificada.")); }}>{currentAnalysis ? t("Tabela atualizada", "Tabla actualizada") : t("Preparar tabela descritiva", "Preparar tabla descriptiva")}</button>{!reviewedBase && <button type="button" className={s.secondary} onClick={() => changeStage("review")}>{t("Conferir base primeiro", "Verificar base primero")}</button>}</div>
            {analysis && <div className={s.analysis} data-stale={!currentAnalysis}><div className={s.tableScroll}><table><caption>{t("Tempo de espera por turno · minutos · dados fictícios", "Tiempo de espera por turno · minutos · datos ficticios")}</caption><thead><tr>{[t("Turno", "Turno"), t("Registros", "Registros"), t("n com medida", "n con medida"), t("Ausentes", "Ausentes"), t("Média", "Media"), t("DP", "DE"), t("Mediana", "Mediana")].map(title => <th key={title}>{title}</th>)}</tr></thead><tbody>{analysis.groups.map(row => <tr key={row.group}><td>{group(row.group)}</td><td>{row.total}</td><td>{row.n}</td><td>{row.missing}</td><td>{fmt(row.mean)}</td><td>{fmt(row.sd)}</td><td>{fmt(row.median)}</td></tr>)}</tbody></table></div><div className={s.chart} role="img" aria-label={t("Médias de espera por turno, detalhadas na tabela acima", "Medias de espera por turno, detalladas en la tabla anterior")}>{analysis.groups.map(row => <div key={row.group}><span>{group(row.group)}</span><div><i style={{ width: `${Math.max(0, Math.min(100, (row.mean ?? 0) / Math.max(1, ...analysis.groups.map(item => item.mean ?? 0)) * 100))}%` }}/></div><strong>{fmt(row.mean)} min</strong></div>)}</div><details className={s.lineage}><summary>{t("Ver registros e versão usados no cálculo", "Ver registros y versión usados en el cálculo")}</summary><p>{collection.source.name} · {analysis.sourceVersion} · {t("revisão", "revisión")} {analysis.inputRevision} · {analysis.engine}</p><p>{analysis.recordIds.length} {t("registros conferidos", "registros verificados")} · {analysis.excluded} {t("excluídos", "excluidos")}</p><div className={s.tableScroll}><table><thead><tr><th>{t("Registro", "Registro")}</th><th>{t("Linha de origem", "Fila de origen")}</th></tr></thead><tbody>{analysis.rowSources.map(row => <tr key={row.recordId}><td><button type="button" className={s.textButton} onClick={() => { setSelectedRecord(row.recordId); setOnlyAlerts(false); changeStage("review"); }}>{row.recordId}</button></td><td>{row.sourceRow}</td></tr>)}</tbody></table></div></details></div>}
            <p className={s.footnote}>{t("A análise é descritiva. Diferenças observadas entre turnos exigem avaliação do desenho e de outras características para sua interpretação.", "El análisis es descriptivo. Las diferencias observadas entre turnos requieren evaluar el diseño y otras características para su interpretación.")}</p>
          </>}
          <div className={s.exportBar}><div><strong>{t("Leve os resultados para revisão", "Lleva los resultados a revisión")}</strong><p>{t("Arquivos com dados fictícios e informações de origem.", "Archivos con datos ficticios e información de origen.")}</p></div><div className={s.actions}><button type="button" className={s.secondary} disabled={journey === "review" ? !summary.approved.length : !currentAnalysis} onClick={() => exportResults("excel")}>{t("Baixar Excel", "Descargar Excel")}</button><button type="button" className={s.primary} disabled={journey === "review" ? !summary.approved.length : !currentAnalysis} onClick={() => exportResults("word")}>{t("Baixar Word", "Descargar Word")}</button></div></div>
        </>}
      </div>
    </div>
  </article>;
}
