const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const compile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const licenseModule={exports:{}};
new Function('require','module','exports',compile('lib/access/workspace-license.ts'))(require,licenseModule,licenseModule.exports);
const {getWorkspaceAccess,accessibleWorkspaceProjects}=licenseModule.exports;
const user='test-user',project='00000000-0000-4000-8000-000000000001';
const active={owner_id:user,organization_id:null,status:'active',starts_at:'2020-01-01T00:00:00Z',ends_at:'2099-01-01T00:00:00Z'};
let state,calls;
function client(){return {
 auth:{getUser:async()=>({data:{user:state.anonymous?null:{id:user}}})},
 rpc:async(name,args)=>{
  calls.push({name,args});
  if(name==='scholar_product_access_state')return {data:{allowed:state.rpcAllowed!==false,reason:'beta_access'},error:state.accessError?{message:'unavailable'}:null};
  if(name==='scholar_workspace_state')return {data:{canRead:state.paidHistory===true,canEdit:false},error:state.historyError?{message:'unavailable'}:null};
  if(name==='scholar_is_project_advisor')return {data:state.advisor===true&&args.p_project===project,error:state.advisorError?{message:'unavailable'}:null};
  throw Error('Unexpected RPC '+name);
 },
 from(table){const result={data:table==='scholar_licenses'?(state.licenses||[]):(state.memberships||[]),error:state.lookupError?{message:'unavailable'}:null};
  const chain={select(){return chain},in(){return chain},eq(){return chain},maybeSingle:async()=>({data:state.archived?{archived_at:'2026-01-01T00:00:00Z'}:null,error:null}),then(resolve,reject){return Promise.resolve(result).then(resolve,reject)}};return chain;}
};}
const cookies=()=>({getAll:()=>[],set:()=>{}});
const response={next:()=>({kind:'next',cookies:cookies()}),redirect:url=>({kind:'redirect',url:String(url),cookies:cookies()}),json:(_,options)=>({kind:'json',status:options.status,cookies:cookies()})};
const mod={exports:{}};
new Function('require','module','exports',compile('middleware.ts'))(name=>{
 if(name==='@supabase/ssr')return {createServerClient:client};
 if(name==='next/server')return {NextResponse:response};
 if(name==='./lib/access/workspace-license')return licenseModule.exports;
 if(name==='./lib/access/advisor-mode')return {isAdvisorOnly:async()=>state.advisorOnly===true};
 throw Error('Unexpected module '+name);
},mod,mod.exports);
const originalEnv={url:process.env.NEXT_PUBLIC_SUPABASE_URL,key:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,anon:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY};
function nextUrl(url){const value=new URL(url);value.clone=()=>nextUrl(String(value));return value;}
async function route(path,options={}){state=options;calls=[];return mod.exports.middleware({nextUrl:nextUrl('https://qa.test'+path),cookies:cookies()});}
(async()=>{
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://database.test';process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='test';
 for(const path of ['/acervo','/manuscrito?projeto='+project,'/documentos?projeto='+project])assert.equal((await route(path,{paidHistory:true})).kind,'next','Expired paying authors retain read/export routes');
 assert.equal(new URL((await route('/ideias',{paidHistory:true})).url).pathname,'/acervo');
 assert.equal((await route('/acervo',{historyError:true})).kind,'redirect');
 assert.equal(new URL((await route('/meu-trabalho?id='+project,{licenses:[active],archived:true})).url).pathname,'/acervo');
 // A legacy beta flag alone never grants author tools, even after email confirmation.
 for(const path of ['/dashboard','/ideias','/descobrir','/biblioteca','/meu-trabalho','/resultados','/documentos','/geracoes','/scholar/onboarding']){
  const result=await route(path);assert.equal(new URL(result.url).pathname,'/contratacao',path);
 }
 assert.equal((await route('/orientacao')).kind,'next','First invitation must be reachable without a paid license or existing grant');
 assert.equal(new URL((await route('/dashboard',{advisorOnly:true})).url).pathname,'/orientacao','Advisor home links return to shared projects rather than checkout');
 assert.equal((await route('/orientacao?projeto='+project)).kind,'next','The page must offer an inbox when RLS does not return the requested project');
 for(const path of ['/orientacao/private','/manuscrito','/manuscrito?projeto=invalid','/manuscrito?projeto='+project])assert.equal(new URL((await route(path)).url).pathname,'/contratacao',path);
 assert.equal((await route('/manuscrito?projeto='+project,{advisor:true})).kind,'next','A valid shared grant permits manuscript review without a personal license');
 assert(calls.some(c=>c.name==='scholar_is_project_advisor'&&c.args.p_project===project));
 for(const options of [{advisor:false},{advisor:true,advisorError:true}])assert.equal((await route('/manuscrito?projeto='+project,options)).kind,'redirect','Revoked, expired or unavailable grant fails closed');
 assert.equal((await route('/resultados?projeto='+project,{advisor:true})).kind,'redirect','A shared grant cannot open private patient/results tools');
 assert.equal((await route('/manuscrito?projeto=00000000-0000-4000-8000-000000000002',{advisor:true})).kind,'redirect','Other projects remain blocked');
 for(const path of ['/orientacao','/manuscrito?projeto='+project])assert.equal(new URL((await route(path,{anonymous:true})).url).pathname,'/login');
 assert.equal((await route('/manuscrito?projeto='+project,{licenses:[active]})).kind,'next','Paid author behavior remains available');
 assert.equal(new URL((await route('/dashboard',{lookupError:true})).url).pathname,'/licenca');
 state={licenses:[active],rpcAllowed:false};calls=[];assert.equal((await getWorkspaceAccess(client(),user)).allowed,false,'A license cannot override a denied product access state');
 state={licenses:[{...active,ends_at:'2020-01-01T00:00:00Z'}]};calls=[];assert.equal((await getWorkspaceAccess(client(),user)).allowed,false,'Expired author license remains denied');
 const projects=[{id:'own',owner_id:user},{id:'shared',owner_id:'another-author'}];
 assert.deepEqual(accessibleWorkspaceProjects(projects,user,false).map(p=>p.id),['shared'],'An unpaid author cannot regain owned projects through the invitation page or manuscript picker');
 assert.deepEqual(accessibleWorkspaceProjects(projects,user,true),projects);
 delete process.env.NEXT_PUBLIC_SUPABASE_URL;delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 assert.equal((await route('/orientacao')).status,503,'Missing backend fails closed');
 assert.equal((await route('/manuscrito?projeto='+project,{advisor:true})).status,503);
 console.log('PASS: actual middleware preserves paid gates, allows the free invitation inbox and current shared manuscript grants, denies revoked/foreign/private routes, and filters unlicensed owned projects.');
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>{
 for(const [key,value] of Object.entries({NEXT_PUBLIC_SUPABASE_URL:originalEnv.url,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:originalEnv.key,NEXT_PUBLIC_SUPABASE_ANON_KEY:originalEnv.anon}))if(value===undefined)delete process.env[key];else process.env[key]=value;
});
