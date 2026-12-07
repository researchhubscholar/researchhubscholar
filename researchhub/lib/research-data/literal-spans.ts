import { normalizeEvidence, type EvidenceSource, type FieldEvidence } from "./evidence";

export type LiteralSpanField = "timepoint" | "uncertainty";
export type LiteralSpan = { id: string; page: number; start: number; end: number; raw: string; kind: string; quote: string };
export type LiteralSpanIssue = { field: LiteralSpanField; page: number; raw: string; reason: "unreadable_temporal_span" };
export type LiteralSpanBank = { scope: string; timepoint: LiteralSpan[]; uncertainty: LiteralSpan[]; issues: LiteralSpanIssue[] };

// These patterns index printed text. They do not interpret a CI, assign a row,
// convert units, infer a missing bound or decide whether a number is an SD.
const number = String.raw`[+−–-]?\s*(?:\d+(?:[.,]\d+)?|\.\d+)(?:\s*%)?`;
const timeNumber = String.raw`[<>≤≥�]?\s*${number}`;
const unit = String.raw`(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|months?|mos?|years?|horas?|d[ií]as?|dias?|semanas?|mes(?:es)?|a[nñ]os?|anos?|min|h|d)`;
const join = String.raw`(?:\b(?:to|a|at[eé]|hasta)\b|[–—]|(?<=\d)-(?=[+−–-]?\d)|(?<=\d)\s+-\s+(?=[+−–-]?\d))`;
const boundary = String.raw`(?<![\p{L}\p{N}.,])`;
const ending = String.raw`(?![\p{L}\p{N}]|[.,]\d)`;

function citation(text: string, start: number, end: number) {
  return text.slice(Math.max(0, start - 110), Math.min(text.length, end + 110));
}

