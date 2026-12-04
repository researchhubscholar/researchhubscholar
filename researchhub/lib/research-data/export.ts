import type { Locale } from "../i18n/locale";
import { confirmedEvidence, evidenceFields, locateField, resultReadiness, type EvidenceField, type EvidenceWorkspace } from "./evidence";
export function evidenceLabels(locale: Locale): Record<EvidenceField, string> {
  return locale === "es" ? { outcome: "Desenlace", group: "Grupo", timepoint: "Momento", value: "Valor publicado", denominator: "n analizado", unit: "Unidad", uncertainty: "Dispersión / intervalo", adjustment: "Ajuste / modelo" }
    : { outcome: "Desfecho", group: "Grupo", timepoint: "Momento", value: "Valor publicado", denominator: "n analisado", unit: "Unidade", uncertainty: "Dispersão / intervalo", adjustment: "Ajuste / modelo" };
}
export function evidenceExportRows(workspace: EvidenceWorkspace, locale: Locale) {
  const es = locale === "es", labels = evidenceLabels(locale), confirmed = confirmedEvidence(workspace);
  const rows: unknown[][] = [[es ? "Estudio" : "Estudo", es ? "Objetivo" : "Objetivo", ...evidenceFields.map(key => labels[key]), es ? "Cobertura" : "Cobertura", es ? "Avisos de la extracción" : "Alertas da extração"]];
  const provenance: unknown[][] = [[es ? "Resultado" : "Resultado", es ? "Campo" : "Campo", es ? "Fuente" : "Fonte", "DOI", es ? "Ubicación" : "Localização", es ? "Fragmento literal" : "Trecho literal"]];
  for (const row of confirmed) {
    const source = workspace.sources.find(item => item.id === row.sourceId)!;
    const state = resultReadiness(row, source);
    rows.push([row.studyId, row.objective, ...evidenceFields.map(key => row.fields[key].raw ?? (es ? "No informado" : "Não informado")),
      state.completeForComparison ? (es ? "Campos esenciales informados" : "Campos essenciais informados") : (es ? "Extracción con ausencias explícitas" : "Extração com ausências explícitas"), (row.extractionWarnings || []).join("\n")]);
    for (const key of evidenceFields) {
      const field = row.fields[key], anchor = locateField(source, field, key);
      provenance.push([row.id, labels[key], source.title, source.doi,
        anchor.state === "located" ? `${source.kind === "abstract" ? (es ? "Resumen" : "Resumo") : `${es ? "Página" : "Página"} ${field.page}`} · ${source.fileHash.slice(0, 12)} · ${anchor.start}–${anchor.end}` : (es ? "No informado" : "Não informado"), field.quote ?? ""]);
    }
  }
  return { rows, provenance, confirmed: confirmed.length, pending: workspace.results.filter(row => row.review.status !== "rejected").length - confirmed.length,
    rejected: workspace.results.filter(row => row.review.status === "rejected").length };
}
