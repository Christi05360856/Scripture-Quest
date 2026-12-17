'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('canonical week ID helper produces consistent unpadded 2026-W* IDs across boundaries', () => {
  const {
    DEFAULT_WEEK_EPOCH_MS,
    MS_PER_WEEK,
    computeWeekInfo,
    getCurrentWeekId,
    getPreviousWeekId
  } = require('../../lib/utils/week.js');

  assert.equal(getCurrentWeekId(DEFAULT_WEEK_EPOCH_MS, DEFAULT_WEEK_EPOCH_MS), '2026-W1');
  assert.equal(getPreviousWeekId(DEFAULT_WEEK_EPOCH_MS, DEFAULT_WEEK_EPOCH_MS), null);

  const week2Start = DEFAULT_WEEK_EPOCH_MS + MS_PER_WEEK;
  assert.deepEqual(computeWeekInfo(week2Start, DEFAULT_WEEK_EPOCH_MS), {
    weekNumber: 2,
    currentWeekId: '2026-W2',
    previousWeekId: '2026-W1'
  });

  // 1 ms before week 2 still belongs to week 1
  assert.equal(getCurrentWeekId(week2Start - 1, DEFAULT_WEEK_EPOCH_MS), '2026-W1');
});

test('validateRewardTier enforces exact milestone allowlist', () => {
  const { validateRewardTier } = require('../../lib/rewards/processRewardClaim.js');

  assert.deepEqual(validateRewardTier(5000), { ok: true, tier: 5000, rewardLabel: '1GB Data' });
  assert.deepEqual(validateRewardTier(10000), { ok: true, tier: 10000, rewardLabel: '2.5GB Data' });
  assert.deepEqual(validateRewardTier(20000), { ok: true, tier: 20000, rewardLabel: '5GB Data' });

  assert.equal(validateRewardTier(1).ok, false);
  assert.equal(validateRewardTier(9999).ok, false);
  assert.equal(validateRewardTier('5000').ok, false);
  assert.equal(validateRewardTier(null).ok, false);
});

test('sortLeaderboardTieBreak breaks ties deterministically by earliest updatedAt then userId', () => {
  const { sortLeaderboardTieBreak } = require('../../lib/leaderboard/archiveWeeklyLeaderboard.js');

  const sorted = sortLeaderboardTieBreak([
    { userId: 'u_late', points: 500, updatedAt: { toMillis: () => 2000 } },
    { userId: 'u_early', points: 500, updatedAt: { toMillis: () => 1000 } },
    { userId: 'u_top', points: 800, updatedAt: { toMillis: () => 3000 } }
  ]);

  assert.deepEqual(sorted.map((x) => x.userId), ['u_top', 'u_early', 'u_late']);
});

test('scheduler and archiveWeeklyLeaderboard use canonical week helper and transactions', () => {
  const schedSrc = fs.readFileSync(path.join(__dirname, '../../src/notifications/scheduler.ts'), 'utf8');
  const archSrc = fs.readFileSync(path.join(__dirname, '../../src/leaderboard/archiveWeeklyLeaderboard.ts'), 'utf8');
  const claimSrc = fs.readFileSync(path.join(__dirname, '../../src/rewards/processRewardClaim.ts'), 'utf8');

  assert.doesNotMatch(schedSrc, /week_\$\{/);
  assert.match(schedSrc, /getCurrentWeekId/);
  assert.match(schedSrc, /db\.runTransaction/);

  assert.match(archSrc, /getPreviousWeekId/);
  assert.match(archSrc, /db\.runTransaction/);
  assert.doesNotMatch(archSrc, /padStart\(2,\s*'0'\)/);

  assert.match(claimSrc, /db\.runTransaction/);
  assert.match(claimSrc, /\$\{uid\}_milestone_\$\{threshold\}/);
});
