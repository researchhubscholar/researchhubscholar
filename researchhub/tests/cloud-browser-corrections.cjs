const assert = require('node:assert/strict'), fs = require('node:fs'), ts = require('typescript');
require.extensions['.ts'] = (m, file) => m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, file);
const {createSerialSave} = require('../lib/projects/serial-save.ts');
const {formatManuscriptCitations:format} = require('../lib/projects/manuscript-citations.ts');
const {manuscriptArticleType} = require('../lib/research/study-format.ts');
const {extractDeepResultsEvidence} = require('../lib/literature/deep-results-evidence.ts');
const {verifyEvidenceAnchor} = require('../lib/literature/provenance.ts');
const {splitEligibility} = require('../lib/ideas/transfer.ts');
const {resultsChecklist} = require('../lib/results/transfer.ts');
const {assistantJsonSchema,readingResponseSchema,isAssistantOutput} = require('../lib/ai/assist.ts');
const articles = ['a','b','c'].map((id,i)=>({id,title:'Source '+id,authors:[{family:['Alpha','Beta','Gamma'][i]}],publication_year:2020+i,doi:'10.test/'+id,pmid:null}));
const sections = [{section_key:'introduction',content:'Source B [2], then source A [1]. Repeated B [2].'}, {section_key:'discussion',content:'Both [1, 2].'}, {section_key:'references',content:'old references'}];
const numeric = format(sections,['a','b'],articles,'vancouver');
assert.equal(numeric.sections[0].content,'Source B [1], then source A [2]. Repeated B [1].');
assert.equal(numeric.sections[1].content,'Both [2, 1].');
assert.deepEqual(numeric.citationIds,['b','a']);
assert(numeric.sections[2].content.startsWith('1. Beta.'));
assert.equal(sections[0].content,'Source B [2], then source A [1]. Repeated B [2].','input remains unchanged');
const abnt = format(numeric.sections,numeric.citationIds,articles,'abnt');
assert(abnt.sections[0].content.includes('(Beta et al., 2021)'));
assert(!abnt.sections[0].content.includes('[1]'));
const back = format(abnt.sections,abnt.citationIds,articles,'vancouver');
assert.deepEqual(back.citationIds,numeric.citationIds,'round trip retains source identity');
assert.equal(back.sections[0].content,numeric.sections[0].content);
assert.equal(back.sections[1].content,'Both [2] [1].');
assert.equal(back.sections[2].content,numeric.sections[2].content);
const range = format([{section_key:'introduction',content:'[3] then [1–3]; unknown [99]; dose (120).'}],['a','b','c'],articles,'vancouver');
assert.equal(range.sections[0].content,'[1] then [2, 3, 1]; unknown [99]; dose (120).');
assert.equal(range.warnings.length,1);
const duplicate = {...articles[1],authors:articles[0].authors,publication_year:2020};
assert.equal(format(sections,['a','b'],[articles[0],duplicate],'abnt').converted,false,'ambiguous author/year conversion stops');
for(const type of ['Revisão narrativa de desfechos cardiovasculares','Revisión de alcance','Systematic review']) assert.equal(manuscriptArticleType(type),'review');
assert.equal(manuscriptArticleType('Relato de caso'),'case-report');
assert.equal(manuscriptArticleType('Estudo transversal'),'original');
assert.equal(manuscriptArticleType('Revisão de prontuários'),'original');
assert.equal(extractDeepResultsEvidence('The hazard ratio in the group of patients was not reported; 500 patients were enrolled.').fragments.filter(f=>f.kind==='effect_estimate').length,0);
const abstract = 'At 1 year, blood pressure was 121.4 mm Hg. The primary outcome was lower (hazard ratio with intensive treatment, 0.75; 95% confidence interval [CI], 0.64 to 0.89). All-cause mortality was lower (hazard ratio, 0.73).';
const extracted = extractDeepResultsEvidence(abstract);
assert(extracted.fragments.some(f=>f.kind==='effect_estimate'&&f.raw==='hazard ratio with intensive treatment, 0.75'));
assert(extracted.fragments.some(f=>f.kind==='effect_estimate'&&f.raw==='hazard ratio, 0.73'));
assert(extracted.fragments.some(f=>f.kind==='unit'&&f.raw==='121.4 mm Hg'));
assert(!extracted.fragments.some(f=>f.kind==='unit'&&f.raw==='121.4 mm'));
assert(extracted.fragments.every(f=>verifyEvidenceAnchor(abstract,f.provenance)&&f.associationStatus==='unresolved'));
assert.equal(extractDeepResultsEvidence('A hazard ratio with no numerical estimate was reported. The sample included 500 patients.').fragments.filter(f=>f.kind==='effect_estimate').length,0);
for(const text of ['Inclusão: Adultos.\nExclusão: Gestantes.', 'Inclusión: Adultos. Exclusión: Gestantes.', 'Inclusion: Adults; Exclusion: Pregnant patients.','Incluir adultos. Excluir gestantes.']) {
  const split=splitEligibility(text); assert(split.inclusion); assert(split.exclusion,text); assert(!/excl/i.test(split.inclusion));
}
assert.deepEqual(splitEligibility('A decisão de excluir gestantes requer revisão.'),{inclusion:'A decisão de excluir gestantes requer revisão.',exclusion:''});
assert.deepEqual(resultsChecklist(null,false,'',true),[]);
assert(resultsChecklist(null,false,'').some(text=>/Não há resultados/.test(text)));
const schema = readingResponseSchema(assistantJsonSchema);
assert.equal(schema.recommendations,undefined);
assert.deepEqual(schema.properties.recommendations.items.properties.targetField.enum,['objective','population','method','finding','limitation']);
assert.equal(schema.properties.recommendations.items.additionalProperties,false);
assert.equal(schema.properties.recommendations.maxItems,5);
assert(!isAssistantOutput({title:'T',summary:'S',caution:'C',warnings:[],recommendations:[{label:'x',content:'x',rationale:'x',source:'x',targetField:'finding',confidence:'média'}]}));
const {completeAIIdeasDraft} = require('../lib/ai/ideas.ts');
const draftProposal={title:'Revisão narrativa de hipertensão',question:'Quais desfechos foram reportados?',objective:'Sintetizar os desfechos reportados',studyType:'Revisão narrativa',population:'Adultos descritos nas publicações',outcome:'Desfechos publicados a conferir',hypothesis:'Não se aplica hipótese causal própria',eligibility:'Inclusão: publicações pertinentes. Exclusão: editoriais.',methods:'Síntese narrativa da literatura publicada',analysis:'Organizar resultados sem metanálise',variables:'Desfechos e duração do acompanhamento',radar:'hypertension AND SPRINT'};
const draft={proposals:[draftProposal,draftProposal,draftProposal],caution:'Confirmar todas as decisões com o orientador.'};
const specificContext={interest:'Revisão narrativa sobre SPRINT',workType:'review',access:'literature'};
for(const [language,word] of [['pt-BR','a avaliar'],['es','por evaluar'],['en','remain to be assessed']]){
 const output=completeAIIdeasDraft(draft,[{ethics:'Uma decisão não confirmada da proposta-base'}],specificContext,language);
 const p=output.proposals[0];assert.notEqual(p.limitations,draftProposal.eligibility);assert.notEqual(p.resources,draftProposal.methods);
 assert(p.limitations.includes(word));assert(!p.unresolved.includes(draftProposal.eligibility));assert(!p.ethics.includes('proposta-base'));
}
const {ideaDraftResponseSchema,ideaStudyTypes,matchesRequestedIdeaDesign} = require('../lib/ai/ideas.ts');
for(const [language,label] of [['pt-BR','Revisão narrativa'],['es','Revisión narrativa'],['en','Narrative review']]) {
 const schema=ideaDraftResponseSchema(specificContext,language);
 assert.deepEqual(schema.properties.proposals.items.properties.studyType.enum,[label]);
 assert(matchesRequestedIdeaDesign(label,specificContext));
}
assert(!matchesRequestedIdeaDesign('Revisão sistemática',specificContext),'a different design must still be rejected');
assert.deepEqual(ideaStudyTypes({interest:'Quero comparar coorte e estudo transversal',workType:'open'},'pt-BR'),[],'no arbitrary choice for an ambiguous request');
assert(ideaStudyTypes({interest:'Revisão de literatura',workType:'review'},'en').every(label=>label.includes('review')));
assert.deepEqual(ideaStudyTypes({interest:'Um relato de caso',workType:'case'},'es'),['Reporte de caso']);
for(const interest of ['Coorte retrospectiva','Coorte prospectiva','Coorte','Estudo caso-controle','Estudo transversal','Revisão sistemática','Revisão de escopo','Revisão integrativa','Revisão narrativa','Ensaio clínico randomizado','Estudo qualitativo']) {
 const context={interest,workType:'open'};
 for(const language of ['pt-BR','es','en'])for(const label of ideaStudyTypes(context,language)) {
  assert(label.length>=8,'constrained labels satisfy the draft validator: '+label);
  assert(matchesRequestedIdeaDesign(label,context),interest+' / '+label);
 }
}
(async()=>{
 const queue=createSerialSave();let revision=0,release,active=0,maxActive=0;
 const gate = new Promise(resolve=>{release=resolve;});
 const first=queue(async()=>{active++;maxActive=Math.max(maxActive,active);await gate;revision++;active--;return true;});
 const second=queue(async()=>{active++;maxActive=Math.max(maxActive,active);assert.equal(revision,1,'insertion save waits for autosave revision');revision++;active--;return true;});
 release();assert.deepEqual(await Promise.all([first,second]),[true,true]);assert.equal(maxActive,1);
 await assert.rejects(queue(async()=>{throw Error('network');}),/network/);
 assert.equal(await queue(async()=>revision),2,'failed save does not block later retry');
 console.log('Cloud browser corrections: citations, inheritance, SPRINT extraction, criteria, export and overlapping saves passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
