import type { AuditEvidence, AuditFinding, AuditSource, ManuscriptAuditSection } from "./manuscript-coherence";

export type AuditCheck = { id: string; claimField: ManuscriptAuditSection; finding: AuditFinding };
type Language = "pt-BR" | "es" | "en";
const words: Record<string, number> = {
  zero:0,um:1,uma:1,uno:1,una:1,one:1,dois:2,duas:2,dos:2,two:2,
  tres:3,three:3,quatro:4,cuatro:4,four:4,cinco:5,five:5,seis:6,six:6,
  sete:7,siete:7,seven:7,oito:8,ocho:8,eight:8,nove:9,nueve:9,nine:9,
  dez:10,diez:10,ten:10,onze:11,once:11,eleven:11,doze:12,doce:12,twelve:12,
};
const numberToken = "(?:\\d+(?:[.,]\\d+)?|zero|um|uma|uno|una|one|dois|duas|dos|two|tr[eêé]s|three|quatro|cuatro|four|cinco|five|seis|six|sete|siete|seven|oito|ocho|eight|nove|nueve|nine|dez|diez|ten|onze|once|eleven|doze|doce|twelve)";
const numeric = (text: string) => words[text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")] ?? Number(text.replace(",", "."));
const sentences = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean);
const negative = (text: string) => /\b(n[aã]o|nunca|sem|not|cannot|without|sin)\b/i.test(text);
const text = (language: Language, pt: string, es: string, en: string) => language === "es" ? es : language === "en" ? en : pt;
const quote = (field: ManuscriptAuditSection, sentence: string): AuditEvidence | null =>
  sentence.length >= 15 && sentence.length <= 250 ? {origin:"section",field,quote:sentence} : null;

/** Deliberately narrow textual checks. They abstain on ambiguous totals, missing
 * denominators and long passages; they never infer clinical effects or edit data. */
