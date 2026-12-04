const assert = require('node:assert/strict');
const { evaluate } = require('../scripts/evaluate-published-results.cjs');
const core = require('../lib/research-data/evidence.ts'), extract = require('../lib/research-data/extraction.ts');
const { evidenceExportRows } = require('../lib/research-data/export.ts');
const corpus = require('./fixtures/published-results-corpus.json');
const clone = value => JSON.parse(JSON.stringify(value));
let workspace = core.emptyEvidence();
assert.equal(corpus.cases.length, 5);
for (const test of corpus.cases) {
  assert(test.license.startsWith('CC BY')); assert(core.validEvidenceSource(test.source));
  workspace = core.addEvidenceSource(workspace, test.source);
  for (const [index, expected] of test.expected.entries()) {
    for (const key of core.evidenceFields) if (expected.fields[key].raw !== null) assert.equal(core.locateField(test.source, expected.fields[key], key).state, 'located', `${test.id}:${key}`);
    workspace = core.addPublishedResults(workspace, [{ id: `reference-${test.id}-${index}`, sourceId: test.source.id, studyId: test.doi, objective: test.objective, ...expected, operationId: null, review: { status: 'pending', contextConfirmed: false, missingConfirmed: false, stamp: '', reason: '' } }]);
  }
}
const report = evaluate(corpus, workspace);
assert.equal(report.totals.expectedRows, 8); assert.equal(report.totals.receivedRows, 8);
assert.equal(report.totals.matchingPresent, report.totals.expectedPresent); assert.equal(report.totals.matchingNull, report.totals.expectedNull);
for (const key of ['omitted', 'conflicting', 'unsupported', 'unexpectedPresent', 'extraRows']) assert.equal(report.totals[key], 0, key);
const omitted = clone(workspace); omitted.results[0].fields.timepoint = core.emptyField(); assert.equal(evaluate(corpus, omitted).totals.omitted, 1);
const swapped = clone(workspace); swapped.results[5].fields.denominator.raw = '499'; assert(evaluate(corpus, swapped).totals.conflicting > 0, 'Total sample cannot silently replace group-specific n.');
const median = clone(workspace); median.results[5].fields.value = {raw:'3',page:10,quote:'3 (3) 3.8 (3.4–4.1) 3 (3)'}; assert(evaluate(corpus, median).totals.conflicting > 0, 'A literally supported median must not replace the requested mean.');
const page = clone(workspace); page.results[0].fields.value.page = 2; assert(evaluate(corpus, page).totals.unsupported > 0);
const warning = 'The source alternates weeks and months; visually review the original.';
const operation = '11111111-1111-4111-8111-111111111111';
const rows = extract.extractionRows({ results: [corpus.cases[0].expected[0]], discarded: 0, clearedFields: 0, verification: 'literal_in_supplied_text' }, corpus.cases[0].source, corpus.cases[0].objective, operation, [warning, warning]);
assert.deepEqual(rows[0].extractionWarnings, [warning]);
const withWarnings = core.addPublishedResults(core.addEvidenceSource(core.emptyEvidence(), corpus.cases[0].source), rows);
assert(core.validEvidenceWorkspace(withWarnings));
assert.deepEqual(core.readEvidenceBackup(core.evidenceBackup(withWarnings)).results[0].extractionWarnings, [warning]);
assert.equal(core.readEvidenceBackup(core.evidenceBackup(withWarnings)).results[0].review.status, 'pending');
const approved = { ...withWarnings, results: [core.confirmPublishedResult(rows[0], corpus.cases[0].source, true, true)] };
assert(evidenceExportRows(approved, 'pt-BR').rows[1].includes(warning));
assert(evidenceExportRows(approved, 'es').rows[1].includes(warning));
const oversized = clone(withWarnings); oversized.results[0].extractionWarnings = ['x'.repeat(501)]; assert.equal(core.validEvidenceWorkspace(oversized), false);
const live = require('./fixtures/published-results-live-pilot-20261204.json');
const liveReport = evaluate({ cases: corpus.cases.filter(item => live.pilot.completedCases.includes(item.id)) }, live.workspace);
assert.equal(liveReport.totals.receivedRows, 2);
assert.equal(liveReport.totals.matchingPresent, 10);
assert.equal(liveReport.totals.expectedPresent, 10);
assert.equal(liveReport.totals.matchingNull, 2);
assert.equal(liveReport.totals.expectedNull, 2);
assert(live.workspace.results.every(row => row.review.status === 'pending'));
console.log('PASS: five published CC BY sources, eight visually anchored references, field-level agreement, omitted timepoints, wrong n/median/page and recoverable bounded warnings.');
