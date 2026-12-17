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

test('Firestore Emulator: comprehensive rules coverage across all sensitive collections', async () => {
  const alice = await createTestUser('alice');
  const bob = await createTestUser('bob');
  const charlie = await createTestUser('charlie');
  const suffix = Date.now();

  // Seed fixtures with owner token (simulating Admin SDK)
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

  assert.equal(await fsRequest('PATCH', `userProgress/${alice.uid}`, {
    token: 'owner',
    fields: { userId: { stringValue: alice.uid }, size: { stringValue: 'md' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `quizSessions/SESS_${suffix}`, {
    token: 'owner',
    fields: { userId: { stringValue: alice.uid }, status: { stringValue: 'active' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `quizAttempts/${alice.uid}_2026-12-17`, {
    token: 'owner',
    fields: { userId: { stringValue: alice.uid }, score: { integerValue: '15' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `rewardClaims/CLAIM_${suffix}`, {
    token: 'owner',
    fields: { userId: { stringValue: alice.uid }, status: { stringValue: 'pending' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `friendships/${alice.uid}_${bob.uid}`, {
    token: 'owner',
    fields: {
      participants: { arrayValue: { values: [{ stringValue: alice.uid }, { stringValue: bob.uid }] } },
      status: { stringValue: 'accepted' }
    }
  }), 200);

  assert.equal(await fsRequest('PATCH', `libraryBooks/LIB_OK_${suffix}`, {
    token: 'owner',
    fields: { isApproved: { booleanValue: true }, rightsStatus: { stringValue: 'public_domain' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `libraryBooks/LIB_PEND_${suffix}`, {
    token: 'owner',
    fields: { isApproved: { booleanValue: false }, rightsStatus: { stringValue: 'pending_rights' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `libraryContent/LIB_OK_${suffix}`, {
    token: 'owner',
    fields: { body: { stringValue: 'Protected full book content' } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `userLibrary/${alice.uid}`, {
    token: 'owner',
    fields: { savedIds: { arrayValue: { values: [{ stringValue: `LIB_OK_${suffix}` }] } } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `pendingNotifications/PN_${suffix}`, {
    token: 'owner',
    fields: { userId: { stringValue: alice.uid }, seen: { booleanValue: false } }
  }), 200);

  assert.equal(await fsRequest('PATCH', `adminLogs/LOG_${suffix}`, {
    token: 'owner',
    fields: { action: { stringValue: 'test' } }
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

  assert.equal(await fsRequest('PATCH', `incomingChallenges/${bob.uid}`, {
    token: 'owner',
    fields: { matchId: { stringValue: `M_TEST_${suffix}` }, status: { stringValue: 'pending' } }
  }), 200);

  // 1. users: owner read allowed, cross-user/anon denied, role escalation denied, safe update allowed
  assert.equal(await fsRequest('GET', `users/${alice.uid}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `users/${alice.uid}`, { token: bob.idToken }), 403);
  assert.equal(await fsRequest('GET', `users/${alice.uid}`, { token: null }), 403);
  assert.equal(await fsRequest('PATCH', `users/${alice.uid}`, {
    token: alice.idToken, updateMask: ['role'], fields: { role: { stringValue: 'admin' } }
  }), 403);
  assert.equal(await fsRequest('PATCH', `users/${alice.uid}`, {
    token: alice.idToken, updateMask: ['timezone'], fields: { timezone: { stringValue: 'Africa/Lagos' } }
  }), 200);

  // 2. userStats & userProgress: owner read allowed, cross-user denied, direct client write denied
  assert.equal(await fsRequest('GET', `userStats/${alice.uid}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('PATCH', `userStats/${alice.uid}`, {
    token: alice.idToken, updateMask: ['totalXp'], fields: { totalXp: { integerValue: '99999' } }
  }), 403);
  assert.equal(await fsRequest('GET', `userProgress/${alice.uid}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `userProgress/${alice.uid}`, { token: bob.idToken }), 403);
  assert.equal(await fsRequest('PATCH', `userProgress/${alice.uid}`, {
    token: alice.idToken, updateMask: ['size'], fields: { size: { stringValue: 'xl' } }
  }), 403);

  // 3. quizSessions & quizAttempts & rewardClaims: owner read allowed, cross-user & client writes denied
  assert.equal(await fsRequest('GET', `quizSessions/SESS_${suffix}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `quizSessions/SESS_${suffix}`, { token: bob.idToken }), 403);
  assert.equal(await fsRequest('PATCH', `quizSessions/SESS_${suffix}`, {
    token: alice.idToken, updateMask: ['score'], fields: { score: { integerValue: '15' } }
  }), 403);
  assert.equal(await fsRequest('GET', `quizAttempts/${alice.uid}_2026-12-17`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('PATCH', `quizAttempts/${alice.uid}_NEW`, {
    token: alice.idToken, fields: { userId: { stringValue: alice.uid } }
  }), 403);
  assert.equal(await fsRequest('GET', `rewardClaims/CLAIM_${suffix}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('PATCH', `rewardClaims/CLAIM_NEW_${suffix}`, {
    token: alice.idToken, fields: { userId: { stringValue: alice.uid } }
  }), 403);

  // 4. friendships: participant read allowed, non-participant denied, client write denied
  assert.equal(await fsRequest('GET', `friendships/${alice.uid}_${bob.uid}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `friendships/${alice.uid}_${bob.uid}`, { token: charlie.idToken }), 403);
  assert.equal(await fsRequest('PATCH', `friendships/${alice.uid}_${charlie.uid}`, {
    token: alice.idToken, fields: { status: { stringValue: 'accepted' } }
  }), 403);

  // 5. Christian Digital Library: approved/public_domain read allowed, unapproved denied, userLibrary owner-only
  assert.equal(await fsRequest('GET', `libraryBooks/LIB_OK_${suffix}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `libraryBooks/LIB_PEND_${suffix}`, { token: alice.idToken }), 403);
  assert.equal(await fsRequest('GET', `libraryContent/LIB_OK_${suffix}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `libraryContent/LIB_OK_${suffix}`, { token: null }), 403);
  assert.equal(await fsRequest('GET', `userLibrary/${alice.uid}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `userLibrary/${alice.uid}`, { token: bob.idToken }), 403);
  assert.equal(await fsRequest('PATCH', `userLibrary/${alice.uid}`, {
    token: alice.idToken, updateMask: ['savedIds'], fields: { savedIds: { arrayValue: { values: [] } } }
  }), 200);
  assert.equal(await fsRequest('PATCH', `userLibrary/${alice.uid}`, {
    token: bob.idToken, updateMask: ['savedIds'], fields: { savedIds: { arrayValue: { values: [] } } }
  }), 403);

  // 6. pendingNotifications & adminLogs & pendingPushes
  assert.equal(await fsRequest('GET', `pendingNotifications/PN_${suffix}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `pendingNotifications/PN_${suffix}`, { token: bob.idToken }), 403);
  assert.equal(await fsRequest('PATCH', `pendingNotifications/PN_${suffix}`, {
    token: alice.idToken, updateMask: ['seen'], fields: { seen: { booleanValue: true } }
  }), 200);
  assert.equal(await fsRequest('PATCH', `pendingNotifications/PN_${suffix}`, {
    token: alice.idToken, updateMask: ['xp'], fields: { xp: { integerValue: '9999' } }
  }), 403);
  assert.equal(await fsRequest('GET', `adminLogs/LOG_${suffix}`, { token: alice.idToken }), 403);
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

  // 7. questions, matchSecrets, matches & incomingChallenges
  assert.equal(await fsRequest('GET', `questions/Q_TEST_${suffix}`, { token: alice.idToken }), 403);
  assert.equal(await fsRequest('GET', `matchSecrets/M_TEST_${suffix}`, { token: alice.idToken }), 403);
  assert.equal(await fsRequest('GET', `matches/M_TEST_${suffix}`, { token: alice.idToken }), 200);
  assert.equal(await fsRequest('GET', `matches/M_TEST_${suffix}`, { token: bob.idToken }), 200);
  assert.equal(await fsRequest('GET', `matches/M_TEST_${suffix}`, { token: charlie.idToken }), 403);
  assert.equal(await fsRequest('PATCH', `matches/M_TEST_${suffix}`, {
    token: alice.idToken, updateMask: ['winnerId'], fields: { winnerId: { stringValue: alice.uid } }
  }), 403);
  assert.equal(await fsRequest('GET', `incomingChallenges/${bob.uid}`, { token: bob.idToken }), 200);
  assert.equal(await fsRequest('GET', `incomingChallenges/${bob.uid}`, { token: alice.idToken }), 403);
  assert.equal(await fsRequest('PATCH', `incomingChallenges/${bob.uid}`, {
    token: alice.idToken, fields: { status: { stringValue: 'pending' } }
  }), 403);
});
