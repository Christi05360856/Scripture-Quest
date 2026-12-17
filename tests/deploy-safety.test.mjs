import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('Firebase project targeting is explicitly pinned to system-overhaul', () => {
  const firebaserc = JSON.parse(readFileSync(join(ROOT, '.firebaserc'), 'utf8'));
  assert.equal(firebaserc?.projects?.default, 'system-overhaul');

  const fnPkg = JSON.parse(readFileSync(join(ROOT, 'functions/package.json'), 'utf8'));
  assert.match(fnPkg.scripts.deploy, /--project\s+system-overhaul/);
  assert.match(fnPkg.scripts.logs, /--project\s+system-overhaul/);
});

test('CI workflow covers build, root tests, functions tests, KJV validation, and Firebase Emulator suite', () => {
  const ci = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ci, /node scripts\/validate-kjv\.mjs/);
  assert.match(ci, /npm test/);
  assert.match(ci, /npm run build/);
  assert.match(ci, /npm --prefix functions test/);
  const buildIdx = ci.indexOf('npm --prefix functions run build');
  const emuIdx = ci.indexOf('emulators:exec --project system-overhaul --only auth,firestore,functions');
  assert.ok(buildIdx !== -1 && emuIdx !== -1 && buildIdx < emuIdx, 'Functions build must run before emulator startup');
});
