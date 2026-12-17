'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('calculateStreak automatically protects streaks across maintenance pausedIntervals without inventing attempts', () => {
  const { calculateStreak } = require('../../lib/utils/helpers.js');

  const maintStartMs = Date.parse('2026-12-17T18:00:00Z'); // Dec 17
  const maintEndMs = Date.parse('2027-01-12T10:00:00Z');   // Jan 12

  // User last played Dec 17 with a 120-day streak and returns on Jan 12 (Africa/Lagos)
  const resumed = calculateStreak('2026-12-17', 120, 120, '2027-01-12', {
    timeZone: 'Africa/Lagos',
    pausedIntervals: [{ startMs: maintStartMs, endMs: maintEndMs }]
  });
  assert.deepEqual(resumed, {
    newStreak: 121,
    longestStreak: 121,
    streakBroken: false
  });

  // Also works in America/New_York
  const nyResumed = calculateStreak('2026-12-17', 45, 60, '2027-01-12', {
    timeZone: 'America/New_York',
    pausedIntervals: [{ startMs: maintStartMs, endMs: maintEndMs }]
  });
  assert.deepEqual(nyResumed, {
    newStreak: 46,
    longestStreak: 60,
    streakBroken: false
  });

  // If user waits until Jan 14 (misses Jan 13 after reopening on Jan 12), streak breaks normally
  const missedAfterReopen = calculateStreak('2026-12-17', 120, 120, '2027-01-14', {
    timeZone: 'Africa/Lagos',
    pausedIntervals: [{ startMs: maintStartMs, endMs: maintEndMs }]
  });
  assert.deepEqual(missedAfterReopen, {
    newStreak: 1,
    longestStreak: 120,
    streakBroken: true
  });
});

test('all mutating callables and schedulers enforce maintenance mode', () => {
  const files = [
    '../../src/quiz/createSession.ts',
    '../../src/quiz/submitSession.ts',
    '../../src/learn/progress.ts',
    '../../src/learn/reviews.ts',
    '../../src/battle/matchLifecycle.ts',
    '../../src/battle/submitBattleAnswers.ts',
    '../../src/battle/completeBattle.ts',
    '../../src/rewards/processRewardClaim.ts',
    '../../src/friends/friends.ts',
    '../../src/library/userLibrary.ts'
  ];

  for (const rel of files) {
    const src = fs.readFileSync(path.join(__dirname, rel), 'utf8');
    assert.match(src, /assertNotInMaintenance\(/, `${rel} must enforce assertNotInMaintenance`);
  }

  const schedulerSrc = fs.readFileSync(path.join(__dirname, '../../src/notifications/scheduler.ts'), 'utf8');
  assert.match(schedulerSrc, /getMaintenanceConfig\(\)/);
});
