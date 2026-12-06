"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { useUnsavedChanges } from "@/components/projects/use-unsaved-changes";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { LibraryArticle } from "@/lib/literature/library-store";
import { AIRequestError, postAI, readAIUsage } from "@/lib/ai/client-request";
import { isAssistantOutput } from "@/lib/ai/assist";
import { emptyResults, validWorkspace, type ResultsWorkspace } from "@/lib/results/data";
import { downloadBinary, wordDocument, workbook } from "@/lib/exports/ooxml";
import { addEvidenceSource, addPublishedResults, confirmedEvidence, confirmPublishedResult, editPublishedResult,
  emptyEvidence, emptyEvidenceValues, evidenceBackup, evidenceBackupLimit, evidenceFields, evidenceMeasures, locateField,
  readEvidenceBackup, resultReadiness, validEvidenceWorkspace, type EvidenceField, type EvidenceSource, type PublishedResult } from "@/lib/research-data/evidence";
import { evidenceExportRows, evidenceLabels } from "@/lib/research-data/export";
import { extractionRows, groundResultsExtraction } from "@/lib/research-data/extraction";
import { abstractEvidence, extractPdfEvidence } from "@/lib/research-data/pdf-source";
import s from "./published-evidence.module.css";

type Props = { preview?: boolean; projectId?: string; ownerId?: string; title?: string; selectedArticle?: string; articles?: LibraryArticle[]; libraryLoading?: boolean };
type Stage = "sources" | "review" | "results";

