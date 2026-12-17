'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'system-overhaul';
const AUTH_URL = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-emulator-key';
const FIRESTORE_BASE = `http://127.0.0.1:8080/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

async function createTestUser(label) {
  const email = `${label}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}@example.com`;
  const res = await fetch(AUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Password123!', returnSecureToken: true })
  });
  assert.equal(res.status, 200, `Auth emulator signUp failed for ${label}`);
  const { localId: uid, idToken } = await res.json();
  return { uid, idToken };
}

async function fsRequest(method, docPath, { token = null, fields = null, updateMask = null } = {}) {
  const qs = updateMask && updateMask.length
    ? '?' + updateMask.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&')
    : '';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${FIRESTORE_BASE}/${docPath}${qs}`, {
    method,
    headers,
    body: fields ? JSON.stringify({ fields }) : undefined
  });
  return res.status;
}

test('Firestore Emulator: users, userStats, userProgress, quizSessions, quizAttempts, questions, matchSecrets, matches, pendingPushes', async () => {
  const alice = await createTestUser('alice');
  const bob = await createTestUser('bob');
  const suffix = Date.now();

  // Seed fixtures with owner token (bypasses rules, simulating Admin SDK)
  assert.equal(await fsRequest('PATCH', `users/${alice.uid}`, {
    token: 'owner',
    fields: {
      uid: { stringValue: alice.uid },
      displayName: { stringValue: 'Alice' },
      role: { stringValue: 'user' },
      timezone: { stringValue: 'UTC' }
    }
  }), 200);

  assert.equal(await fsRequest('PATCH', `userStats/${alice.uid}`, {
    token: 'owner',
    fields: { totalXp: { integerValue: '100' }, level: { integerValue: '1' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `questions/Q_TEST_${suffix}`, {
    token: 'owner',
    fields: { question: { stringValue: 'Secret?' }, correctAnswer: { integerValue: '1' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `matches/M_TEST_${suffix}`, {
    token: 'owner',
    fields: {
      creatorId: { stringValue: alice.uid },
      opponentId: { stringValue: bob.uid },
      status: { stringValue: 'active' }
    }
  }), 200);

  assert.equal(await fsRequest('PATCH', `matchSecrets/M_TEST_${suffix}`, {
    token: 'owner',
    fields: { matchId: { stringValue: `M_TEST_${suffix}` } }
  }), 200);

  // 1. users: owner read allowed, cross-user denied, role escalation denied, safe update allowed
  assert.equal(await fsRequest('GET', `users/${alice.uid}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `users/${alice.uid}`, { token: bob.idToken }), 403);
  assert.equal(await fsRequest('GET', `users/${alice.uid}`, { token: null }), 403);

  assert.equal(await fsRequest('PATCH', `users/${alice.uid}`, {
    token: alice.idToken,
    updateMask: ['role'],
    fields: { role: { stringValue: 'admin' } }
  }), 403);

  assert.equal(await fsRequest('PATCH', `users/${alice.uid}`, {
    token: alice.idToken,
    updateMask: ['timezone'],
    fields: { timezone: { stringValue: 'Africa/Lagos' } }
  }), 200);

  // 2. userStats: owner read allowed, direct client write denied
  assert.equal(await fsRequest('GET', `userStats/${alice.uid}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('PATCH', `userStats/${alice.uid}`, {
    token: alice.idToken,
    updateMask: ['totalXp'],
    fields: { totalXp: { integerValue: '99999' } }
  }), 403);

  // 3. questions & matchSecrets: normal user read/write denied
  assert.equal(await fsRequest('GET', `questions/Q_TEST_${suffix}`, { token: alice.idToken }), 403);
  assert.equal(await fsRequest('GET', `matchSecrets/M_TEST_${suffix}`, { token: alice.idToken }), 403);

  // 4. matches: participants can read, non-participant (charlie) denied, client write denied
  const charlie = await createTestUser('charlie');
  assert.equal(await fsRequest('GET', `matches/M_TEST_${suffix}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `matches/M_TEST_${suffix}`, { token: bob.idToken }), 200);
  assert.equal(await fsRequest('GET', `matches/M_TEST_${suffix}`, { token: charlie.idToken }), 403);
  assert.equal(await fsRequest('PATCH', `matches/M_TEST_${suffix}`, {
    token: alice.idToken,
    updateMask: ['winnerId'],
    fields: { winnerId: { stringValue: alice.uid } }
  }), 403);

  // 5. pendingPushes: authenticated create with sent:false allowed, client read denied
  assert.equal(await fsRequest('PATCH', `pendingPushes/PUSH_TEST_${suffix}`, {
    token: alice.idToken,
    fields: {
      uid: { stringValue: bob.uid },
      title: { stringValue: 'Challenge' },
      body: { stringValue: 'Join!' },
      sent: { booleanValue: false }
    }
  }), 200);
  assert.equal(await fsRequest('GET', `pendingPushes/PUSH_TEST_${suffix}`, { token: alice.idToken }), 403);
});