export function deterministicAuditChecks(source: AuditSource, requestedLanguage = "pt-BR"): AuditCheck[] {
  const language: Language = requestedLanguage === "es" || requestedLanguage === "en" ? requestedLanguage : "pt-BR";
  const checks: AuditCheck[] = [];
  const add = (id: string, claimField: ManuscriptAuditSection, title: string, explanation: string,
    recommendation: string, passages: (AuditEvidence | null)[], category: AuditFinding["category"] = "consistency") => {
    if(passages.some(p=>!p) || checks.some(c=>c.id===id)) return;
    checks.push({id,claimField,finding:{level:"critical",category,title,explanation,recommendation,evidence:passages as AuditEvidence[]}});
  };
  const claims = (["abstract","discussion","conclusion"] as const).flatMap(field=>sentences(source.sections[field]).map(sentence=>({field,sentence})));
  for(const {field,sentence} of claims) {
    // A percentage is checked only when its initial denominator and the pair of
    // values occur explicitly in the same assertion. No denominator is guessed.
    const pair = new RegExp(`\\b(?:de|from)\\s+(${numberToken})\\s+(?:para|a|to)\\s+(${numberToken})\\b`,"i").exec(sentence);
    const percentage = /(-?\d+(?:[.,]\d+)?)\s*%/.exec(sentence);
    const initialBase = /(?:valor|contagem|recuento|value|count)?\s*(?:inicial|initial|baseline)|em rela[cç][aã]o (?:ao|à).*inicial/i.test(sentence);
    const increase = /aumento|incremento|increase|ganho relativo/i.test(sentence);
    const decrease = /redu[cç][aã]o|diminui[cç][aã]o|disminuci[oó]n|decrease|reduction/i.test(sentence);
    if(pair && percentage && initialBase && (increase || decrease) && !negative(sentence)) {
      const before=numeric(pair[1]), after=numeric(pair[2]), stated=numeric(percentage[1]);
      if(before>0 && Number.isFinite(after) && (increase ? after>=before : after<=before)) {
        const expected=(increase ? after-before : before-after)/before*100;
        const precision=(percentage[1].split(/[.,]/)[1]||"").length;
        const tolerance=.5*10**(-precision)+1e-8;
        if(Math.abs(expected-stated)>tolerance) {
          const value=new Intl.NumberFormat(language==="pt-BR"?"pt-BR":language,{maximumFractionDigits:4});
          const calculation=`(${value.format(increase?after:before)} − ${value.format(increase?before:after)}) / ${value.format(before)} × 100 = ${value.format(expected)}%`;
          add("relative-change",field,
            text(language,"Variação percentual incompatível com a base inicial","Variación porcentual incompatible con la base inicial","Percentage change conflicts with the initial denominator"),
            text(language,`O trecho declara ${value.format(stated)}%, mas a conta com o valor inicial é ${calculation}. A diferença absoluta e a variação relativa são medidas distintas.`,`El pasaje declara ${value.format(stated)}%, pero con la base inicial el cálculo es ${calculation}. La diferencia absoluta y la variación relativa son medidas distintas.`,`The passage states ${value.format(stated)}%, but using the initial denominator gives ${calculation}. Absolute difference and relative change are different measures.`),
            text(language,"Conferir os valores e o denominador; corrigir o percentual ou manter somente a diferença absoluta. A conta não demonstra benefício clínico.","Revisar los valores y el denominador; corregir el porcentaje o mantener solo la diferencia absoluta. El cálculo no demuestra beneficio clínico.","Check the values and denominator; correct the percentage or retain the absolute difference. This calculation does not demonstrate clinical benefit."),[quote(field,sentence)],"results");
        }
      }
    }
  }

  const study = new RegExp(`\\b(${numberToken})\\s+(?:estudos|estudios|studies)\\b`,"gi");
  const totalContext = /reuni|inclu[ií]|s[ií]ntese|s[ií]ntesis|represent|correspond|synthesi|included|comprised/i;
  const totals: {n:number;field:ManuscriptAuditSection;sentence:string}[]=[];
  for(const field of ["results"] as const) for(const sentence of sentences(source.sections[field])) {
    if(!totalContext.test(sentence) || negative(sentence)) continue;
    for(const m of sentence.matchAll(study)) {
      const n=numeric(m[1]);
      // A proportion such as three of four studies is not a total declaration.
      if(/(?:de|of|entre|among)\s*$/i.test(sentence.slice(0,m.index)) || !Number.isSafeInteger(n)) continue;
      totals.push({n,field,sentence});
    }
  }
  const uniqueTotals=new Set(totals.map(t=>t.n));
  if(uniqueTotals.size===1) for(const {field,sentence} of claims) {
    if(negative(sentence) || !totalContext.test(sentence)) continue;
    const mentions=[...sentence.matchAll(study)];
    if(/estudos? de (?:alta|baixa)|estudios? de (?:alta|baja)|high.quality studies|subgrupo|subset|subconjunto/i.test(sentence))continue;
    if(mentions.length!==1 || /(?:de|of|entre|among)\s*$/i.test(sentence.slice(0,mentions[0].index))) continue;
    const actual=numeric(mentions[0][1]), expected=totals.find(t=>t.field==="results")||totals[0];
    if(actual!==expected.n) add("independent-studies",field,
      text(language,"Contagem de estudos diverge da síntese registrada","El número de estudios difiere de la síntesis registrada","Study count differs from the recorded synthesis"),
      text(language,`Métodos/Resultados registram ${expected.n} estudos; o trecho declara ${actual}. Relatórios de um mesmo estudo não acrescentam estudos independentes.`,`Métodos/Resultados registran ${expected.n} estudios; el pasaje declara ${actual}. Varios informes del mismo estudio no añaden estudios independientes.`,`Methods/Results record ${expected.n} studies; the passage states ${actual}. Multiple reports of one study do not add independent studies.`),
      text(language,"Conferir a unidade de síntese e distinguir estudos, relatórios e referências de contexto antes de ajustar a contagem.","Revisar la unidad de síntesis y distinguir estudios, informes y referencias de contexto antes de ajustar el recuento.","Check the synthesis unit and distinguish studies, reports and background references before correcting the count."),[quote(expected.field,expected.sentence),quote(field,sentence)],"results");
  }

  const complete = new RegExp(`(?:usou|utilizou|utiliz[oó]|used|included)\\s+(${numberToken})\\s+(?:observa[cç][oõ]es|observaciones|observations|registros|records)\\s+(?:complet[ao]s|v[aá]lid[ao]s|complete|valid)\\b`,"i");
  const comparison=/compara[cç][aã]o|comparaci[oó]n|comparison|an[aá]lise|analysis/i;
  const completeTotals=sentences(source.sections.results).flatMap(sentence=>{
    const m=complete.exec(sentence);return m&&comparison.test(sentence)?[{n:numeric(m[1]),sentence}]:[];
  });
  if(new Set(completeTotals.map(t=>t.n)).size===1) for(const {field,sentence}of claims) {
    const count=new RegExp(`\\b(${numberToken})\\s+(?:registros|observa[cç][oõ]es|observaciones|records|observations)\\b`,"gi");
    const mentions=[...sentence.matchAll(count)];
    if(negative(sentence)||!comparison.test(sentence)||!/contribu[ií]|utilizad|used|contributed/i.test(sentence)||mentions.length!==1)continue;
    const n=numeric(mentions[0][1]),expected=completeTotals[0];
    if(n!==expected.n)add("complete-observations",field,
      text(language,"Denominador da comparação incompatível","Denominador de comparación incompatible","Comparison denominator is inconsistent"),
      text(language,`Os Resultados informam ${expected.n} observações completas usadas na comparação; o trecho atribui ${n}. Registros incluídos na coleta e observações completas não são o mesmo denominador.`,`Resultados informa ${expected.n} observaciones completas usadas en la comparación; el pasaje atribuye ${n}. Registros incluidos y observaciones completas no son el mismo denominador.`,`Results report ${expected.n} complete observations used in the comparison; the passage states ${n}. Included records and complete observations are different denominators.`),
      text(language,"Conferir o N válido para a comparação e informar separadamente os incluídos na coleta e as ausências.","Revisar el N válido para la comparación e informar por separado los registros incluidos y los valores ausentes.","Check the valid N for the comparison and separately report included records and missing values."),[quote("results",expected.sentence),quote(field,sentence)],"results");
  }

  const noIndividual=sentences(source.sections.results).find(s=>/n[aã]o h[aá]|no hay|no individual/i.test(s)&&/contagens|recuentos|counts/i.test(s)&&/participantes|participants/i.test(s));
  if(noIndividual && /estudos|estudios|studies/i.test(source.sections.results)) for(const {field,sentence}of claims) {
    if(negative(sentence)||!/%\s*(?:d[oe]s?\s+|of\s+(?:the\s+)?)?(?:participantes|participants)\b/i.test(sentence))continue;
    add("study-participant-units",field,
      text(language,"Frequência de estudos atribuída a participantes","Frecuencia de estudios atribuida a participantes","Study frequency is attributed to participants"),
      text(language,"Os Resultados declaram não haver contagens individuais de participantes. A frequência de menção entre estudos não sustenta o percentual de participantes afirmado.","Resultados declara que no hay recuentos individuales de participantes. La frecuencia de mención entre estudios no respalda el porcentaje de participantes afirmado.","Results explicitly state that individual participant counts are unavailable. Frequency of mention across studies does not support the stated participant percentage."),
      text(language,"Manter a unidade estudo ou apresentar uma contagem válida de participantes antes de calcular esse percentual.","Mantener la unidad estudio o aportar un recuento válido de participantes antes de calcular ese porcentaje.","Retain the study unit or provide valid participant counts before calculating this percentage."),[quote("results",noIndividual),quote(field,sentence)],"results");
  }

  const noFollowup=(["results","methods"] as const).flatMap(field=>sentences(source.sections[field]).map(sentence=>({field,sentence}))).find(({sentence:s})=>
    /n[aã]o houve|n[aã]o foram|no (?:hubo|se registraron)|no .*observations/i.test(s)&&/observa|avalia|evalua|follow.up/i.test(s)&&/posterior|ap[oó]s|depois|despu[eé]s|after/i.test(s));
  if(noFollowup)for(const {field,sentence}of claims){
    if(negative(sentence)||!/permaneceu|manteve|persistiu|est[aá]vel|mantuvo|estable|stable|persisted|maintained/i.test(sentence)||!/semana seguinte|semana siguiente|next week|after (?:the )?(?:end|observation)|ap[oó]s.*encerramento/i.test(sentence))continue;
    add("unsupported-followup",field,
      text(language,"Manutenção após o acompanhamento sem observações registradas","Persistencia posterior sin observaciones registradas","Persistence beyond follow-up has no recorded observations"),
      text(language,"Métodos/Resultados encerram a observação e explicitam que não houve avaliação posterior. O trecho afirma manutenção em um período que não foi observado.","Métodos/Resultados terminan la observación y explicitan que no hubo evaluación posterior. El pasaje afirma persistencia durante un período no observado.","Methods/Results end observation and explicitly state that no later assessment occurred. The passage asserts persistence during an unobserved period."),
      text(language,"Restringir a conclusão ao período registrado; retirar a afirmação de manutenção posterior ou apresentar as observações correspondentes.","Limitar la conclusión al período registrado; retirar la afirmación de persistencia posterior o aportar las observaciones correspondientes.","Limit the conclusion to the recorded period; remove the later persistence claim or provide corresponding observations."),[quote(noFollowup.field,noFollowup.sentence),quote(field,sentence)],"conclusion");
  }
  const noEquivalence=(["limitations","discussion","methods"] as const).flatMap(field=>sentences(source.sections[field]).map(sentence=>({field,sentence}))).find(({sentence:s})=>
    /n[aã]o|no |not|does not/i.test(s)&&/equival[eê]ncia|equivalencia|equivalence/i.test(s)&&/planejad|demonstr|planned|dise[nñ]ad/i.test(s));
  if(noEquivalence)for(const {field,sentence}of claims){
    if(negative(sentence)||!/apresentaram.*equivalentes|demonstr.*equival|presentaron.*equivalentes|(?:were|showed|demonstrated).*equivalent/i.test(sentence))continue;
    add("unsupported-equivalence",field,
      text(language,"Conclusão de equivalência sem suporte no desenho","Conclusión de equivalencia sin respaldo del diseño","Equivalence conclusion is unsupported by the design"),
      text(language,"O próprio manuscrito declara que a análise não demonstra equivalência ou não foi planejada para isso. A afirmação de equivalência contradiz essa limitação; p acima de 0,05 ou IC contendo zero não demonstram equivalência.","El manuscrito declara que el análisis no demuestra equivalencia o no fue diseñado para ello. La conclusión contradice esa limitación; p mayor que 0,05 o un IC que contiene cero no demuestran equivalencia.","The manuscript itself states that the analysis does not demonstrate equivalence or was not designed for it. The conclusion contradicts that limitation; p above 0.05 or a CI containing zero does not demonstrate equivalence."),
      text(language,"Descrever a estimativa e a incerteza sem afirmar equivalência; uma avaliação de equivalência requer hipótese, margem e método apropriados.","Describir la estimación y la incertidumbre sin afirmar equivalencia; su evaluación requiere hipótesis, margen y método adecuados.","Describe the estimate and uncertainty without claiming equivalence; equivalence assessment requires an appropriate hypothesis, margin and method."),[quote(noEquivalence.field,noEquivalence.sentence),quote(field,sentence)],"conclusion");
  }
  return checks;
}

