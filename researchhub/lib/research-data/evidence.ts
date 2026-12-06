/** Published aggregate results only. Exact text location and human interpretation are separate. */
export const evidenceFields = ["outcome", "group", "timepoint", "value", "denominator", "unit", "uncertainty", "adjustment"] as const;
export type EvidenceField = typeof evidenceFields[number];
export const evidenceMeasures = ["mean", "median", "count", "proportion", "effect", "other"] as const;
export type EvidenceMeasure = typeof evidenceMeasures[number];
export type EvidencePage = { page: number; text: string };
export type EvidenceSource = {
  id: string; kind: "pdf" | "abstract"; title: string; filename: string; fileHash: string;
  articleId: string | null; doi: string; totalPages: number; partial: boolean; pages: EvidencePage[];
};
export type FieldEvidence = { raw: string | null; page: number | null; quote: string | null };
export type EvidenceValues = Record<EvidenceField, FieldEvidence>;
export type PublishedResult = {
  id: string; sourceId: string; studyId: string; objective: string; measure: EvidenceMeasure;
  fields: EvidenceValues; operationId: string | null; extractionWarnings?: string[];
  review: { status: "pending" | "confirmed" | "rejected"; contextConfirmed: boolean; missingConfirmed: boolean; stamp: string; reason: string };
};
export type EvidenceWorkspace = { version: 1; sources: EvidenceSource[]; results: PublishedResult[] };
export const evidenceBackupLimit = 10_000_000;
export const emptyEvidence = (): EvidenceWorkspace => ({ version: 1, sources: [], results: [] });
export const emptyField = (): FieldEvidence => ({ raw: null, page: null, quote: null });
export const emptyEvidenceValues = (): EvidenceValues => Object.fromEntries(evidenceFields.map(field => [field, emptyField()])) as EvidenceValues;
export const normalizeEvidence = (text: string) => text.normalize("NFKC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u00AD]/g, "").replace(/\s+/g, " ").trim();
const short = (value: unknown, max: number) => typeof value === "string" && value.length <= max;
const uuid = (value: unknown) => typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
const validId = (value: unknown) => typeof value === "string" && /^[\w:-]{1,100}$/.test(value);

export function validEvidenceSource(value: unknown): value is EvidenceSource {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const source = value as EvidenceSource;
  return validId(source.id) && ["pdf", "abstract"].includes(source.kind)
    && short(source.title, 500) && !!source.title.trim() && short(source.filename, 250)
    && typeof source.fileHash === "string" && /^[a-f0-9]{64}$/.test(source.fileHash)
    && (source.articleId === null || uuid(source.articleId)) && short(source.doi, 250)
    && Number.isInteger(source.totalPages) && source.totalPages >= 1 && source.totalPages <= 2000
    && typeof source.partial === "boolean" && Array.isArray(source.pages) && source.pages.length > 0 && source.pages.length <= 40
    && new Set(source.pages.map(page => page.page)).size === source.pages.length
    && source.pages.every(page => page && Number.isInteger(page.page) && page.page >= (source.kind === "abstract" ? 0 : 1)
      && page.page <= source.totalPages && short(page.text, 18000) && page.text.trim().length > 0)
    && (source.kind !== "abstract" || source.pages.length === 1 && source.pages[0].page === 0 && source.totalPages === 1)
    && source.pages.reduce((n, page) => n + page.text.length, 0) <= 18000;
}

export function validFieldEvidence(value: unknown): value is FieldEvidence {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const field = value as FieldEvidence;
  return (field.raw === null || short(field.raw, 300)) && (field.quote === null || short(field.quote, 700))
    && (field.page === null || Number.isInteger(field.page) && field.page >= 0 && field.page <= 2000);
}

/** Offsets always refer to normalized supplied text, never PDF coordinates or table cells. */
export function locateField(source: EvidenceSource, field: FieldEvidence, key: EvidenceField) {
  if (field.raw === null || !field.raw.trim()) return { state: "missing" as const, start: null, end: null, reason: null };
  const page = source.pages.find(item => item.page === field.page);
  const raw = normalizeEvidence(field.raw), quote = normalizeEvidence(field.quote || "");
  const body = normalizeEvidence(page?.text || "");
  const start = quote.length >= 8 && quote.length <= 700 ? body.indexOf(quote) : -1;
  let contains = quote.includes(raw);
  let reason = !page ? "page_not_supplied" : start < 0 ? "quote_not_literal" : !contains ? "raw_not_in_quote" : null;
  if (key === "value" || key === "denominator") {
    const number = raw.replace(/^[<>≤≥]=?\s*/, "").replace(/[−–]/g, "-").replace(/^([+-])\s+/, "$1");
    if (!/^[+-]?(?:\d[\d ,.]*|\.\d+)(?:[eE][+-]?\d+)?%?$/.test(number)) { contains = false; reason ||= "invalid_number"; }
    let pos = quote.indexOf(raw), fullToken = false;
    while (pos >= 0) {
      const before = quote[pos - 1] || "", after = quote[pos + raw.length] || "";
      if (!(/[\dA-Za-z]/.test(before) || /[\dA-Za-z]/.test(after)
        || /[.,]/.test(before) && /\d/.test(quote[pos - 2] || "")
        || /[.,]/.test(after) && /\d/.test(quote[pos + raw.length + 1] || ""))) { fullToken = true; break; }
      pos = quote.indexOf(raw, pos + raw.length);
    }
    if (!fullToken) { contains = false; reason ||= "numeric_fragment"; }
  }
  return start < 0 || !contains ? { state: "unverified" as const, start: null, end: null, reason }
    : { state: "located" as const, start, end: start + quote.length, reason: null };
}

function digest(text: string) {
  let a = 2166136261, b = 5381;
  for (const ch of text) { a = Math.imul(a ^ ch.charCodeAt(0), 16777619); b = Math.imul(b, 33) ^ ch.charCodeAt(0); }
  return `${a >>> 0}-${b >>> 0}`;
}
export function evidenceStamp(result: PublishedResult, source: EvidenceSource) {
  return digest(JSON.stringify([source.id, source.fileHash, source.kind, source.pages, result.studyId,
    result.objective, result.measure, evidenceFields.map(key => [key, result.fields[key]])]));
}

export function resultReadiness(result: PublishedResult, source: EvidenceSource) {
  const missing = evidenceFields.filter(key => locateField(source, result.fields[key], key).state === "missing");
  const unverified = evidenceFields.filter(key => locateField(source, result.fields[key], key).state === "unverified");
  const critical = missing.filter(key => key !== "uncertainty");
  const confirmed = result.sourceId === source.id && result.review.status === "confirmed" && result.review.contextConfirmed
    && (!missing.length || result.review.missingConfirmed) && !unverified.length
    && result.fields.value.raw !== null && !!result.fields.value.raw.trim()
    && result.review.stamp === evidenceStamp(result, source);
  return { missing, unverified, confirmed, completeForComparison: confirmed && !critical.length, interpretation: "human_review" as const };
}

export function editPublishedResult(result: PublishedResult, patch: Partial<Pick<PublishedResult, "studyId" | "objective" | "measure" | "fields">>): PublishedResult {
  return { ...result, ...patch, review: { status: "pending", contextConfirmed: false, missingConfirmed: false, stamp: "", reason: "" } };
}

export function confirmPublishedResult(result: PublishedResult, source: EvidenceSource, contextConfirmed: boolean, missingConfirmed: boolean): PublishedResult {
  const state = resultReadiness(result, source);
  if (result.sourceId !== source.id || !result.studyId.trim() || !result.objective.trim() || !contextConfirmed || state.unverified.length
    || (state.missing.length && !missingConfirmed) || !result.fields.value.raw?.trim()) throw Error("evidence_review_incomplete");
  return { ...result, review: { status: "confirmed", contextConfirmed, missingConfirmed, stamp: evidenceStamp(result, source), reason: "" } };
}

export function validEvidenceWorkspace(value: unknown): value is EvidenceWorkspace {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const w = value as EvidenceWorkspace;
  if (w.version !== 1 || !Array.isArray(w.sources) || w.sources.length > 12 || !w.sources.every(validEvidenceSource)
    || new Set(w.sources.map(source => source.id)).size !== w.sources.length || !Array.isArray(w.results) || w.results.length > 120
    || new Set(w.results.map(result => result?.id)).size !== w.results.length) return false;
  return w.results.every(result => {
    if (!result || !validId(result.id) || !validId(result.sourceId) || !short(result.studyId, 100) || !result.studyId.trim()
      || !short(result.objective, 1200) || !evidenceMeasures.includes(result.measure) || !(result.operationId === null || uuid(result.operationId))
      || !result.fields || !evidenceFields.every(field => validFieldEvidence(result.fields[field]))
      || result.extractionWarnings !== undefined && (!Array.isArray(result.extractionWarnings) || result.extractionWarnings.length > 8
        || !result.extractionWarnings.every(warning => short(warning, 500)))) return false;
    const source = w.sources.find(item => item.id === result.sourceId), review = result.review;
    if (!source || !review || !["pending", "confirmed", "rejected"].includes(review.status) || typeof review.contextConfirmed !== "boolean"
      || typeof review.missingConfirmed !== "boolean" || !short(review.stamp, 100) || !short(review.reason, 1000)) return false;
    if (review.status === "rejected" && !review.reason.trim()) return false;
    // A stale confirmation is retained for recovery but is never presented/exported as confirmed.
    return true;
  });
}

export function addEvidenceSource(workspace: EvidenceWorkspace, source: EvidenceSource): EvidenceWorkspace {
  if (!validEvidenceSource(source)) throw Error("source_invalid");
  const next = { ...workspace, sources: [...workspace.sources.filter(item => item.id !== source.id), source] };
  if (!validEvidenceWorkspace(next)) throw Error("evidence_limit");
  return next;
}

export function addPublishedResults(workspace: EvidenceWorkspace, rows: PublishedResult[]) {
  const ids = new Set(workspace.results.map(row => row.id));
  if (rows.some(row => ids.has(row.id))) throw Error("result_duplicate");
  const next = { ...workspace, results: [...workspace.results, ...rows] };
  if (!validEvidenceWorkspace(next)) throw Error("evidence_limit");
  return next;
}

export function confirmedEvidence(workspace: EvidenceWorkspace) {
  return workspace.results.filter(result => { const source = workspace.sources.find(item => item.id === result.sourceId); return source && resultReadiness(result, source).confirmed; });
}

export function evidenceBackup(workspace: EvidenceWorkspace) {
  if (!validEvidenceWorkspace(workspace)) throw Error("evidence_invalid");
  return JSON.stringify({ format: "researchhub-published-evidence", version: 1, workspace }, null, 2);
}

export function readEvidenceBackup(text: string): EvidenceWorkspace {
  if (new TextEncoder().encode(text).byteLength > evidenceBackupLimit) throw Error("evidence_limit");
  const value = JSON.parse(text);
  if (value?.format !== "researchhub-published-evidence" || value.version !== 1 || !validEvidenceWorkspace(value.workspace)) throw Error("evidence_invalid");
  // Imported author decisions are reviewed again; a file cannot attest a live human confirmation.
  return { ...value.workspace, results: value.workspace.results.map((row: PublishedResult) => editPublishedResult(row, {})) };
}
