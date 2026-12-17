'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const admin = require('firebase-admin');

test('functions entry initializes exactly one central Firebase Admin app before module exports', () => {
  const entry = require('../../lib/index.js');
  const { admin: exportedAdmin } = require('../../lib/firebaseAdmin.js');

  assert.equal(admin.apps.length, 1);
  assert.equal(typeof exportedAdmin.firestore.FieldValue.serverTimestamp, 'function');
  assert.equal(typeof exportedAdmin.firestore.Timestamp.fromMillis, 'function');
  assert.equal(typeof entry.initialiseUserProfile, 'function');
  assert.equal(typeof entry.createQuizSession, 'function');
  assert.equal(typeof entry.submitQuizSession, 'function');
});

test('timezone validation accepts valid IANA zones and falls back safely to UTC', () => {
  const {
    DEFAULT_TIMEZONE,
    isValidTimeZone,
    resolveTimeZone
  } = require('../../lib/utils/timezone.js');

  assert.equal(DEFAULT_TIMEZONE, 'UTC');
  assert.equal(isValidTimeZone('Africa/Lagos'), true);
  assert.equal(isValidTimeZone('America/New_York'), true);
  assert.equal(isValidTimeZone('UTC'), true);

  assert.equal(isValidTimeZone(''), false);
  assert.equal(isValidTimeZone(null), false);
  assert.equal(isValidTimeZone('Mars/Olympus'), false);

  assert.deepEqual(resolveTimeZone('Africa/Lagos'), { timeZone: 'Africa/Lagos', usedFallback: false });
  assert.deepEqual(resolveTimeZone('Invalid/Zone'), { timeZone: 'UTC', usedFallback: true });
  assert.deepEqual(resolveTimeZone(undefined), { timeZone: 'UTC', usedFallback: true });
});

test('getDateKeyForTimeZone and getPreviousDateKey handle day/year boundaries accurately', () => {
  const {
    getDateKeyForTimeZone,
    getPreviousDateKey
  } = require('../../lib/utils/timezone.js');

  // 2026-12-15 23:30 UTC is already 2026-12-16 00:30 in Africa/Lagos (UTC+1)
  const instant = new Date('2026-12-15T23:30:00Z');
  assert.equal(getDateKeyForTimeZone(instant, 'UTC'), '2026-12-15');
  assert.equal(getDateKeyForTimeZone(instant, 'Africa/Lagos'), '2026-12-16');

  // Year rollover and leap day
  assert.equal(getPreviousDateKey('2027-01-01'), '2026-12-31');
  assert.equal(getPreviousDateKey('2024-03-01'), '2024-02-29');
});
