const fields = ["theme", "question", "objective", "studyType", "population", "outcome", "hypothesis", "inclusion", "exclusion", "variables", "methods", "analysis", "ethics", "manuscript"] as const;
export type TransferDraft = Partial<Record<typeof fields[number], string>>;
export type TransferOrigin = {
  sourceType: "idea";
  sourceKey: string;
  ideaVersionId?: string;
  seriesId?: string;
  generationId?: string;
  language?: "pt-BR" | "en" | "es";
  radarQuery?: string;
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function transferKey(ownerId: string | null, token: string) {
  if (!uuid.test(token)) throw new Error("Identificador de proposta inválido. Volte ao Ideias para preparar a proposta novamente.");
  return `researchhub-scholar-idea:${ownerId || "guest"}:${token}`;
}
export function readIdeaTransfer(storage: Pick<Storage, "getItem">, ownerId: string | null, token: string) {
  const raw = storage.getItem(transferKey(ownerId, token));
  if (!raw || raw.length > 250000) throw new Error("Proposta não encontrada nesta conta ou neste navegador. Volte ao Ideias para prepará-la novamente.");
  const data = JSON.parse(raw);
  if (data.ownerId !== ownerId || !data.draft || typeof data.draft !== "object") throw new Error("Esta proposta não pertence à conta atual.");
  const draft: TransferDraft = {};
  for (const field of fields) {
    if (typeof data.draft[field] === "string") {
      if (data.draft[field].length > (field === "manuscript" ? 100000 : 30000)) throw new Error("A proposta está muito extensa. Reduza os textos no Ideias antes de transferir.");
      draft[field] = data.draft[field];
    }
  }
  if (!draft.theme?.trim()) throw new Error("A proposta precisa de um tema válido.");
  const referenceIds: string[] = Array.isArray(data.referenceIds) ? Array.from(new Set<string>(data.referenceIds.filter((id: unknown) => typeof id === "string" && uuid.test(id)))).slice(0, 10) : [];
  const rawOrigin = data.origin && typeof data.origin === "object" ? data.origin as Record<string, unknown> : null;
  let origin: TransferOrigin | null = null;
  if (rawOrigin && rawOrigin.sourceType === "idea" && typeof rawOrigin.sourceKey === "string" && rawOrigin.sourceKey.length >= 8 && rawOrigin.sourceKey.length <= 200) {
    origin = {
      sourceType: "idea",
      sourceKey: rawOrigin.sourceKey,
      ideaVersionId: typeof rawOrigin.ideaVersionId === "string" && uuid.test(rawOrigin.ideaVersionId) ? rawOrigin.ideaVersionId : undefined,
      seriesId: typeof rawOrigin.seriesId === "string" && uuid.test(rawOrigin.seriesId) ? rawOrigin.seriesId : undefined,
      generationId: typeof rawOrigin.generationId === "string" && uuid.test(rawOrigin.generationId) ? rawOrigin.generationId : undefined,
      language: rawOrigin.language === "en" || rawOrigin.language === "es" ? rawOrigin.language : "pt-BR",
      radarQuery: typeof rawOrigin.radarQuery === "string" ? rawOrigin.radarQuery.slice(0, 2000) : undefined,
    };
  }
  return { draft, referenceIds, origin };
}

/** Split only explicit paired headings; preserve the complete original otherwise. */
export function splitEligibility(value: string) {
  const headings = [...value.matchAll(/(?:^|[;\n.]\s*)(?:(?:crit[eé]rios?|criterios|criteria)\s+(?:de\s+)?)?(inclus[aã]o|inclusi[oó]n|inclusion|exclus[aã]o|exclusi[oó]n|exclusion)\s*:\s*|(?:^|[;\n.]\s*)(incluir|excluir|include|exclude)\s*:?\s+/gi)];
  if (headings.length !== 2 || value.slice(0, headings[0].index).trim()) return { inclusion: value, exclusion: "" };
  const type = (match: RegExpMatchArray) => /^(?:in|incl)/i.test(match[1] || match[2]) ? "inclusion" : "exclusion";
  if (type(headings[0]) === type(headings[1])) return { inclusion: value, exclusion: "" };
  const result = { inclusion: "", exclusion: "" };
  headings.forEach((heading, index) => { result[type(heading)] = value.slice(heading.index! + heading[0].length, headings[index + 1]?.index).trim(); });
  return result.inclusion && result.exclusion ? result : { inclusion: value, exclusion: "" };
}
