const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, file);
const model = require('../lib/research-data/model.ts');
const samples = require('../lib/research-data/samples.ts');
const ooxml = require('../lib/exports/ooxml.ts');
const clone = value => JSON.parse(JSON.stringify(value));

for (const locale of ['pt-BR', 'es']) {
  let sample = samples.reviewSample(locale);
  assert.equal(sample.kind, 'published_aggregate');
  assert.equal(model.reviewSummary(sample).studies, 3);
  assert.equal(model.reviewSummary(sample).documents, 4);
  assert.deepEqual(model.reviewIssues(sample.results[3], sample), ['group']);
  assert.throws(() => model.decideReview(sample, 'result-4', 'approved'), /review_incomplete/);
  sample = model.applySourceValues(sample, 'result-4');
  assert.equal(sample.results[3].review, 'pending', 'Applying source values cannot imply human approval.');
  sample = model.decideReview(sample, 'result-4', 'approved');
  assert.equal(model.reviewSummary(sample).approved.length, 1);
  const before = clone(sample);
  sample = model.editReview(sample, 'result-4', { value: 0 });
  assert.equal(sample.results[3].review, 'pending');
  assert(model.reviewIssues(sample.results[3], sample).includes('value'));
  for (const patch of [{ timepoint: '24' }, { denominator: 100 }, { unit: 'mg' }, { value: NaN }, { denominator: 0 }]) {
    const tampered = model.editReview(before, 'result-4', patch);
    assert.throws(() => model.decideReview(tampered, 'result-4', 'approved'), /review_incomplete/);
  }
  const stale = clone(before); stale.documents.find(doc => doc.id === 'doc-b').version = 'changed';
  assert.equal(model.reviewSummary(stale).approved.length, 0, 'Changed source must invalidate prior approval.');
  const wrongStudy = clone(before); wrongStudy.results[3].studyId = 'A';
  assert.equal(model.isApproved(wrongStudy.results[3], wrongStudy), false);
  assert.throws(() => model.decideReview(before, 'result-6', 'approved'), /review_incomplete/);
  const inventedN = model.editReview(before, 'result-6', { denominator: 50 });
  assert.throws(() => model.decideReview(inventedN, 'result-6', 'approved'), /review_incomplete/);
  assert.throws(() => model.decideReview(before, 'result-1', 'rejected'), /reason_required/);
  assert.equal(model.reviewSummary(model.decideReview(before, 'result-6', 'rejected', 'n unavailable')).rejected, 1);
  // A genuinely reported zero is valid; a missing denominator is still missing.
  const zero = samples.reviewSample(locale); zero.cells[0].value = 0; zero.results[0].value = 0;
  assert.equal(model.reviewIssues(zero.results[0], zero).length, 0);
  assert.equal(model.reviewSummary(model.decideReview(zero, 'result-1', 'approved')).approved[0].value, 0);
}