export function literalFieldSpans(source: EvidenceSource): LiteralSpanBank {
  // Bind compact per-field indexes to this exact source selection. This is a
  // stale-context checksum, not an authorization token or a scientific verdict.
  let a = 2166136261, b = 5381;
  const scopedText = JSON.stringify([source.id, source.fileHash, source.kind,
    source.pages.map(page => [page.page, normalizeEvidence(page.text)])]);
  for (let i = 0; i < scopedText.length; i++) { const ch = scopedText.charCodeAt(i); a = Math.imul(a ^ ch, 16777619); b = Math.imul(b, 33) ^ ch; }
  const bank: LiteralSpanBank = { scope: `ls1-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`, timepoint: [], uncertainty: [], issues: [] };
  for (const page of source.pages) {
    const text = normalizeEvidence(page.text), seen = new Set<string>();
    // The file digest binds the publication; this suffix also invalidates IDs
    // when the selected source text is edited without changing that digest.
    let digest = 2166136261;
    for (let i = 0; i < text.length; i++) digest = Math.imul(digest ^ text.charCodeAt(i), 16777619);
    const scope = `${source.fileHash.slice(0, 8)}${(digest >>> 0).toString(36)}`;
    const add = (field: LiteralSpanField, start: number, end: number, kind: string) => {
      while (start < end && /\s/.test(text[start])) start++;
      while (end > start && /\s/.test(text[end - 1])) end--;
      const raw = text.slice(start, end), key = `${field}:${start}:${end}`;
      if (!raw || raw.length > 300 || seen.has(key)) return;
      seen.add(key);
      bank[field].push({ id: `${field === "timepoint" ? "t" : "u"}:${scope}:${page.page}:${start}:${end - start}`,
        page: page.page, start, end, raw, kind, quote: citation(text, start, end) });
    };
    const collect = (pattern: RegExp, action: (start: number, end: number) => void) => {
      for (const match of text.matchAll(pattern)) action(match.index!, match.index! + match[0].length);
    };

    collect(new RegExp(String.raw`${boundary}${number}\s*(?:${join})\s*${number}${ending}`, "giu"), (a, b) => add("uncertainty", a, b, "printed_range"));
    collect(new RegExp(String.raw`[\[(]\s*${number}(?:\s*(?:${join}|[,;])\s*${number}){0,2}\s*[\])]`, "giu"), (a, b) => add("uncertainty", a, b, "printed_brackets"));
    collect(new RegExp(String.raw`±\s*${number}${ending}`, "giu"), (a, b) => add("uncertainty", a, b, "printed_plus_minus"));
    // Explicit standalone dispersion labels in prose. Keep the exact number;
    // the selected quote retains its label rather than synthesizing "SD = ...".
    for (const match of text.matchAll(new RegExp(String.raw`\b(?:SD|SE|DP|EP|standard deviation|standard error|desvio padr[aã]o|desviaci[oó]n est[aá]ndar)\s*(?:[=:]\s*)?(${number})${ending}`, "giu"))) {
      const raw = match[1], at = match.index! + match[0].lastIndexOf(raw);
      add("uncertainty", at, at + raw.length, "printed_dispersion");
    }

    // Find whole temporal ranges first. Their interior is never offered as a
    // shortened timepoint, particularly when one of the comparison glyphs is lost.
    const ranges: { start: number; end: number; damaged: boolean }[] = [];
    const rangePatterns = [
      new RegExp(String.raw`${boundary}${timeNumber}\s*${unit}\b\s*${join}\s*${timeNumber}\s*${unit}\b`, "giu"),
      new RegExp(String.raw`${boundary}${timeNumber}\s*${join}\s*${timeNumber}\s*${unit}\b`, "giu"),
    ];
    for (const pattern of rangePatterns) collect(pattern, (a, b) => {
      const raw = text.slice(a, b).trim(), damaged = raw.includes("�");
      ranges.push({ start: a, end: b, damaged });
      if (damaged) {
        if (!bank.issues.some(issue => issue.page === page.page && issue.raw === raw)) bank.issues.push({ field: "timepoint", page: page.page, raw: raw.slice(0, 300), reason: "unreadable_temporal_span" });
      } else add("timepoint", a, b, "printed_time_range");
    });
    const addTime = (a: number, b: number, kind: string) => {
      if (ranges.some(range => a < range.end && b > range.start)) return;
      const raw = text.slice(a, b).trim();
      if (raw.includes("�")) {
        if (!bank.issues.some(issue => issue.page === page.page && issue.raw === raw)) bank.issues.push({ field: "timepoint", page: page.page, raw: raw.slice(0, 300), reason: "unreadable_temporal_span" });
        return;
      }
      add("timepoint", a, b, kind);
    };
    collect(new RegExp(String.raw`${boundary}${timeNumber}[\s-]*${unit}\b`, "giu"), (a, b) => addTime(a, b, "printed_duration"));
    collect(new RegExp(String.raw`(?<![\p{L}\p{N}-])(?:week|month|day|hour|semana|mes|m[eê]s|dia|d[ií]a|hora)s?\s+${timeNumber}${ending}`, "giu"), (a, b) => addTime(a, b, "printed_visit"));
    collect(/\bT\s*\d+\b/g, (a, b) => addTime(a, b, "printed_visit"));
    collect(/\b(?:baseline|basal|pre[ -]?intervention|post[ -]?intervention|pre[ -]?treatment|post[ -]?treatment|follow[ -]?up|immediate[ -]term|short[ -]term|medium[ -]term|intermediate[ -]term|long[ -]term|p[oó]s[ -]?interven[cç][aã]o|pr[eé][ -]?interven[cç][aã]o|posintervenci[oó]n|seguimiento|seguimento|alta)\b/giu, (a, b) => addTime(a, b, "printed_label"));
  }
  bank.uncertainty = bank.uncertainty.filter(span => !bank.uncertainty.some(other => other.page === span.page
    && other.start <= span.start && other.end >= span.end && (other.start < span.start || other.end > span.end)));
  if (bank.timepoint.length + bank.uncertainty.length > 512) throw Error("Há muitos intervalos ou momentos nestas páginas. Selecione menos páginas para extrair com IA.");
  for (const key of ["timepoint", "uncertainty"] as const) bank[key].sort((a, b) => a.page - b.page || a.start - b.start || b.end - a.end);
  return bank;
}

export function literalSpanEvidence(span: LiteralSpan): FieldEvidence {
  return { raw: span.raw, page: span.page, quote: span.quote };
}
