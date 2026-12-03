import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DataResultsPrototype from "@/components/research-data/prototype";

export const metadata: Metadata = { title: "Dados e Resultados · Protótipo ResearchHub", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function DataResultsPreviewPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <DataResultsPrototype />;
}
