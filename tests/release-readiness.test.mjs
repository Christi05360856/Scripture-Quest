import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('release readiness: all non-negotiable v2 invariants hold across codebase', () => {
  // 1. No unconditional demo auth override in app.js
  const appSrc = readFileSync(join(ROOT, 'src/app.js'), 'utf8');
  assert.doesNotMatch(appSrc, /\|\|\s*true\s*\)/);

  // 2. Onboarding has removed Grow with others (community)
  const onbSrc = readFileSync(join(ROOT, 'src/onboarding-v2.js'), 'utf8');
  assert.doesNotMatch(onbSrc, /Grow with others/);

  // 3. Review schedule is strictly [7, 30]
  const revSrc = readFileSync(join(ROOT, 'src/revision-data-v2.js'), 'utf8');
  assert.match(revSrc, /INTERVAL_DAYS = \[7, 30\]/);

  // 4. Functions entry initializes central firebaseAdmin first
  const fnIndex = readFileSync(join(ROOT, 'functions/src/index.ts'), 'utf8');
  assert.match(fnIndex, /^\/\/.*\nimport '\.\/firebaseAdmin';/);

  // 5. Composite index for canonical questions (usage + status) exists
  const indexes = JSON.parse(readFileSync(join(ROOT, 'firestore.indexes.json'), 'utf8'));
  const hasQuestionsIdx = indexes.indexes.some(
    (idx) =>
      idx.collectionGroup === 'questions' &&
      idx.fields?.some((f) => f.fieldPath === 'usage') &&
      idx.fields?.some((f) => f.fieldPath === 'status')
  );
  assert.equal(hasQuestionsIdx, true);

  // 6. Auditable QA report and dry-run migration manifest exist
  assert.equal(existsSync(join(ROOT, 'reports/question-qa-report.json')), true);
  assert.equal(existsSync(join(ROOT, 'reports/question-migration-manifest.json')), true);
});
