const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),ts=require('typescript');
const compile=f=>ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
require.extensions['.ts']=(m,f)=>m._compile(compile(f),f);const selection=require('../lib/projects/selection.ts'),jsx=(type, props) => require('./i18n-test-support.cjs').jsx(type, props);
(async()=>{
 for(const page of ['resultados','manuscrito','documentos','orientacao'])for(const paid of (['manuscrito','orientacao'].includes(page)?[true,false]:[true]))for(const hasProject of (page==='orientacao'?[true,false]:[true]))for(const requested of [undefined,'','deleted','foreign',...(!paid?['owned']:[])]){
  const reads=[];const db={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},rpc:async()=>({data:{allowed:true},error:null}),from(table){reads.push(table);const q={select(){return q;},eq(){return q;},order(){return q;},in(){return q;},maybeSingle(){return q;},then(resolve,reject){return Promise.resolve({data:table==='research_projects'?(hasProject?[{id:'owned',owner_id:'owner',title:'Outro trabalho'}]:[]):table==='scholar_licenses'&&paid?[{owner_id:'owner',organization_id:null,status:'active',starts_at:'2020-01-01',ends_at:'2099-01-01'}]:table==='profiles'?{}:[],error:null}).then(resolve,reject);}};return q;}};
  const deps={'@/lib/projects/selection':selection,'@/lib/research/study-format':require('../lib/research/study-format.ts'),'@/components/projects/project-resume':{RememberProjectStage:()=>null},'@/components/projects/project-choice':{default:'project-choice'},'@/lib/supabase/server':{supabaseServer:async()=>db},'next/link':{default:'link'},'next/navigation':{redirect(){throw Error('Unexpected redirect');}},'react/jsx-runtime':{jsx,jsxs:jsx},'@/components/results/editor':{default:'results-editor'},'@/components/results/review-matrix':{default:'review-matrix'},'@/components/projects/active-project-picker':{default:'active-project-picker'},'@/components/manuscript/manuscript-editor':{default:'manuscript-editor'},'@/components/documents/document-center':{default:'document-center'},'@/lib/literature/library-store':{},'@/components/advising/advising-workspace':{default:'advising-workspace'}};
  deps['@/lib/access/workspace-license']=require('../lib/access/workspace-license.ts');
  const mod={exports:{}};vm.runInNewContext(compile(`app/${page}/page.tsx`),{module:mod,exports:mod.exports,require:n=>{const localized=require('./i18n-test-support.cjs').dependency(n);if(localized)return localized;assert(n in deps,n);return deps[n];}});
  const output=await mod.exports.default({searchParams:Promise.resolve({projeto:requested})});
  if(page==='orientacao'){
   const children=output.props.children;
   assert.equal(children[0].type,'project-choice');
   assert.equal(children[1].type,'advising-workspace');
   assert.equal(children[1].props.project,null,'invite redemption has no scientific project context');
   assert.equal(children[1].props.isOwner,false);
   for(const key of ['comments','meetings','versions','advisors','invites'])assert.equal(children[1].props[key].length,0);
  }else assert.equal(output.type,'project-choice',page);
  assert(!reads.some(t=>['scholar_project_results','scholar_manuscripts','scholar_manuscript_sections','scholar_project_comments'].includes(t)),page+' must not read another project');
 }console.log('PASS: actual module pages reject absent/empty/deleted/foreign projects before reading scientific content.');
})().catch(e=>{console.error(e);process.exit(1)});
