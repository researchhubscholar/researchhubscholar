import { formattedCitedReferences, type CitationArticle } from "./references";

type Article = CitationArticle & { id: string };
type Section = { section_key: string; content: string };

// Preserve the labels already produced by the editor, including legacy author names.
export function authorDateCitation(article: CitationArticle): string {
  const author = Array.isArray(article.authors) ? article.authors[0] : undefined;
  const name = typeof author === "string" ? author : author && typeof author === "object"
    ? String(author.family || author.last_name || author.name || "Autor") : "Autor";
  return `(${name.split(/[, ]/)[0] || "Autor"} et al., ${article.publication_year || "s.d."})`;
}

/** Remap by source identity in one pass; never replace numbers sequentially. */
export function formatManuscriptCitations<T extends Section>(sections: T[], citationIds: string[], articles: Article[], style: string) {
  const byId = new Map(articles.map(article => [article.id, article]));
  const labels = new Map<string, string[]>();
  for (const id of citationIds) {
    const article = byId.get(id);
    if (!article) continue;
    const label = authorDateCitation(article);
    labels.set(label, [...(labels.get(label) || []), id]);
  }
  const ordered: string[] = [];
  const warnings = new Set<string>();
  const pattern = /\[(\d+(?:\s*(?:,|;|[-–])\s*\d+)*)\]|\([^()\n]{1,240}\)/g;
  const occurrences = (content: string, replace: (ids: string[]) => string) => content.replace(pattern, (marker: string, numeric?: string) => {
    let ids: string[];
    if (numeric) {
      const numbers = numeric.split(/\s*[,;]\s*/).flatMap(part => {
        const range = part.split(/\s*[-–]\s*/).map(Number);
        return range.length === 1 ? range : range[1] >= range[0] && range[1] - range[0] < 100
          ? Array.from({ length: range[1] - range[0] + 1 }, (_, i) => range[0] + i) : [0];
      });
      ids = numbers.map(number => citationIds[number - 1]);
      if (ids.some(id => !id || !byId.has(id))) {
        warnings.add(`Citação sem fonte vinculada: ${marker}.`);
        return marker;
      }
    } else {
      ids = labels.get(marker) || [];
      if (!ids.length) return marker;
      if (ids.length !== 1) {
        warnings.add(`Citação de autor e ano ambígua: ${marker}. Confira a fonte antes de converter.`);
        return marker;
      }
    }
    for (const id of ids) if (!ordered.includes(id)) ordered.push(id);
    return replace(ids);
  });
  // A separate discovery pass makes [2] followed by [1] safe to swap.
  for (const section of sections) if (section.section_key !== "references") occurrences(section.content, () => "");
  // Keep existing links with no recognized marker; never silently discard a source.
  if (style !== "vancouver") for (const [label, ids] of labels) {
    if (ids.length > 1 && ids.some(id => ordered.includes(id))) warnings.add(`Citação de autor e ano ambígua: ${label}. Confira a fonte antes de converter.`);
  }
  const nextIds = [...ordered, ...citationIds.filter(id => !ordered.includes(id))];
  const converted = sections.map(section => section.section_key === "references" ? section : ({ ...section,
    content: occurrences(section.content, ids => style === "vancouver"
      ? `[${ids.map(id => nextIds.indexOf(id) + 1).join(", ")}]`
      : ids.map(id => authorDateCitation(byId.get(id)!)).join(" ")),
  }));
  // An ambiguous author/year label must not be converted while leaving a mixed style.
  if ([...warnings].some(warning => warning.includes("ambígua"))) return { sections, citationIds, warnings: [...warnings], converted: false };
  const references = formattedCitedReferences(nextIds, articles, style).join("\n\n");
  return { sections: converted.map(section => section.section_key === "references" ? { ...section, content: references } : section),
    citationIds: nextIds, warnings: [...warnings], converted: true };
}
