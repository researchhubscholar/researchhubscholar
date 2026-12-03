import { describe, numeric } from "../results/data";

/** V1 contract for the synthetic prototype; never a patient-level conversion of published data. */
export type Objective = { id: string; label: string; timepoint: string };
export type ReportedValue = {
  group: string; timepoint: string; metric: "mean"; value: number | null;
  unit: string; denominator: number | null;
};
export type SourceDocument = { id: string; studyId: string; title: string; version: string; synthetic: true };
export type SourceCell = ReportedValue & {
  id: string; documentId: string; objectiveId: string; outcome: string;
  page: number; table: string; row: string; column: string; quote: string;
};
export type ReviewResult = ReportedValue & {
  id: string; studyId: string; cellId: string; objectiveId: string; outcome: string;
  review: "pending" | "approved" | "rejected";
  reviewedAgainst?: string; reason?: string;
};
export type ReviewSample = {
  kind: "published_aggregate"; objectives: Objective[];
  documents: SourceDocument[]; cells: SourceCell[]; results: ReviewResult[];
};
export type ReviewIssue = "source" | "context" | "group" | "timepoint" | "metric" | "value" | "unit" | "denominator";
const reportedFields = ["group", "timepoint", "metric", "value", "unit", "denominator"] as const;

function sourceSignature(result: ReviewResult, sample: ReviewSample) {
  const cell = sample.cells.find(item => item.id === result.cellId);
  const doc = sample.documents.find(item => item.id === cell?.documentId);
  return JSON.stringify([doc?.id, doc?.version, doc?.studyId, cell]);
}

export function reviewIssues(result: ReviewResult, sample: ReviewSample): ReviewIssue[] {
  const cell = sample.cells.find(item => item.id === result.cellId);
  const doc = sample.documents.find(item => item.id === cell?.documentId);
  if (!cell || !doc || !cell.quote.trim() || !Number.isInteger(cell.page) || cell.page < 1) return ["source"];
  const issues: ReviewIssue[] = [];
  if (doc.studyId !== result.studyId || cell.objectiveId !== result.objectiveId || cell.outcome !== result.outcome) issues.push("context");
  for (const field of reportedFields) if (result[field] !== cell[field]) issues.push(field);
  if (result.value === null || !Number.isFinite(result.value)) issues.push("value");
  if (!Number.isSafeInteger(result.denominator) || result.denominator === null || result.denominator <= 0) issues.push("denominator");
  if (!result.unit.trim()) issues.push("unit");
  return [...new Set(issues)];
}

export function isApproved(result: ReviewResult, sample: ReviewSample) {
  return result.review === "approved" && !reviewIssues(result, sample).length
    && result.reviewedAgainst === sourceSignature(result, sample);
}

export function decideReview(sample: ReviewSample, id: string, decision: "approved" | "rejected", reason = ""): ReviewSample {
  const row = sample.results.find(result => result.id === id);
  if (!row) throw Error("result_missing");
  if (decision === "approved" && reviewIssues(row, sample).length) throw Error("review_incomplete");
  if (decision === "rejected" && !reason.trim()) throw Error("reason_required");
  return { ...sample, results: sample.results.map(result => result.id === id
    ? { ...result, review: decision, reviewedAgainst: decision === "approved" ? sourceSignature(result, sample) : undefined, reason: reason.trim() }
    : result) };
}

export function editReview(sample: ReviewSample, id: string, patch: Partial<ReportedValue>): ReviewSample {
  if (!sample.results.some(result => result.id === id)) throw Error("result_missing");
  return { ...sample, results: sample.results.map(result => result.id === id
    ? { ...result, ...patch, review: "pending", reviewedAgainst: undefined, reason: undefined } : result) };
}

export function applySourceValues(sample: ReviewSample, id: string): ReviewSample {
  const result = sample.results.find(item => item.id === id);
  const cell = sample.cells.find(item => item.id === result?.cellId);
  if (!result || !cell) throw Error("source_missing");
  return editReview(sample, id, Object.fromEntries(reportedFields.map(field => [field, cell[field]])));
}

export function reviewSummary(sample: ReviewSample, objectiveId?: string) {
  const rows = sample.results.filter(row => !objectiveId || row.objectiveId === objectiveId);
  const approved = rows.filter(row => isApproved(row, sample));
  return {
    documents: sample.documents.length, studies: new Set(sample.documents.map(doc => doc.studyId)).size,
    approved, pending: rows.filter(row => !isApproved(row, sample) && row.review !== "rejected").length,
    rejected: rows.filter(row => row.review === "rejected").length,
    contributingStudies: new Set(approved.map(row => row.studyId)).size,
  };
}