let collection = samples.collectionSample();
assert.equal(collection.kind, 'individual_records');
assert.equal(collection.records.length, 120);
assert.equal(model.qualityIssues(collection).length, 6);
assert.equal(model.qualityIssues(collection).filter(issue => issue.code === 'duplicate').length, 2);
assert.throws(() => model.confirmCollection(collection, true), /quality_incomplete/);
assert.throws(() => model.runDescriptive(collection), /collection_unreviewed/);
collection = model.editRecord(collection, 'record-20', { code: 'P020' });
collection = model.editRecord(collection, 'record-35', { group: '1' });
collection = model.editRecord(collection, 'record-50', { wait: '62' });
assert.equal(collection.records[49].original.wait, '-8', 'Received value must be retained.');
assert.equal(model.qualityIssues(collection).length, 2);
assert.throws(() => model.confirmCollection(collection, false), /quality_incomplete/);
collection = model.confirmCollection(collection, true);
const snapshot = model.runDescriptive(collection);
assert.equal(snapshot.total, 120); assert.equal(snapshot.excluded, 0);
assert.equal(snapshot.recordIds.length, 120); assert.equal(snapshot.rowSources[0].sourceRow, 2);
// Independent reference: Python statistics.mean/stdev/median on the specified sample, excluding the two absent measurements.
for (const [row, expected] of snapshot.groups.map((row, i) => [row, [
  { n: 60, missing: 0, mean: 33.7, sd: 12.717664213637953, median: 34.5 },
  { n: 58, missing: 2, mean: 40.258620689655174, sd: 12.499207476388655, median: 39.5 },
][i]])) {
  for (const key of Object.keys(expected)) assert(Math.abs(row[key] - expected[key]) < 1e-10, `${key}: ${row[key]} vs ${expected[key]}`);
}
assert(model.isCurrent(snapshot, collection));
const edited = model.editRecord(collection, 'record-1', { wait: '0' });
assert.equal(model.isCurrent(snapshot, edited), false);
assert(edited.records.filter(row => row.review !== 'excluded').every(row => row.review === 'pending'));
const introducedDuplicate = model.editRecord(collection, 'record-1', { code: 'P002' });
assert.equal(model.qualityIssues(introducedDuplicate).filter(issue => issue.code === 'duplicate').length, 2);
assert.throws(() => model.confirmCollection(introducedDuplicate, true), /quality_incomplete/);
assert.throws(() => model.excludeRecord(collection, 'record-1', ''), /exclusion_invalid/);
const excluded = model.confirmCollection(model.excludeRecord(collection, 'record-1', 'out of target population'), true);
assert.equal(model.runDescriptive(excluded).excluded, 1);
assert.equal(model.runDescriptive(excluded).recordIds.includes('record-1'), false);

