const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const fixture=require('./i18n-test-support.cjs');
const purchase='11111111-1111-4111-8111-111111111111',license='22222222-2222-4222-8222-222222222222';
const nodes=t=>!t||typeof t!=='object'?[]:Array.isArray(t)?t.flatMap(nodes):[t,...nodes(t.props?.children)];
const text=t=>typeof t==='string'||typeof t==='number'?String(t):!t||typeof t!=='object'?'':Array.isArray(t)?t.map(text).join(''):text(t.props?.children);
const tick=()=>new Promise(r=>setImmediate(r));
const pending={status:'payment_pending',fulfilled_license_id:null,kind:'recharge'};
function harness(order=pending,options={}){
 const hooks=[],effects=[],timers=new Map(),intervals=new Map(),redirects=[],rpc=[],http=[],filters=[];
 let cursor=0,timerId=0;
 const changed=(old,deps)=>!old||!deps||deps.some((value,index)=>!Object.is(value,old.deps[index]));
 const react={
  useState(initial){const index=cursor++;hooks[index]??={value:typeof initial==='function'?initial():initial};return [hooks[index].value,next=>{hooks[index].value=typeof next==='function'?next(hooks[index].value):next;}];},
  useMemo(fn,deps){const index=cursor++;if(changed(hooks[index],deps))hooks[index]={deps,value:fn()};return hooks[index].value;},
  useEffect(fn,deps){const index=cursor++,old=hooks[index];if(changed(old,deps)){hooks[index]={deps,cleanup:null};effects.push(()=>{old?.cleanup?.();hooks[index].cleanup=fn();});}},
 };
 const client={
  auth:{getUser:async()=>({data:{user:options.signedOut?null:{id:'buyer'}}})},
  rpc:async(name,args)=>{
   rpc.push({name,args});
   if(name==='scholar_create_purchase_request')return {data:purchase,error:null};
   assert.equal(name,'scholar_commerce_quote');
   if(args.p_kind==='recharge')return options.quoteError?{data:null,error:{message:'QUOTE_UNAVAILABLE'}}:
    {data:{totalAmountCents:7900*args.p_quantity,tokenAllowance:1000000*args.p_quantity},error:null};
   if(args.p_plan==='foco'&&args.p_coupon==='TESTEFOCO95')return {data:{grossAmountCents:9999,discountCents:9499,totalAmountCents:500,tokenAllowance:500000},error:null};
   if(args.p_plan==='foco')return {data:{grossAmountCents:9999,discountCents:800,totalAmountCents:9199,tokenAllowance:500000},error:null};
   return {data:{grossAmountCents:59900,discountCents:0,totalAmountCents:59900,tokenAllowance:3000000},error:null};
  },
  from(table){
   const q={select(){return q},order(){return q},limit(){return q},in(){return q},eq(key,value){filters.push([key,value]);return q},
    maybeSingle:async()=>({data:table==='scholar_commerce_settings'?{payments_enabled:options.paymentsEnabled!==false}:order,error:null}),
    then(resolve,reject){const data=table==='scholar_licenses'?(options.licenses??[{id:license,owner_id:'buyer',plan:'essential',status:'active',starts_at:'2020-01-01T00:00:00Z',ends_at:'2099-01-01T00:00:00Z'}]):[];return Promise.resolve({data,error:null}).then(resolve,reject);},
   };return q;
  },
 };
 const code=ts.transpileModule(fs.readFileSync('app/contratacao/page.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const search=options.search??('?pedido='+purchase+'&pagamento=retorno');
 const box={exports:{},URL,URLSearchParams,Date,console,window:{location:{href:'https://researchhub.com.br/contratacao'+search,search,assign:url=>redirects.push(url)}},
  setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id),
  setInterval:fn=>{intervals.set(++timerId,fn);return timerId;},clearInterval:id=>intervals.delete(id),
  fetch:async(url,init)=>{http.push({url,body:JSON.parse(init.body)});return Response.json({url:'https://asaas.com/checkoutSession/show?id=checkout-valid'});},
  require(name){
   if(name==='react')return react;if(name==='react/jsx-runtime')return {jsx:fixture.jsx,jsxs:fixture.jsx};if(name==='next/link')return {default:'Link'};
   if(name==='@/lib/supabase/browser')return {supabaseBrowser:()=>client};
   if(name==='@/lib/access/commerce')return require('../lib/access/commerce.ts');if(name==='@/lib/access/plans')return require('../lib/access/plans.ts');if(name==='@/lib/access/purchase-journey')return require('../lib/access/purchase-journey.ts');
   if(name==='@/lib/i18n/public-design-copy')return require('../lib/i18n/public-design-copy.ts');if(name==='@/lib/i18n/advisor-copy')return require('../lib/i18n/advisor-copy.ts');
   const dependency=fixture.dependency(name);if(dependency)return dependency;throw Error(name);
  },
 };
 vm.runInNewContext(code,box);
 const render=()=>{cursor=0;const tree=box.exports.default();while(effects.length)effects.shift()();return tree;};
 const flushTimers=async()=>{const queued=[...timers.values()];timers.clear();for(const fn of queued)await fn();};
 const mount=async()=>{for(let i=0;i<6;i++){render();await tick();render();await flushTimers();await tick();}return render();};
 const button=()=>nodes(render()).find(node=>node.type==='button'&&text(node)==='Comprar tokens extras');
 const createCalls=()=>rpc.filter(call=>call.name==='scholar_create_purchase_request');
 const dispose=()=>{for(const hook of hooks)hook?.cleanup?.();};
 return {render,mount,button,createCalls,flushTimers,dispose,redirects,rpc,http,filters,intervals};
}
(async()=>{
 const h=harness();await h.mount();
 assert(h.button(),'recharge controls appear after real auth, license loading and quote effects');assert.equal(h.button().props.disabled,false);await h.button().props.onClick();
 const created=h.createCalls();assert.equal(created.length,1);assert.equal(created[0].args.p_kind,'recharge');assert.equal(created[0].args.p_target_license,license);assert.equal(created[0].args.p_quantity,1);
 assert.equal(h.http.length,1);assert.equal(h.http[0].url,'/api/asaas/checkout');assert.equal(h.http[0].body.requestId,purchase);assert.match(h.redirects[0],/^https:\/\/asaas\.com\//);h.dispose();

 const expired=harness(pending,{search:'',licenses:[{id:license,owner_id:'buyer',organization_id:null,plan:'foco',status:'expired',starts_at:'2020-01-01T00:00:00Z',ends_at:'2021-01-01T00:00:00Z'}]});
 await expired.mount();assert.equal(expired.button(),undefined,'expired licenses cannot buy a recharge');
 assert.equal(expired.rpc.filter(call=>call.name==='scholar_commerce_quote'&&call.args.p_kind==='individual').at(-1).args.p_plan,'foco','rehire starts on the existing flexible plan');
 assert.match(text(expired.render()),/91,99/,'server renewal discount is shown in the actual summary');
 const renew=nodes(expired.render()).find(node=>node.type==='button'&&text(node)==='Continuar para pagamento seguro');assert(renew);await renew.props.onClick();
 assert.equal(expired.createCalls()[0].args.p_plan,'foco');assert.equal(expired.createCalls()[0].args.p_billing_schedule,'upfront');expired.dispose();
 const testCoupon=harness(pending,{search:'?plano=foco&cupom=TESTEFOCO95',licenses:[]});await testCoupon.mount();
 assert(testCoupon.rpc.some(call=>call.name==='scholar_commerce_quote'&&call.args.p_plan==='foco'&&call.args.p_coupon==='TESTEFOCO95'));
 assert.match(text(testCoupon.render()),/5,00/);const couponInput=nodes(testCoupon.render()).find(node=>node.type==='input'&&node.props.maxLength===40);assert.equal(couponInput.props.value,'TESTEFOCO95');
 const buyCoupon=nodes(testCoupon.render()).find(node=>node.type==='button'&&text(node)==='Continuar para pagamento seguro');await buyCoupon.props.onClick();assert.equal(testCoupon.createCalls()[0].args.p_coupon,'TESTEFOCO95');assert.equal(testCoupon.createCalls()[0].args.p_billing_schedule,'upfront');testCoupon.dispose();
 // An unavailable or outdated quote must not authorize another order.
 const unavailable=harness(pending,{quoteError:true});await unavailable.mount();assert(unavailable.button().props.disabled);await unavailable.button().props.onClick();assert.equal(unavailable.createCalls().length,0);assert.equal(unavailable.http.length,0);unavailable.dispose();
 const quantity=harness();await quantity.mount();const input=nodes(quantity.render()).find(node=>node.type==='input'&&node.props.type==='number'&&node.props.max===100);assert(input);input.props.onChange({target:{value:'2'}});quantity.render();assert(quantity.button().props.disabled,'new quantity waits for a new server quote');await quantity.button().props.onClick();assert.equal(quantity.createCalls().length,0);await quantity.flushTimers();assert.equal(quantity.button().props.disabled,false);await quantity.button().props.onClick();assert.equal(quantity.createCalls()[0].args.p_quantity,2);assert(quantity.rpc.some(call=>call.name==='scholar_commerce_quote'&&call.args.p_kind==='recharge'&&call.args.p_quantity===2));quantity.dispose();
 const disabled=harness(pending,{paymentsEnabled:false});await disabled.mount();await disabled.button().props.onClick();assert.equal(disabled.createCalls().length,1);assert.equal(disabled.http.length,0,'disabled payments cannot open a live checkout');assert.equal(disabled.redirects.length,0);disabled.dispose();
 const signedOut=harness(pending,{signedOut:true});await signedOut.mount();assert.equal(signedOut.button(),undefined,'signed-out users cannot reach recharge controls');signedOut.dispose();

 for(const [order,expected] of [[pending,null],[{status:'activated',fulfilled_license_id:null,kind:'recharge'},null],[{status:'activated',fulfilled_license_id:license,kind:'recharge'},'/licenca'],[{status:'activated',fulfilled_license_id:license,kind:'individual'},'/dashboard']]){
  const r=harness(order);await r.mount();assert.deepEqual(r.redirects,expected?[expected]:[]);
  assert(r.filters.some(([key,value])=>key==='requester_id'&&value==='buyer'));r.dispose();
 }
 console.log('PASS: real recharge page loads without hook-index fixtures, waits for valid server quotes, sends the selected license/quantity to checkout and redirects only after confirmed fulfillment.');
})().catch(error=>{console.error(error);process.exitCode=1;});
