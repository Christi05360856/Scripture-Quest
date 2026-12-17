import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runQuestionQaAudit,
  classifyUsage,
  validateKjvReference,
  loadAllKjvBooks
} from '../scripts/lib/question-qa.mjs';
import {
  resolveMigrationTargetProject,
  assertMigrationProjectSafe
} from '../scripts/migrate-questions.mjs';

test('classifyUsage enforces confirmed Daily Quiz and Learn Review pools including HOW', () => {
  for (const t of ['WHAT', 'WHO', 'WHERE', 'WHEN', 'HOW_MANY', 'WHY', 'HOW']) {
    assert.deepEqual(classifyUsage(t), { usage: 'daily_quiz', eligible: true });
  }
  for (const t of ['SEQUENCE', 'ABSENCE']) {
    assert.deepEqual(classifyUsage(t), { usage: 'learn_review', eligible: true });
  }
  assert.deepEqual(classifyUsage('EXACT_WORDING'), { usage: 'excluded_exact_wording', eligible: false });
  assert.deepEqual(classifyUsage('UNKNOWN_TYPE'), { usage: 'unclassified', eligible: false });
});

test('validateKjvReference resolves single, range, multi-part, and single-chapter KJV references', async () => {
  const kjv = await loadAllKjvBooks();

  assert.equal(validateKjvReference('Genesis 1:14', kjv).ok, true);
  assert.equal(validateKjvReference('Genesis 1:4, 1:10, 1:12', kjv).ok, true);
  assert.equal(validateKjvReference('Exodus 16:14-15, 31', kjv).ok, true);
  assert.equal(validateKjvReference('Psalms 6; 13; 22; 42', kjv).ok, true);
  assert.equal(validateKjvReference('Psalm 69:25; 109:8', kjv).ok, true);
  assert.equal(validateKjvReference('Jude 4', kjv).ok, true);

  // Out-of-bounds or non-verse references must fail honestly
  assert.equal(validateKjvReference('Genesis 99:1', kjv).ok, false);
  assert.equal(validateKjvReference('Ruth (book structure)', kjv).ok, false);
});

test('full 66-book KJV QA audit scans all 66 books and isolates excluded/flagged items', async () => {
  const { summary, approved, records } = await runQuestionQaAudit();

  assert.equal(summary.booksScanned, 66);
  assert.equal(summary.totalQuestions, 2681);
  assert.equal(summary.duplicateIds, 0);
  assert.equal(summary.unclassifiedType, 0);
  assert.equal(summary.reviewNeededCount, 0);
  assert.equal(summary.rejectedCount, 0);
  assert.equal(approved.length, 2302);

  // GAL-01-A-Q2 (HOW) must be included in daily_quiz
  const howQ = records.find((r) => r.id === 'GAL-01-A-Q2');
  assert.ok(howQ, 'GAL-01-A-Q2 must exist');
  assert.equal(howQ.questionType, 'HOW');
  assert.equal(howQ.usage, 'daily_quiz');
  assert.equal(howQ.status, 'approved');

  // EXACT_WORDING must never enter approved pool
  assert.equal(summary.excludedCount, 379);
  assert.ok(approved.every((q) => q.questionType !== 'EXACT_WORDING'));
  assert.ok(approved.every((q) => q.status === 'approved'));
  assert.ok(approved.every((q) => q.translation === 'KJV'));
  assert.ok(approved.every((q) => q.usage === 'daily_quiz' || q.usage === 'learn_review'));
});

test('migration project-ID safety guard blocks --apply without matching target project', () => {
  assert.equal(resolveMigrationTargetProject(['node', 'migrate', '--project', 'system-overhaul'], {}), 'system-overhaul');
  assert.equal(resolveMigrationTargetProject(['node', 'migrate', '--project=system-overhaul'], {}), 'system-overhaul');
  assert.doesNotThrow(() => assertMigrationProjectSafe({ apply: false, targetProject: '' }));
  assert.throws(() => assertMigrationProjectSafe({ apply: true, targetProject: '' }), /explicit target project/);
  assert.throws(() => assertMigrationProjectSafe({ apply: true, targetProject: 'wrong-proj' }), /unexpected project/);
  assert.throws(
    () => assertMigrationProjectSafe({ apply: true, targetProject: 'system-overhaul', serviceAccountProjectId: 'other-proj' }),
    /does not match target project/
  );
  assert.doesNotThrow(() =>
    assertMigrationProjectSafe({ apply: true, targetProject: 'system-overhaul', serviceAccountProjectId: 'system-overhaul' })
  );
});
