"use client";
import { isAdvanced } from "@/lib/literature/query-strategy";
import ProjectLiteraturePath from "@/components/projects/project-literature-path";
import { intlLocale } from "@/lib/i18n/format";

import AuthoredText from "@/components/i18n/authored-text";

import { useLanguage } from "@/components/i18n/language-provider";

import InterfaceText from "@/components/i18n/interface-text";


import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { appliedPubmedStrategy, searchLimits } from "@/lib/literature/search-limits";
import { postAI } from "@/lib/ai/client-request";
import { normalizeSuggestionQuery } from "@/lib/literature/suggestion-query";
import { trackRadarAttempt } from "@/lib/telemetry/journey";
import LoadingDialog from "@/components/ai/loading-dialog";
import AssistantPanel from "@/components/ai/assistant-panel";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { Article, articleKey, sameArticle } from "@/lib/literature/types";
import { useLibrary } from "@/lib/literature/use-library";
import SavedSearches, { SearchStrategy } from "@/components/radar/saved-searches";
import { ArticleSearchReason, SearchDeepening, PublicationTimeline, useSearchTerms } from "@/components/radar/search-insights";
import SearchHistory from "@/components/radar/search-history";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { downloadResult, resultBibtex, resultCsv, resultRis } from "@/lib/literature/result-export";
import { useOpenAccess } from "@/lib/literature/use-open-access";
import { OpenAccessStatus } from "@/components/library/open-access-status";

type Result = {
  ideaContext?: { topic: string; scope?: string | null };
  aiInterpretation?: { summary: string };
  topic: string;
  filters: { period: string; studyType: string; searchTerm: string; crossrefQuery: string; endDate: string; mesh: string; population: string; outcome: string; operator: string; language: string };
  strategy: {
    interpreted: string;
    concepts: string[];
    mode: "interpreted" | "advanced";
    language: "pt" | "en" | "advanced";
    warnings: string[];
    pubmedQuery: string;
    unresolvedTerms: string[];
    suggestions?: Record<string, string[]>;
    manualTranslations: Array<{ source: string; target: string }>;
    requiresReview: boolean;
  };
  sources: {
    pubmed: { total: number; recent: number; systematicReviews: number; clinicalTrials: number };
    crossref: { total: number | null };
  };
  articles: Article[];
  timeline: { year: number; count: number }[];
  signals: {
    breadth: "very_broad" | "broad" | "balanced" | "niche" | "scarce";
    trend: "growing" | "stable" | "declining" | "insufficient";
    recentRatio: number;
  };
  methodology: string;
};
type TermReview = {
  strategy: Result["strategy"];
  translations: Record<string, string>;
};

const breadthLabels = {
  very_broad: "Muito amplo",
  broad: "Amplo",
  balanced: "Bom ponto de partida",
  niche: "Nicho específico",
  scarce: "Literatura escassa",
};



export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <p className="p-6 text-sm text-ink-soft" role="status">
          <InterfaceText message="screen.ea07493de63e" />
        </p>
      }
    >
      <DiscoverContent />
    </Suspense>
  );
}

