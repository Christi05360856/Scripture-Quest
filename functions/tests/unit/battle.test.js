'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('computeBattleScore scores answers server-side and ignores invalid values', () => {
  const { computeBattleScore, determineBattleWinner } = require('../../lib/battle/submitBattleAnswers.js');

  const qs = [
    { correctAnswer: 1, options: ['A', 'B', 'C', 'D'] },
    { correctAnswer: 2, options: ['A', 'B', 'C', 'D'] },
    { correctAnswer: 0, options: ['A', 'B', 'C', 'D'] },
    { correctAnswer: 3, options: ['A', 'B', 'C', 'D'] }
  ];

  const res = computeBattleScore({ '0': 1, '1': 0, '2': 0, '3': 'hacked' }, qs);
  assert.deepEqual(res, { score: 2, total: 4, pct: 50 });

  assert.equal(determineBattleWinner('alice', 'bob', 75, 50), 'alice');
  assert.equal(determineBattleWinner('alice', 'bob', 50, 75), 'bob');
  assert.equal(determineBattleWinner('alice', 'bob', 50, 50), 'draw');
});

test('submitBattleAnswers uses a Firestore transaction and sendChallengeNotification verifies ownership', () => {
  const battleSrc = fs.readFileSync(path.join(__dirname, '../../src/battle/submitBattleAnswers.ts'), 'utf8');
  const notifSrc = fs.readFileSync(path.join(__dirname, '../../src/battle/sendChallengeNotification.ts'), 'utf8');

  assert.match(battleSrc, /db\.runTransaction/);
  assert.match(notifSrc, /matchSnap\.data\(\)\?\.creatorId !== uid/);
});

test('matchLifecycle isolates correctAnswer in matchSecrets and submitBattleAnswers checks expiresAt', () => {
  const lifecycleSrc = fs.readFileSync(path.join(__dirname, '../../src/battle/matchLifecycle.ts'), 'utf8');
  const submitSrc = fs.readFileSync(path.join(__dirname, '../../src/battle/submitBattleAnswers.ts'), 'utf8');

  assert.match(lifecycleSrc, /collection\('matchSecrets'\)\.doc/);
  const publicMapBlock = lifecycleSrc.match(/const publicQuestions[\s\S]*?const secretAnswers/);
  assert.ok(publicMapBlock, 'Expected publicQuestions mapping block');
  assert.doesNotMatch(publicMapBlock[0], /correctAnswer/);
  assert.match(submitSrc, /collection\('matchSecrets'\)\.doc\(matchId\)/);
  assert.match(submitSrc, /BATTLE_EXPIRY_GRACE_MS/);
  assert.doesNotMatch(submitSrc, /:\s*q\.correctAnswer/);
  assert.match(submitSrc, /Match answer key is missing or invalid/);
});
