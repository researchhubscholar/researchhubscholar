const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),ts=require('typescript');
const compile=f=>ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
require.extensions['.ts']=(m,f)=>m._compile(compile(f),f);
const state=[],effects=[],timers=new Map(),writes=[];let cursor=0,guard,fail=false,rendered,saveGate=null;const histories=[];
const notices=[],focuses=[];
const react={useState(v){const i=cursor++;if(!(i in state))state[i]=typeof v==='function'?v():v;return[state[i],n=>state[i]=typeof n==='function'?n(state[i]):n];},useRef(v){const i=cursor++;return state[i]||={current:v};},useMemo:fn=>fn(),useEffect(fn,deps){const i=cursor++,old=state[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))effects.push(()=>{old?.cleanup?.();state[i]={deps,cleanup:fn()};});}};
const db={async rpc(name,args){writes.push({name,args});assert.equal(name,'scholar_save_manuscript');if(saveGate)await saveGate;return fail?{error:{message:'SCHOLAR_SAVE_CONFLICT'}}:{data:{id:'manuscript',revision:args.p_expected+1},error:null};}};
db.from=table=>{assert.equal(table,'scholar_manuscript_versions');return {insert(value){histories.push(structuredClone(value));return {select(){return {async single(){return {data:{id:'version-'+histories.length,...value,created_at:new Date().toISOString()},error:null};}};}};}};};
const jsx=(type, props) => require('./i18n-test-support.cjs').jsx(type, props),deps={'@/components/library/evidence-handoff-review':{EvidenceHandoffReview:'evidence-review'},'@/lib/projects/manuscript-evidence':require('../lib/projects/manuscript-evidence.ts'),'@/components/research/method-review':{default:()=>null},'@/lib/research/method-review':require('../lib/research/method-review.ts'),'@/lib/research/study-format':require('../lib/research/study-format.ts'),'@/lib/access/review-notifications':{markReviewRead(user,id){notices.push([user,id]);}},react,'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':{default:'link'},'@/components/projects/use-unsaved-changes':{useUnsavedChanges:options=>{guard=options;}},'@/lib/projects/save-errors':require('../lib/projects/save-errors.ts'),'@/lib/supabase/browser':{supabaseBrowser:()=>db},'@/lib/projects/editor-navigation':{projectRadarHref:()=>'/descobrir'},'@/lib/projects/manuscript-plan':{manuscriptPlan:()=>({})},'@/lib/projects/manuscript-recovery':{readManuscriptRecovery:()=>null},'@/lib/projects/preserve-version':{},'@/lib/results/transfer':{lastResultsStamp:()=>''},'@/lib/results/data':{},'@/lib/results/figure':{},'@/lib/exports/ooxml':{},'@/lib/projects/references':{},'./results-transfer':{default:'results-transfer'},'./section-assistant':{default:'section-assistant'},'@/components/ai/excerpt-help':{default:'excerpt-help'}};
Object.assign(deps,{
 '@/lib/projects/serial-save':require('../lib/projects/serial-save.ts'),
 '@/lib/projects/manuscript-citations':require('../lib/projects/manuscript-citations.ts'),
 './manuscript-draft-beta':{default:'manuscript-draft-beta'},
 './manuscript-section-draft-beta':{default:'manuscript-section-draft-beta'},
 './manuscript-coherence-beta':{default:'manuscript-coherence-beta'},
 '@/lib/ai/manuscript-readiness':require('../lib/ai/manuscript-readiness.ts'),
});
const mod={exports:{}};let timerId=0;vm.runInNewContext(compile('components/manuscript/manuscript-editor.tsx'),{module:mod,exports:mod.exports,document:{getElementById(id){return nodes(rendered).some(node=>node.props?.id===id)?{focus(){focuses.push(id);},scrollIntoView(){}}:null;}},window:{localStorage:{getItem:()=>null,setItem(){throw Error('Discarded draft must not be backed up');},removeItem(){}},setTimeout(fn){timers.set(++timerId,fn);return timerId;},clearTimeout(id){timers.delete(id);}},require:n=>{const localized=require('./i18n-test-support.cjs').dependency(n);if(localized)return localized;assert(n in deps,n);return deps[n];}});
const props={currentUserId:'owner',ownerId:'owner',canEdit:true,project:{id:'project',title:'Trabalho'},initialManuscript:{id:'manuscript',revision:5,title:'Artigo'},initialSections:[{section_key:'introduction',heading:'Introdução',content:'Texto inicial',position:1}],initialVersions:[],initialComments:[],initialReplies:[],reviewAvailable:true,articles:[]};
const render=()=>{cursor=0;const tree=rendered=mod.exports.default(props);while(effects.length)effects.shift()();return tree;};const nodes=t=>!t||typeof t!=='object'?[]:Array.isArray(t)?t.flatMap(nodes):[t,...nodes(t.props?.children)];const edit=text=>nodes(render()).find(n=>n.type==='textarea'&&n.props.value.includes('Texto')).props.onChange({target:{value:text}});
(async()=>{
 render();edit('Texto revisado');render();assert(guard.dirty);assert(await guard.onSave());render();assert.equal(writes[0].args.p_expected,5);assert(writes[0].args.p_sections.some(s=>s.content==='Texto revisado'));assert(!guard.dirty);
 edit('Texto que deve ficar no rascunho');render();fail=true;assert.equal(await guard.onSave(),false);render();assert(guard.dirty);assert.equal(writes[1].args.p_expected,6);assert(nodes(render()).some(n=>n.type==='textarea'&&n.props.value==='Texto que deve ficar no rascunho'));
 // Reproduce insertion while an autosave RPC is still in flight.
 fail=false;let release;saveGate=new Promise(resolve=>{release=resolve;});
 const autosave=guard.onSave();await Promise.resolve();render();
 const draft=nodes(render()).find(n=>n.type==='manuscript-draft-beta');
 const inserting=draft.props.apply('Texto que deve ficar no rascunho','Texto novo da IA',[]);
 await Promise.resolve();release();assert(await autosave);saveGate=null;
 assert(await inserting,'first insertion waits for autosave instead of failing history');render();
 assert.equal(histories.length,1);
 assert(histories[0].snapshot.sections.some(s=>s.content==='Texto que deve ficar no rascunho'),'original text is preserved before replacement');
 assert(nodes(render()).some(n=>n.type==='textarea'&&n.props.value==='Texto novo da IA'));
 assert.equal(writes[3].args.p_expected,7,'queued insertion uses the autosave revision');
 props.commentTarget='advisor-note';
 props.initialComments=[{id:'advisor-note',author_id:'advisor',section_key:'methods',status:'open',body:'Revisar o método',created_at:'2026-11-06T10:00:00Z'}];
 render();assert.equal(notices.length,0,'the notice is not read until its comment is visible');
 assert(nodes(render()).some(n=>n.props?.id==='review-comment-advisor-note'),'deep link opens the correct collapsed review section');
 assert.deepEqual(focuses,['review-comment-advisor-note']);assert.deepEqual(notices,[['owner','advisor-note']]);
 assert(nodes(render()).some(n=>n.type==='button'&&n.props.children==='Responder'),'the author can reply to an advisor comment');
 props.currentUserId='another-advisor';props.canEdit=false;
 const shared=nodes(render());
 assert(!shared.some(n=>n.type==='button'&&['Responder','Resolver','Reabrir'].includes(n.props.children)),'a different advisor can read the thread without author-only reply or resolution controls');
 assert(shared.filter(n=>n.type==='textarea'&&n.props.className?.includes('manuscript-textarea')).every(n=>n.props.readOnly),'shared manuscript text remains read-only');
 console.log('PASS: actual shared editor hides author-only controls even for a comment written by another advisor.');
 props.currentUserId='owner';const readOnlyOwner=nodes(render());
 assert(readOnlyOwner.some(n=>n.type==='button'&&n.props.children==='Exportar Word'),'an expired/archived author can still export Word');
 assert(!readOnlyOwner.some(n=>n.type==='button'&&['Responder','Resolver','Reabrir'].includes(n.props.children)),'read-only owners cannot change review threads');
 assert(readOnlyOwner.filter(n=>n.type==='textarea'&&n.props.className?.includes('manuscript-textarea')).every(n=>n.props.readOnly));
 console.log('PASS: actual read-only owner editor preserves Word export and blocks manuscript/review editing.');
 const count=writes.length;guard.onDiscard();for(const timer of [...timers.values()])timer();assert.equal(writes.length,count,'pending autosave must not write after explicit discard');console.log('PASS: actual manuscript editor sends loaded revision atomically, retains draft on conflict and prevents pending autosave after discard.');
})().catch(e=>{console.error(e);process.exit(1)});
