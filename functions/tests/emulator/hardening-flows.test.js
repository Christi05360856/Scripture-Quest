'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'system-overhaul';
const AUTH_URL = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-emulator-key';
const FN_BASE = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1`;
const FIRESTORE_BASE = `http://127.0.0.1:8080/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const REPO_ROOT = path.resolve(__dirname, '../../..');

async function signUp(label) {
  const email = `${label}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}@example.com`;
  const res = await fetch(AUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Password123!', returnSecureToken: true })
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  return { uid: json.localId, idToken: json.idToken };
}

async function callFn(name, data, idToken) {
  const headers = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const res = await fetch(`${FN_BASE}/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ data })
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function fsDoc(method, docPath, fields = null) {
  const res = await fetch(`${FIRESTORE_BASE}/${docPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer owner'
    },
    body: fields ? JSON.stringify({ fields }) : undefined
  });
  return res;
}

test('Emulator: migrate-questions.mjs --apply initializes root firebase-admin and writes safely to emulator', () => {
  const tmpManifest = path.join('/tmp', `sq-emu-manifest-${Date.now()}.json`);
  const out = execFileSync(
    'node',
    [
      'scripts/migrate-questions.mjs',
      '--apply',
      '--project',
      PROJECT_ID,
      '--manifest-out',
      tmpManifest
    ],
    {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080'
      },
      encoding: 'utf8'
    }
  );

  assert.match(out, /Committed batch/);
  const manifest = JSON.parse(fs.readFileSync(tmpManifest, 'utf8'));
  assert.equal(manifest.mode, 'apply');
  assert.equal(manifest.approvedCount, 2302);
  assert.equal(manifest.writtenCount, 2302);
  fs.unlinkSync(tmpManifest);
});

test('Emulator: Learn progress requires server-validated start event and submitReview enforces count & answers', async () => {
  const user = await signUp('learn');
  await callFn('initialiseUserProfile', { displayName: 'Learn Tester', timezone: 'UTC' }, user.idToken);

  // 1. Sending journeyStarts WITHOUT reading a valid chapter must NOT create a journey
  const unverified = await callFn('saveLearningProgress', {
    journeyStarts: { ruth: Date.now() - 40 * 86400000 }
  }, user.idToken);
  assert.equal(unverified.status, 200);
  assert.equal(unverified.json.result.journeys.ruth, undefined);

  // 2. Reading a valid chapter creates a server-stamped journey
  const beforeMs = Date.now();
  const validStart = await callFn('saveLearningProgress', {
    read: { ruth: [1] }
  }, user.idToken);
  assert.equal(validStart.status, 200);
  const ruthJourney = validStart.json.result.journeys.ruth;
  assert.ok(ruthJourney);
  assert.ok(ruthJourney.startedAtMs >= beforeMs - 5000);

  // Backdate journey in emulator DB so day7 is due
  await fsDoc('PATCH', `userProgress/${user.uid}`, {
    userId: { stringValue: user.uid },
    journeys: {
      mapValue: {
        fields: {
          ruth: {
            mapValue: {
              fields: {
                bookId: { stringValue: 'ruth' },
                startedAtMs: { integerValue: String(Date.now() - 8 * 86400000) },
                day7DueAtMs: { integerValue: String(Date.now() - 86400000) },
                day30DueAtMs: { integerValue: String(Date.now() + 22 * 86400000) },
                day7: { nullValue: null },
                day30: { nullValue: null }
              }
            }
          }
        }
      }
    }
  });

  // Fetch Ruth learn_review questions seeded by migration test above
  const ruthIds = ['RUT-01-A-Q6', 'RUT-01-A-Q7', 'RUT-02-A-Q6', 'RUT-02-A-Q7', 'RUT-03-A-Q6'];

  // 3. Reject wrong question count (e.g. only 1 or 3 questions on single-book due review)
  const badCount = await callFn('submitReview', {
    bookId: 'ruth',
    checkpoint: 'day7',
    questionIds: [ruthIds[0]],
    answers: { '0': 0 },
    mode: 'due'
  }, user.idToken);
  assert.equal(badCount.status, 400);

  const badThreeSingle = await callFn('submitReview', {
    bookId: 'ruth',
    checkpoint: 'day7',
    questionIds: ruthIds.slice(0, 3),
    answers: { '0': 0, '1': 0, '2': 0 },
    mode: 'due',
    isMixed: false
  }, user.idToken);
  assert.equal(badThreeSingle.status, 400);

  const badFakeMixed = await callFn('submitReview', {
    bookId: 'ruth',
    checkpoint: 'day7',
    questionIds: ruthIds.slice(0, 3),
    answers: { '0': 0, '1': 0, '2': 0 },
    mode: 'due',
    isMixed: true
  }, user.idToken);
  assert.equal(badFakeMixed.status, 400);

  // 4. Reject incomplete answers
  const badAnswers = await callFn('submitReview', {
    bookId: 'ruth',
    checkpoint: 'day7',
    questionIds: ruthIds,
    answers: { '0': 0 },
    mode: 'due'
  }, user.idToken);
  assert.equal(badAnswers.status, 400);

  // 5. Reject out-of-bounds answer index
  const badOption = await callFn('submitReview', {
    bookId: 'ruth',
    checkpoint: 'day7',
    questionIds: ruthIds,
    answers: { '0': 99, '1': 0, '2': 0, '3': 0, '4': 0 },
    mode: 'due'
  }, user.idToken);
  assert.equal(badOption.status, 400);

  // 6. Valid 5-question scheduled review succeeds
  const okReview = await callFn('submitReview', {
    bookId: 'ruth',
    checkpoint: 'day7',
    questionIds: ruthIds,
    answers: { '0': 0, '1': 0, '2': 0, '3': 0, '4': 0 },
    mode: 'due'
  }, user.idToken);
  assert.equal(okReview.status, 200);
  assert.equal(okReview.json.result.totalQuestions, 5);
});

