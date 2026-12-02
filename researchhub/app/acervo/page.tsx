import Link from "next/link";
import { redirect } from "next/navigation";
import ArchiveProject from "@/components/projects/archive-project";
import { getRequestLocale } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getWorkspaceAccess, getWorkspaceReadAccess } from "@/lib/access/workspace-license";

export const dynamic = "force-dynamic";
export default async function Collection({ searchParams }: { searchParams: Promise<{ projeto?: string }> }) {
  const es = await getRequestLocale() === "es";
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const access = await getWorkspaceAccess(db, user.id);
  if (!access.allowed && !await getWorkspaceReadAccess(db)) redirect("/contratacao");
  const { data: projects, error } = await db.from("research_projects").select("*").eq("owner_id", user.id).order("updated_at", { ascending: false });
  if (error) return <p role="alert">{es ? "No se pudieron cargar los trabajos." : "Não foi possível carregar os trabalhos."}</p>;
  const selected = (await searchParams).projeto;
  const project = projects?.find(p => p.id === selected);
  const fields = es ? { research_question: "Pregunta", objective: "Objetivo", study_type: "Diseño", population: "Población", inclusion_criteria: "Criterios de inclusión", exclusion_criteria: "Criterios de exclusión", primary_outcome: "Resultado principal", methods: "Métodos", analysis_plan: "Plan de análisis", ethics_notes: "Ética", manuscript_notes: "Notas" }
    : { research_question: "Pergunta", objective: "Objetivo", study_type: "Desenho", population: "População", inclusion_criteria: "Critérios de inclusão", exclusion_criteria: "Critérios de exclusão", primary_outcome: "Desfecho primário", methods: "Métodos", analysis_plan: "Plano de análise", ethics_notes: "Ética", manuscript_notes: "Notas" };
  return <main className="scholar-workspace max-w-5xl mx-auto"><h1 className="font-display text-4xl">{es ? "Mis trabajos" : "Meus trabalhos"}</h1>
    <p className="mt-3 text-ink-soft">{access.allowed ? (es ? "Organiza los proyectos activos y archivados." : "Organize os projetos ativos e arquivados.") : (es ? "Tu acceso a lectura y exportación está preservado. Vuelve a contratar para retomar la edición y la IA." : "Seu acesso para leitura e exportação está preservado. Recontrate para retomar a edição e a IA.")}</p>
    {!access.allowed && <Link href="/contratacao" className="public-button mt-4">{es ? "Volver a contratar" : "Recontratar"}</Link>}
    <div className="grid md:grid-cols-2 gap-4 mt-7">{projects?.map(p => <article key={p.id} className="bg-white border border-line rounded-2xl p-5">
      <p className="text-sm text-teal">{p.archived_at ? (es ? "Archivado" : "Arquivado") : (es ? "Activo" : "Ativo")}</p><h2 className="font-display text-2xl mt-2">{p.title || p.theme}</h2>
      <nav className="flex flex-wrap gap-4 text-sm text-teal underline mt-4"><Link href={`/acervo?projeto=${p.id}`}>{es ? "Leer protocolo" : "Ler protocolo"}</Link><Link href={`/manuscrito?projeto=${p.id}`}>{es ? "Manuscrito y Word" : "Manuscrito e Word"}</Link><Link href={`/documentos?projeto=${p.id}`}>{es ? "Exportar documentos" : "Exportar documentos"}</Link>{access.allowed && !p.archived_at && <Link href={`/meu-trabalho?id=${p.id}`}>{es ? "Continuar edición" : "Continuar edição"}</Link>}</nav>
      {access.allowed && <ArchiveProject projectId={p.id} archived={Boolean(p.archived_at)} />}
    </article>)}</div>
    {!projects?.length && <p className="mt-7">{es ? "Todavía no hay trabajos guardados." : "Ainda não há trabalhos salvos."}</p>}
    {project && <section className="mt-8 rounded-2xl border border-line bg-white p-6"><h2 className="font-display text-3xl">{project.title || project.theme}</h2><dl className="mt-5 space-y-5">{Object.entries(fields).filter(([key]) => typeof project[key] === "string" && project[key].trim()).map(([key, label]) => <div key={key}><dt className="font-semibold">{label}</dt><dd className="mt-2 whitespace-pre-wrap text-sm">{project[key]}</dd></div>)}</dl></section>}
  </main>;
}