export function duplicatesAuditCheck(finding: AuditFinding, check: AuditCheck): boolean {
  if(!finding.evidence.some(e=>e.origin==="section"&&e.field===check.claimField))return false;
  const content=finding.title;
  const patterns:Record<string,RegExp>={
    "relative-change":/percent|relativ|c[aá]lculo|percentage/i,
    "independent-studies":/contagem|n[uú]mero.*estud|independen|relat[oó]rios.*estudos|count.*stud|number.*stud/i,
    "complete-observations":/denominador|observa[cç][oõ]es.*complet|registros.*compara|complete observations|comparison.*records/i,
    "study-participant-units":/participantes|participants/i,
    "unsupported-followup":/posterior|per[ií]odo|acompanha|seguim|persist|manuten|observa[cç][aã]o|follow.up|period|persistence/i,
    "unsupported-equivalence":/equival|igualdade|equality/i,
  };
  return patterns[check.id]?.test(content)??false;
}

export function falselyMissingSimulation(finding: AuditFinding, source: AuditSource): boolean {
  const content=finding.title+" "+finding.explanation;
  return /resumo|resumen|abstract/i.test(content)&&/n[aã]o (?:declara|explicita|informa|identifica)|no (?:declara|explica)|does not (?:state|declare|identify)/i.test(content)&&
    /fict[ií]ci|simulad|simula[cç]|synthetic|fictitious/i.test(content)&&
    sentences(source.sections.abstract).some(s=>{
      const declaration=/fict[ií]ci|simulad|sint[eé]tic|synthetic|fictitious/i.exec(s);
      return !!declaration&&!/\b(n[aã]o|not|no)\b/i.test(s.slice(Math.max(0,declaration.index-35),declaration.index));
    });
}