export type RecordValues = { code: string; group: string; wait: string; age: string };
export type SampleRecord = {
  id: string; sourceRow: number; original: RecordValues; values: RecordValues;
  review: "pending" | "approved" | "excluded"; reason: string;
};
export type CollectionSample = {
  kind: "individual_records"; revision: number; source: { name: string; version: string; synthetic: true };
  records: SampleRecord[];
};
export type QualityIssue = { recordId: string; field: keyof RecordValues; code: "duplicate" | "code" | "group" | "range" | "missing"; severity: "block" | "missing" };

export function qualityIssues(sample: CollectionSample): QualityIssue[] {
  const active = sample.records.filter(row => row.review !== "excluded");
  const counts = new Map<string, number>();
  active.forEach(row => { const code = row.values.code.trim().toUpperCase(); counts.set(code, (counts.get(code) || 0) + 1); });
  return active.flatMap(row => {
    const issues: QualityIssue[] = [];
    const add = (field: keyof RecordValues, code: QualityIssue["code"], severity: QualityIssue["severity"] = "block") => issues.push({ recordId: row.id, field, code, severity });
    if (!/^P\d{3}$/.test(row.values.code)) add("code", "code");
    if ((counts.get(row.values.code.trim().toUpperCase()) || 0) > 1) add("code", "duplicate");
    if (!["1", "2"].includes(row.values.group)) add("group", "group");
    for (const field of ["wait", "age"] as const) {
      if (!row.values[field].trim()) { add(field, "missing", "missing"); continue; }
      const value = numeric(row.values[field]);
      if (value === null || value < (field === "age" ? 18 : 0) || value > (field === "age" ? 100 : 600)) add(field, "range");
    }
    return issues;
  });
}

export function editRecord(sample: CollectionSample, id: string, patch: Partial<RecordValues>): CollectionSample {
  if (!sample.records.some(row => row.id === id)) throw Error("record_missing");
  // An edit can introduce a duplicate affecting another row: re-review the whole active base.
  return { ...sample, revision: sample.revision + 1, records: sample.records.map(row => ({
    ...row, values: row.id === id ? { ...row.values, ...patch } : row.values,
    review: row.review === "excluded" ? "excluded" : "pending",
  })) };
}

export function excludeRecord(sample: CollectionSample, id: string, reason: string): CollectionSample {
  if (!reason.trim() || !sample.records.some(row => row.id === id)) throw Error("exclusion_invalid");
  return { ...sample, revision: sample.revision + 1, records: sample.records.map(row => ({
    ...row, review: row.id === id ? "excluded" : row.review === "excluded" ? "excluded" : "pending",
    reason: row.id === id ? reason.trim() : row.reason,
  })) };
}

export function confirmCollection(sample: CollectionSample, missingnessConfirmed: boolean): CollectionSample {
  const issues = qualityIssues(sample);
  if (issues.some(issue => issue.severity === "block") || (issues.length && !missingnessConfirmed)) throw Error("quality_incomplete");
  if (!sample.records.some(row => row.review !== "excluded")) throw Error("empty_collection");
  return { ...sample, revision: sample.revision + 1, records: sample.records.map(row => ({ ...row, review: row.review === "excluded" ? "excluded" : "approved" })) };
}

export type AnalysisSnapshot = {
  kind: "calculated_descriptive"; sourceVersion: string; inputRevision: number; engine: "researchhub.describe.v1";
  total: number; excluded: number; recordIds: string[]; rowSources: { recordId: string; sourceRow: number }[];
  groups: { group: string; total: number; n: number; missing: number; mean: number | null; sd: number | null; median: number | null }[];
};

export function runDescriptive(sample: CollectionSample): AnalysisSnapshot {
  if (sample.records.some(row => row.review === "pending") || qualityIssues(sample).some(issue => issue.severity === "block")) throw Error("collection_unreviewed");
  const approved = sample.records.filter(row => row.review === "approved");
  if (!approved.length) throw Error("empty_collection");
  const groups = ["1", "2"].map(group => {
    const rows = approved.filter(row => row.values.group === group);
    const summary = describe({ columns: ["wait"], rows: rows.map(row => [row.values.wait]) })[0];
    return { group, total: rows.length, n: summary.n, missing: summary.missing, mean: summary.mean, sd: summary.sd, median: summary.median };
  });
  return { kind: "calculated_descriptive", sourceVersion: sample.source.version, inputRevision: sample.revision,
    engine: "researchhub.describe.v1", total: sample.records.length, excluded: sample.records.length - approved.length,
    recordIds: approved.map(row => row.id), rowSources: approved.map(row => ({ recordId: row.id, sourceRow: row.sourceRow })), groups };
}

export function isCurrent(snapshot: AnalysisSnapshot | null, sample: CollectionSample) {
  return snapshot !== null && snapshot.inputRevision === sample.revision && snapshot.sourceVersion === sample.source.version;
}
