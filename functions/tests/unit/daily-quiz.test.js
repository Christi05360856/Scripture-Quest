'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('getNextMidnightMsForTimeZone computes exact next local midnight across timezones', () => {
  const { getNextMidnightMsForTimeZone, getDateKeyForTimeZone } = require('../../lib/utils/timezone.js');

  // 2026-12-16 23:30 UTC is already 2026-12-17 00:30 in Africa/Lagos (UTC+1)
  const instant = new Date('2026-12-16T23:30:00Z');
  assert.equal(getDateKeyForTimeZone(instant, 'UTC'), '2026-12-16');
  assert.equal(getDateKeyForTimeZone(instant, 'Africa/Lagos'), '2026-12-17');

  const utcReset = getNextMidnightMsForTimeZone(instant, 'UTC');
  assert.equal(new Date(utcReset).toISOString(), '2026-12-17T00:00:00.000Z');

  // Next midnight in Lagos (2026-12-18 00:00 WAT) is 2026-12-17 23:00 UTC
  const lagosReset = getNextMidnightMsForTimeZone(instant, 'Africa/Lagos');
  assert.equal(new Date(lagosReset).toISOString(), '2026-12-17T23:00:00.000Z');
});

test('calculateXp applies 2x multiplier once to final eligible Daily Quiz XP', () => {
  const { calculateXp, DAILY_QUIZ_XP_MULTIPLIER } = require('../../lib/utils/helpers.js');

  assert.equal(DAILY_QUIZ_XP_MULTIPLIER, 2);

  // 14/15 = 93.3% (>= 90% => +90), allAnswered (+50), streak 3 (+30)
  // base = 140, subtotal = 140 + 90 + 50 + 30 = 310, total = 620
  const res = calculateXp(14, 15, 3, true);
  assert.equal(res.baseXp, 140);
  assert.equal(res.accuracyBonus, 90);
  assert.equal(res.completionBonus, 50);
  assert.equal(res.streakBonus, 30);
  assert.equal(res.subtotalXp, 310);
  assert.equal(res.multiplier, 2);
  assert.equal(res.totalXp, 620);
});

test('calculateStreak uses authoritative user-timezone todayKey', () => {
  const { calculateStreak } = require('../../lib/utils/helpers.js');

  assert.deepEqual(calculateStreak(null, 0, 0, '2026-12-17'), {
    newStreak: 1,
    longestStreak: 1,
    streakBroken: false
  });

  assert.deepEqual(calculateStreak('2026-12-16', 4, 6, '2026-12-17'), {
    newStreak: 5,
    longestStreak: 6,
    streakBroken: false
  });

  assert.deepEqual(calculateStreak('2026-12-17', 5, 6, '2026-12-17'), {
    newStreak: 5,
    longestStreak: 6,
    streakBroken: false
  });

  assert.deepEqual(calculateStreak('2026-12-14', 5, 8, '2026-12-17'), {
    newStreak: 1,
    longestStreak: 8,
    streakBroken: true
  });
});

test('selectDailyQuestionsFromPool enforces approved daily_quiz pool, 15-item count, and safe DTO', () => {
  const {
    selectDailyQuestionsFromPool,
    toPublicQuestionDto
  } = require('../../lib/quiz/createSession.js');

  const makeQ = (i, overrides = {}) => ({
    id: `Q-${i}`,
    question: `Question ${i}?`,
    options: ['A', 'B', 'C', 'D'],
    correctAnswer: 2,
    questionType: 'WHAT',
    difficultyLevel: 'HARD',
    verseReference: `Genesis 1:${i}`,
    usage: 'daily_quiz',
    status: 'approved',
    ...overrides
  });

  const mixedPool = [
    ...Array.from({ length: 15 }, (_, i) => makeQ(i + 1)),
    makeQ(99, { usage: 'learn_review', questionType: 'SEQUENCE' }),
    makeQ(100, { status: 'excluded', questionType: 'EXACT_WORDING' }),
    makeQ(101, { status: 'review_needed' })
  ];

  const selected = selectDailyQuestionsFromPool(mixedPool, [], 15);
  assert.equal(selected.length, 15);
  assert.ok(selected.every((q) => q.usage === 'daily_quiz' && q.status === 'approved'));

  const dto = toPublicQuestionDto(selected[0]);
  assert.equal('correctAnswer' in dto, false);
  assert.equal('status' in dto, false);
  assert.equal(typeof dto.id, 'string');
  assert.equal(Array.isArray(dto.options), true);

  // Insufficient pool returns [] rather than partial or unapproved questions
  const tooSmall = selectDailyQuestionsFromPool(mixedPool.slice(0, 10), [], 15);
  assert.equal(tooSmall.length, 0);
});

test('validateAndSanitizeAnswers rejects invalid indexes and non-integer options', () => {
  const { validateAndSanitizeAnswers } = require('../../lib/quiz/submitSession.js');
  const qDocs = [
    { options: ['A', 'B', 'C', 'D'] },
    { options: ['A', 'B', 'C', 'D'] }
  ];

  const ok = validateAndSanitizeAnswers({ '0': 1, '1': 3 }, qDocs);
  assert.deepEqual(ok, { '0': 1, '1': 3 });

  assert.throws(() => validateAndSanitizeAnswers({ '0': 4 }, qDocs));
  assert.throws(() => validateAndSanitizeAnswers({ '0': -1 }, qDocs));
  assert.throws(() => validateAndSanitizeAnswers({ '2': 0 }, qDocs));
  assert.throws(() => validateAndSanitizeAnswers({ foo: 0 }, qDocs));
});

test('evaluateAchievements prevents duplicate unlocks with deterministic IDs', () => {
  const { evaluateAchievements } = require('../../lib/quiz/submitSession.js');
  const already = new Set(['perfect_score', 'streak_7']);
  const awards = evaluateAchievements(already, 10, 100, 7, 5);

  const ids = awards.map((a) => a.id);
  assert.equal(ids.includes('perfect_score'), false);
  assert.equal(ids.includes('streak_7'), false);
  assert.equal(ids.includes('quizzes_10'), true);
  assert.equal(ids.includes('level_5'), true);
});

test('createSession and submitSession use Firestore transactions and deterministic daily attempt IDs', () => {
  const createSrc = fs.readFileSync(path.join(__dirname, '../../src/quiz/createSession.ts'), 'utf8');
  const submitSrc = fs.readFileSync(path.join(__dirname, '../../src/quiz/submitSession.ts'), 'utf8');

  assert.match(createSrc, /db\.runTransaction/);
  assert.match(createSrc, /quizAttempts'\)\.doc\(`\$\{uid\}_\$\{dayKey\}`\)/);
  assert.match(submitSrc, /db\.runTransaction/);
  assert.match(submitSrc, /quizAttempts'\)\.doc\(`\$\{uid\}_\$\{dayKey\}`\)/);
  assert.match(submitSrc, /const timedOut = data\?\.timedOut === true;/);
  assert.match(submitSrc, /Incomplete quiz submission/);
});
