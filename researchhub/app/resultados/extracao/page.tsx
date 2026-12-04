import { redirect } from "next/navigation";
import Link from "next/link";
import { getRequestLocale } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";
import { selectedProject } from "@/lib/projects/selection";
import ProjectChoice from "@/components/projects/project-choice";
import ConnectedEvidenceWorkspace from "@/components/research-data/connected-evidence-workspace";

export const dynamic = "force-dynamic";
export default async function ResultsExtractionPage({ searchParams }: { searchParams: Promise<{ projeto?: string; artigo?: string }> }) {
  const db = await supabaseServer(), { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const es = await getRequestLocale() === "es", { projeto, artigo } = await searchParams;
  const { data: projects, error } = await db.from("research_projects").select("id,title,theme,study_type").eq("owner_id", user.id).order("updated_at", { ascending: false });
  if (error) return <p role="alert">{es ? "No se pudieron cargar los proyectos." : "Não foi possível carregar os projetos."}</p>;
  const project = selectedProject(projects || [], projeto);
  if (!project) return <ProjectChoice projects={projects || []} requested={projeto} path="/resultados/extracao" label={es ? "Extraer resultados" : "Extrair resultados"}/>;
  return <div className="scholar-workspace secondary-page"><Link className="text-sm text-teal underline" href={`/resultados?projeto=${project.id}`}>{es ? "Volver a Resultados" : "Voltar a Resultados"}</Link><ConnectedEvidenceWorkspace key={`${user.id}:${project.id}`} ownerId={user.id} projectId={project.id} title={project.title || project.theme || ""} selectedArticle={artigo}/></div>;
}
