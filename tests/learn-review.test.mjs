import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('revision-data-v2 enforces [7, 30] schedule and exclusive SEQUENCE/ABSENCE pool', () => {
  const src = readFileSync(join(ROOT, 'src/revision-data-v2.js'), 'utf8');

  assert.match(src, /export const INTERVAL_DAYS = \[7, 30\]/);
  assert.match(src, /LEARN_REVIEW_TYPES = new Set\(\['SEQUENCE', 'ABSENCE'\]\)/);
  assert.doesNotMatch(src, /INTERVAL_DAYS = \[1,/);
  assert.doesNotMatch(src, /INTERVAL_DAYS = \[2,/);
});

test('assessment-revisions-v2 renders Incomplete / Needs Review state and Day 7/30 copy', () => {
  const src = readFileSync(join(ROOT, 'src/assessment-revisions-v2.js'), 'utf8');

  assert.match(src, /Incomplete · Needs Review/);
  assert.match(src, /Incomplete \/ Needs Review/);
  assert.match(src, /Day 7 and Day 30/);
});
