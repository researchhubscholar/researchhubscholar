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
const completed = require('./fixtures/published-results-live-pilot-20261205.json');
const measured = evaluate(corpus, completed.workspace);
assert.equal(completed.pilot.remainingCases.length, 0);
assert.equal(measured.totals.expectedRows, 8); assert.equal(measured.totals.receivedRows, 7);
assert.equal(measured.totals.missingRows, 1); assert.equal(measured.totals.matchingPresent, 36);
assert.equal(measured.totals.omitted, 4); assert.equal(measured.totals.unproposedPresent, 4);
assert.equal(measured.totals.matchingNull, 2); assert.equal(measured.totals.unproposedNull, 2);
assert.equal(measured.totals.conflicting, 0); assert.equal(measured.totals.unsupported, 0);
const notProposed = evaluate(corpus, { ...workspace, results: [] });
assert.equal(notProposed.totals.matchingNull, 0, 'No proposal is not evidence of a correct null-field abstention.');
assert.equal(notProposed.totals.missingRows, 8);
for(const [name,expected] of [['v3',[7,35,3,1]],['v4',[7,37,1,1]],['v41',[8,43,1,0]]]){
 const round=require(`./fixtures/published-results-live-pilot-20261206-${name}.json`);
 const score=evaluate(corpus,round.workspace).totals;
 assert.deepEqual([score.receivedRows,score.matchingPresent,score.omitted,score.missingRows],expected,'Retain unsuccessful live iterations and the final pre-edit comparison.');
 assert(round.workspace.results.every(row=>row.review.status==='pending'));
 assert.equal(new Set(round.workspace.results.map(row=>row.operationId)).size,name==='v3'?4:5);
 assert.equal(score.conflicting,0);assert.equal(score.unsupported,0);
}
const external=require('./fixtures/published-results-external-corpus-20261207.json');let externalWorkspace=core.emptyEvidence();
for(const test of external.cases){
 assert(test.license.startsWith('CC BY'));externalWorkspace=core.addEvidenceSource(externalWorkspace,test.source);
 for(const [index,row] of test.expected.entries()){
  for(const key of core.evidenceFields)if(row.fields[key].raw!==null)assert.equal(core.locateField(test.source,row.fields[key],key).state,'located',`${test.id}:${key}`);
  externalWorkspace=core.addPublishedResults(externalWorkspace,[{...row,id:`reference-${test.id}-${index}`,sourceId:test.source.id,studyId:test.doi,objective:test.objective,operationId:null,review:{status:'pending',contextConfirmed:false,missingConfirmed:false,stamp:'',reason:''}}]);
 }
}
const externalReport=evaluate(external,externalWorkspace);assert.equal(externalReport.totals.expectedRows,4);assert.equal(externalReport.totals.matchingPresent,24);assert.equal(new Set(external.cases.map(test=>test.publisher)).size,2);
const v5=require('./fixtures/published-results-live-pilot-20261207-v5.json');
const v5Tuning=evaluate(corpus,v5.workspace).totals,v5External=evaluate(external,v5.workspace).totals;
assert.deepEqual([v5Tuning.receivedRows,v5Tuning.matchingPresent,v5Tuning.omitted,v5Tuning.conflicting],[8,41,2,1]);
assert.deepEqual([v5External.receivedRows,v5External.matchingPresent,v5External.omitted,v5External.conflicting],[4,24,0,0]);
assert(v5.workspace.results.every(row=>row.review.status==='pending'));assert.equal(v5.pilot.additionalAnchorReviewCalls,0);
assert.equal(v5.workspace.results.length,12);assert.equal(new Set(v5.workspace.results.map(row=>row.operationId)).size,7);
const v6=require('./fixtures/published-results-live-pilot-20261207-v6.json'),v6Repeat=require('./fixtures/published-results-live-pilot-20261207-v6-repeat.json');
const v6Report=evaluate({cases:[...corpus.cases,...external.cases]},v6.workspace);
assert.deepEqual([v6Report.totals.receivedRows,v6Report.totals.matchingPresent,v6Report.totals.omitted,v6Report.totals.conflicting],[12,67,1,0]);
assert.equal(v6Report.totals.matchingNull,4);assert.equal(v6Report.totals.unsupported,0);
for(const test of v6Report.cases)for(const row of test.details)for(const key of ['timepoint','uncertainty'])assert(row.fields[key].status.startsWith('matching'),`${test.id}:${key}`);
for(const reference of [...corpus.cases,...external.cases])for(const row of v6.workspace.results.filter(row=>row.sourceId===reference.source.id))assert.equal(row.objective,reference.objective,'Live questions and references stay fixed.');
const repeated=evaluate({cases:corpus.cases.filter(test=>['0229783','0303594'].includes(test.id))},v6Repeat.workspace);
assert.equal(repeated.totals.matchingPresent,18);assert.equal(repeated.totals.omitted,0);assert.equal(repeated.totals.conflicting,0);assert.equal(repeated.totals.unsupported,0);
assert(v6.workspace.results.every(row=>row.review.status==='pending'));assert(v6Repeat.workspace.results.every(row=>row.review.status==='pending'));
assert.equal(new Set(v6.workspace.results.map(row=>row.operationId)).size,7);assert.equal(new Set(v6Repeat.workspace.results.map(row=>row.operationId)).size,2);
assert(v6Repeat.workspace.results.every(row=>!v6.workspace.results.some(primary=>primary.operationId===row.operationId)),'Keep repeat results separate; do not select better rows across rounds.');
assert.equal(v6.pilot.observedHistoryAudit.anchorReview.status,'skipped_budget');assert.equal(v6Repeat.pilot.observedHistoryAudit.anchorReview.status,'completed');
assert.equal(v6Repeat.pilot.observedHistoryAudit.anchorReview.decisions[0].selectedAnchorId,'p13a7');
assert(v6.workspace.results.filter(row=>row.studyId==='10.1371/journal.pone.0303594').every(row=>row.extractionWarnings.some(w=>w.includes('> 8 weeks to � 16 weeks'))));
const v7Partial=require('./fixtures/published-results-live-pilot-20261207-v7-partial.json');
const v7Completed=evaluate({cases:[...corpus.cases,...external.cases].filter(test=>v7Partial.pilot.completedCases.includes(test.id))},v7Partial.workspace).totals;
assert.deepEqual([v7Completed.receivedRows,v7Completed.matchingPresent,v7Completed.omitted,v7Completed.conflicting],[11,60,2,0]);
assert.equal(evaluate({cases:[...corpus.cases,...external.cases]},v7Partial.workspace).totals.unproposedPresent,6,'An access-interrupted missing paper must not count as correct abstention.');
assert.equal(v7Partial.pilot.failure.errorName,'AI_NoObjectGeneratedError');assert.equal(v7Partial.pilot.failure.retryCount,1);
assert(v7Partial.workspace.results.filter(row=>row.studyId==='10.1371/journal.pone.0295645').every(row=>row.fields.outcome.raw==='running pain'));
const v71Partial=require('./fixtures/published-results-live-pilot-20261207-v71-partial.json');
const v71Score=evaluate({cases:corpus.cases.filter(test=>v71Partial.pilot.completedCases.includes(test.id))},v71Partial.workspace).totals;
assert.deepEqual([v71Score.receivedRows,v71Score.matchingPresent,v71Score.conflicting,v71Score.unsupported],[3,12,2,0],'Retain a literally supported estimate from the wrong table as a semantic conflict, not a correct extraction.');
const v72=require('./fixtures/published-results-live-pilot-20261207-v72.json');
const v72Repeat=require('./fixtures/published-results-live-pilot-20261207-v72-repeat.json');
const finalReference={cases:[...corpus.cases,...external.cases]};
const finalAgreement=require('../docs/published-results-agreement-20261207-v72.json');
const finalScore=evaluate(finalReference,v72.workspace);
assert.deepEqual(finalScore,finalAgreement.combined,'Archive must equal evaluation of the untouched primary proposals.');
assert.deepEqual([finalScore.totals.receivedRows,finalScore.totals.matchingPresent,finalScore.totals.matchingNull],[12,68,4]);
for(const key of ['missingRows','extraRows','wrongMeasures','omitted','unproposedPresent','conflicting','unsupported','unproposedNull','unexpectedPresent'])assert.equal(finalScore.totals[key],0,key);
assert.deepEqual(evaluate(corpus,v72.workspace),finalAgreement.tuning);
assert.deepEqual(evaluate(external,v72.workspace),finalAgreement.additionalPublishers);
const finalRepeat=evaluate({cases:corpus.cases.filter(test=>test.id==='0295645')},v72Repeat.workspace);
assert.deepEqual(finalRepeat,finalAgreement.repeat);
assert.deepEqual([finalRepeat.totals.receivedRows,finalRepeat.totals.matchingPresent,finalRepeat.totals.matchingNull],[2,10,2]);
for(const round of [v72,v72Repeat]){
 assert(round.workspace.results.every(row=>row.review.status==='pending'&&!row.review.contextConfirmed&&!row.review.missingConfirmed&&row.review.stamp===''));
 assert.equal(round.pilot.reservationTokens,10000);assert.equal(round.pilot.model,'gpt-6-luna');
 assert.equal(round.pilot.totalTokens,round.pilot.operations.reduce((total,op)=>total+op.totalTokens,0));
 assert.equal(Number(round.pilot.operations.reduce((total,op)=>total+op.costUsd,0).toFixed(6)),round.pilot.totalCostUsd);
 for(const op of round.pilot.operations){const ref=finalReference.cases.find(test=>test.id===op.case);const actual=round.workspace.results.filter(row=>row.operationId===op.operationId);assert.equal(actual.length,op.rows);assert(actual.every(row=>row.sourceId===ref.source.id&&row.objective===ref.objective));}
 const audit=round.pilot.observedHistoryAudit;
 assert.equal(audit.inputTokens+audit.outputTokens,round.pilot.operations[0].totalTokens);
 assert.equal(audit.anchorReview.status,'completed');
 assert.deepEqual(audit.anchorReview.decisions,[{row:2,field:'outcome',raw:'running pain',fromAnchorId:'p1a7',candidateIds:['p1a6','p1a5'],selectedAnchorId:'p1a6'}]);
}
assert.equal(new Set(v72.workspace.results.map(row=>row.operationId)).size,7);
assert(v72Repeat.workspace.results.every(row=>!v72.workspace.results.some(primary=>primary.operationId===row.operationId)),'Repeat stays separate from the primary round.');
const recovered=v72Repeat.pilot.historyRecovery;
assert(v72Repeat.pilot.capture.includes('not the original downloaded backup'));
const recoveredSource=v72Repeat.workspace.sources[0],normalizedPage=core.normalizeEvidence(recoveredSource.pages.find(page=>page.page===1).text);
assert.equal(normalizedPage.length,recovered.sourceLength);
for(const [index,row] of recovered.compactRepeat.results.entries())for(const key of core.evidenceFields){
 const field=row.fields[key],actual=v72Repeat.workspace.results[index].fields[key];
 assert.equal(actual.raw,field.raw);assert.equal(actual.page,field.page);
 assert.equal(actual.quote,field.raw===null?null:normalizedPage.slice(field.quoteStart,field.quoteStart+field.quoteLength));
 if(field.raw!==null)assert.equal(core.locateField(recoveredSource,actual,key).state,'located');
}
assert.equal(finalAgreement.consumption.primary.totalTokens,36546);assert.equal(finalAgreement.consumption.baseline.totalTokens,53651);
assert.equal(finalAgreement.consumption.tokenReductionPercent,31.88);assert.equal(finalAgreement.consumption.costReductionPercent,26.63);
console.log('PASS: fixed five-paper tuning corpus and two additional CC BY publishers, literal references, field-level agreement, missing rows, wrong n/median/page and bounded warnings.');
