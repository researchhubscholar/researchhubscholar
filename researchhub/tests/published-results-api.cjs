const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const assist=require('../lib/ai/assist.ts'),extraction=require('../lib/research-data/extraction.ts'),evidence=require('../lib/research-data/evidence.ts'),anchorReview=require('../lib/research-data/anchor-review.ts');
const native=require('../lib/ai/manuscript-native-output.ts'),budget=require('../lib/ai/structured-output.ts'),wallet=require('../lib/ai/wallet-selection.ts');
const fixture=require('./fixtures/published-results-source.json');
const user='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',project='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',license='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const context={task:'results_extraction',source:fixture.source,objective:'Dor aos seis meses',publishedArticleConfirmed:true};
const compile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
function route({signedIn=true,owned=true,archived=false,foreignArticle=false,changedAbstract=false,failProvider=false,wrongAnchor=false,failReview=false,highUsage=false,observedV6Usage=false,failArtifact=false}={}){
 const rpc=[],artifacts=[],provider=[],failed=[];let activeContext=context;
 function from(table){const filters=[],q={select(){return q;},eq(key,value){filters.push([key,value]);return q;},in(){return q;},lt(){return q;},insert(value){artifacts.push(value);return q;},update(value){artifacts.push(value);if(value.output_snapshot&&failArtifact)q.artifactFailure=true;return q;},maybeSingle:async()=>({data:table==='research_projects'?owned?{id:project,study_type:'Revisão sistemática',archived_at:archived?'2026-01-01':null}:null:table==='library_articles'?foreignArticle?null:{id:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',abstract:changedAbstract?'Changed abstract':fixture.source.pages[0].text}:null,error:null}),then(resolve){assert(filters.some(([key,value])=>key==='user_id'&&value===user)||!['scholar_wallets','scholar_usage'].includes(table));resolve({data:table==='scholar_usage'?[]:table==='scholar_wallets'?[{id:'wallet',license_id:license,user_id:user,allowance:1000000,used:0,reserved:0}]:table==='scholar_licenses'?[{id:license,status:'active',mode:'live',starts_at:'2020-01-01',ends_at:'2099-01-01'}]:null,error:q.artifactFailure?Error('artifact write failed'):null});}};return q;}
 const db={auth:{getUser:async()=>({data:{user:signedIn?{id:user}:null}})},from,rpc:async(name,args)=>{rpc.push({name,args});return{error:null};}};
 const config={scholarAI:{model:'test-model',reservedTokens:10000,maxAssistOutputTokens:4000,reasoning:'minimal'},scholarAIReady:true,scholarAIModels:[{id:'test-model',model:{}}],scholarAIProviderOptions:{openai:{}},estimatedCost:()=>.001,providerErrorText:error=>error?.message||'',retryWithFallback:()=>false,providerErrorDiagnostic:()=>({})};
 const sdk={generateText:async args=>{
  provider.push(args);
  if(provider.length===2){
   if(failReview)throw Object.assign(Error('review provider failed'),{usage:{inputTokens:500,outputTokens:20},response:{id:'failed-review'}});
   const promptContext=JSON.parse(args.prompt.split('CONTEXTO\n')[1]);
   return{output:{decisions:promptContext.targets.map(target=>({row:target.row,field:target.field,anchorId:target.candidates[0].id}))},usage:{inputTokens:300,outputTokens:50},response:{id:'provider-review'}};
  }
  if(failProvider)throw Object.assign(Error('provider failed'),{usage:{inputTokens:500,outputTokens:20},response:{id:'failed-provider'}});
  const anchors=extraction.resultsSourceAnchors(activeContext.source);
  const bank=require('../lib/research-data/literal-spans.ts').literalFieldSpans(activeContext.source);
  const spanIndex=(key,raw)=>{const i=bank[key].findIndex(span=>span.raw===raw);return i<0?null:i+1;};
  return{output:{title:'Results',summary:'Review source',warnings:[],caution:'Human review',recommendations:[{targetField:'reportedResults',label:'Result',source:'',rationale:'Source',confidence:'media',content:{scope:bank.scope,results:[{measure:'effect',fields:Object.fromEntries(evidence.evidenceFields.map(key=>[key,key==='timepoint'?{spanId:spanIndex(key,'T 24')}:key==='uncertainty'?{spanId:spanIndex(key,'− 5.1 to − 1.3')}:key==='value'?{raw:'− 3.2',anchorId:anchors.find(a=>a.text.includes('− 3.2')).id}:wrongAnchor&&key==='outcome'?{raw:'running pain',anchorId:'p1a7'}:{raw:null,anchorId:null}]))}]}}]},usage:highUsage?{inputTokens:9000,outputTokens:700}:observedV6Usage?{inputTokens:7434,outputTokens:613}:{inputTokens:1000,outputTokens:500},response:{id:'provider-1'}};
 },jsonSchema:schema=>schema,Output:{object:args=>args}};

 const mod={exports:{}};
 vm.runInNewContext(compile('app/api/ai/assist/route.ts'),{module:mod,exports:mod.exports,Request,Response,TextEncoder,URL,AbortSignal,crypto:require('node:crypto').webcrypto,console:{error(){},warn(){},log(){}},require(name){
  if(name==='next/server')return{NextResponse:{json:(body,init)=>Response.json(body,init)}};
  if(name==='ai')return sdk;if(name.endsWith('/supabase/server'))return{supabaseServer:async()=>db};if(name.endsWith('/supabase/admin'))return{supabaseAdmin:()=>db};
  if(name.endsWith('/ai/config'))return config;if(name.endsWith('/ai/assist'))return assist;
  if(name.endsWith('/ai/localized-output'))return{localizeAIError:(_request,message)=>message};
  if(name.endsWith('/ai/language'))return{requestOutputLanguage:()=> 'pt-BR',languageInstruction:()=> 'Portuguese'};
  if(name.endsWith('/ai/wallet-selection'))return wallet;if(name.endsWith('/ai/financial-guard'))return{verifyFinancialEnvelope:async()=>{}};
  if(name.endsWith('/ai/failed-reservation'))return{providerMetering:value=>value?.usage?{...value.usage,providerId:value.response?.id,costUsd:.001}:null,settleFailedReservation:async(...args)=>{failed.push(args);return'refunded';},reservationNotice:()=> 'Reservation recorded'};
  if(name.endsWith('/research-data/anchor-review'))return anchorReview;if(name.endsWith('/research-data/extraction'))return extraction;if(name.endsWith('/research-data/evidence'))return evidence;
  if(name.endsWith('/ai/manuscript-native-output'))return native;if(name.endsWith('/ai/structured-output'))return budget;
  return {};
 }});
 return{rpc,artifacts,provider,failed,call:async(input=context)=>{activeContext=input;const response=await mod.exports.POST(new Request('https://researchhub.test/api/ai/assist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({feature:'reading',projectId:project,context:input})}));return{status:response.status,body:await response.json()};}};
}
(async()=>{
 const api=route(),response=await api.call();assert.equal(response.status,200,JSON.stringify(response.body));assert.equal(response.body.mode,'live');
 assert.equal(api.provider.length,1);assert.equal(api.rpc[0].name,'scholar_reserve');assert.equal(api.rpc[0].args.p_feature,'reading');assert.equal(api.rpc[0].args.p_project,project);
 const settled=api.rpc.find(item=>item.name==='scholar_settle');assert.equal(settled.args.p_input,1000);assert.equal(settled.args.p_output,500);assert.equal(settled.args.p_failed,false);
 const initial=api.artifacts.find(item=>item.input_snapshot);assert.equal(initial.prompt_version,extraction.resultsExtractionVersion);assert(!JSON.stringify(initial.input_snapshot).includes(fixture.resultsQuote));assert.deepEqual(Array.from(initial.input_snapshot.context.pages),[1]);
 const parsed=JSON.parse(response.body.output.recommendations[0].content);assert.equal(parsed.results.length,1);assert.equal(parsed.verification,'literal_in_supplied_text');assert.equal(parsed.results[0].fields.value.raw,'− 3.2');assert.equal(parsed.results[0].fields.timepoint.raw,'T 24');assert.equal(parsed.results[0].fields.uncertainty.raw,'− 5.1 to − 1.3');assert.equal(parsed.spanSelections.length,2);
 for(const options of [{signedIn:false},{owned:false},{archived:true},{foreignArticle:true},{changedAbstract:true}]){
  const h=route(options),input={...context,source:{...fixture.source,...(options.foreignArticle?{articleId:'dddddddd-dddd-4ddd-8ddd-dddddddddddd'}:{}),...(options.changedAbstract?{kind:'abstract',articleId:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',totalPages:1,pages:[{page:0,text:fixture.source.pages[0].text}]}:{})}};
  const denied=await h.call(input);assert(denied.status>=400);assert.equal(h.rpc.length,0);assert.equal(h.provider.length,0);
 }
 const failure=route({failProvider:true}),bad=await failure.call();assert.equal(bad.status,400);assert.equal(failure.failed.length,1);assert.equal(failure.failed[0][2].inputTokens,500);
 const publishedCase=require('./fixtures/published-results-corpus.json').cases.find(c=>c.id==='0295645');
 const reviewContext={...context,source:publishedCase.source,objective:publishedCase.objective};
 const corrected=route({wrongAnchor:true}),repair=await corrected.call(reviewContext);assert.equal(repair.status,200,JSON.stringify(repair.body));assert.equal(corrected.provider.length,2);
 const repaired=JSON.parse(repair.body.output.recommendations[0].content);assert.equal(repaired.results[0].fields.outcome.raw,'running pain');assert.equal(repaired.results[0].fields.value.raw,'− 3.2');assert.equal(repaired.anchorReview.status,'completed');assert.equal(repaired.anchorReview.providerId,'provider-review');
 assert.equal(corrected.rpc.filter(r=>r.name==='scholar_reserve').length,1,'Both calls stay inside the original reservation');
 const total=corrected.rpc.find(r=>r.name==='scholar_settle');assert.equal(total.args.p_input,1300);assert.equal(total.args.p_output,550);assert.equal(repair.body.usage.inputTokens,1300);
 assert(repair.body.output.warnings.some(w=>w.includes('outro trecho literal')),'Do not silently change evidence support');
 const oldUsage=route({wrongAnchor:true,observedV6Usage:true}),recovered=await oldUsage.call(reviewContext);
 assert.equal(recovered.status,200,JSON.stringify(recovered.body));assert.equal(oldUsage.provider.length,2,'Compact review fits the exact input/output usage from the previous live failure.');
 assert.equal(JSON.parse(recovered.body.output.recommendations[0].content).results[0].fields.outcome.raw,'running pain');
 assert.equal(oldUsage.rpc.filter(r=>r.name==='scholar_reserve').length,1);assert(recovered.body.usage.inputTokens+recovered.body.usage.outputTokens<10000);
 const limited=route({wrongAnchor:true,highUsage:true}),limit=await limited.call(reviewContext);assert.equal(limit.status,200);assert.equal(limited.provider.length,1);assert.equal(JSON.parse(limit.body.output.recommendations[0].content).anchorReview.status,'skipped_budget');
 const reviewFailed=route({wrongAnchor:true,failReview:true}),partial=await reviewFailed.call(reviewContext);assert.equal(partial.status,200);assert.equal(reviewFailed.provider.length,2);assert.equal(partial.body.usage.inputTokens,1500);assert.equal(partial.body.usage.outputTokens,520);assert.equal(JSON.parse(partial.body.output.recommendations[0].content).results[0].fields.outcome.raw,null);
 const historyFailure=route({wrongAnchor:true,failArtifact:true}),history=await historyFailure.call(reviewContext);assert.equal(history.status,400);assert.equal(historyFailure.failed.length,1);assert.equal(historyFailure.failed[0][2].inputTokens,1300);assert.equal(historyFailure.failed[0][2].outputTokens,550,'A persistence failure must retain metering for both provider calls');
 console.log('PASS: actual extraction API uses reading wallet reservation/settlement, strict native output, grounded fields, redacted input history, project/article ownership, archived blocking and metered failure handling.');
})().catch(error=>{console.error(error);process.exitCode=1;});
