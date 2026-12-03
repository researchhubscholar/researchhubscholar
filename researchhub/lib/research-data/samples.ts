import type { CollectionSample, ReviewSample, SourceCell, ReviewResult, RecordValues } from "./model";
import type { Locale } from "../i18n/locale";

/** Entire corpus is invented and visibly labelled. No real DOI, trial or patient identifiers. */
export function reviewSample(locale: Locale): ReviewSample {
  const es = locale === "es";
  const objectives = [
    { id: "pain-12", label: es ? "Describir el dolor a las 12 semanas" : "Descrever a dor em 12 semanas", timepoint: "12" },
    { id: "pain-24", label: es ? "Examinar el seguimiento a las 24 semanas" : "Examinar o acompanhamento em 24 semanas", timepoint: "24" },
  ];
  const documents = [
    { id: "doc-a", studyId: "A", title: es ? "Estudio A · publicación principal ficticia" : "Estudo A · publicação principal fictícia", version: "demo-a.1", synthetic: true as const },
    { id: "doc-a-followup", studyId: "A", title: es ? "Estudio A · seguimiento ficticio" : "Estudo A · acompanhamento fictício", version: "demo-a.2", synthetic: true as const },
    { id: "doc-b", studyId: "B", title: es ? "Estudio B · publicación ficticia" : "Estudo B · publicação fictícia", version: "demo-b.1", synthetic: true as const },
    { id: "doc-c", studyId: "C", title: es ? "Estudio C · publicación ficticia" : "Estudo C · publicação fictícia", version: "demo-c.1", synthetic: true as const },
  ];
  const definitions: [string, string, string, number, number | null, string][] = [
    ["doc-a", "intervention", "12", 3.1, 40, "pain-12"], ["doc-a", "comparator", "12", 4.2, 39, "pain-12"],
    ["doc-a-followup", "intervention", "24", 2.8, 35, "pain-24"],
    ["doc-b", "intervention", "12", 4.6, 30, "pain-12"], ["doc-b", "comparator", "12", 5.1, 29, "pain-12"],
    ["doc-c", "intervention", "12", 2.7, null, "pain-12"],
  ];
  const cells: SourceCell[] = definitions.map(([documentId, group, timepoint, value, denominator, objectiveId], index) => ({
    id: `cell-${index + 1}`, documentId, objectiveId, outcome: "pain", group, timepoint, value,
    denominator, metric: "mean", unit: "0–10", page: documentId === "doc-b" ? 5 : 6, table: "2",
    row: group, column: `${timepoint}w`,
    quote: `${group === "intervention" ? (es ? "Intervención" : "Intervenção") : (es ? "Comparador" : "Comparador")} · ${timepoint} ${es ? "semanas" : "semanas"} · ${es ? "media" : "média"} ${value} · n = ${denominator ?? (es ? "no informado" : "não informado")} · 0–10`,
  }));
  const results: ReviewResult[] = cells.map((cell, index) => ({
    id: `result-${index + 1}`, studyId: documents.find(doc => doc.id === cell.documentId)!.studyId,
    cellId: cell.id, objectiveId: cell.objectiveId, outcome: cell.outcome, group: index === 3 ? "comparator" : cell.group,
    timepoint: cell.timepoint, metric: cell.metric, value: cell.value, unit: cell.unit, denominator: cell.denominator, review: "pending",
  }));
  return { kind: "published_aggregate", objectives, documents, cells, results };
}

export function collectionSample(): CollectionSample {
  return { kind: "individual_records", revision: 1,
    source: { name: "coleta-ficticia.csv", version: "demo-collection.1", synthetic: true },
    records: Array.from({ length: 120 }, (_, index) => {
      const values: RecordValues = { code: `P${String(index + 1).padStart(3, "0")}`, group: index % 2 ? "2" : "1",
        wait: String(12 + (index * 7) % 43 + (index % 2 ? 8 : 0)), age: String(18 + (index * 3) % 63) };
      if (index === 19) values.code = "P019";
      if (index === 34) values.group = "9";
      if (index === 49) values.wait = "-8";
      if (index === 69 || index === 89) values.wait = "";
      return { id: `record-${index + 1}`, sourceRow: index + 2, original: { ...values }, values: { ...values }, review: "pending", reason: "" };
    }),
  };
}
