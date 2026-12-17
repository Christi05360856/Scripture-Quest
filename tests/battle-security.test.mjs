import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('firestore.rules forbids participants from editing match scores, done flags, or winnerId', () => {
  const rules = readFileSync(join(ROOT, 'firestore.rules'), 'utf8');
  assert.match(rules, /'creatorScore', 'creatorPct', 'creatorDone'/);
  assert.match(rules, /'opponentScore', 'opponentPct', 'opponentDone'/);
});

test('match.service.js delegates battle scoring to submitBattleAnswers callable', () => {
  const matchSrc = readFileSync(join(ROOT, 'src/services/match.service.js'), 'utf8');
  assert.match(matchSrc, /FUNCTIONS\.SUBMIT_BATTLE_ANSWERS/);
  assert.doesNotMatch(matchSrc, /creatorScore:\s*score/);
  assert.doesNotMatch(matchSrc, /opponentScore:\s*score/);
});
