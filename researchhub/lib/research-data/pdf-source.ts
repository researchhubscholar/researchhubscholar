import { normalizeEvidence, validEvidenceSource, type EvidenceSource } from "./evidence";

export const evidencePdfLimits = { bytes: 10 * 1024 * 1024, pages: 40, characters: 18000 };
async function sha256(bytes: ArrayBuffer) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function extractPdfEvidence(file: Blob & { name?: string }, options: { first: number; last: number; title?: string; articleId?: string; doi?: string }) {
  if (file.size > evidencePdfLimits.bytes || file.size < 8 || await file.slice(0, 5).text() !== "%PDF-") throw Error("pdf_invalid");
  const { first, last } = options;
  if (![first, last].every(Number.isInteger) || first < 1 || last < first || last - first + 1 > evidencePdfLimits.pages || last > 2000) throw Error("pdf_range");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const bytes = await file.arrayBuffer(), hash = await sha256(bytes.slice(0));
  const task = pdfjs.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true, useSystemFonts: false });
  try {
    const doc = await task.promise;
    if (doc.numPages > 2000 || first > doc.numPages) throw Error("pdf_range");
    let remaining = evidencePdfLimits.characters, clipped = false, blank = false;
    const pages: EvidenceSource["pages"] = [];
    for (let index = first; index <= Math.min(last, doc.numPages) && remaining > 0; index++) {
      const page = await doc.getPage(index), content = await page.getTextContent();
      const text = normalizeEvidence(content.items.map(item => "str" in item ? item.str : "").join(" "));
      page.cleanup();
      if (!text) { blank = true; continue; }
      clipped ||= text.length > remaining;
      const selected = text.slice(0, remaining);
      pages.push({ page: index, text: selected }); remaining -= selected.length;
    }
    if (pages.reduce((n, page) => n + page.text.length, 0) < 100) throw Error("pdf_no_text");
    const source: EvidenceSource = { id: `pdf:${hash}:${pages[0].page}-${pages.at(-1)!.page}:${pages.reduce((n, page) => n + page.text.length, 0)}`, kind: "pdf", title: (options.title?.trim() || file.name || "PDF").slice(0, 500),
      filename: (file.name || "artigo.pdf").slice(0, 250), fileHash: hash, articleId: options.articleId || null, doi: options.doi || "",
      totalPages: doc.numPages, partial: first !== 1 || pages.length !== doc.numPages || clipped || blank, pages };
    if (!validEvidenceSource(source)) throw Error("source_invalid");
    return source;
  } finally { await task.destroy(); }
}

export async function abstractEvidence(article: { id: string; title: string; abstract: string; doi?: string | null }): Promise<EvidenceSource> {
  const text = normalizeEvidence(article.abstract).slice(0, 18000);
  if (text.length < 40) throw Error("abstract_missing");
  const hash = await sha256(new TextEncoder().encode(text).buffer);
  return { id: `abstract:${hash}`, kind: "abstract", title: article.title.slice(0, 500), filename: "", fileHash: hash,
    articleId: article.id, doi: article.doi || "", totalPages: 1, partial: true, pages: [{ page: 0, text }] };
}
