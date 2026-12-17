import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rules = readFileSync(join(ROOT, 'firestore.rules'), 'utf8');

test('firestore.rules protects libraryContent and userLibrary writes and checks rightsStatus on libraryBooks', () => {
  assert.match(rules, /match \/libraryBooks\/\{bookId\}/);
  assert.match(rules, /resource\.data\.rightsStatus in \['public_domain', 'licensed'\]/);
  assert.match(rules, /match \/libraryContent\/\{bookId\}[\s\S]*allow read,\s*write:\s*if isAdmin\(\);/);
  assert.match(rules, /match \/userLibrary\/\{uid\}[\s\S]*allow read:\s*if isOwner\(uid\) \|\| isAdmin\(\);[\s\S]*allow write:\s*if isAdmin\(\);/);
});