// Exercise the actual client component, its buttons, controlled inputs and downloaded OOXML.
const source = fs.readFileSync('components/research-data/prototype.tsx', 'utf8');
const js = ts.transpileModule(source, { fileName: 'prototype.tsx', compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
const text = node => node == null || node === false ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(text).join('') : text(node.props?.children);
const nodes = tree => tree == null || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
function harness(locale) {
  const state = [], downloads = []; let cursor = 0, currentLocale = locale;
  const jsx = (type, props) => ({ type, props: props || {} });
  const mod = { exports: {} };
  vm.runInNewContext(js, { module: mod, exports: mod.exports, require(name) {
    if (name === 'react') return { useState(initial) { const i = cursor++; if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial; return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }]; }, useMemo: f => f() };
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name.includes('language-provider')) return { useLanguage: () => ({ locale: currentLocale, setLocale: value => { currentLocale = value; } }) };
    if (name.includes('research-data/model')) return model;
    if (name.includes('research-data/samples')) return samples;
    if (name.includes('exports/ooxml')) return { ...ooxml, downloadBinary: (bytes, filename) => downloads.push({ bytes, filename }) };
    if (name.endsWith('.module.css')) return { default: new Proxy({}, { get: (_, key) => key }), __esModule: true };
    throw Error(`Unexpected dependency ${name}`);
  } });
  const render = () => { cursor = 0; return mod.exports.default(); };
  const button = label => { const found = nodes(render()).find(node => node.type === 'button' && text(node).trim() === label); assert(found, `Missing button ${label}`); return found; };
  return { render, downloads, button, click(label) { const b = button(label); assert(!b.props.disabled, `${label} is disabled`); b.props.onClick(); },
    step(key) { const items = nodes(render()).filter(node => node.type === 'nav')[0]; nodes(items).filter(node => node.type === 'button')[key].props.onClick(); },
    field(label, value) { const parent = nodes(render()).find(node => node.type === 'label' && text(node).startsWith(label)); assert(parent, `Missing field ${label}`); const input = nodes(parent).find(node => node.type === 'input' || node.type === 'select'); assert(input); input.props.onChange({ target: { value, checked: value } }); },
    pickResult(id) { nodes(render()).find(node => node.type === 'select').props.onChange({ target: { value: id } }); },
    record(code) { const b = nodes(render()).find(node => node.type === 'button' && text(node).startsWith(code)); assert(b, `Missing record ${code}`); b.props.onClick(); },
  };
}
for (const locale of ['pt-BR', 'es']) {
  const es = locale === 'es', h = harness(locale), t = (pt, spanish) => es ? spanish : pt;
  assert(text(h.render()).includes(t('Da fonte ao resultado.', 'De la fuente al resultado.')));
  h.step(3);
  assert(h.button(t('Baixar Word', 'Descargar Word')).props.disabled);
  h.step(2);
  assert(h.button(t('Confirmar extração', 'Confirmar extracción')).props.disabled);
  h.click(t('Usar valores da fonte', 'Usar valores de la fuente'));
  h.click(t('Confirmar extração', 'Confirmar extracción'));
  h.step(3);
  h.click(t('Baixar Word', 'Descargar Word')); h.click(t('Baixar Excel', 'Descargar Excel'));
  assert.equal(h.downloads.length, 2);
  assert(Buffer.from(h.downloads[0].bytes).includes(Buffer.from('doc-b')));
  assert(Buffer.from(h.downloads[0].bytes).includes(Buffer.from(es ? 'es-ES' : 'pt-BR')));
  h.step(2); h.pickResult('result-6');
  assert(h.button(t('Confirmar extração', 'Confirmar extracción')).props.disabled);
  h.field(t('n analisado', 'n analizado'), '40');
  assert(h.button(t('Confirmar extração', 'Confirmar extracción')).props.disabled, 'Typing an unreported n must never unlock approval.');
  h.step(0);
  const collectionButton = nodes(h.render()).find(node => node.type === 'button' && text(node).includes(t('Coleta retrospectiva', 'Recogida retrospectiva')));
  collectionButton.props.onClick(); h.step(3);
  assert(h.button(t('Preparar tabela descritiva', 'Preparar tabla descriptiva')).props.disabled);
  h.step(2);
  h.field(t('Código de pesquisa', 'Código de investigación'), 'P020');
  h.record('P035'); h.field(t('Turno · 1 = manhã; 2 = tarde', 'Turno · 1 = mañana; 2 = tarde'), '1');
  h.record('P050'); h.field(t('Espera · minutos', 'Espera · minutos'), '62');
  h.field(t('Conferi os registros', 'Verifiqué los registros'), true);
  h.click(t('Confirmar conferência da base', 'Confirmar verificación de la base'));
  h.step(3); h.click(t('Preparar tabela descritiva', 'Preparar tabla descriptiva'));
  assert(text(h.render()).includes('40,26'));
  h.click(t('Baixar Word', 'Descargar Word'));
  assert(Buffer.from(h.downloads.at(-1).bytes).includes(Buffer.from('record-120')));
  const sourceButton = nodes(h.render()).find(node => node.type === 'button' && text(node) === 'record-1');
  sourceButton.props.onClick(); h.field(t('Espera · minutos', 'Espera · minutos'), '0'); h.step(3);
  assert(text(h.render()).includes(t('Os dados mudaram', 'Los datos cambiaron')));
  assert(h.button(t('Baixar Word', 'Descargar Word')).props.disabled);
  assert(h.button(t('Preparar tabela descritiva', 'Preparar tabla descriptiva')).props.disabled);
  h.click(t('Reiniciar demonstração', 'Reiniciar demostración')); h.step(3);
  assert(h.button(t('Baixar Word', 'Descargar Word')).props.disabled);
}
assert(!/\bfetch\s*\(|supabase|localStorage|sessionStorage|postAI/.test(source), 'Synthetic prototype has no data access, persistence or AI calls.');
const page = fs.readFileSync('app/dados-resultados-preview/page.tsx', 'utf8');
const pageJs = ts.transpileModule(page, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
for (const env of ['preview', 'production']) {
  const mod = { exports: {} }; vm.runInNewContext(pageJs, { module: mod, exports: mod.exports, process: { env: { VERCEL_ENV: env } }, require: name => name === 'next/navigation' ? { notFound() { throw Error('not_found'); } } : name === 'react/jsx-runtime' ? { jsx: type => type } : { default: 'prototype' } });
  if (env === 'production') assert.throws(() => mod.exports.default(), /not_found/); else assert.doesNotThrow(() => mod.exports.default());
}
console.log('PASS: data-results model and actual PT/ES flows; source-context swaps, missing denominators, independent statistics, original values, stale approvals/analyses, OOXML lineage and production gate.');
