import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import PublishedEvidenceWorkspace from "@/components/research-data/published-evidence-workspace";
export const metadata: Metadata = { title: "Leitura de artigos · ResearchHub", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default function RealArticlesPreview() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <div><Link className="text-sm text-teal underline" href="/dados-resultados-preview">ResearchHub · Dados e Resultados</Link><PublishedEvidenceWorkspace preview/></div>;
}