export default function PublishedEvidenceWorkspace({ preview = false, projectId, ownerId, title = "", selectedArticle, articles = [], libraryLoading }: Props) {
  const { locale } = useLanguage(), es = locale === "es";
  const t = (pt: string, spanish: string) => es ? spanish : pt;
  const labels = evidenceLabels(locale);
  const [workspace, setWorkspace] = useState<ResultsWorkspace>(() => ({ ...emptyResults, reviewEvidence: emptyEvidence() }));
  const [ready, setReady] = useState(preview), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState(""), [stage, setStage] = useState<Stage>("sources");
  const [sourceId, setSourceId] = useState(""), [resultId, setResultId] = useState("");
  const [file, setFile] = useState<File | null>(null), [first, setFirst] = useState(1), [last, setLast] = useState(10);
  const [articleId, setArticleId] = useState(selectedArticle || ""), [objective, setObjective] = useState("");
  const [articleConfirmed, setArticleConfirmed] = useState(false), [contextConfirmed, setContextConfirmed] = useState(false), [missingConfirmed, setMissingConfirmed] = useState(false);
  const [field, setField] = useState<EvidenceField>("value"), [pageNumber, setPageNumber] = useState(1), [selectedQuote, setSelectedQuote] = useState("");
  const [usage, setUsage] = useState<ReturnType<typeof readAIUsage>>(null);
  const [operationId, setOperationId] = useState("");
  const [operationWarnings, setOperationWarnings] = useState<string[]>([]);
  const epoch = useRef(0), locked = useRef(false), editRevision = useRef(0), revision = useRef<number | null>(null);
  const originals = useRef(new Map<string, string>()), saved = useRef<ResultsWorkspace>({ ...emptyResults });
  const sourceText = useRef<HTMLParagraphElement | null>(null);
  const evidence = workspace.reviewEvidence || emptyEvidence();
  const source = evidence.sources.find(item => item.id === sourceId);
  const result = evidence.results.find(item => item.id === resultId);
  const resultSource = evidence.sources.find(item => item.id === result?.sourceId);
  const page = (resultSource || source)?.pages.find(item => item.page === pageNumber) || (resultSource || source)?.pages[0];
  const state = result && resultSource ? resultReadiness(result, resultSource) : null;
  const approved = confirmedEvidence(evidence);
  const measureLabel = (measure: string) => ({ mean: t("Média", "Media"), median: t("Mediana", "Mediana"), count: t("Contagem", "Recuento"), proportion: t("Proporção", "Proporción"), effect: t("Estimativa de efeito", "Estimación del efecto"), other: t("Outra medida", "Otra medida") }[measure] || measure);
  const errorText = (error: unknown) => {
    const code = error instanceof Error ? error.message : "";
    const known: Record<string, string> = {
      pdf_invalid: t("Selecione um PDF válido de até 10 MB.", "Selecciona un PDF válido de hasta 10 MB."),
      pdf_range: t("Confira o intervalo: até 40 páginas por leitura, a partir da página 1.", "Revisa el intervalo: hasta 40 páginas por lectura, desde la página 1."),
      pdf_no_text: t("O PDF não tem texto selecionável suficiente. Arquivos escaneados precisam de outra forma de leitura.", "El PDF no tiene suficiente texto seleccionable. Los archivos escaneados necesitan otra forma de lectura."),
      source_invalid: t("Não foi possível validar o texto da fonte.", "No se pudo validar el texto de la fuente."),
      abstract_missing: t("Este artigo não tem resumo suficiente para extrair resultados.", "Este artículo no tiene un resumen suficiente para extraer resultados."),
      evidence_limit: t("Limite: 12 fontes, 120 resultados e 1,5 MB por projeto. Baixe uma cópia antes de reduzir a base.", "Límite: 12 fuentes, 120 resultados y 1,5 MB por proyecto. Descarga una copia antes de reducir la base."),
      evidence_invalid: t("A cópia não tem um formato de evidências compatível.", "La copia no tiene un formato de evidencias compatible."),
      evidence_review_incomplete: t("Confira os trechos, o contexto e as ausências antes de confirmar.", "Revisa los fragmentos, el contexto y las ausencias antes de confirmar."),
    };
    return known[code] || (code && !/pdf|worker|password|encrypted|invalid|expected|parse|Unexpected/i.test(code) ? code : t("Não foi possível concluir. Confira o arquivo e tente novamente.", "No se pudo completar. Revisa el archivo e inténtalo de nuevo."));
  };

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController(), token = ++epoch.current;
    let active = true;
    const invalidateEpoch = () => { ++epoch.current; };
    const db = supabaseBrowser();
    const clear = () => {
      ++epoch.current; controller.abort(); setReady(false); setWorkspace({ ...emptyResults, reviewEvidence: emptyEvidence() });
      setSourceId(""); setResultId(""); setFile(null); setUsage(null); setOperationId(""); setOperationWarnings([]); setDirty(false);
      originals.current.forEach(url => URL.revokeObjectURL(url)); originals.current.clear();
      setMessage(t("A sessão mudou. Reabra o projeto com a conta correta.", "La sesión cambió. Vuelve a abrir el proyecto con la cuenta correcta."));
    };
    const { data: subscription } = db.auth.onAuthStateChange((_event, session) => { if (active && session?.user.id !== ownerId) clear(); });
    void (async () => {
      const { data: auth, error } = await db.auth.getUser();
      if (!active || token !== epoch.current) return;
      if (error || auth.user?.id !== ownerId) { clear(); return; }
      const response = await fetch(`/api/results?project=${encodeURIComponent(projectId || "")}`, { signal: controller.signal });
      const body = await response.json();
      if (!response.ok) throw Error(typeof body?.error === "string" ? body.error : t("Não foi possível carregar os resultados. Reabra o projeto e tente novamente.", "No se pudieron cargar los resultados. Vuelve a abrir el proyecto e inténtalo de nuevo."));
      if (body.workspace !== null && !validWorkspace(body.workspace)) throw Error(t("Resultados incompatíveis. A edição foi bloqueada para preservar os dados.", "Resultados incompatibles. La edición se bloqueó para conservar los datos."));
      if (!active || token !== epoch.current) return;
      const initial = body.workspace || { ...emptyResults, reviewEvidence: emptyEvidence() };
      saved.current = initial; revision.current = body.revision ?? null; setWorkspace(initial); setReady(true);
      const existing = initial.reviewEvidence?.sources[0];
      if (existing) { setSourceId(existing.id); setPageNumber(existing.pages[0].page); }
    })().catch(error => { if (active && !controller.signal.aborted) setMessage(errorText(error)); });
    return () => { active = false; controller.abort(); invalidateEpoch(); subscription.subscription.unsubscribe(); };
    // Language changes do not reload or replace the researcher's draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, projectId, preview]);

  useEffect(() => { const urls = originals.current; return () => { urls.forEach(url => URL.revokeObjectURL(url)); urls.clear(); }; }, []);

  function change(next: typeof evidence) {
    if (!validEvidenceWorkspace(next)) throw Error("evidence_invalid");
    editRevision.current++; setWorkspace(previous => ({ ...previous, reviewEvidence: next })); setDirty(true); setMessage("");
  }
  function pickSource(next: EvidenceSource) { setSourceId(next.id); setResultId(""); setPageNumber(next.pages[0].page); setSelectedQuote(""); setArticleConfirmed(false); setUsage(null); setOperationId(""); setOperationWarnings([]); }
  function pickResult(next: PublishedResult) {
    setResultId(next.id); setSourceId(next.sourceId); setContextConfirmed(false); setMissingConfirmed(false); setSelectedQuote("");
    setPageNumber(next.fields[field].page ?? evidence.sources.find(item => item.id === next.sourceId)!.pages[0].page);
  }
  function updateResult(patch: Parameters<typeof editPublishedResult>[1]) {
    if (!result) return;
    const updated = editPublishedResult(result, patch);
    change({ ...evidence, results: evidence.results.map(row => row.id === result.id ? updated : row) });
    setContextConfirmed(false); setMissingConfirmed(false);
  }
  async function run(task: (token: number) => Promise<void>) {
    if (!ready || locked.current) return;
    locked.current = true; setBusy(true); setMessage(""); const token = epoch.current;
    try { await task(token); } catch (error) { if (token === epoch.current) { setMessage(errorText(error)); if (error instanceof AIRequestError && error.operationId) setOperationId(error.operationId); } }
    finally { locked.current = false; setBusy(false); }
  }

  async function save() {
    if (preview || !projectId || !ownerId || !ready || locked.current) return false;
    let ok = false;
    await run(async token => {
      const currentEdit = editRevision.current;
      if (!validWorkspace(workspace)) throw Error("evidence_invalid");
      const payload = JSON.stringify({ project: projectId, workspace, expectedRevision: revision.current });
      if (new TextEncoder().encode(payload).byteLength > 1500000) throw Error("evidence_limit");
      const response = await fetch("/api/results", { method: "PUT", headers: { "Content-Type": "application/json" }, body: payload, signal: AbortSignal.timeout(20000) });
      const body = await response.json();
      if (token !== epoch.current) return;
      if (response.status === 409) throw Error(t("O projeto mudou em outra janela. Suas alterações continuam aqui; baixe uma cópia JSON antes de atualizar a página.", "El proyecto cambió en otra ventana. Tus cambios siguen aquí; descarga una copia JSON antes de actualizar la página."));
      if (!response.ok || !Number.isInteger(body?.revision) || body.revision < 1) throw Error(typeof body?.error === "string" ? body.error : t("Não foi possível confirmar o salvamento. O rascunho continua aqui; baixe uma cópia JSON antes de reabrir o projeto.", "No se pudo confirmar el guardado. El borrador sigue aquí; descarga una copia JSON antes de volver a abrir el proyecto."));
      revision.current = body.revision; saved.current = workspace; setDirty(currentEdit !== editRevision.current); ok = true;
      setMessage(t("Extrações e fontes salvas no projeto.", "Extracciones y fuentes guardadas en el proyecto."));
    });
    return ok;
  }
  useUnsavedChanges({ label: t("Extração de resultados", "Extracción de resultados"), dirty: !preview && dirty, busy, onSave: save,
    onDiscard: () => { setWorkspace(saved.current); setDirty(false); setSourceId(""); setResultId(""); } });

  async function loadPdf(providedFile?: File) {
    await run(async token => {
      const article = articles.find(item => item.id === articleId);
      let selected = providedFile || file;
      if (!selected && article && ownerId) {
        const response = await supabaseBrowser().storage.from("library-pdfs").download(`${ownerId}/${article.id}.pdf`);
        if (response.error || !response.data) throw Error(t("O artigo não tem um PDF acessível na Biblioteca. Selecione um arquivo local.", "El artículo no tiene un PDF accesible en la Biblioteca. Selecciona un archivo local."));
        selected = new File([response.data], `${article.id}.pdf`, { type: "application/pdf" });
      }
      if (!selected) return;
      const incoming = await extractPdfEvidence(selected, { first, last, title: article?.title, articleId: article?.id, doi: article?.doi || "" });
      if (token !== epoch.current) return;
      const url = URL.createObjectURL(selected), previous = originals.current.get(incoming.id);
      if (previous) URL.revokeObjectURL(previous); originals.current.set(incoming.id, url);
      change(addEvidenceSource(evidence, incoming)); pickSource(incoming);
      setMessage(t("Texto carregado. Confira a cobertura e informe o desfecho que deseja extrair.", "Texto cargado. Revisa la cobertura e indica el desenlace que deseas extraer."));
    });
  }
  function newResult() {
    if (!source || objective.trim().length < 5) return;
    const next: PublishedResult = { id: crypto.randomUUID(), sourceId: source.id, studyId: source.doi || source.title.slice(0, 100), objective: objective.trim(), measure: "other",
      fields: emptyEvidenceValues(), operationId: null, review: { status: "pending", contextConfirmed: false, missingConfirmed: false, stamp: "", reason: "" } };
    change(addPublishedResults(evidence, [next])); setResultId(next.id); setContextConfirmed(false); setMissingConfirmed(false); setStage("review");
  }
  async function extractWithAI() {
    if (!source || !projectId || preview || !articleConfirmed || objective.trim().length < 5) return;
    const existing = evidence.results.find(row => row.sourceId === source.id && row.objective === objective.trim() && row.operationId);
    if (existing) { pickResult(existing); setStage("review"); setMessage(t("Já existe uma extração para este desfecho. Revise os resultados existentes.", "Ya existe una extracción para este desenlace. Revisa los resultados existentes.")); return; }
    await run(async token => {
      const context = { task: "results_extraction" as const, source, objective: objective.trim(), publishedArticleConfirmed: true as const };
      const { data } = await postAI<{ output?: unknown; operationId?: string; mode?: string; usage?: unknown }>("/api/ai/assist", { feature: "reading", projectId, context, language: locale });
      if (token !== epoch.current) return;
      if (data.mode !== "live" || !data.operationId || !isAssistantOutput(data.output)) throw Error(t("A extração requer IA ativa nesta conta. Você pode registrar os valores manualmente.", "La extracción requiere IA activa en esta cuenta. Puedes registrar los valores manualmente."));
      setUsage(readAIUsage(data.usage)); setOperationId(data.operationId);
      setOperationWarnings(data.output.warnings.slice(0, 8).map(warning => warning.slice(0, 500)));
      const checked = groundResultsExtraction(data.output, context), rows = extractionRows(checked, source, context.objective, data.operationId, data.output.warnings);
      if (!rows.length) { setMessage(t("Nenhum resultado numérico com trecho verificável foi localizado nas páginas recebidas. Confira o intervalo ou registre o resultado manualmente.", "No se encontró un resultado numérico con fragmento verificable en las páginas recibidas. Revisa el intervalo o registra el resultado manualmente.")); return; }
      change(addPublishedResults(evidence, rows)); setResultId(rows[0].id); setStage("review"); setContextConfirmed(false); setMissingConfirmed(false);
      setMessage(t("Propostas extraídas. Confira cada campo e a relação entre os dados antes de confirmar. Campo vazio não significa que o artigo não o informou.", "Propuestas extraídas. Revisa cada campo y la relación entre los datos antes de confirmar. Un campo vacío no significa que el artículo no lo informó."));
    });
  }
  function exportTable(kind: "word" | "excel") {
    const exported = evidenceExportRows(evidence, locale);
    if (!exported.confirmed) return;
    const heading = t("Resultados extraídos de artigos", "Resultados extraídos de artículos");
    const caution = t("Dados agregados publicados, conferidos pelo pesquisador. Campos não informados permanecem explícitos. Esta tabela não combina estimativas nem representa dados individuais.", "Datos agregados publicados, verificados por el investigador. Los campos no informados permanecen explícitos. Esta tabla no combina estimaciones ni representa datos individuales.");
    const coverage = `${exported.confirmed} ${t("conferidos", "verificados")}; ${exported.pending} ${t("pendentes", "pendientes")}; ${exported.rejected} ${t("rejeitados", "rechazados")}.`;
    if (kind === "word") downloadBinary(wordDocument([{ text: title || heading, style: "title" }, { text: caution }, { text: coverage }, { table: exported.rows }, { text: t("Origem por campo", "Origen por campo"), heading: true }, { table: exported.provenance }], locale), "resultados-artigos.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    else downloadBinary(workbook([{ name: "Resultados", rows: exported.rows }, { name: t("Fontes", "Fuentes"), rows: exported.provenance }]), "resultados-artigos.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }
  const disabled = !ready || busy;
  const activeSource = resultSource || source;

  return <article className={s.root}>
    <header className={s.header}><p className={s.eyebrow}>{preview ? t("Prévia · leitura de artigos reais", "Vista previa · lectura de artículos reales") : title}</p><h1>{t("Extraia. Confira. Organize.", "Extrae. Verifica. Organiza.")}</h1><p>{t("Transforme resultados publicados em uma tabela por desfecho, com o trecho e a página que sustentam cada campo.", "Transforma resultados publicados en una tabla por desenlace, con el fragmento y la página que respaldan cada campo.")}</p></header>
    {preview && <p className={s.notice}>{t("Nesta prévia você pode ler PDFs reais, conferir campos e exportar. A extração com IA e o salvamento ficam disponíveis dentro de um projeto autenticado. Ao recarregar, os dados desta prévia são apagados; baixe uma cópia JSON para continuar depois.", "En esta vista previa puedes leer PDF reales, verificar campos y exportar. La extracción con IA y el guardado están disponibles dentro de un proyecto autenticado. Al actualizar, se borran los datos de esta vista previa; descarga una copia JSON para continuar después.")}</p>}
    <div className={s.toolbar}><nav aria-label={t("Etapas da extração", "Etapas de la extracción")}>{([ ["sources", t("Fontes", "Fuentes")], ["review", t("Conferência", "Verificación")], ["results", t("Tabela de resultados", "Tabla de resultados")]] as const).map(([key, label]) => <button type="button" key={key} aria-current={stage === key ? "step" : undefined} onClick={() => { setStage(key); setMessage(""); }}>{label}</button>)}</nav><span>{evidence.sources.length} {t("fontes", "fuentes")} · {approved.length}/{evidence.results.length} {t("conferidos", "verificados")}</span>{!preview && <button type="button" disabled={disabled || !dirty} className={s.primary} onClick={() => void save()}>{busy ? t("Aguarde…", "Espera…") : dirty ? t("Salvar no projeto", "Guardar en el proyecto") : t("Salvo", "Guardado")}</button>}</div>
    {message && <p role="status" className={s.notice}>{message}</p>}{busy && <p role="status" className={s.notice}>{t("Processando a fonte. Aguarde a conclusão antes de iniciar outra operação.", "Procesando la fuente. Espera a que termine antes de iniciar otra operación.")}</p>}
    {usage && <p className={s.small}>{(usage.inputTokens + usage.outputTokens).toLocaleString(es ? "es" : "pt-BR")} tokens · US$ {usage.costUsd.toFixed(6)}</p>}
    {operationId && <a className={s.textButton} href={`/geracoes/${operationId}`}>{t("Ver registro da operação", "Ver registro de la operación")}</a>}
    {stage === "sources" && !!operationWarnings.length && <aside className={s.notice} aria-label={t("Alertas da operação", "Avisos de la operación")}><strong>{t("Pontos para conferência", "Puntos para verificar")}</strong><ul>{operationWarnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></aside>}
    {!ready && <p>{t("Carregando resultados e verificando o acesso…", "Cargando resultados y verificando el acceso…")}</p>}

    {stage === "sources" && <fieldset disabled={disabled} className={s.fieldset}>
      <section className={s.panel}><h2>{t("Escolha a fonte", "Elige la fuente")}</h2><p className={s.muted}>{t("Envie artigos publicados com texto selecionável. Use arquivos de pesquisa sem registros individuais de pacientes.", "Envía artículos publicados con texto seleccionable. Usa archivos de investigación sin registros individuales de pacientes.")}</p>
        {!preview && <><label>{t("Artigo vinculado ao projeto", "Artículo vinculado al proyecto")}<select value={articleId} onChange={event => { setArticleId(event.target.value); setFile(null); }}><option value="">{libraryLoading ? t("Carregando Biblioteca…", "Cargando Biblioteca…") : t("Escolha um artigo ou envie um PDF local", "Elige un artículo o envía un PDF local")}</option>{articles.map(article => <option key={article.id} value={article.id}>{article.title}</option>)}</select></label><div className={s.actions}><button type="button" className={s.secondary} disabled={!articleId} onClick={() => void loadPdf()}>{t("Ler PDF da Biblioteca", "Leer PDF de la Biblioteca")}</button><button type="button" className={s.secondary} disabled={!articles.find(article => article.id === articleId)?.abstract} onClick={() => void run(async token => { const article = articles.find(item => item.id === articleId)!; const incoming = await abstractEvidence({ ...article, abstract: article.abstract || "" }); if (token !== epoch.current) return; change(addEvidenceSource(evidence, incoming)); pickSource(incoming); })}>{t("Usar somente o resumo", "Usar solo el resumen")}</button></div></>}
        <label>{t("PDF local · até 10 MB", "PDF local · hasta 10 MB")}<input type="file" accept=".pdf,application/pdf" onChange={event => { setFile(event.target.files?.[0] || null); setArticleId(""); }}/></label><div className={s.range}><label>{t("Primeira página", "Primera página")}<input type="number" min="1" max="2000" value={first} onChange={event => setFirst(Number(event.target.value))}/></label><label>{t("Última página", "Última página")}<input type="number" min="1" max="2000" value={last} onChange={event => setLast(Number(event.target.value))}/></label><button type="button" className={s.primary} disabled={!file} onClick={() => void loadPdf()}>{t("Carregar texto do PDF", "Cargar texto del PDF")}</button></div><p className={s.small}>{t("Até 40 páginas e 18 mil caracteres por leitura. Você pode escolher as páginas de resultados. Um PDF local permanece neste navegador; o projeto salva os trechos lidos e as decisões.", "Hasta 40 páginas y 18 mil caracteres por lectura. Puedes elegir las páginas de resultados. Un PDF local permanece en este navegador; el proyecto guarda los fragmentos leídos y las decisiones.")}</p>
      </section>
      {!!evidence.sources.length && <section className={s.panel}><label>{t("Fonte para trabalhar", "Fuente para trabajar")}<select value={sourceId} onChange={event => pickSource(evidence.sources.find(item => item.id === event.target.value)!)}><option value="">{t("Selecione uma fonte", "Selecciona una fuente")}</option>{evidence.sources.map(item => <option key={item.id} value={item.id}>{item.kind === "abstract" ? t("Resumo", "Resumen") : "PDF"} · {item.title}</option>)}</select></label>
        {source && <><label>{t("Título da fonte", "Título de la fuente")}<input maxLength={500} value={source.title} onChange={event => { if (event.target.value.trim()) change({ ...evidence, sources: evidence.sources.map(item => item.id === source.id ? { ...item, title: event.target.value } : item) }); }}/></label><label>{t("DOI · opcional, confira no artigo", "DOI · opcional, revísalo en el artículo")}<input maxLength={250} value={source.doi} onChange={event => change({ ...evidence, sources: evidence.sources.map(item => item.id === source.id ? { ...item, doi: event.target.value } : item) })}/></label><p className={s.coverage}>{source.kind === "abstract" ? t("Somente resumo: sem acesso ao texto integral.", "Solo resumen: sin acceso al texto completo.") : `${t("Páginas com texto", "Páginas con texto")}: ${source.pages.map(item => item.page).join(", ")} / ${source.totalPages}. ${source.partial ? t("Leitura parcial.", "Lectura parcial.") : t("Texto de todas as páginas recebido.", "Texto de todas las páginas recibido.")}`}</p><label>{t("Qual desfecho ou pergunta deseja extrair?", "¿Qué desenlace o pregunta deseas extraer?")}<textarea rows={2} maxLength={1200} value={objective} onChange={event => setObjective(event.target.value)}/></label><label className={s.check}><input type="checkbox" checked={articleConfirmed} onChange={event => setArticleConfirmed(event.target.checked)}/><span>{t("Confirmei que o conteúdo é um artigo publicado e que as páginas selecionadas são adequadas à extração.", "Confirmé que el contenido es un artículo publicado y que las páginas seleccionadas son adecuadas para la extracción.")}</span></label><div className={s.actions}><button type="button" className={s.primary} disabled={preview || !articleConfirmed || objective.trim().length < 5} onClick={() => void extractWithAI()}>{t("Propor resultados com IA", "Proponer resultados con IA")}</button><button type="button" className={s.secondary} disabled={objective.trim().length < 5} onClick={newResult}>{t("Registrar resultado manualmente", "Registrar resultado manualmente")}</button></div><p className={s.small}>{preview ? t("Para usar IA, abra Extração de resultados dentro do seu projeto.", "Para usar IA, abre Extracción de resultados dentro de tu proyecto.") : t("A proposta com IA usa a franquia e os limites atuais da conta. Os campos ficam pendentes de conferência.", "La propuesta con IA usa la cuota y los límites actuales de la cuenta. Los campos quedan pendientes de verificación.")}</p></>}
      </section>}
    </fieldset>}

    {stage === "review" && <>
      {!evidence.results.length ? <div className={s.empty}><h2>{t("Comece pela fonte", "Empieza por la fuente")}</h2><p>{t("Carregue um artigo e informe o desfecho para propor ou registrar resultados.", "Carga un artículo e indica el desenlace para proponer o registrar resultados.")}</p><button type="button" className={s.primary} onClick={() => setStage("sources")}>{t("Escolher fonte", "Elegir fuente")}</button></div> : <>
        <label>{t("Resultado para conferir", "Resultado para verificar")}<select aria-label={t("Resultado para conferir", "Resultado para verificar")} value={resultId} disabled={disabled} onChange={event => pickResult(evidence.results.find(row => row.id === event.target.value)!)}><option value="">{t("Selecione um resultado", "Selecciona un resultado")}</option>{evidence.results.map((row, index) => { const origin = evidence.sources.find(item => item.id === row.sourceId)!; return <option key={row.id} value={row.id}>{index + 1} · {origin.title.slice(0, 70)} · {resultReadiness(row, origin).confirmed ? t("Conferido", "Verificado") : row.review.status === "rejected" ? t("Rejeitado", "Rechazado") : t("Pendente", "Pendiente")}</option>; })}</select></label>
        {result && resultSource && <div className={s.compare}>
          <section className={s.sourcePanel}><p className={s.eyebrow}>{resultSource.kind === "abstract" ? t("Resumo fornecido", "Resumen recibido") : t("Texto do PDF recebido", "Texto del PDF recibido")}</p><h2>{resultSource.title}</h2><label>{t("Página para leitura", "Página para lectura")}<select value={page?.page ?? ""} onChange={event => { setPageNumber(Number(event.target.value)); setSelectedQuote(""); }}>{resultSource.pages.map(item => <option value={item.page} key={item.page}>{resultSource.kind === "abstract" ? t("Resumo · sem página de PDF", "Resumen · sin página de PDF") : `${t("Página", "Página")} ${item.page}`}</option>)}</select></label>
            <p ref={sourceText} className={s.sourceText} onMouseUp={() => { const selection = window.getSelection(); if (selection && sourceText.current?.contains(selection.anchorNode) && sourceText.current?.contains(selection.focusNode)) setSelectedQuote(selection.toString().trim().slice(0, 700)); }}>{page?.text}</p>
            {!!originals.current.get(resultSource.id) && <a target="_blank" rel="noreferrer" href={`${originals.current.get(resultSource.id)}#page=${page?.page || 1}`} className={s.textButton}>{t("Abrir PDF original nesta página", "Abrir PDF original en esta página")}</a>}
            <p className={s.small}>{t("A localização verifica trechos no texto recebido. Relações de linha, coluna e cabeçalho de tabelas ainda precisam de conferência visual no original.", "La ubicación verifica fragmentos en el texto recibido. Las relaciones de fila, columna y cabecera de tablas aún necesitan verificación visual en el original.")}</p>
            {resultSource.pages.some(item => item.text.includes("\uFFFD")) && <p className={s.warning}>{t("Há caracteres ilegíveis no texto recebido. Confira no PDF original os sinais, desigualdades e rótulos afetados.", "Hay caracteres ilegibles en el texto recibido. Revisa en el PDF original los signos, desigualdades y etiquetas afectados.")}</p>}
          </section>
          <fieldset disabled={disabled} className={s.panel}>
            {!!result.extractionWarnings?.length && <aside className={s.notice} aria-label={t("Alertas da extração", "Avisos de la extracción")}><strong>{t("Pontos para conferência", "Puntos para verificar")}</strong><ul>{result.extractionWarnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></aside>}
            <label>{t("Identificador do estudo", "Identificador del estudio")}<input maxLength={100} value={result.studyId} onChange={event => updateResult({ studyId: event.target.value })}/></label><p className={s.small}>{t("Use o mesmo identificador para publicações do mesmo estudo.", "Usa el mismo identificador para publicaciones del mismo estudio.")}</p>
            <label>{t("Pergunta deste resultado", "Pregunta de este resultado")}<textarea rows={2} maxLength={1200} value={result.objective} onChange={event => updateResult({ objective: event.target.value })}/></label><label>{t("Tipo de medida", "Tipo de medida")}<select value={result.measure} onChange={event => updateResult({ measure: event.target.value as PublishedResult["measure"] })}>{evidenceMeasures.map(item => <option key={item} value={item}>{measureLabel(item)}</option>)}</select></label>
            <div className={s.fieldTabs} aria-label={t("Campos da extração", "Campos de la extracción")}>{evidenceFields.map(key => <button type="button" key={key} aria-pressed={field === key} onClick={() => { setField(key); setPageNumber(result.fields[key].page ?? resultSource.pages[0].page); setSelectedQuote(""); }}>{labels[key]} <span>{locateField(resultSource, result.fields[key], key).state === "located" ? "✓" : "·"}</span></button>)}</div>
            <label>{labels[field]}<input aria-label={labels[field]} maxLength={300} value={result.fields[field].raw ?? ""} onChange={event => updateResult({ fields: { ...result.fields, [field]: { ...result.fields[field], raw: event.target.value.trim() ? event.target.value : null } } })}/></label>
            <label>{t("Trecho literal que sustenta este campo", "Fragmento literal que respalda este campo")}<textarea rows={4} maxLength={700} value={result.fields[field].quote ?? ""} onChange={event => updateResult({ fields: { ...result.fields, [field]: { ...result.fields[field], quote: event.target.value || null, page: page?.page ?? null } } })}/></label>
            <button type="button" className={s.textButton} disabled={!selectedQuote} onClick={() => updateResult({ fields: { ...result.fields, [field]: { ...result.fields[field], quote: selectedQuote, page: page?.page ?? null } } })}>{t("Usar trecho selecionado na fonte", "Usar fragmento seleccionado en la fuente")}</button>
            <p className={s.coverage} aria-live="polite">{locateField(resultSource, result.fields[field], field).state === "located" ? t("Trecho literal localizado na página indicada.", "Fragmento literal localizado en la página indicada.") : locateField(resultSource, result.fields[field], field).state === "missing" ? t("Campo não extraído. Procure na frase, no cabeçalho ou em outra página antes de confirmar a ausência.", "Campo no extraído. Busca en la frase, la cabecera u otra página antes de confirmar la ausencia.") : t("Trecho ou valor não localizado. Confira a página e a transcrição.", "Fragmento o valor no localizado. Revisa la página y la transcripción.")}</p>
            <dl className={s.resultSummary}>{evidenceFields.map(key => <div key={key}><dt>{labels[key]}</dt><dd>{result.fields[key].raw ?? t("Não informado", "No informado")}</dd></div>)}</dl>
            {!!state?.unverified.length && <p className={s.warning}>{t("Campos sem suporte literal", "Campos sin respaldo literal")}: {state.unverified.map(key => labels[key]).join(", ")}</p>}
            {!!state?.missing.length && <p className={s.small}>{t("Campos não extraídos não comprovam ausência no artigo. Confira especialmente momento, grupo e n na frase e nos cabeçalhos; em uma leitura parcial, o dado pode estar em outra página.", "Los campos no extraídos no prueban ausencia en el artículo. Revisa especialmente momento, grupo y n en la frase y las cabeceras; en una lectura parcial, el dato puede estar en otra página.")}</p>}
            <label className={s.check}><input type="checkbox" checked={contextConfirmed} onChange={event => setContextConfirmed(event.target.checked)}/><span>{t("Conferi no artigo as relações entre os campos informados: valor, grupo, desfecho, momento, unidade e n.", "Verifiqué en el artículo las relaciones entre los campos informados: valor, grupo, desenlace, momento, unidad y n.")}</span></label>
            {!!state?.missing.length && <label className={s.check}><input type="checkbox" checked={missingConfirmed} onChange={event => setMissingConfirmed(event.target.checked)}/><span>{t("Conferi as ausências e aceito mantê-las explícitas", "Verifiqué las ausencias y acepto conservarlas explícitas")}: {state.missing.map(key => labels[key]).join(", ")}</span></label>}
            <div className={s.actions}><button type="button" className={s.primary} disabled={!contextConfirmed || !!state?.unverified.length || !!state?.missing.length && !missingConfirmed || !result.fields.value.raw || !!state?.confirmed} onClick={() => { try { const next = confirmPublishedResult(result, resultSource, contextConfirmed, missingConfirmed); change({ ...evidence, results: evidence.results.map(row => row.id === next.id ? next : row) }); setMessage(t("Resultado conferido. Ele já aparece na tabela.", "Resultado verificado. Ya aparece en la tabla.")); } catch (error) { setMessage(errorText(error)); } }}>{state?.confirmed ? t("Resultado conferido", "Resultado verificado") : t("Confirmar resultado", "Confirmar resultado")}</button><button type="button" className={s.textButton} onClick={() => { change({ ...evidence, results: evidence.results.map(row => row.id === result.id ? { ...row, review: { status: "rejected", contextConfirmed: false, missingConfirmed: false, stamp: "", reason: t("Rejeitado pelo pesquisador", "Rechazado por el investigador") } } : row) }); }}>{t("Rejeitar", "Rechazar")}</button></div>
          </fieldset>
        </div>}
      </>}
    </>}

    {stage === "results" && <>
      <p className={s.muted}>{t("Somente extrações conferidas aparecem na tabela. Informações ausentes continuam explícitas; não há combinação estatística automática.", "Solo las extracciones verificadas aparecen en la tabla. La información ausente sigue explícita; no hay combinación estadística automática.")}</p>
      {!approved.length ? <div className={s.empty}><p>{t("Ainda não há resultados conferidos.", "Aún no hay resultados verificados.")}</p><button type="button" className={s.secondary} onClick={() => setStage("review")}>{t("Abrir conferência", "Abrir verificación")}</button></div> : <div className={s.tableScroll}><table><caption>{t("Resultados publicados por estudo e desfecho", "Resultados publicados por estudio y desenlace")}</caption><thead><tr><th>{t("Estudo", "Estudio")}</th>{evidenceFields.map(key => <th key={key}>{labels[key]}</th>)}<th>{t("Origem", "Origen")}</th></tr></thead><tbody>{approved.map(row => <tr key={row.id}><td>{row.studyId}</td>{evidenceFields.map(key => <td key={key}>{row.fields[key].raw ?? t("Não informado", "No informado")}</td>)}<td><button type="button" className={s.textButton} onClick={() => { pickResult(row); setStage("review"); }}>{t("Ver fonte", "Ver fuente")}</button></td></tr>)}</tbody></table></div>}
      <div className={s.actions}><button type="button" className={s.primary} disabled={!approved.length || disabled} onClick={() => exportTable("word")}>{t("Baixar Word", "Descargar Word")}</button><button type="button" className={s.secondary} disabled={!approved.length || disabled} onClick={() => exportTable("excel")}>{t("Baixar Excel", "Descargar Excel")}</button></div>
    </>}
    <footer className={s.backup}><div><strong>{t("Preserve uma cópia do trabalho", "Conserva una copia del trabajo")}</strong><p>{t("A cópia JSON inclui fontes, campos e decisões. Ao abrir uma cópia, os resultados voltam para conferência.", "La copia JSON incluye fuentes, campos y decisiones. Al abrir una copia, los resultados vuelven a verificación.")}</p></div><button type="button" disabled={!ready || !evidence.sources.length || busy} className={s.secondary} onClick={() => downloadBinary(new TextEncoder().encode(evidenceBackup(evidence)), "researchhub-evidencias.json", "application/json")}>{t("Baixar cópia JSON", "Descargar copia JSON")}</button><label>{t("Abrir cópia JSON · substitui o rascunho", "Abrir copia JSON · sustituye el borrador")}<input type="file" accept=".json,application/json" disabled={disabled} onChange={event => { const incoming = event.target.files?.[0]; event.target.value = ""; if (incoming) void run(async token => { if (incoming.size > evidenceBackupLimit) throw Error("evidence_limit"); const loaded = readEvidenceBackup(await incoming.text()); if (token !== epoch.current) return; change(loaded); setSourceId(loaded.sources[0]?.id || ""); setResultId(""); setStage("sources"); }); }}/></label></footer>
    {!!activeSource && <p className={s.small}>{t("Fonte atual", "Fuente actual")}: {activeSource.title} · SHA-256 {activeSource.fileHash.slice(0, 16)}…</p>}
  </article>;
}
