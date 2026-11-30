// Reproduces the paired synthetic manuscripts tested in the authenticated preview
// on 30 November 2026. No patient data or private project identifiers are stored.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,file);
const {buildManuscriptAuditSource,reviewManuscriptAuditContent,manuscriptAuditEvidenceIndex}=require('../lib/ai/manuscript-coherence.ts');
const {deterministicAuditChecks}=require('../lib/ai/manuscript-consistency-checks.ts');
const fixtures=require('./fixtures/manuscript-beta-regressions.json');
const empty=JSON.stringify({overview:'Conferência dos textos salvos para revisão do pesquisador.',findings:[]});
const rows=sections=>Object.entries(sections).map(([section_key,content])=>({section_key,content}));
const sources={};
for(const fixture of fixtures){
  const project={study_type:fixture.studyType};
  const control=buildManuscriptAuditSource(project,rows(fixture.control));
  assert.deepEqual(deterministicAuditChecks(control),[],fixture.name+' coherent control');
  const flawed=buildManuscriptAuditSource(project,rows({...fixture.control,conclusion:fixture.errorConclusion}));
  sources[fixture.name]=flawed;
  const checked=deterministicAuditChecks(flawed);
  assert.deepEqual(checked.map(c=>c.id).sort(),fixture.expected.slice().sort(),fixture.name+' known discrepancies');
  const report=reviewManuscriptAuditContent(empty,flawed);
  assert.equal(report.audit.findings.length,2,fixture.name+' independent of model omissions');
  assert(report.audit.findings.every(f=>f.level==='critical'));
  for(const finding of report.audit.findings)for(const e of finding.evidence)
    assert(flawed.sections[e.field].includes(e.quote),'literal source evidence');
  const focused=buildManuscriptAuditSource(project,rows({...fixture.control,conclusion:fixture.errorConclusion}),'conclusion');
  assert.deepEqual(deterministicAuditChecks(focused).map(c=>c.id).sort(),fixture.expected.slice().sort(),fixture.name+' focus parity');
}
const math=deterministicAuditChecks(sources.case).find(c=>c.id==='relative-change').finding;
assert(math.explanation.includes('50%'));
assert(math.explanation.includes('/ 4'));
const misleading={...math,title:'Percentual de aumento requer conferência editorial e de cálculo',
  explanation:'A expressão de 33,3% é compatível com os valores se o denominador for o inicial.'};
const guarded=reviewManuscriptAuditContent(JSON.stringify({overview:'Texto com uma justificativa aritmética incorreta para revisão.',findings:[misleading]}),sources.case);
assert(guarded.audit.findings.some(f=>f.explanation.includes('50%')));
assert(!guarded.audit.findings.some(f=>f.explanation.includes('é compatível')));
assert(guarded.rejections.some(r=>r.reason==='duplicate'));

// Decimal rounding is respected; the initial denominator must be explicit and
// nonzero. A percentage of scale maximum is not mistaken for relative change.
for(const sentence of [
  'O aumento relativo foi de 50% em relação ao valor inicial, de 4 para 6 tarefas.',
  'O aumento relativo foi de 33,3% em relação ao valor inicial, de 3 para 4 tarefas.',
  'O aumento foi de 33,3% de 4 para 6 tarefas, sem especificar a base.',
  'O aumento relativo foi de 50% em relação ao valor inicial, de 0 para 6 tarefas.',
  'A conclusão não permite afirmar aumento de 33,3% em relação ao valor inicial, de 4 para 6.'
]){
  const source=buildManuscriptAuditSource({},rows({conclusion:sentence}));
  assert(!deterministicAuditChecks(source).some(c=>c.id==='relative-change'),sentence);
}
const subset=buildManuscriptAuditSource({},rows({results:'A síntese incluiu quatro estudos independentes.',conclusion:'A síntese dos dois estudos de alta qualidade foi apresentada separadamente.'}));
assert(!deterministicAuditChecks(subset).some(c=>c.id==='independent-studies'));

// Two valid issues may share exactly the same source paragraphs.
const source=buildManuscriptAuditSource({},rows({methods:'The methods specify a planned comparison, with information requiring verification.',conclusion:'The conclusion requires separate checks for its population and outcome claims.'}));
const finding={level:'review',category:'scope',title:'Conferir a população considerada no estudo',explanation:'A população precisa ser conferida com a orientação antes de interpretar a conclusão.',recommendation:'Conferir a população descrita nas seções salvas do projeto.',evidence:[{origin:'section',field:'methods',quote:source.sections.methods},{origin:'section',field:'conclusion',quote:source.sections.conclusion}]};
const second={...finding,title:'Conferir o desfecho considerado no estudo',category:'results'};
assert.equal(reviewManuscriptAuditContent(JSON.stringify({overview:'Duas questões distintas precisam de conferência nos mesmos trechos.',findings:[finding,second]}),source).audit.findings.length,2);
const index=manuscriptAuditEvidenceIndex(source);
const anchored={...finding,evidence:finding.evidence.map(e=>({...e,quote:index.find(a=>a.field===e.field&&a.quote===e.quote).id}))};
const resolved=reviewManuscriptAuditContent(JSON.stringify({overview:'Relatório com trechos provenientes do índice registrado no servidor.',findings:[anchored]}),source);
assert.equal(resolved.audit.findings.length,1);
assert.equal(resolved.audit.findings[0].evidence[0].quote,source.sections.methods);
const swapped=structuredClone(anchored);swapped.evidence[0].field='results';
assert.equal(reviewManuscriptAuditContent(JSON.stringify({overview:'Índice com origem trocada não pode sustentar uma afirmação.',findings:[swapped]}),source).rejections[0].reason,'evidence');

const declared=buildManuscriptAuditSource({},rows({abstract:'Exercício inteiramente fictício de revisão sistemática, sem pesquisa bibliográfica real.',methods:'Foi construída uma simulação didática para exercitar a leitura dos resultados.'}));
const absent={...finding,category:'reporting',title:'Resumo não explicita a natureza simulada do material',explanation:'O resumo não declara que o material é fictício e precisa ser complementado.',evidence:[{origin:'section',field:'abstract',quote:declared.sections.abstract}]};
const absence=reviewManuscriptAuditContent(JSON.stringify({overview:'O resumo não declara que o material é fictício, segundo esta proposta da IA.',findings:[absent]}),declared);
assert.equal(absence.audit.findings.length,0);
assert.equal(absence.rejections[0].reason,'contradicted');
assert(!absence.audit.overview.includes('não declara'));
for(const language of ['es','en']){
  const result=reviewManuscriptAuditContent(empty,sources.case,language);
  assert.equal(result.audit.findings.length,2);
  assert(!result.audit.overview.includes('Foram apresentados'));
}
console.log('PASS: six preview discrepancies, three coherent controls, focus parity, arithmetic, denominators, follow-up, equivalence, distinct shared passages and verified evidence IDs.');
