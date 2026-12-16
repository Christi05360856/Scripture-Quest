'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'system-overhaul';
const AUTH_URL = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-emulator-key`;
const FN_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/initialiseUserProfile`;
const FIRESTORE_BASE = `http://127.0.0.1:8080/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

async function callCallable(data, idToken) {
  const headers = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const res = await fetch(FN_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ data })
  });
  const json = await res.json();
  return { status: res.status, json };
}

test('initialiseUserProfile rejects unauthenticated requests', async () => {
  const { status, json } = await callCallable({ displayName: 'Anon', timezone: 'UTC' }, null);
  assert.equal(status, 401);
  assert.equal(json.error?.status, 'UNAUTHENTICATED');
});

test('initialiseUserProfile bootstraps docs idempotently for authenticated user', async () => {
  const email = `batch2_${Date.now()}@example.com`;
  const signUpRes = await fetch(AUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Password123!', returnSecureToken: true })
  });
  assert.equal(signUpRes.status, 200);
  const { localId: uid, idToken } = await signUpRes.json();

  // First call creates user, stats, and dailyState
  const first = await callCallable({ displayName: 'Grace Adeyemi', timezone: 'Africa/Lagos' }, idToken);
  assert.equal(first.status, 200);
  assert.equal(first.json.result.uid, uid);
  assert.equal(first.json.result.role, 'user');
  assert.equal(first.json.result.timezone, 'Africa/Lagos');
  assert.deepEqual(first.json.result.created, { profile: true, stats: true, dailyState: true });

  // Simulate earned XP on userStats via emulator owner token
  const patchRes = await fetch(
    `${FIRESTORE_BASE}/userStats/${uid}?updateMask.fieldPaths=totalXp`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer owner'
      },
      body: JSON.stringify({ fields: { totalXp: { integerValue: '500' } } })
    }
  );
  assert.equal(patchRes.status, 200);

  // Second call must be idempotent and never overwrite existing stats or valid timezone
  const second = await callCallable({ displayName: 'Changed Name', timezone: 'Invalid/Zone' }, idToken);
  assert.equal(second.status, 200);
  assert.deepEqual(second.json.result.created, { profile: false, stats: false, dailyState: false });
  assert.equal(second.json.result.timezone, 'Africa/Lagos');
  assert.equal(second.json.result.displayName, 'Grace Adeyemi');

  const statsRes = await fetch(`${FIRESTORE_BASE}/userStats/${uid}`, {
    headers: { Authorization: 'Bearer owner' }
  });
  assert.equal(statsRes.status, 200);
  const statsJson = await statsRes.json();
  assert.equal(statsJson.fields.totalXp.integerValue, '500');
});
