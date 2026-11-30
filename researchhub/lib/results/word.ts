import { intlLocale } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { statCopy, statText } from "../i18n/statistics-copy";
import { adjustedData, adjustedTest, adjustedNote, adjustedCoefficientRows, adjustedSummaryRows, adjustedNarrative } from "../clinical/adjusted";
import { repeatedData, repeatedTest, repeatedNote, repeatedNarrative, repeatedResultRows } from "../clinical/repeated";
import { pairedData, pairedTest, pairedResultRows, pairedNarrative, pairedNote } from "../clinical/paired";
import { followupNote, followupProfile, followupSummary, validFollowup } from "../clinical/followup";
import { comparisonData, comparisonNarrative } from "../clinical/comparison";
import { assertAnalysisKinds } from "../clinical/collection";
import { profileRows, selectionCounts, collectionSelectionFlow } from "../clinical/summary";
import { describe, type ResultsWorkspace } from "./data";
import { analyze, analysisRows, analysisTable } from "./inference";
import type { WordBlock } from "../exports/ooxml";

export type ExportFigure = { bytes: Uint8Array; width: number; height: number };
export function resultsWordBlocks(workspace: ResultsWorkspace, figure?: ExportFigure | null, locale:Locale="pt-BR"): WordBlock[] {
const copy=(source:string)=>statCopy(locale,source);
const format=(value:unknown)=>typeof value==="number"?value.toLocaleString(intlLocale(locale),{maximumSignificantDigits:6}):value;
  const blocks: WordBlock[] = [];
  const timeline = workspace.caseTimeline?.filter(item => [item.moment,item.event,item.finding,item.evolution].some(text => text.trim()));
  if (timeline?.length) blocks.push(
    { text: locale === "es" ? "Cronología del caso" : "Linha do tempo do caso", heading: true },
    { table: [locale === "es" ? ["Momento","Evento","Hallazgo","Evolución"] : ["Momento","Evento","Achado","Evolução"],
      ...timeline.map(item => [item.moment,item.event,item.finding,item.evolution])] },
  );
  const stats = describe(workspace.dataset);
  if (workspace.collection) {
    const collection = workspace.collection, counts = selectionCounts(collection);
    blocks.push({ text: copy("Estudo com dados próprios · coleta e seleção"), heading: true },
      { text: statText(locale,"Unidade de observação: um participante por código. População: {0}. Período: {1}.",collection.population || copy("A definir"),collection.period || copy("A definir")) },
      { text: statText(locale,"Inclusão: {0}. Exclusão: {1}.",collection.inclusion || copy("A definir"),collection.exclusion || copy("A definir")) },
      { text: statText(locale,"{0} registros; {1} incluídos; {2} excluídos; {3} pendentes. Somente os incluídos compõem a tabela e as análises.",counts.total,counts.included,counts.excluded,counts.pending) });
    if (counts.included) blocks.push({ text: copy("Tabela 1  Perfil dos participantes incluídos"), heading: true }, { table: profileRows(collection,locale) },
      { text: copy("Percentuais calculados sobre os valores informados de cada variável. Ausências são apresentadas separadamente. DP amostral; não se aplica a um único valor. Dados descritivos não demonstram causalidade.") });
  }
  if (stats.length && !workspace.collection) {
    blocks.push({ text: copy("Tabela 1  Caracterização dos dados"), heading: true }, { table: [
      [copy("Variável"), "Tipo", copy("N válido"), "Ausentes", copy("Categorias")],
      ...stats.map(s => [s.column, s.type, s.n, s.missing, s.unique]),
    ] });
    const numeric = stats.filter(s => s.type === "Numérica");
    if (numeric.length) blocks.push({ text: copy("Tabela 2  Resumo das variáveis numéricas"), heading: true }, { table: [
      [copy("Variável"), copy("Média"), "Mediana", copy("DP amostral"), copy("Mínimo"), copy("Máximo")],
      ...numeric.map(s => [s.column, s.mean, s.median, s.sd ?? "—", s.min, s.max].map(format)),
    ] });
    blocks.push({ text: copy("Dados salvos pelo pesquisador. Células vazias foram excluídas dos cálculos; DP representa o desvio-padrão amostral.") });
  }
  if (workspace.collection && workspace.comparison) {
    try {
      const comparison = comparisonData(workspace.collection,workspace.comparison,locale);
      blocks.push({ text: copy("Comparação entre grupos"), heading: true }, { table: comparison.rows }, { text: comparison.note });
      if (workspace.comparison.analysis) {
        const result = analyze(comparison.dataset, workspace.comparison.analysis);
        blocks.push({ text: copy("Análise da comparação selecionada"), heading: true }, { table: [["Medida", "Valor"], ...analysisRows(result,locale).filter(row=>row[0]!=="Motor").map(row => row.map(format))] }, { text: copy("Texto sugerido para revisão"), heading: true }, { text: comparisonNarrative(result,locale) });
      }
    } catch (error) { blocks.push({ text: statText(locale,"Comparação: {0}",error instanceof Error ? copy(error.message) : copy("revise os grupos.")) }); }
  }
  if (workspace.collection && workspace.followup && validFollowup(workspace.followup, workspace.collection)) {
    blocks.push({ text: copy("Acompanhamento dos participantes por visitas"), heading: true }, { table: followupSummary(workspace.followup,workspace.collection,locale) },
      { text: copy("Medidas descritivas por momento"), heading: true }, { table: followupProfile(workspace.followup,workspace.collection,locale) }, { text: copy(followupNote) });
  }
  if (workspace.collection && workspace.followup && workspace.paired) {
    try {
      const data = pairedData(workspace.collection,workspace.followup,workspace.paired,locale);
      blocks.push({ text: statText(locale,"Comparação antes/depois · {0}{1}",data.field.label,data.field.unit ? ` (${data.field.unit})` : ""), heading: true }, { table: data.selection }, { table: data.rows }, { text: copy(pairedNote) });
      try { const result = pairedTest(data, workspace.paired); blocks.push({ text: copy("Teste t pareado"), heading: true }, { table: pairedResultRows(result,locale) }, { text: copy("Texto sugerido para revisão"), heading: true }, { text: pairedNarrative(data,result,locale) }); }
      catch (error) { blocks.push({ text: statText(locale,"Teste pareado não calculado: {0}",error instanceof Error ? copy(error.message) : copy("Revise os dados.")) }); }
    } catch (error) { blocks.push({ text: statText(locale,"Comparação pareada não incluída: {0}",error instanceof Error ? copy(error.message) : copy("Revise a seleção.")) }); }
  }
  if (workspace.collection && workspace.followup && workspace.repeated) {
    try {
      const data = repeatedData(workspace.collection,workspace.followup,workspace.repeated,locale);
      blocks.push({ text: statText(locale,"Análise de vários momentos · {0}{1}",data.field.label,data.field.unit ? ` (${data.field.unit})` : ""), heading: true }, { table: data.selection }, { table: data.missingRows }, { text: copy("Ausências por momento podem se sobrepor; não somar para obter exclusões.") }, { table: data.rows }, { text: copy(repeatedNote) });
      try { const r = repeatedTest(data, workspace.repeated); blocks.push({ text: copy("ANOVA de medidas repetidas · Greenhouse–Geisser"), heading: true }, { table: repeatedResultRows(r,locale) }, { text: copy("Texto sugerido para revisão"), heading: true }, { text: repeatedNarrative(data,r,locale) }); }
      catch (e) { blocks.push({ text: statText(locale,"ANOVA de medidas repetidas não calculada: {0}",e instanceof Error ? copy(e.message) : copy("Revise os dados.")) }); }
    } catch (e) { blocks.push({ text: statText(locale,"Análise de vários momentos não incluída: {0}",e instanceof Error ? copy(e.message) : copy("Revise a seleção.")) }); }
  }
  if (workspace.collection && workspace.adjusted) {
    try {
      const data = adjustedData(workspace.collection,workspace.adjusted,locale);
      blocks.push({ text: statText(locale,"Análise ajustada · {0}",data.outcome.label), heading: true }, { table: data.selection }, { table: data.dictionary }, { table: data.missingRows }, { text: copy("As ausências por variável podem se sobrepor; não somar para obter exclusões.") }, { text: copy(adjustedNote) });
      try { const r = adjustedTest(data, workspace.adjusted); blocks.push({ text: copy("Regressão linear ajustada"), heading: true }, { table: adjustedCoefficientRows(r,locale) }, { table: adjustedSummaryRows(r,locale) }, { text: copy("Texto sugerido para revisão"), heading: true }, { text: adjustedNarrative(data,r,locale) }); }
      catch (e) { blocks.push({ text: statText(locale,"Inferência ajustada não calculada: {0}",e instanceof Error ? copy(e.message) : copy("Revise o modelo.")) }); }
    } catch (e) { blocks.push({ text: statText(locale,"Modelo ajustado não incluído: {0}",e instanceof Error ? copy(e.message) : copy("Revise a seleção.")) }); }
  }
  if (figure) blocks.push({ image: figure.bytes, width: 560, height: figure.height / figure.width * 560,
    caption: statText(locale,"Figura 1. {0}. Fonte: dados salvos pelo pesquisador.",workspace.figure.caption || workspace.figure.title || workspace.figure.column) });
  if (workspace.analysis) {
    try {
      assertAnalysisKinds(workspace.collection ? Object.fromEntries(workspace.collection.fields.map(field => [field.label, field.kind])) : undefined, workspace.analysis);
      const result = analyze(workspace.dataset, workspace.analysis);
      blocks.push({ text: copy("Análise estatística"), heading: true }, { table: [["Medida", "Valor"], ...analysisRows(result,locale).filter(row=>row[0]!=="Motor").map(row => row.map(format))] });
      if (result.table) blocks.push({ text: workspace.analysis.kind === "chi2" ? copy("Tabela de contingência") : copy("Resumo por grupo"), heading: true }, { table: analysisTable(result,locale)!.map(row => row.map(format)) });
      blocks.push({ text: copy("Análise exploratória sem correção para comparações múltiplas. O valor de p não mede importância clínica. Revise os pressupostos e a interpretação com o orientador.") });
    } catch (error) {
      blocks.push({ text: statText(locale,"Análise estatística não incluída: {0}",error instanceof Error ? copy(error.message) : copy("confira os dados e os pressupostos.")) });
    }
  }
  if (workspace.notes.trim()) blocks.push({ text: copy("Notas de interpretação"), heading: true }, { text: workspace.notes });
  // Do not present the empty default stages as actual selection results.
  const selection=workspace.collection?collectionSelectionFlow(workspace.collection,locale):workspace.flow;
  if (selection.some(step => step.count > 0)) blocks.push({ text: copy("Fluxo de seleção"), heading: true },
    { table: [[copy("Etapa"), "N"], ...selection.map(step => [step.label, step.count])] });
  return blocks;
}
