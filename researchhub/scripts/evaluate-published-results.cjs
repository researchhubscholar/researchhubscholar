// Pilot agreement with a fixed, visually checked reference. Not a clinical accuracy estimate.
const fs = require('node:fs'), ts = require('typescript');
require.extensions['.ts'] = (m, file) => m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file);
const core = require('../lib/research-data/evidence.ts');
const clean = x => core.normalizeEvidence(x || '').toLowerCase();
function numeric(raw) {
  return clean(raw).replace(/95\s*%\s*(?:ci)?/g, '').replace(/(\d)[–-](?=\d)/g, '$1 to ').replace(/−\s*/g, '-').replace(/([+-])\s+(?=\d)/g, '$1').match(/[+-]?(?:\d+(?:\.\d+)?|\.\d+)/g)?.map(Number) || [];
}
function equivalent(key, actual, expected, caseId) {
  if (actual.raw === null || expected.raw === null) return actual.raw === expected.raw;
  if (['value', 'denominator', 'uncertainty'].includes(key)) return JSON.stringify(numeric(actual.raw)) === JSON.stringify(numeric(expected.raw));
  if (key === 'group' && caseId === '0239429' && !/\bPA\b/.test(actual.quote || '')) return false;
  return clean(actual.raw) === clean(expected.raw) || clean(actual.raw).includes(clean(expected.raw));
}
function evaluate(corpus, workspace) {
  if (!core.validEvidenceWorkspace(workspace)) throw Error('Invalid evidence workspace');
  const totals = { expectedRows: 0, receivedRows: 0, missingRows: 0, extraRows: 0, wrongMeasures: 0, expectedPresent: 0, matchingPresent: 0, omitted: 0, unproposedPresent: 0, conflicting: 0, unsupported: 0, expectedNull: 0, matchingNull: 0, unproposedNull: 0, unexpectedPresent: 0 };
  const cases = corpus.cases.map(test => {
    const sources = workspace.sources.filter(source => source.fileHash === test.source.fileHash && test.source.pages.every(page => source.pages.some(p => p.page === page.page && p.text === page.text)));
    const rows = workspace.results.filter(row => sources.some(source => source.id === row.sourceId));
    const unused = [...rows], details = [];
    for (const reference of test.expected) {
      totals.expectedRows++;
      const score = row => test.scoredFields.reduce((sum, key) => sum + (equivalent(key, row.fields[key], reference.fields[key], test.id) ? key === 'value' ? 10 : 1 : 0), 0);
      unused.sort((a, b) => score(b) - score(a));
      const actual = unused.shift(), source = sources.find(s => s.id === actual?.sourceId);
      if (!actual) totals.missingRows++;
      const fields = {};
      for (const key of test.scoredFields) {
        const expected = reference.fields[key], found = actual?.fields[key] || core.emptyField();
        if (!actual) {
          totals[expected.raw === null ? 'expectedNull' : 'expectedPresent']++;
          totals[expected.raw === null ? 'unproposedNull' : 'unproposedPresent']++;
          fields[key] = { status: 'row_not_proposed', expected: expected.raw, actual: null, page: null };
          continue;
        }
        const state = source ? core.locateField(source, found, key).state : 'missing';
        let status;
        if (expected.raw === null) { totals.expectedNull++; status = found.raw === null ? 'matching_null' : 'unexpected_present'; totals[status === 'matching_null' ? 'matchingNull' : 'unexpectedPresent']++; }
        else {
          totals.expectedPresent++;
          status = found.raw === null ? 'omitted' : state !== 'located' ? 'unsupported' : equivalent(key, found, expected, test.id) ? 'matching_present' : 'conflicting';
          totals[status === 'matching_present' ? 'matchingPresent' : status]++;
        }
        fields[key] = { status, expected: expected.raw, actual: found.raw, page: found.page };
      }
      if (actual && actual.measure !== reference.measure) totals.wrongMeasures++;
      details.push({ referenceValue: reference.fields.value.raw, expectedMeasure: reference.measure, actualMeasure: actual?.measure || null, operationId: actual?.operationId || null, resultId: actual?.id || null, fields });
    }
    totals.receivedRows += rows.length; totals.extraRows += unused.length;
    return { id: test.id, doi: test.doi, received: rows.length, extra: unused.length, details, reviewNotes: test.reviewNotes };
  });
  return { scope: 'Agreement with fixed reference before manual corrections; five-article pilot, AI-assisted visual reference, not independent expert validation. Text equivalence is conservative and requires review of discrepancies.', totals, cases };
}
module.exports = { evaluate, equivalent };
if (require.main === module) {
  const path = process.argv[2];
  if (!path) throw Error('Usage: node scripts/evaluate-published-results.cjs <downloaded-backup.json>');
  const backup = JSON.parse(fs.readFileSync(path, 'utf8'));
  console.log(JSON.stringify(evaluate(require('../tests/fixtures/published-results-corpus.json'), backup.workspace), null, 2));
}
