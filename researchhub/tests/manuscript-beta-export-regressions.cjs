const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,file);
const {manuscriptWordBlocks,manuscriptDocument}=require('../lib/projects/manuscript-export.ts');
const {emptyResults}=require('../lib/results/data.ts');
const {createCollection,blankField}=require('../lib/clinical/collection.ts');
const {syncCollection}=require('../lib/clinical/summary.ts');
const {figureSvg}=require('../lib/results/figure.ts');
const fixtures=require('./fixtures/manuscript-beta-regressions.json');
const collection=createCollection({population:'Registros inteiramente fictícios para homologação.'});
collection.fields=[{...blankField('time','Tempo de espera'),kind:'number'},
  {...blankField('group','Grupo'),kind:'category',options:['0','1']}];
collection.records=[0,2,4,4,6,8,'',99,50].map((value,i)=>({
  code:'P'+(101+i),status:i<7?'included':i===7?'excluded':'pending',reason:i===7?'Fora do período':'',
  values:{time:String(value),group:i<3?'0':'1'}
}));
const workspace=syncCollection(emptyResults,collection);
workspace.figure={column:'Tempo de espera',title:'Tempo de espera',caption:'Dados inteiramente fictícios.',kind:'bar'};
workspace.analysis={kind:'welch',x:'Tempo de espera',y:'Grupo',independent:true};
// Saved workspaces from earlier versions must also get correct presentation.
workspace.flow=[{label:'Prontuários registrados',count:9},{label:'Incluídos na análise',count:7}];
const inputs=fixtures.map(f=>({title:'Homologação sintética '+f.name,subtitle:'',authors:'',affiliations:'',keywords:'',references:[],
  sections:Object.entries(f.control).map(([section_key,content])=>({section_key,heading:section_key,content}))}));
const original=inputs.find(i=>i.title.endsWith('original'));
const blocks=manuscriptWordBlocks(original,workspace);
const tables=blocks.filter(b=>b.table).map(b=>b.table);
const flow=tables.find(t=>t.some(r=>r[0]==='Registros cadastrados'));
assert(flow);
assert.deepEqual(flow.find(r=>r[0]==='Incluídos na coleta'),['Incluídos na coleta',7]);
assert(!JSON.stringify(blocks).includes('Prontuários registrados'));
assert(!JSON.stringify(blocks).includes('Incluídos na análise'));
const numeric=tables.find(t=>t.some(r=>r[0]==='N completo'));
assert.equal(Number(numeric.find(r=>r[0]==='N completo')[1]),6);
assert(!numeric.some(r=>r[0]==='Motor'));
const profile=tables.find(t=>t[0][0]==='Variável / categoria');
assert.deepEqual(profile.find(r=>String(r[0]).startsWith('Tempo de espera')).slice(2),[6,1]);
assert(profile.some(r=>r[0]==='  0'&&String(r[1]).startsWith('3 (')));
const figure=figureSvg(workspace);
assert(figure.includes('6 valores válidos · 1 ausentes · base: 7 registros'));
assert(figureSvg(workspace,false,'es').includes('frecuencia absoluta'));
assert(!figureSvg(workspace,true).includes('Prontuários'));
const screening={title:'Resumo da triagem de estudos',counts:[['Artigos vinculados',0],['Pendentes',0],['Incluídos',0],['Excluídos',0]],exclusionHeaders:['Estudo','Motivo'],exclusions:[]};
const review=inputs.find(i=>i.title.endsWith('review'));
assert(!manuscriptWordBlocks({...review,screening}).some(b=>b.table));
const active=manuscriptWordBlocks({...review,screening:{...screening,counts:[['Artigos vinculados',4],['Incluídos',3],['Pendentes',1]]}});
assert(active.some(b=>b.table));
assert(active.some(b=>b.text?.includes('somente aos artigos vinculados')));
for(const input of inputs){
  const output=manuscriptWordBlocks(input,input===original?workspace:null);
  for(const section of input.sections)if(section.content.trim())assert(output.some(b=>b.text===section.content));
  assert.equal(new DataView(manuscriptDocument(input,input===original?workspace:null).buffer).getUint32(0,true),0x04034b50);
}
console.log('PASS: Word preserves all paired-control sections, valid zero/group codes, N=6 versus included=7, explicit graph denominators, historical flow labels and screening provenance; empty screening omitted.');
