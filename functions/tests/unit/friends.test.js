'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('canonicalPairId is deterministic regardless of argument order', () => {
  const { canonicalPairId } = require('../../lib/friends/friends.js');

  assert.equal(canonicalPairId('uidA', 'uidB'), 'uidA__uidB');
  assert.equal(canonicalPairId('uidB', 'uidA'), 'uidA__uidB');
});

test('sanitizePublicPerson strips private email, phoneNumber, and role fields', () => {
  const { sanitizePublicPerson } = require('../../lib/friends/friends.js');

  const view = sanitizePublicPerson(
    'u1',
    {
      displayName: 'Grace Adeyemi',
      username: 'grace_reads',
      email: 'grace@private.com',
      phoneNumber: '+2348012345678',
      role: 'admin'
    },
    { currentStreak: 8, level: 5, totalXp: 2400 },
    'friend'
  );

  assert.deepEqual(view, {
    id: 'u1',
    name: 'Grace Adeyemi',
    username: 'grace_reads',
    streak: 8,
    level: 5,
    xp: 2400,
    status: 'friend'
  });
  assert.equal('email' in view, false);
  assert.equal('phoneNumber' in view, false);
  assert.equal('role' in view, false);
});

test('recipient-only accept/decline and sender-only cancel permissions are enforced', () => {
  const { canAcceptOrDecline, canCancelRequest } = require('../../lib/friends/friends.js');
  const pending = { status: 'pending', requesterId: 'alice', recipientId: 'bob' };

  assert.equal(canAcceptOrDecline(pending, 'bob'), true);
  assert.equal(canAcceptOrDecline(pending, 'alice'), false);
  assert.equal(canAcceptOrDecline(pending, 'mallory'), false);

  assert.equal(canCancelRequest(pending, 'alice'), true);
  assert.equal(canCancelRequest(pending, 'bob'), false);
  assert.equal(canCancelRequest(pending, 'mallory'), false);

  assert.equal(canAcceptOrDecline({ ...pending, status: 'accepted' }, 'bob'), false);
});
