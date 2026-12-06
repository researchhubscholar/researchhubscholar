const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const core=require('../lib/research-data/evidence.ts'),extract=require('../lib/research-data/extraction.ts'),data=require('../lib/results/data.ts'),format=require('../lib/research-data/export.ts'),assist=require('../lib/ai/assist.ts'),ooxml=require('../lib/exports/ooxml.ts'),transport=require('../lib/ai/client-request.ts');
const fixture=require('./fixtures/published-results-source.json');
const source=fs.readFileSync('components/research-data/published-evidence-workspace.tsx','utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
const text=node=>node==null||node===false?'':typeof node!=='object'?String(node):Array.isArray(node)?node.map(text).join(''):text(node.props?.children);
const nodes=tree=>tree==null||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function flush(){for(let i=0;i<8;i++)await tick();}
function harness({locale='pt-BR',preview=true,failLoad=false,failSave=false,deferredAI=false,emptyAI=false}={}){
 const state=[],effects=[],downloads=[],writes=[],requests=[],owner='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',project='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';let cursor=0,authCallback,saveGuard,resolveAI;
 const received={...data.emptyResults,dataset:{columns:['existing'],rows:[['42']]},notes:'Preserve the existing project'};
 const jsx=(type,props)=>({type,props:props||{}}),mod={exports:{}};
 const react={useState(initial){const i=cursor++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return[state[i],value=>{state[i]=typeof value==='function'?value(state[i]):value;}];},useRef(value){const i=cursor++;return state[i]||=( {current:value} );},useEffect(fn,deps){const i=cursor++,old=state[i];if(!old||deps.some((value,index)=>value!==old.deps[index]))effects.push(()=>{old?.cleanup?.();state[i]={deps,cleanup:fn()};});}};
 const postAI=async(path,payload)=>{
  requests.push({path,payload});
  const raw={...assist.simulatedOutput('reading'),recommendations:[{label:'Result',content:{results:[{measure:'effect',fields:{...core.emptyEvidenceValues(),value:{raw:'− 3.2',page:1,quote:fixture.resultsQuote}}}]},targetField:'reportedResults',source:'',confidence:'media',rationale:'Source'}]};
  raw.warnings=['Confira o momento na frase e a relação entre cabeçalho e valor.'];
  if(emptyAI)raw.recommendations[0].content.results=[];
  const output=extract.normalizeResultsExtractionOutput(raw);output.recommendations[0].content=JSON.stringify(extract.groundResultsExtraction(output,payload.context));
  const result={data:{mode:'live',operationId:'11111111-1111-4111-8111-111111111111',output,usage:{inputTokens:1000,outputTokens:500,costUsd:.001}}};
  if(deferredAI)return new Promise(resolve=>{resolveAI=()=>resolve(result);});return result;
 };
 vm.runInNewContext(js,{module:mod,exports:mod.exports,crypto:require('node:crypto').webcrypto,TextEncoder,AbortController,AbortSignal,File,Map,URL:{createObjectURL:()=> 'blob:article',revokeObjectURL(){}},window:{getSelection:()=>null},fetch:async(path,options={})=>{
  if(options.method==='PUT'){writes.push(JSON.parse(options.body));return new Response(JSON.stringify(failSave?{error:failSave==='structured'?{message:'Unexpected gateway shape'}:'conflict'}:{revision:6}),{status:failSave==='structured'?502:failSave?409:200});}
  return new Response(JSON.stringify(failLoad?{error:'load_failed'}:{workspace:received,revision:5}),{status:failLoad?503:200});
 },require(name){
  if(name==='react')return react;if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name.includes('language-provider'))return{useLanguage:()=>({locale})};
  if(name.includes('use-unsaved-changes'))return{useUnsavedChanges:guard=>{saveGuard=guard;}};
  if(name.includes('supabase/browser')) return {supabaseBrowser:()=>({
   auth:{getUser:async()=>({data:{user:{id:owner}}}),onAuthStateChange(fn){authCallback=fn;return{data:{subscription:{unsubscribe(){}}}};}},
   storage:{from:()=>({download:async()=>({data:new Blob(['%PDF-test'])})})}
  })};
  if(name.includes('client-request'))return{...transport,postAI};if(name.endsWith('/ai/assist'))return assist;
  if(name.endsWith('/results/data'))return data;if(name.endsWith('/research-data/evidence'))return core;
  if(name.endsWith('/research-data/export'))return format;if(name.endsWith('/research-data/extraction'))return extract;
  if(name.endsWith('/research-data/pdf-source'))return{extractPdfEvidence:async()=>fixture.source,abstractEvidence:async()=>fixture.source};
  if(name.includes('exports/ooxml'))return{...ooxml,downloadBinary:(bytes,filename)=>downloads.push({bytes,filename})};
  if(name.endsWith('.module.css'))return{__esModule:true,default:new Proxy({},{get:(_,key)=>key})};
  throw Error(name);
 }});
 const props={preview,...(!preview?{ownerId:owner,projectId:project,title:'Review project'}:{})};
 const render=()=>{cursor=0;const tree=mod.exports.default(props);while(effects.length)effects.shift()();return tree;};
 const all=()=>nodes(render());
 const button=label=>{const b=all().find(n=>n.type==='button'&&text(n).trim()===label);assert(b,`Missing button ${label}`);return b;};
 return{render,all,downloads,writes,requests,received,button,guard:()=>saveGuard,resolveAI:()=>resolveAI(),logout(){authCallback('SIGNED_OUT',null);},
  async click(label){const b=button(label);assert(!b.props.disabled,`${label} disabled`);b.props.onClick();await flush();},
  async field(label,value){const parent=all().find(n=>n.type==='label'&&text(n).startsWith(label));assert(parent,`Missing field ${label}`);const input=nodes(parent).find(n=>n.type==='input'||n.type==='textarea'||n.type==='select');assert(input);input.props.onChange({target:{value,checked:value}});await flush();},
  async upload(label,file){const parent=all().find(n=>n.type==='label'&&text(n).startsWith(label));assert(parent);nodes(parent).find(n=>n.type==='input').props.onChange({target:{files:[file],value:''}});await flush();},
 };
}
(async()=>{
 for(const locale of ['pt-BR','es']){
  const t=(pt,es)=>locale==='es'?es:pt,h=harness({locale});h.render();await flush();
  await h.upload(t('PDF local','PDF local'),new File(['%PDF-test'],'published.pdf',{type:'application/pdf'}));
  await h.click(t('Carregar texto do PDF','Cargar texto del PDF'));
  assert(text(h.render()).includes(t('Leitura parcial.','Lectura parcial.')));
  await h.field(t('Qual desfecho','¿Qué desenlace'),'Dor aos seis meses');
  assert(h.button(t('Propor resultados com IA','Proponer resultados con IA')).props.disabled);
  await h.click(t('Registrar resultado manualmente','Registrar resultado manualmente'));
  await h.field(t('Valor publicado','Valor publicado'),'− 3.2');
  await h.field(t('Trecho literal','Fragmento literal'),fixture.resultsQuote);
  assert(text(h.render()).includes(t('Trecho literal localizado','Fragmento literal localizado')));
  await h.field(t('Conferi no artigo','Verifiqué en el artículo'),true);
  await h.field(t('Conferi as ausências','Verifiqué las ausencias'),true);
  await h.click(t('Confirmar resultado','Confirmar resultado'));
  await h.click(t('Tabela de resultados','Tabla de resultados'));
  assert(text(h.render()).includes('− 3.2'));
  await h.click(t('Baixar Word','Descargar Word'));await h.click(t('Baixar Excel','Descargar Excel'));
  assert.equal(h.downloads.length,2);assert(Buffer.from(h.downloads[0].bytes).includes(Buffer.from(fixture.resultsQuote)));
  await h.click(t('Baixar cópia JSON','Descargar copia JSON'));
  const backup=new TextDecoder().decode(h.downloads.at(-1).bytes);
  await h.upload(t('Abrir cópia JSON','Abrir copia JSON'),{size:backup.length,text:async()=>backup});
  await h.click(t('Tabela de resultados','Tabla de resultados'));
  assert(h.button(t('Baixar Word','Descargar Word')).props.disabled,'Imported file cannot attest human verification.');
 }
 const h=harness({preview:false});h.render();await flush();
 await h.upload('PDF local',new File(['%PDF-test'],'published.pdf'));await h.click('Carregar texto do PDF');
 await h.field('Qual desfecho','Dor aos seis meses');await h.field('Confirmei que o conteúdo',true);
 await h.click('Propor resultados com IA');assert.equal(h.requests.length,1);
 assert(text(h.render()).includes('Confira o momento na frase e a relação entre cabeçalho e valor.'));
 await h.click('Momento ·');
 assert(text(h.render()).includes('Campo não extraído'));
 assert.equal(h.requests[0].payload.feature,'reading');assert.equal(h.requests[0].payload.projectId,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
 assert(h.button('Confirmar resultado').props.disabled);
 await h.field('Conferi no artigo',true);await h.field('Conferi as ausências',true);await h.click('Confirmar resultado');
 await h.click('Salvar no projeto');assert.equal(h.writes.length,1);
 assert.equal(h.writes[0].expectedRevision,5);assert.equal(h.writes[0].workspace.notes,h.received.notes);assert.deepEqual(h.writes[0].workspace.dataset,h.received.dataset);
 assert.equal(h.writes[0].workspace.reviewEvidence.results[0].review.status,'confirmed');
 assert.deepEqual(h.writes[0].workspace.reviewEvidence.results[0].extractionWarnings,['Confira o momento na frase e a relação entre cabeçalho e valor.']);
 await h.click('Fontes');await h.click('Propor resultados com IA');assert.equal(h.requests.length,1,'Existing extraction is reused instead of billing again.');
 for(const locale of ['pt-BR','es']){
  const empty=harness({preview:false,emptyAI:true,locale});empty.render();await flush();
  const es=locale==='es';await empty.upload(es?'PDF local':'PDF local',new File(['%PDF-test'],'published.pdf'));await empty.click(es?'Cargar texto del PDF':'Carregar texto do PDF');
  await empty.field(es?'¿Qué desenlace':'Qual desfecho','Pain followup');await empty.field(es?'Confirmé que':'Confirmei que',true);await empty.click(es?'Proponer resultados con IA':'Propor resultados com IA');
  assert(text(empty.render()).includes('Confira o momento na frase e a relação entre cabeçalho e valor.'),'Even an empty proposal keeps operation warnings visible');
  assert(text(empty.render()).includes('0/0'));
 }
 const conflict=harness({preview:false,failSave:true});conflict.render();await flush();await conflict.upload('PDF local',new File(['%PDF-test'],'published.pdf'));await conflict.click('Carregar texto do PDF');await conflict.click('Salvar no projeto');assert(text(conflict.render()).includes('outra janela'));assert(conflict.guard().dirty);
 const structured=harness({preview:false,failSave:'structured'});structured.render();await flush();await structured.upload('PDF local',new File(['%PDF-test'],'published.pdf'));await structured.click('Carregar texto do PDF');await structured.click('Salvar no projeto');assert(text(structured.render()).includes('O rascunho continua aqui'));assert(!text(structured.render()).includes('[object Object]'));assert(structured.guard().dirty);
 const failed=harness({preview:false,failLoad:true});failed.render();await flush();assert(failed.button('Carregar texto do PDF').props.disabled);assert.equal(failed.writes.length,0);
 const late=harness({preview:false,deferredAI:true});late.render();await flush();await late.upload('PDF local',new File(['%PDF-test'],'published.pdf'));await late.click('Carregar texto do PDF');await late.field('Qual desfecho','Dor aos seis meses');await late.field('Confirmei que o conteúdo',true);await late.click('Propor resultados com IA');late.logout();late.resolveAI();await flush();assert.equal(late.writes.length,0);assert(text(late.render()).includes('0/0'));assert(!text(late.render()).includes(fixture.source.title));
 console.log('PASS: real PT/ES extraction UI events, manual/AI branches, published excerpts, confirmation, Word/Excel/JSON, revision conflicts, existing data, load failure, reuse and late account responses.');
})().catch(error=>{console.error(error);process.exitCode=1;});
