"use client";
import { useLibrary } from "@/lib/literature/use-library";
import PublishedEvidenceWorkspace from "./published-evidence-workspace";
export default function ConnectedEvidenceWorkspace(props: { projectId: string; ownerId: string; title: string; selectedArticle?: string }) {
  const library = useLibrary();
  return <PublishedEvidenceWorkspace {...props} articles={library.userId === props.ownerId ? library.articles.filter(article => article.projectIds.includes(props.projectId)) : []} libraryLoading={library.loading}/>;
}
