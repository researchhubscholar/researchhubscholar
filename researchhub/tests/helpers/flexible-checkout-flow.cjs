const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// Use the real handlers and commerce SQL. Only the external payment provider
// and the Supabase transport are replaced; no network or real charge is made.
module.exports = function flexibleCheckoutFlow(db) {
  const env = {
    ASAAS_API_KEY: 'isolated-provider-key', ASAAS_ENVIRONMENT: 'sandbox',
    ASAAS_WEBHOOK_TOKEN: 'isolated-webhook-secret',
    RESEARCHHUB_ASAAS_CHECKOUT_READY: 'true', NEXT_PUBLIC_SITE_URL: 'https://isolated.test',
  };
  const provider = new Map();
  let buyer;
  function load(file, deps = {}, fetcher) {
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const box = { exports: {}, require: name => name === 'server-only' ? {} : name in deps ? deps[name] : require(name),
      process: { env }, Request, Response, URL, AbortSignal, Buffer, fetch: fetcher,
      console: { info() {}, error() {} } };
    vm.runInNewContext(code, box, { filename: file });
    return box.exports;
  }
  function from(table) {
    assert(['scholar_purchase_requests', 'scholar_payment_events', 'scholar_commerce_settings', 'scholar_licenses'].includes(table));
    const filters = [], params = [];
    let patch, columns = '*';
    const column = value => { assert(/^[a-z_]+$/.test(value)); return value; };
    const bind = value => { params.push(value); return '$' + params.length; };
    const query = {
      select(value) { columns = value; return query; },
      eq(key, value) { filters.push(column(key) + '=' + bind(value)); return query; },
      in(key, values) { filters.push(column(key) + ' in (' + values.map(bind).join(',') + ')'); return query; },
      is(key, value) { assert.equal(value, null); filters.push(column(key) + ' is null'); return query; },
      update(value) { patch = value; return query; },
      async run() {
        try {
          assert(columns === '*' || columns.split(',').every(c => /^[a-z_]+$/.test(c)));
          const where = filters.length ? ' where ' + filters.join(' and ') : '';
          const sql = patch
            ? 'update ' + table + ' set ' + Object.entries(patch).map(([k, v]) => column(k) + '=' + bind(v)).join(',') + where + ' returning ' + columns
            : 'select ' + columns + ' from ' + table + where;
          return { data: (await db.query(sql, params)).rows, error: null };
        } catch (error) { return { data: null, error }; }
      },
      async maybeSingle() { const result = await query.run(); return { data: result.data?.[0] || null, error: result.error }; },
      then(resolve, reject) { return query.run().then(resolve, reject); },
    };
    return query;
  }
  const admin = { from, async rpc(name, args) {
    assert.equal(name, 'scholar_fulfill_paid_request');
    try {
      const result = await db.query('select scholar_fulfill_paid_request($1,$2,$3,$4) as value',
        [args.p_request, args.p_provider_event, args.p_provider_payment, args.p_provider_subscription]);
      return { data: result.rows[0].value, error: null };
    } catch (error) { return { data: null, error }; }
  } };
  const session = { from, auth: { getUser: async () => ({ data: { user: { id: buyer } }, error: null }) },
    async rpc(name, args) {
      assert.equal(name, 'scholar_flexible_checkout_qa_allowed');
      try { return { data: await scalar('select scholar_private.flexible_checkout_qa_allowed($1,$2)', [buyer,args.p_plan]), error: null }; }
      catch(error) { return { data: null, error }; }
    },
  };
  const payments = load('lib/payments/asaas.ts');
  const next = { NextResponse: { json: (value, options) => Response.json(value, options) } };
  const checkout = load('app/api/asaas/checkout/route.ts', {
    'next/server': next, '@/lib/supabase/admin': { supabaseAdmin: () => admin },
    '@/lib/supabase/server': { supabaseServer: async () => session },
    '@/lib/payments/asaas': payments, '@/lib/access/plans': load('lib/access/plans.ts'),
    '@/lib/ai/config': { scholarAIReady: true },
  }, async (url, options) => {
    assert.equal(url, 'https://api-sandbox.asaas.com/v3/checkouts');
    const body = JSON.parse(options.body), id = crypto.randomUUID();
    assert.deepEqual(body.billingTypes, ['PIX', 'CREDIT_CARD']);
    assert.deepEqual(body.chargeTypes, ['DETACHED']);
    provider.set(id, body);
    return Response.json({ id });
  }).POST;
  const webhook = load('app/api/asaas/webhook/route.ts', {
    'next/server': next, '@/lib/supabase/admin': { supabaseAdmin: () => admin }, '@/lib/payments/asaas': payments,
  }).POST;
  const scalar = async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0])[0];
  async function send(event, token = env.ASAAS_WEBHOOK_TOKEN) {
    const response = await webhook(new Request('https://isolated.test/api/asaas/webhook', {
      method: 'POST', headers: { 'asaas-access-token': token }, body: JSON.stringify(event),
    }));
    return { status: response.status, body: await response.json() };
  }
  return async function paid(requestId, { scopedQA = false } = {}) {
    await db.exec('reset role');
    const request = (await db.query('select * from scholar_purchase_requests where id=$1', [requestId])).rows[0];
    buyer = request.requester_id;
    let checkoutId = request.provider_checkout_id;
    if (!checkoutId) {
      if (!scopedQA && ['foco', 'evolucao', 'jornada'].includes(request.plan)) {
        const count = provider.size;
        await db.exec('update scholar_commerce_settings set flexible_plans_enabled=false');
        try {
          const paused = await checkout(new Request('https://isolated.test/api/asaas/checkout', {
            method: 'POST', body: JSON.stringify({ requestId }),
          }));
          assert.equal(paused.status, 503, 'pausing flexible sales must also stop checkout for previously created orders');
          assert.equal(provider.size, count, 'paused sales must never create an external charge');
        } finally { await db.exec('update scholar_commerce_settings set flexible_plans_enabled=true'); }
      }
      const response = await checkout(new Request('https://isolated.test/api/asaas/checkout', {
        method: 'POST', body: JSON.stringify({ requestId, total_amount_cents: 1, token_allowance: 999999999 }),
      }));
      assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
      checkoutId = await scalar('select provider_checkout_id from scholar_purchase_requests where id=$1', [requestId]);
      const item = provider.get(checkoutId).items[0];
      assert.equal(Math.round(item.value * 100), request.total_amount_cents);
      if (request.kind === 'individual') assert(item.description.includes(request.duration_months + ' meses'));
      assert.equal(await scalar('select status from scholar_purchase_requests where id=$1', [requestId]), 'payment_pending');
      assert.equal(await scalar('select fulfilled_license_id from scholar_purchase_requests where id=$1', [requestId]), null);
    }
    const event = { id: 'evt_' + requestId, event: 'CHECKOUT_PAID', checkout: {
      id: checkoutId, status: 'PAID', externalReference: 'untrusted-and-ignored',
      items: [{ quantity: 1, value: request.total_amount_cents / 100 }],
    } };
    if (request.status !== 'activated') {
      assert.equal((await send(event, 'wrong-token')).status, 401);
      assert.equal((await send({ ...event, checkout: { ...event.checkout, items: [{ quantity: 1, value: 0.01 }] } })).status, 422);
      assert.equal((await send({ ...event, event: 'CHECKOUT_CREATED' })).body.ignored, true);
      assert.equal(await scalar('select fulfilled_license_id from scholar_purchase_requests where id=$1', [requestId]), null);
    }
    const first = await send(event);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const repeat = await send(event);
    assert.equal(repeat.status, 200);
    assert.equal(repeat.body.alreadyProcessed, true);
    assert.equal(await scalar('select provider from scholar_payment_events where provider_event_id=$1', [event.id]), 'asaas');
    assert.equal(Number(await scalar('select count(*) from scholar_payment_events where purchase_request_id=$1', [requestId])), 1);
    return scalar('select fulfilled_license_id from scholar_purchase_requests where id=$1', [requestId]);
  };
};
