import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rules = readFileSync(join(ROOT, 'firestore.rules'), 'utf8');

test('firestore.rules denies all direct client writes to friendships', () => {
  assert.match(rules, /match \/friendships\/\{pairId\}[\s\S]*allow write:\s*if false;/);
});