function DiscoverContent() {
 const {locale:formatLocale}=useLanguage();

  const { t: uiText } = useLanguage();
  const params = useSearchParams();
  const [topic, setTopic] = useState(params.get("tema") || (params.has("busca") ? "" : "semaglutide depression"));
  const [period, setPeriod] = useState(params.get("origem")==="assistente"?"all":"5");
  const incomingStudy = params.get("desenho") || "";
  const [studyType, setStudyType] = useState(incomingStudy.toLowerCase().includes("revisão sistemática") ? "systematic" : incomingStudy.toLowerCase().includes("revisão") ? "review" : incomingStudy.toLowerCase().includes("ensaio") ? "trial" : incomingStudy.toLowerCase().includes("observacional") || incomingStudy.toLowerCase().includes("coorte") || incomingStudy.toLowerCase().includes("caso-controle") || incomingStudy.toLowerCase().includes("transversal") ? "observational" : incomingStudy.toLowerCase().includes("relato") ? "case" : "all");
  const [language, setLanguage] = useState(params.get("origem")==="assistente"?"en":"auto");
  const incomingIdeaTopic = params.get("origem") === "ideias" ? params.get("temaIdeia")?.slice(0, 1000) : undefined;
  const incomingIdeaScope = incomingIdeaTopic ? params.get("recorteIdeia")?.slice(0, 500) : undefined;
  const ideaQuery = useRef(params.get("tema") || "");
  const [result, setResult] = useState<Result | null>(null);
  const [interpreting, setInterpreting] = useState(false);
  const [interpretationNotice, setInterpretationNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const searchLock = useRef(false);
  const resultsOverview = useRef<HTMLElement>(null);
  const scrollToResults = useRef(false);
  const queryInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [termReview, setTermReview] = useState<TermReview | null>(null);
  const library = useLibrary();
  const savedArticles = library.articles;
  const [projectId, setProjectId] = useState(params.get("projeto") || "");
  const linkedProject = library.projects.find(project => project.id === projectId);
  const [articles, setArticles] = useState<Article[]>([]);
  const [source, setSource] = useState("pubmed");
  const [sort, setSort] = useState("recent");
  const [browsing, setBrowsing] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [mesh, setMesh] = useState("");
  const [populationTerm, setPopulationTerm] = useState(params.get("populacao") || "");
  const [outcomeTerm, setOutcomeTerm] = useState(params.get("desfecho") || "");
  const [operator, setOperator] = useState("AND");
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [sourceWarning, setSourceWarning] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupArticle, setLookupArticle] = useState<Article | null>(null);
  const accessArticles = useMemo(() => lookupArticle ? [...articles, lookupArticle] : articles, [articles, lookupArticle]);
  const openAccess = useOpenAccess(accessArticles);
  const effectiveQuery = useMemo(() => result?.strategy.pubmedQuery || [topic.trim(), mesh.trim() && `\"${mesh.trim()}\"[MeSH Terms]`, populationTerm.trim(), outcomeTerm.trim()].filter(Boolean).join(` ${operator} `), [result, topic, mesh, populationTerm, outcomeTerm, operator]);
  const searchTerms = useSearchTerms(result?.strategy.pubmedQuery ?? "");
  const [activeNarrowing, setActiveNarrowing] = useState<string>();
  const [originalSearch, setOriginalSearch] = useState<{ result: Result; articles: Article[]; source: string; sort: string; duplicateCount: number; sourceWarning: string | null } | null>(null);

  useEffect(() => {
    if (loading || !scrollToResults.current) return;
    scrollToResults.current = false;
    resultsOverview.current?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }, [loading]);

  async function recordSearch(data: Result) {
    try {
      const db = supabaseBrowser(); const { data: auth } = await db.auth.getUser();
      if (!auth.user) return;
      await db.from("search_history").insert({ owner_id: auth.user.id, query: data.topic, pubmed_total: data.sources.pubmed.total, recent_total: data.sources.pubmed.recent, systematic_reviews: data.sources.pubmed.systematicReviews, clinical_trials: data.sources.pubmed.clinicalTrials, trend: data.signals.trend, breadth: data.signals.breadth });
    } catch { /* O histórico nunca deve interromper uma busca válida. */ }
  }

  const canRefine = !isAdvanced(topic.trim()) && ![mesh, populationTerm, outcomeTerm].some(field => field.trim());

  async function runAnalysis(translations: Record<string, string> = {}, searchPeriod = period, prepared?: ReturnType<typeof appliedPubmedStrategy>, narrowing?: Result["filters"], narrowingLabel?: string, useAI = false) {
    if (searchLock.current || loading || browsing) return;
    searchLock.current = true;
    const finishAttempt = trackRadarAttempt();
    setLoading(true);
    setError(null);
    if (!narrowing) { setResult(null); setOriginalSearch(null); setActiveNarrowing(undefined); }
    setInterpretationNotice("");
    setTermReview(null);
    const requestSearch = async (parameters: Record<string, unknown>) => {
      const response = await fetch("/api/literature/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parameters),
        signal: AbortSignal.timeout(180000),
      });
      return { response, data: await response.json() };
    };
    const original = { topic, mesh, populationTerm, outcomeTerm, operator, language, period: searchPeriod, studyType: narrowing?.studyType ?? studyType, translations, ...prepared };
    try {
      let interpreted: { query: string; summary: string } | undefined;
      if (useAI && canRefine) {
        setInterpreting(true);
        try {
          const { data: refinement } = await postAI<{ mode?: string; output?: { summary?: string; recommendations?: Array<{ targetField: string; confidence: string; content: string; rationale?: string }> } }>("/api/ai/assist", {
            feature: "radar", projectId: projectId || null,
            context: { searchGoal: "exploratory_broad", topic, mesh, population: populationTerm, outcome: outcomeTerm, operator, language, period: searchPeriod, studyType },
          });
          const item = refinement.output?.recommendations?.find(candidate =>
            candidate.targetField === "pubmedQuery" && (candidate.confidence === "alta" || candidate.confidence === "media"));
          if (refinement.mode === "simulation" || !item) {
            throw new Error(formatLocale === "es" ? "La IA no devolvió una estrategia de búsqueda utilizable." : "A IA não retornou uma estratégia de busca utilizável.");
          }
          const query = normalizeSuggestionQuery(item.content);
          interpreted = { query, summary: item.rationale || refinement.output?.summary || "" };
        } catch (reason) {
          const detail = reason instanceof Error ? reason.message : "";
          setInterpretationNotice(formatLocale === "es"
            ? `No se pudo refinar la búsqueda con IA. ${detail}`
            : `Não foi possível refinar a busca com IA. ${detail}`);
          finishAttempt("failed");
          return;
        } finally {
          setInterpreting(false);
        }
      }
      const { response, data } = await requestSearch(interpreted ? {
        ...appliedPubmedStrategy(interpreted.query), period: searchPeriod, studyType,
      } : original);
      if (response.status === 422 && data?.code === "TERMINOLOGY_REVIEW_REQUIRED") {
        finishAttempt("review");
        setTermReview({ strategy: data.strategy, translations: Object.fromEntries(data.strategy.unresolvedTerms.map((term: string) => [term, translations[term] ?? ""])) });
        return;
      }
      const nextResult: Result = narrowing && result ? {
        ...data, topic: result.topic,
        filters: { ...narrowing, searchTerm: data.filters.searchTerm, crossrefQuery: data.filters.crossrefQuery, endDate: data.filters.endDate },
      } : interpreted ? { ...data, topic: topic.trim(), filters: { ...data.filters, operator, language },
        aiInterpretation: { summary: interpreted.summary } } : data;
      if (!response.ok) throw new Error(data?.error || "Erro na busca");
      finishAttempt("completed");
      setTermReview(null);
      if (narrowing && result) {
        setActiveNarrowing(previous => [previous, narrowingLabel].filter(Boolean).join(" · "));
        setOriginalSearch(previous => previous ?? { result, articles, source, sort, duplicateCount, sourceWarning });
      }
      const carriesIdea = incomingIdeaTopic && (prepared?.topic || topic.trim()) === ideaQuery.current;
      const ideaContext = narrowing ? result?.ideaContext : carriesIdea ? { topic: incomingIdeaTopic, scope: incomingIdeaScope } : undefined;
      setResult({ ...nextResult, ideaContext });
      scrollToResults.current = !narrowing;
      setArticles(nextResult.articles); setSource("pubmed"); setSort("relevance"); setDuplicateCount(0); setSourceWarning(null);
      setBrowseError(null);
      void recordSearch(nextResult);
    } catch (err) {
      finishAttempt("failed");
      setError(err instanceof Error ? err.message : "Não foi possível analisar o tema.");
    } finally {
      searchLock.current = false;
      setLoading(false);
    }
  }
  async function analyze(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    await runAnalysis({}, period, undefined, undefined, undefined, submitter?.getAttribute("value") !== "manual");
  }
  async function confirmTerms(e: React.FormEvent) { e.preventDefault(); if (termReview) await runAnalysis(termReview.translations); }
  const handoff = params.get("origem") === "ideias" ? params.get("busca") : null;
  const usedHandoff = useRef<string | null>(null);
  useEffect(() => {
    if (!handoff || usedHandoff.current === handoff) return;
    usedHandoff.current = handoff;
    try {
      const key = `scholar-radar-refinement:${handoff}`;
      const prepared = appliedPubmedStrategy(sessionStorage.getItem(key) || "");
      sessionStorage.removeItem(key);
      ideaQuery.current = prepared.topic;
      setTopic(prepared.topic); setMesh(""); setPopulationTerm(""); setOutcomeTerm("");
      setOperator(prepared.operator); setLanguage(prepared.language);
      void runAnalysis({}, period, prepared);
    } catch {
      setError(formatLocale === "es" ? "No se pudo recuperar la búsqueda. Vuelve a Ideas o escribe una consulta." : "Não foi possível recuperar a busca. Volte a Ideias ou escreva uma consulta.");
    }
    // Consume each handoff once, using the strategy passed explicitly to the search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handoff]);

  function applyStrategy(item: SearchStrategy) { setTopic(item.query); setMesh(""); setPopulationTerm(""); setOutcomeTerm(""); setOperator("AND"); setLanguage("auto"); setPeriod(item.period); setStudyType(item.study_type); setSource(item.source); setSort(item.sort); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function applyHistory(query: string) { setTopic(query); setMesh(""); setPopulationTerm(""); setOutcomeTerm(""); setOperator("AND"); setLanguage("auto"); window.scrollTo({ top: 0, behavior: "smooth" }); }

  const [savingArticleKey, setSavingArticleKey] = useState<string | null>(null);
  const articleSaveLock = useRef(false);
  const savingLabel = formatLocale === "es" ? "Guardando…" : "Salvando…";
  async function saveArticle(article: Article) {
    if (articleSaveLock.current || library.working) return;
    const key = articleKey(article);
    articleSaveLock.current = true;
    setSavingArticleKey(key);
    try {
      const access = openAccess.results[key];
      await library.saveArticle({ ...article, fullTextUrl: access?.status === "open" ? access.url : article.fullTextUrl }, projectId || null);
    } finally {
      articleSaveLock.current = false;
      setSavingArticleKey(null);
    }
  }

  async function browse(nextSource: string, nextSort: string) {
    if (!result || browsing || loading) return;
    setBrowsing(true); setBrowseError(null);
    try {
      const response = await fetch("/api/literature/articles", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: nextSource, sort: nextSort, topic: result.topic, period: result.filters.period, searchTerm: result.filters.searchTerm, crossrefQuery: result.filters.crossrefQuery }), signal: AbortSignal.timeout(180000) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao recuperar artigos.");
      setArticles(data.articles);
      setSource(nextSource); setSort(nextSort);
      setDuplicateCount(Number(data.duplicateCount || 0));
      setSourceWarning(data.warning || null);
    } catch (error) { setBrowseError(error instanceof Error ? error.message : "Falha na busca."); }
    finally { setBrowsing(false); }
  }
  async function lookup(e: React.FormEvent) {
    e.preventDefault(); if (lookupLoading) return;
    setLookupLoading(true); setLookupError(null); setLookupArticle(null);
    try {
      const response = await fetch("/api/literature/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier }), signal: AbortSignal.timeout(180000) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Artigo não encontrado.");
      setLookupArticle(data.article);
    } catch (error) { setLookupError(error instanceof Error ? error.message : "Falha na busca."); }
    finally { setLookupLoading(false); }
  }


  return (
    <div className="scholar-workspace radar-page max-w-5xl mx-auto">
      <LoadingDialog open={loading || browsing || lookupLoading} title={interpreting ? (formatLocale==="es"?"Interpretando tu pregunta…":"Interpretando sua pergunta…") : lookupLoading ? uiText("screen.d24b34adf103") : browsing ? uiText("screen.c231b9899ee8") : uiText("screen.aa188adca06b")} description={interpreting ? (formatLocale==="es"?"La IA está preparando una estrategia de búsqueda.":"A IA está preparando uma estratégia de busca.") : lookupLoading ? uiText("screen.dc05f1e50df1") : browsing ? uiText("screen.d33b70e4f5a7") : uiText("screen.b5e46b1f7ce3")} statusText="Aguardando a resposta das fontes científicas." />
      <div className="module-intro radar-intro">
        <p className="text-xs uppercase tracking-widest text-teal font-semibold">Radar científico</p>
        <h1 className="font-display text-4xl md:text-5xl mt-3">{formatLocale==="es"?"Encuentra la literatura sobre tu tema":"Encontre a literatura do seu tema"}</h1>
        <p className="text-ink-soft mt-4 leading-relaxed">
          {formatLocale==="es"?"Busca en PubMed y Crossref con tus propias palabras.":"Pesquise no PubMed e no Crossref com suas próprias palavras."}
        </p>

      </div>

      {params.get("origem")==="assistente"&&<p role="status" className="mt-6 rounded-card bg-teal-soft p-4 text-sm text-teal"><InterfaceText message="screen.41f2f15677f8" /></p>}
      {params.get("origem") === "ideias" && <p role="status" className="mt-6 rounded-card bg-teal-soft p-4 text-sm text-teal"><InterfaceText message="screen.063ed0cd5381" /> <Link href="/ideias" className="underline"><InterfaceText message="screen.d08eb8b43f90" /></Link></p>}

      {params.get("origem") === "projeto" && !linkedProject && <section className="mt-6 bg-teal-soft border border-teal/20 rounded-2xl p-5 flex flex-wrap justify-between gap-4 items-center"><div><p className="text-xs uppercase tracking-widest text-teal"><InterfaceText message="screen.c5971fc6df9e" /></p><h2 className="font-display text-xl mt-2"><InterfaceText message="screen.4504ece4c91e" /></h2><p className="text-sm text-ink-soft mt-2"><InterfaceText message="screen.f7b37c70f8eb" /></p></div>{projectId && <Link href={`/meu-trabalho?id=${projectId}`} className="text-sm text-teal"><InterfaceText message="screen.324fd80fa0d9" /></Link>}</section>}

      {linkedProject && <ProjectLiteraturePath project={linkedProject} count={library.articles.filter(article => article.projectIds.includes(linkedProject.id)).length} locale={formatLocale} />}

      <form id="preparar-busca-ia" onSubmit={analyze} className="scroll-mt-24 module-commandbar radar-search-panel mt-8 bg-white border border-line rounded-2xl p-4 md:p-5 flex flex-wrap gap-3 shadow-sm">
        <div className="radar-query-row"><div className="radar-query-field"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input ref={queryInput} disabled={loading || browsing} aria-label={uiText("screen.a10fc0e515dd")} required minLength={3} maxLength={searchLimits.query} value={topic} onChange={(e) => { setTopic(e.target.value); setTermReview(null); setInterpretationNotice(""); }} className="flex-1 border border-line rounded-card px-4 py-3 outline-none focus:border-teal" placeholder={uiText("screen.6e0d55e597f7")} />
</div>
        <button disabled={loading || browsing} className="bg-teal text-white px-6 py-3 rounded-card font-medium disabled:opacity-50">
          {interpreting ? (formatLocale === "es" ? "Preparando la búsqueda…" : "Preparando a busca…") : loading ? uiText("screen.c98dca97594e") : canRefine ? (formatLocale === "es" ? "Refinar y buscar artículos" : "Refinar e buscar artigos") : uiText("screen.96767be14e59")}
        </button>
        <p className="radar-query-hint text-sm text-ink-soft">{formatLocale==="es"?"Para temas y preguntas, el Radar usa IA para preparar la búsqueda y consultar PubMed en un solo paso.":"Para temas e perguntas, o Radar usa IA para refinar a consulta e buscar no PubMed em um só passo."}</p>
</div>
        <div className="radar-query-filters">
        <label className="text-xs text-ink-soft">Idioma<select aria-label={uiText("screen.3d5012173e48")} disabled={loading || browsing} value={language} onChange={e => { setLanguage(e.target.value); setTermReview(null); }} className="block border border-line rounded-card px-3 py-2 bg-paper mt-1"><option value="auto">Automático</option><option value="pt"><InterfaceText message="screen.d4ada8ec2764" /></option><option value="en"><InterfaceText message="screen.85a560bc1af9" /></option></select></label>
        <label className="text-xs text-ink-soft">Período<select disabled={loading || browsing} value={period} onChange={e => setPeriod(e.target.value)} className="block border border-line rounded-card px-3 py-2 bg-paper mt-1"><option value="all"><InterfaceText message="screen.f70ad056ef46" /></option><option value="3"><InterfaceText message="screen.1028df7262f9" /></option><option value="5"><InterfaceText message="screen.ce0063e9851d" /></option><option value="10"><InterfaceText message="screen.275ab5f8225a" /></option></select></label>
        <label className="text-xs text-ink-soft"><InterfaceText message="screen.d1703a5a5185" /><select disabled={loading || browsing} value={studyType} onChange={e => setStudyType(e.target.value)} className="block border border-line rounded-card px-3 py-2 bg-paper mt-1"><option value="all"><InterfaceText message="screen.88bfb93eb03e" /></option><option value="systematic"><InterfaceText message="screen.6e3232cec67c" /></option><option value="trial"><InterfaceText message="screen.774dd62a21e8" /></option><option value="observational"><InterfaceText message="screen.6529a74e7fb0" /></option><option value="review"><InterfaceText message="screen.f2e7f5487180" /></option><option value="case"><InterfaceText message="screen.60a84ae8356a" /></option></select></label>
</div>
        <div className="radar-search-options">
        <details><summary className="text-sm text-teal cursor-pointer">{formatLocale==="es"?"Búsqueda avanzada":"Busca avançada"}</summary><div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3 mt-4"><label className="text-xs text-ink-soft"><InterfaceText message="screen.a67ea4995792" /><input value={mesh} maxLength={searchLimits.field} onChange={e=>setMesh(e.target.value)} placeholder={uiText("screen.94f1f4e1eb9a")} className="block w-full border rounded-card px-3 py-2 mt-1"/></label><label className="text-xs text-ink-soft"><InterfaceText message="screen.22b2ba5d4d18" /><input value={populationTerm} maxLength={searchLimits.field} onChange={e=>setPopulationTerm(e.target.value)} placeholder={uiText("screen.b91a4112cff5")} className="block w-full border rounded-card px-3 py-2 mt-1"/></label><label className="text-xs text-ink-soft"><InterfaceText message="screen.3e31015169f5" /><input value={outcomeTerm} maxLength={searchLimits.field} onChange={e=>setOutcomeTerm(e.target.value)} placeholder={uiText("screen.c2af7282316e")} className="block w-full border rounded-card px-3 py-2 mt-1"/></label><label className="text-xs text-ink-soft"><InterfaceText message="screen.4ccc9e28b467" /><select value={operator} onChange={e=>setOperator(e.target.value)} className="block w-full border rounded-card px-3 py-2 mt-1 bg-white"><option value="AND">AND · todos</option><option value="OR"><InterfaceText message="screen.0969997e4309" /></option></select></label></div><p className="text-xs text-ink-soft mt-3"><InterfaceText message="screen.9b189eb267d7" /></p><button type="submit" value="manual" disabled={loading || browsing} className="mt-3 text-sm text-teal underline disabled:opacity-50">{formatLocale === "es" ? "Buscar sin IA" : "Pesquisar sem IA"}</button></details>
        <details className="radar-search-help text-sm"><summary className="text-teal font-medium cursor-pointer">{formatLocale==="es"?"ⓘ Cómo funciona la búsqueda":"ⓘ Como a busca funciona"}</summary><ol className="mt-3 grid md:grid-cols-2 gap-2 text-xs text-ink-soft list-decimal pl-5"><li><InterfaceText message="screen.445351b59ad4" /></li><li><InterfaceText message="screen.847f1babeb29" /></li><li><InterfaceText message="screen.596a7d5cc5eb" /></li><li><InterfaceText message="screen.311ebca8bb47" /></li><li><InterfaceText message="screen.b29c68d5ecdf" /></li><li><InterfaceText message="screen.6f1c33e52dce" /></li></ol><p className="text-xs text-ink-soft mt-3"><InterfaceText message="screen.825d3ed8f5c0" /></p></details>
        </div>
        {result && <details className="text-sm text-teal" aria-label={formatLocale === "es" ? "Consulta utilizada en PubMed" : "Consulta usada no PubMed"}>
          <summary className="cursor-pointer font-medium">{formatLocale === "es" ? "Consulta utilizada en PubMed" : "Consulta usada no PubMed"}</summary>
          <div className="mt-2 rounded-card border border-line bg-paper p-3">
          <code className="mt-2 block whitespace-pre-wrap break-words text-xs text-ink-soft">{result.filters.searchTerm}</code>
          <button type="button" className="mt-3 text-teal underline" onClick={() => {
            const next = appliedPubmedStrategy(result.strategy.pubmedQuery);
            setTopic(next.topic); setMesh(""); setPopulationTerm(""); setOutcomeTerm(""); setOperator(next.operator); setLanguage(next.language);
            setPeriod(result.filters.period); setStudyType(result.filters.studyType); queryInput.current?.focus();
          }}>{formatLocale === "es" ? "Editar en el formulario" : "Editar no formulário"}</button>
                  </div>
        </details>}
      </form>
      {result && (result.topic !== topic.trim() || result.filters.mesh !== mesh.trim() || result.filters.population !== populationTerm.trim() || result.filters.outcome !== outcomeTerm.trim() || result.filters.operator !== operator || result.filters.language !== language || result.filters.period !== period || result.filters.studyType !== studyType) && <p role="status" className="mt-4 text-sm bg-amber-soft rounded-card p-4"><InterfaceText message="screen.3a3817970c44" /></p>}
      {interpretationNotice && !termReview && <div className="mt-4 rounded-card bg-amber-soft p-4 text-sm">
        <p role="status">{interpretationNotice}</p>
        {!result && !loading && <button type="submit" form="preparar-busca-ia" value="manual" className="mt-2 text-teal underline">{formatLocale === "es" ? "Buscar sin IA" : "Pesquisar sem IA"}</button>}
      </div>}
      {error && <div role="alert" className="mt-5 bg-red-50 border border-red-200 text-red-700 p-4 rounded-card text-sm"><AuthoredText text={error} /></div>}
      {termReview && <form onSubmit={confirmTerms} className="mt-5 bg-amber-soft border border-amber-200 rounded-2xl p-5" aria-label={uiText("screen.10167fd7288d")}>
        <p className="text-xs uppercase tracking-widest text-amber-800 font-semibold"><InterfaceText message="screen.97efbb872032" /></p>
        <h2 className="font-display text-2xl mt-2"><InterfaceText message="screen.a53d1b9ad9f1" /></h2>
        <p className="text-sm text-ink-soft mt-2"><InterfaceText message="screen.34e5df9bc174" /></p>
        {interpretationNotice && <div className="mt-3"><p role="status" className="text-sm font-medium">{interpretationNotice}</p><button type="button" className="mt-2 text-sm text-teal underline" onClick={() => { setTermReview(null); queryInput.current?.focus(); }}>{formatLocale === "es" ? "Editar pregunta" : "Editar pergunta"}</button></div>}
        <details open={!interpretationNotice} className="mt-3">
        <summary className="cursor-pointer text-sm text-teal">{formatLocale === "es" ? "Revisar términos manualmente" : "Revisar termos manualmente"}</summary>
        {!!termReview.strategy.concepts.length && <div className="flex flex-wrap gap-2 mt-4">{termReview.strategy.concepts.map(concept => <span key={concept} className="bg-white text-teal rounded-full px-3 py-1 text-xs">✓ {concept}</span>)}</div>}
        <div className="grid sm:grid-cols-2 gap-3 mt-4">{termReview.strategy.unresolvedTerms.map(term => {
          const choices = termReview.strategy.suggestions?.[term];
          const value = termReview.translations[term] || "";
          const update = (value: string) => setTermReview(previous => previous ? {...previous, translations: {...previous.translations, [term]: value}} : previous);
          return <label key={term} className="text-sm font-medium">{term}{choices?.length ? <select required value={value} onChange={e => update(e.target.value)} className="block w-full border border-amber-300 bg-white rounded-card px-3 py-2 mt-1"><option value="">{formatLocale === "es" ? "¿Qué término quisiste decir?" : "Qual termo você quis dizer?"}</option>{choices.map(choice => <option key={choice} value={choice}>{choice}</option>)}</select> : <input required minLength={2} maxLength={80} lang="en" value={value} onChange={e => update(e.target.value)} placeholder={formatLocale === "es" ? `Equivalente de “${term}” en inglés` : `Equivalente de “${term}” em inglês`} className="block w-full border border-amber-300 bg-white rounded-card px-3 py-2 mt-1" />}</label>;
        })}</div>
        <div className="flex flex-wrap gap-3 mt-4"><button disabled={loading} className="bg-teal text-white px-5 py-3 rounded-card font-medium disabled:opacity-50">{loading ? uiText("screen.c98dca97594e") : uiText("screen.bc5fc9a5ff6e")}</button><button type="button" onClick={() => setTermReview(null)} className="border border-line bg-white px-4 py-3 rounded-card"><InterfaceText message="screen.413bdc3133fb" /></button></div>
        <p className="text-xs text-ink-soft mt-3"><InterfaceText message="screen.576b9df65d53" /></p>
        </details>
      </form>}
      {termReview && <AssistantPanel
        key={JSON.stringify([topic,mesh,populationTerm,outcomeTerm,operator,period,studyType,language,projectId])}
        feature="radar" reviewQuery projectId={projectId || null} disabled={loading || browsing}
        title={formatLocale === "es" ? "Ayuda para interpretar la pregunta" : "Ajuda para interpretar a pergunta"}
        actionLabel={formatLocale === "es" ? "Interpretar esta pregunta con IA" : "Interpretar esta pergunta com IA"}
        description={formatLocale === "es" ? "Revisa una propuesta que conserve los criterios de tu pregunta. Usa tu cuota de IA." : "Revise uma proposta que preserve os recortes da sua pergunta. Usa sua franquia de IA."}
        context={{ searchGoal: "interpret_question", topic, mesh, population: populationTerm, outcome: outcomeTerm, operator, language, period, studyType, confirmedTerms: termReview.translations }}
        onApply={item => {
          if (item.targetField !== "pubmedQuery") return;
          try {
            const next = appliedPubmedStrategy(item.content);
            setTopic(next.topic); setMesh(""); setPopulationTerm(""); setOutcomeTerm("");
            setOperator("AND"); setLanguage(next.language); setTermReview(null); setResult(null); setError(null);
            queryInput.current?.focus();
          } catch (reason) { setError(reason instanceof Error ? reason.message : "Estratégia inválida."); }
        }}
      />}
      <div className="radar-utility-bar">
      <details className="radar-disclosure mt-4 rounded-2xl border border-line bg-white p-5"><summary className="cursor-pointer text-sm font-medium text-teal"><svg className="radar-tool-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>{formatLocale==="es"?"Búsquedas y alertas":"Buscas e alertas"}</summary>
      <SavedSearches query={effectiveQuery} period={period} studyType={studyType} source={source} sort={sort} resultCount={result?.sources.pubmed.total ?? null} onApply={applyStrategy}/>
      <SearchHistory onApply={applyHistory} />
      </details>

      <details className="radar-lookup-card radar-disclosure mt-4 bg-white border border-line rounded-2xl p-5">
        <summary className="cursor-pointer text-sm font-medium text-teal"><svg className="radar-tool-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2"/></svg>{formatLocale==="es"?"Añadir artículo por enlace":"Adicionar artigo por link"}</summary>
        <p className="text-sm text-ink-soft mt-2">{formatLocale==="es"?"Pega el enlace del artículo en PubMed o doi.org. También puedes pegar solo el DOI o el PMID.":"Cole o link do artigo no PubMed ou em doi.org. Você também pode colar só o DOI ou o PMID."}</p>
        <form onSubmit={lookup} className="flex flex-wrap gap-3 mt-4">
          <input aria-label={formatLocale==="es"?"Enlace del artículo, DOI o PMID":"Link do artigo, DOI ou PMID"} required maxLength={500} value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder={formatLocale==="es"?"Pega el enlace del artículo, DOI o PMID":"Cole o link do artigo, DOI ou PMID"} className="flex-1 min-w-0 border border-line rounded-card px-4 py-3" />
          <button disabled={lookupLoading} className="bg-ink text-white px-4 py-3 rounded-card disabled:opacity-50">{lookupLoading ? "Buscando..." : uiText("screen.68cd1ec180da")}</button>
        </form>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-teal">{formatLocale==="es"?"¿Dónde encuentro el enlace, el DOI o el PMID?":"Onde encontro o link, o DOI ou o PMID?"}</summary>
          <dl className="mt-3 grid gap-3 text-ink-soft md:grid-cols-3">
            <div><dt className="font-medium text-teal">{formatLocale==="es"?"Enlace del artículo":"Link do artigo"}</dt><dd className="mt-1">{formatLocale==="es"?"Copia la dirección de la ficha en PubMed o el enlace que empieza con":"Copie o endereço da página do artigo no PubMed ou o link que começa com"} <code>https://doi.org/</code>.</dd></div>
            <div><dt className="font-medium text-teal">DOI</dt><dd className="mt-1">{formatLocale==="es"?"Identificador del artículo. Suele aparecer junto a la cita en la revista o en la primera página del PDF. Empieza con":"Identificador do artigo. Costuma aparecer perto da referência no site da revista ou na primeira página do PDF. Começa com"} <code>10.</code></dd></div>
            <div><dt className="font-medium text-teal">PMID</dt><dd className="mt-1">{formatLocale==="es"?"Número del artículo en PubMed. Aparece en la ficha con la etiqueta «PMID» y al final de su enlace.":"Número do artigo no PubMed. Aparece na página do artigo com o rótulo “PMID” e no fim do link."}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-ink-soft">{formatLocale==="es"?"Si tienes el enlace de la revista, busca el DOI en esa página y pégalo aquí.":"Se você tem o link do site da revista, procure o DOI nessa página e cole aqui."}</p>
        </details>
        {lookupError && <p role="alert" className="text-red-700 text-sm mt-3"><AuthoredText text={lookupError} /></p>}
        {lookupArticle && <div className="mt-4 border-t border-line pt-4">
          <h3 className="font-medium">{lookupArticle.title}</h3>
          <p className="text-xs text-ink-soft mt-2">{lookupArticle.journal} · {lookupArticle.year} · {lookupArticle.pmid ? `PMID ${lookupArticle.pmid}` : `DOI ${lookupArticle.doi}`}</p>
          {lookupArticle.abstract && <details className="mt-3"><summary className="text-teal text-sm cursor-pointer"><InterfaceText message="screen.e0ac436e7868" /></summary><p className="text-sm mt-2">{lookupArticle.abstract}</p></details>}
          <OpenAccessStatus result={openAccess.results[articleKey(lookupArticle)]} loading={openAccess.loading.has(articleKey(lookupArticle))} onCheck={() => void openAccess.retry(lookupArticle)} />
          <button disabled={library.loading || library.working || savingArticleKey !== null || !library.userId || savedArticles.some(a => sameArticle(a, lookupArticle))} onClick={() => saveArticle(lookupArticle)} className="mt-3 text-sm bg-teal text-white px-4 py-2 rounded-card disabled:opacity-50">{savedArticles.some(a => sameArticle(a, lookupArticle)) ? uiText("screen.ca1030e614c1") : savingArticleKey === articleKey(lookupArticle) ? savingLabel : uiText("screen.16caed53e0f7")}</button>
        </div>}
      </details>

      <section className="radar-library-target mt-5 bg-teal-soft border border-teal/20 rounded-card p-4">
        {library.loading ? <p role="status" className="text-sm"><InterfaceText message="screen.1a5c76655092" /></p> : !library.userId ? <p className="text-sm"><InterfaceText message="screen.a0e8789505e2" /> <Link href="/login" className="text-teal underline font-medium"><InterfaceText message="screen.84f05e0da1f9" /></Link> <InterfaceText message="screen.87f1b3b56d85" /></p> : <label className="text-sm font-medium"><span>{formatLocale==="es"?"Guardar en:":"Salvar em:"}</span><select aria-label={uiText("screen.5e2ff90305df")} value={projectId} disabled={library.working} onChange={e => setProjectId(e.target.value)} className="block border border-line rounded-card px-3 py-2 bg-white mt-2 w-full sm:max-w-md"><option value="">{formatLocale==="es"?"Biblioteca general":"Biblioteca geral"}</option>{library.projects.map(project => <option key={project.id} value={project.id}>{project.title || project.theme || uiText("screen.53d02a124b87")}</option>)}</select></label>}
        {library.error && <p role="alert" className="text-sm text-red-700 mt-3"><AuthoredText text={library.error} /></p>}
        {library.message && <p role="status" className="text-sm text-teal mt-3"><AuthoredText text={library.message} /></p>}
      </section>
      </div>

      {!result && !loading && (
        <section className="radar-examples mt-6"><h2 className="font-display text-xl">{formatLocale==="es"?"Prueba una búsqueda":"Experimente uma busca"}</h2><div className="radar-example-chips">
          {["qualidade do sono em residentes de medicina", "adesão ao tratamento da hipertensão", "burnout em estudantes de medicina", formatLocale === "es" ? "Kawasaki en niños menores de 5 años" : "Kawasaki em crianças menores de 5 anos"].map((example, index) => (
            <button key={example} onClick={() => setTopic(example)} className="text-left bg-white border border-line rounded-card p-4 hover:border-teal transition-colors">
              <svg className="radar-tool-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>
              <span>{(formatLocale==="es"?["Sueño en residentes","Adherencia en hipertensión","Burnout en estudiantes","Kawasaki en menores de 5 años"]:["Sono em residentes","Adesão na hipertensão","Burnout em estudantes","Kawasaki em menores de 5 anos"])[index]}</span>
            </button>
          ))}
        </div></section>
      )}

      {result && (
        <div className="mt-10 space-y-6">
          <section className="bg-white border border-teal/30 rounded-2xl p-5" aria-label={uiText("screen.1552cf019613")}>
            <p className="text-xs uppercase tracking-widest text-teal"><InterfaceText message="screen.aef37a1b68b9" /></p>
            <p className="font-medium mt-2">{result.aiInterpretation ? result.aiInterpretation.summary || result.strategy.interpreted : result.strategy.interpreted}</p>
            {!result.aiInterpretation && <>
            <p className="text-xs text-ink-soft mt-2">Idioma aplicado: {result.strategy.language === "pt" ? uiText("screen.e4bf48ea4a79") : result.strategy.language === "en" ? uiText("screen.85a560bc1af9") : uiText("screen.0fd98652103f")}</p>
            {!!result.strategy.concepts.length && <div className="flex flex-wrap gap-2 mt-3">{result.strategy.concepts.map(concept => <span key={concept} className="bg-teal-soft text-teal rounded-full px-3 py-1 text-xs">{concept}</span>)}</div>}
            <p className="text-xs text-ink-soft mt-3"><InterfaceText message="screen.0d3f5add6671" /></p>
            {result.strategy.warnings.map(warning => <p key={warning} role="status" className="text-xs text-amber-800 bg-amber-soft rounded-card p-3 mt-3"><AuthoredText text={warning} /></p>)}
            </>}
          </section>
          <section ref={resultsOverview} className="scroll-mt-24 radar-metrics grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Metric value={result.sources.pubmed.total.toLocaleString(intlLocale(formatLocale))} label={uiText("screen.fd259676797d")} />
            <Metric value={result.sources.pubmed.recent.toLocaleString(intlLocale(formatLocale))} label={uiText("screen.84fde1dbd550")} />
            <Metric value={result.sources.pubmed.systematicReviews.toLocaleString(intlLocale(formatLocale))} label={uiText("screen.e834a6e2ae4a")} />
            <Metric value={result.sources.pubmed.clinicalTrials.toLocaleString(intlLocale(formatLocale))} label={uiText("screen.54a245bc407b")} />
          </section>

          <SearchDeepening key={JSON.stringify([result.strategy.pubmedQuery, result.filters.period, result.filters.studyType])}
              query={result.strategy.pubmedQuery} articles={result.articles} period={result.filters.period} studyType={result.filters.studyType} projectId={projectId || null}
              broad={["broad", "very_broad"].includes(result.signals.breadth)} busy={loading || browsing} es={formatLocale === "es"}
              total={result.sources.pubmed.total} baseline={originalSearch?.result.sources.pubmed.total} activeLabel={activeNarrowing}
              timeline={<PublicationTimeline timeline={result.timeline} currentYear={new Date().getUTCFullYear()} trend={result.signals.trend} es={formatLocale === "es"} />}
              onSearch={(query, label) => void runAnalysis({}, result.filters.period, appliedPubmedStrategy(query), result.filters, label)}
              onReset={() => {
                if (!originalSearch) return;
                setResult(originalSearch.result); setArticles(originalSearch.articles);
                setSource(originalSearch.source); setSort(originalSearch.sort);
                setDuplicateCount(originalSearch.duplicateCount); setSourceWarning(originalSearch.sourceWarning);
                setBrowseError(null); setError(null); setOriginalSearch(null); setActiveNarrowing(undefined);
              }} />
          <details className="radar-disclosure rounded-2xl border border-line bg-white p-5"><summary className="cursor-pointer text-sm font-medium text-teal">{formatLocale === "es" ? "Lectura del tema y cobertura de las bases" : "Leitura do tema e cobertura das bases"}</summary><div className="mt-5"><section>
            <div className="space-y-4">
              <div className="radar-insight-card bg-teal-soft border border-teal/20 rounded-2xl p-5">
                <p className="text-xs uppercase tracking-wider text-teal"><InterfaceText message="screen.eebc284fab77" /></p>
                <h2 className="font-display text-2xl mt-2"><AuthoredText text={breadthLabels[result.signals.breadth]} /></h2>
                <p className="text-sm mt-4 leading-relaxed">{result.signals.breadth === "very_broad" || result.signals.breadth === "broad" ? uiText("screen.fa3c7627f6d5") : result.signals.breadth === "scarce" ? uiText("screen.f009350e978c") : result.signals.breadth === "niche" ? uiText("screen.db483239926a") : uiText("screen.2b15e79c8ed4")}</p>
                <p className="text-xs text-ink-soft mt-3">{result.signals.trend === "growing" ? uiText("screen.182ae69e7108") : result.signals.trend === "insufficient" ? uiText("screen.28eb7c0557ee") : uiText("screen.9269fca87236")}</p>
                <p className="text-xs text-ink-soft mt-3"><InterfaceText message="screen.1c38c864184e" /></p>
              </div>
              <div className="bg-white border border-line rounded-2xl p-5">
                <p className="text-xs uppercase tracking-wider text-ink-soft"><InterfaceText message="screen.2fbeda492016" /></p>
                <p className="text-2xl font-semibold mt-2">{result.sources.crossref.total === null ? "—" : result.sources.crossref.total.toLocaleString(intlLocale(formatLocale))}</p>
                <p className="text-sm text-ink-soft mt-1"><InterfaceText message="screen.3ee6f3589bb4" /></p>
              </div>
            </div>
          </section>

          </div></details>
          {linkedProject && <ProjectLiteraturePath project={linkedProject} count={savedArticles.filter(article => article.projectIds.includes(linkedProject.id)).length} locale={formatLocale} />}
          <section className="radar-results bg-white border border-line rounded-2xl overflow-hidden">
            <div className="p-6 border-b border-line flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-teal"><InterfaceText message="screen.0c8337c345e0" /></p>
                <h2 className="font-display text-3xl mt-2"><InterfaceText message="screen.0c43239822f7" /></h2>
                <p className="text-sm text-ink-soft mt-2"><InterfaceText message="screen.9883a14966c8" /></p>
              </div>
              <Link href={projectId ? `/biblioteca?projeto=${encodeURIComponent(projectId)}` : "/biblioteca"} className="border border-line px-4 py-2.5 rounded-card text-sm font-medium hover:border-teal hover:text-teal">
                <InterfaceText message="screen.dc1e3cdad359" />{projectId ? savedArticles.filter(article => article.projectIds.includes(projectId)).length : savedArticles.length})
              </Link>
            </div>

            <div className="p-6 border-b border-line bg-paper">
              <div className="flex flex-wrap items-end gap-4">
                <label className="text-xs text-ink-soft"><InterfaceText message="screen.1bdb4add5da2" /><select aria-label={uiText("screen.86844b68c2bf")} disabled={browsing || loading} value={source} onChange={e => browse(e.target.value, sort)} className="block border border-line rounded-card px-3 py-2 mt-1 bg-white"><option value="pubmed">PubMed</option><option value="crossref">Crossref</option><option value="both">PubMed + Crossref</option></select></label>
                <label className="text-xs text-ink-soft"><InterfaceText message="screen.63fbb2cee8cd" /><select aria-label={uiText("screen.4499f9a5360c")} disabled={browsing || loading} value={sort} onChange={e => browse(source, e.target.value)} className="block border border-line rounded-card px-3 py-2 mt-1 bg-white"><option value="recent"><InterfaceText message="screen.ade822bf50f9" /></option><option value="relevance"><InterfaceText message="screen.a415f1a5dcce" /></option></select></label>
                <p role="status" className="text-sm text-ink-soft">{browsing ? (formatLocale === "es" ? "Recuperando artículos…" : "Recuperando artigos…") : `${articles.length}/30 · ${sort === "relevance" ? (formatLocale === "es" ? "Por relevancia" : "Por relevância") : (formatLocale === "es" ? "Más recientes" : "Mais recentes")}` }</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-4"><span className="text-xs font-medium text-ink-soft"><InterfaceText message="screen.975761e691ed" /></span><button type="button" disabled={!articles.length} onClick={() => downloadResult(resultCsv(articles,formatLocale), "text/csv;charset=utf-8", "radar-scholar.csv")} className="text-xs text-teal underline disabled:opacity-40">CSV</button><button type="button" disabled={!articles.length} onClick={() => downloadResult(resultRis(articles), "application/x-research-info-systems", "radar-scholar.ris")} className="text-xs text-teal underline disabled:opacity-40">RIS</button><button type="button" disabled={!articles.length} onClick={() => downloadResult(resultBibtex(articles), "application/x-bibtex", "radar-scholar.bib")} className="text-xs text-teal underline disabled:opacity-40">BibTeX</button>{source === "both" && <span className="text-xs bg-teal-soft text-teal rounded-full px-3 py-1">{duplicateCount} duplicado{duplicateCount === 1 ? "" : "s"} identificado{duplicateCount === 1 ? "" : "s"}</span>}</div>
              <p className="text-xs text-ink-soft mt-3"><InterfaceText message="screen.943580f04e2a" /></p>
              {sourceWarning && <p role="status" className="text-xs text-amber-800 bg-amber-soft rounded-card p-3 mt-3"><AuthoredText text={sourceWarning} /></p>}
              {browseError && <div role="alert" className="mt-3 text-sm text-red-700"><AuthoredText text={browseError} /><button className="ml-3 underline" onClick={() => browse(source, sort)}><InterfaceText message="screen.b9e10688be01" /></button></div>}
            </div>
            <div className="divide-y divide-line">
              {articles.map(article => {
                const saved = savedArticles.some(a => sameArticle(a, article));
                return (
                  <article key={articleKey(article)} className="radar-article scroll-mt-24 p-6">
                    <div className="flex flex-col md:flex-row md:justify-between gap-5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                          {article.year && <span className="bg-teal-soft text-teal px-2 py-1 rounded-full">{article.year}</span>}
                          {article.duplicateSources && article.duplicateSources.length > 1 && <span className="bg-amber-soft text-ink px-2 py-1 rounded-full"><InterfaceText message="screen.c7c6f861a0ff" /></span>}
                          {openAccess.results[articleKey(article)]?.status === "open" && <span className="bg-teal-soft text-teal px-2 py-1 rounded-full"><InterfaceText message="screen.332432094ef6" /></span>}
                          {article.publicationTypes.slice(0, 2).map((type) => <span key={type}>{type}</span>)}
                        </div>
                        <h3 className="font-display text-xl mt-3 leading-snug">{article.title}</h3>
                        <p className="text-sm text-ink-soft mt-2">
                          {article.authors.slice(0, 5).join(", ")}{article.authors.length > 5 ? " et al." : ""}
                        </p>
                        <p className="text-xs text-ink-soft/80 mt-1">{article.journal} {article.pmid ? `· PMID ${article.pmid}` : "· Crossref"}{article.doi ? ` · DOI ${article.doi}` : ""}</p>

                        <ArticleSearchReason article={article} terms={searchTerms} source={source} sort={sort} es={formatLocale === "es"} />
                        {article.abstract ? (
                          <details className="mt-4 group">
                            <summary className="text-sm text-teal font-medium cursor-pointer"><InterfaceText message="screen.e0ac436e7868" /></summary>
                            <p className="text-sm text-ink-soft leading-relaxed mt-3 max-w-3xl">{article.abstract}</p>
                          </details>
                        ) : (
                          <p className="text-xs text-ink-soft/60 mt-4"><InterfaceText message="screen.0df1e45d2b7e" /></p>
                        )}

                        <div className="flex flex-wrap gap-4 mt-4 text-xs">
                          {article.pubmedUrl && <a href={article.pubmedUrl} target="_blank" rel="noreferrer" className="text-teal hover:underline"><InterfaceText message="screen.995a21ad803a" /></a>}
                          {article.doiUrl && <a href={article.doiUrl} target="_blank" rel="noreferrer" className="text-teal hover:underline">Abrir DOI ↗</a>}
                        </div>
                        <OpenAccessStatus result={openAccess.results[articleKey(article)]} loading={openAccess.loading.has(articleKey(article))} onCheck={() => void openAccess.retry(article)} />
                      </div>

                      <button
                        type="button"
                        disabled={saved || library.loading || library.working || savingArticleKey !== null || !library.userId}
                        onClick={() => saveArticle(article)}
                        className={`shrink-0 self-start px-4 py-2.5 rounded-card text-sm font-medium ${saved ? "bg-teal-soft text-teal" : "bg-ink text-white hover:bg-ink/90"}`}
                      >
                        {saved ? uiText("screen.ca1030e614c1") : savingArticleKey === articleKey(article) ? savingLabel : uiText("screen.16caed53e0f7")}
                      </button>
                    </div>
                  </article>
                );
              })}
              {articles.length === 0 && <div className="p-6 text-sm text-ink-soft"><p><InterfaceText message="screen.6985a714b0cb" /></p>{source === "pubmed" && result.sources.pubmed.total === 0 && result.filters.period !== "all" && result.topic === topic.trim() && result.filters.period === period && result.filters.studyType === studyType && result.filters.mesh === mesh.trim() && result.filters.population === populationTerm.trim() && result.filters.outcome === outcomeTerm.trim() && result.filters.operator === operator && result.filters.language === language && <button type="button" disabled={loading || browsing} onClick={() => { setPeriod("all"); void runAnalysis(Object.fromEntries(result.strategy.manualTranslations.map(item => [item.source, item.target])), "all"); }} className="mt-2 text-teal underline">{formatLocale === "es" ? "Buscar en todos los períodos" : "Buscar em todos os períodos"}</button>}</div>}
            </div>
            <div className="p-6 border-t border-line text-center">
              <a href={`https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(result.filters.searchTerm)}`} target="_blank" rel="noopener noreferrer" className="text-sm text-teal underline">{formatLocale === "es" ? "Abrir la búsqueda completa en PubMed" : "Abrir a busca completa no PubMed"}</a>
            </div>
          </section>

          <section className="radar-next-step bg-white border border-line rounded-2xl p-6">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-teal"><InterfaceText message="screen.5017b27efe6a" /></p>
                <h2 className="font-display text-2xl mt-2"><InterfaceText message="screen.6a3b044dbc56" /></h2>
                <p className="mt-2 text-sm text-ink-soft"><InterfaceText message="screen.8bdd389e9ef0" /></p>
              </div>
              <Link prefetch={false} href={{ pathname: "/ideias", query: {
                tema: (result.ideaContext?.topic || result.topic).slice(0, 1000),
                gerar: "radar",
                ...(projectId ? { projeto: projectId } : {}),
                ...((result.ideaContext?.scope || activeNarrowing) ? { recorte: [activeNarrowing, result.ideaContext?.scope].filter(Boolean).join(" · ").slice(0, 500) } : {}),
              } }} className="bg-ink text-white px-5 py-2.5 rounded-card text-sm font-medium text-center">
                {formatLocale === "es" ? "Generar ideas con este tema →" : "Gerar ideias com este tema →"}
              </Link>
            </div>
            <div className="grid md:grid-cols-2 gap-3 mt-5">
              <button type="button" onClick={() => { setMesh(""); setPopulationTerm(""); setOutcomeTerm(""); setStudyType("all"); setPeriod("all"); setTermReview(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-left border border-line rounded-card p-4 hover:border-teal hover:bg-teal-soft transition-colors">
                <p className="text-sm font-medium"><InterfaceText message="screen.bed353d5328a" /></p><span className="text-xs text-ink-soft mt-2 block"><InterfaceText message="screen.55272f5717d0" /></span>
              </button>
              <a href="#preparar-busca-ia" className="text-left border border-line rounded-card p-4 hover:border-teal hover:bg-teal-soft transition-colors">
                <p className="text-sm font-medium"><InterfaceText message="screen.31f21a53dd53" /></p><span className="text-xs text-ink-soft mt-2 block"><InterfaceText message="screen.1eeaa8b58621" /></span>
              </a>
            </div>
          </section>

          <details className="bg-white border border-line rounded-card p-4 text-xs text-ink-soft"><summary className="cursor-pointer font-medium"><InterfaceText message="screen.d9fec506d835" /></summary><p className="mt-3"><AuthoredText text={result.methodology} /></p><p className="mt-2 break-words">Consulta PubMed: {result.filters.searchTerm}</p><p className="mt-2 break-words"><InterfaceText message="screen.88634532ec93" /> {result.filters.crossrefQuery}</p><p className="mt-2"><InterfaceText message="screen.3ffac94c0512" /> {result.filters.endDate}<InterfaceText message="screen.11cb6c2901da" /></p></details>
        </div>
      )}
    </div>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="bg-white border border-line rounded-card p-4">
      <p className="text-2xl md:text-3xl font-semibold tracking-tight">{value}</p>
      <p className="text-xs text-ink-soft mt-1"><AuthoredText text={label} /></p>
    </div>
  );
}
