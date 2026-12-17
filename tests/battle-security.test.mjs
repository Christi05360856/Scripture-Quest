import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('firestore.rules forbids clients from creating or editing matches and protects matchSecrets', () => {
  const rules = readFileSync(join(ROOT, 'firestore.rules'), 'utf8');
  assert.match(rules, /match \/matches\/\{matchId\}[\s\S]*?allow create, update, delete: if isAdmin\(\);/);
  assert.match(rules, /match \/matchSecrets\/\{matchId\}[\s\S]*?allow read, write: if false;/);
});

test('match.service.js delegates battle scoring to submitBattleAnswers callable', () => {
  const matchSrc = readFileSync(join(ROOT, 'src/services/match.service.js'), 'utf8');
  assert.match(matchSrc, /FUNCTIONS\.SUBMIT_BATTLE_ANSWERS/);
  assert.doesNotMatch(matchSrc, /creatorScore:\s*score/);
  assert.doesNotMatch(matchSrc, /opponentScore:\s*score/);
});