test('Emulator: Battle lifecycle hides answer keys and submitBattleAnswers has zero fallback', async () => {
  const alice = await signUp('battle_a');
  const bob = await signUp('battle_b');
  await callFn('initialiseUserProfile', { displayName: 'Alice', timezone: 'UTC' }, alice.idToken);
  await callFn('initialiseUserProfile', { displayName: 'Bob', timezone: 'UTC' }, bob.idToken);

  const created = await callFn('createBattleMatch', { challengeType: 'code' }, alice.idToken);
  assert.equal(created.status, 200);
  const { matchId, code, questions } = created.json.result;
  assert.equal(questions.length, 15);
  assert.equal('correctAnswer' in questions[0], false);

  const joined = await callFn('joinBattleMatch', { code }, bob.idToken);
  assert.equal(joined.status, 200);
  assert.equal(joined.json.result.matchId, matchId);

  const ans = {};
  for (let i = 0; i < 15; i += 1) ans[String(i)] = 0;

  const subA = await callFn('submitBattleAnswers', { matchId, answers: ans }, alice.idToken);
  assert.equal(subA.status, 200);

  // Delete matchSecrets/{matchId} and verify Bob's submit fails (proving no fallback to match.questions)
  await fsDoc('DELETE', `matchSecrets/${matchId}`);
  const subB = await callFn('submitBattleAnswers', { matchId, answers: ans }, bob.idToken);
  assert.equal(subB.status, 400);
});

test('Emulator: Maintenance mode blocks public mutations while allowing exempt QA test UID', async () => {
  const pubUser = await signUp('maint_pub');
  const qaUser = await signUp('maint_qa');
  await callFn('initialiseUserProfile', { displayName: 'Public', timezone: 'UTC' }, pubUser.idToken);
  await callFn('initialiseUserProfile', { displayName: 'QA Tester', timezone: 'UTC' }, qaUser.idToken);

  await fsDoc('PATCH', 'config/maintenance', {
    enabled: { booleanValue: true },
    message: { stringValue: 'Maintenance active for v2.0 prep' },
    allowedTestUids: { arrayValue: { values: [{ stringValue: qaUser.uid }] } },
    pausedIntervals: {
      arrayValue: {
        values: [{
          mapValue: {
            fields: {
              startMs: { integerValue: String(Date.now() - 60000) },
              endMs: { nullValue: null }
            }
          }
        }]
      }
    }
  });

  // Public user is blocked by backend during maintenance (HTTP 503 UNAVAILABLE)
  const blockedProgress = await callFn('saveLearningProgress', { read: { ruth: [1] } }, pubUser.idToken);
  assert.equal(blockedProgress.status, 503);

  const blockedBattle = await callFn('createBattleMatch', { challengeType: 'code' }, pubUser.idToken);
  assert.equal(blockedBattle.status, 503);

  // Exempt QA test account can test normally
  const allowedProgress = await callFn('saveLearningProgress', { read: { ruth: [1] } }, qaUser.idToken);
  assert.equal(allowedProgress.status, 200);

  // Turn maintenance back off
  await fsDoc('PATCH', 'config/maintenance', {
    enabled: { booleanValue: false },
    allowedTestUids: { arrayValue: { values: [] } }
  });
});
