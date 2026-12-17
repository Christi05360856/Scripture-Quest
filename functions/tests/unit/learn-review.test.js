'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

test('Day 7 and Day 30 checkpoints anchor strictly to book journey start (no Day 1/2)', () => {
  const {
    REVIEW_INTERVAL_DAYS,
    DAY_MS,
    computeCheckpointDueDates,
    evaluateBookJourney
  } = require('../../lib/learn/reviewSchedule.js');

  assert.deepEqual(REVIEW_INTERVAL_DAYS, [7, 30]);

  const startedAt = Date.UTC(2026, 11, 1, 9, 0, 0);
  const { day7DueAtMs, day30DueAtMs } = computeCheckpointDueDates(startedAt);
  assert.equal(day7DueAtMs, startedAt + 7 * DAY_MS);
  assert.equal(day30DueAtMs, startedAt + 30 * DAY_MS);

  // Day 1 (startedAt + 1d) must remain upcoming (no Day 1 or Day 2 checkpoint)
  const day1Eval = evaluateBookJourney({ bookId: 'mark', startedAtMs: startedAt }, startedAt + 1 * DAY_MS);
  assert.equal(day1Eval.overallStatus, 'upcoming');
  assert.equal(day1Eval.dueCheckpoint, null);
  assert.equal(day1Eval.nextCheckpoint, 'day7');

  // Day 7 (startedAt + 7d) opens Day 7 review
  const day7Eval = evaluateBookJourney({ bookId: 'mark', startedAtMs: startedAt }, startedAt + 7 * DAY_MS);
  assert.equal(day7Eval.overallStatus, 'due');
  assert.equal(day7Eval.dueCheckpoint, 'day7');
});

test('failing or missing Day 7 keeps Day 30 fixed and never schedules a next-day review', () => {
  const { DAY_MS, evaluateBookJourney } = require('../../lib/learn/reviewSchedule.js');
  const startedAt = Date.UTC(2026, 11, 1, 9, 0, 0);

  // Day 7 failed at Day 7: Day 8 must NOT become due; Day 30 stays anchored to startedAt + 30d
  const journey = {
    bookId: 'mark',
    startedAtMs: startedAt,
    day7: { status: 'failed', score: 2, totalQuestions: 5, pct: 40, submittedAtMs: startedAt + 7 * DAY_MS }
  };

  const day8Eval = evaluateBookJourney(journey, startedAt + 8 * DAY_MS);
  assert.equal(day8Eval.dueCheckpoint, null);
  assert.equal(day8Eval.overallStatus, 'incomplete_needs_review');
  assert.equal(day8Eval.nextCheckpoint, 'day30');
  assert.equal(day8Eval.nextDueAtMs, startedAt + 30 * DAY_MS);

  // Even if Day 7 was missed completely, Day 30 opens at startedAt + 30d
  const missedDay7AtDay30 = evaluateBookJourney({ bookId: 'mark', startedAtMs: startedAt }, startedAt + 30 * DAY_MS);
  assert.equal(missedDay7AtDay30.day7Status, 'missed');
  assert.equal(missedDay7AtDay30.dueCheckpoint, 'day30');
  assert.equal(missedDay7AtDay30.overallStatus, 'due');
});

test('Day 30 failed results in incomplete_needs_review (never auto-mastered) and no 3rd scheduled review', () => {
  const { DAY_MS, evaluateBookJourney } = require('../../lib/learn/reviewSchedule.js');
  const startedAt = Date.UTC(2026, 11, 1, 9, 0, 0);

  const failedDay30 = evaluateBookJourney(
    {
      bookId: 'mark',
      startedAtMs: startedAt,
      day7: { status: 'passed', score: 4, totalQuestions: 5, pct: 80, submittedAtMs: startedAt + 7 * DAY_MS },
      day30: { status: 'failed', score: 2, totalQuestions: 5, pct: 40, submittedAtMs: startedAt + 30 * DAY_MS }
    },
    startedAt + 35 * DAY_MS
  );
  assert.equal(failedDay30.overallStatus, 'incomplete_needs_review');
  assert.equal(failedDay30.dueCheckpoint, null);
  assert.equal(failedDay30.nextCheckpoint, null);
  assert.equal(failedDay30.nextDueAtMs, null);

  const passedDay30 = evaluateBookJourney(
    {
      bookId: 'mark',
      startedAtMs: startedAt,
      day7: { status: 'passed', score: 4, totalQuestions: 5, pct: 80, submittedAtMs: startedAt + 7 * DAY_MS },
      day30: { status: 'passed', score: 5, totalQuestions: 5, pct: 100, submittedAtMs: startedAt + 30 * DAY_MS }
    },
    startedAt + 30 * DAY_MS
  );
  assert.equal(passedDay30.overallStatus, 'completed');
});

test('book chapter validation accepts valid chapters and rejects invalid book/chapter inputs', () => {
  const { BOOK_CHAPTER_COUNTS, isValidBookChapter } = require('../../lib/learn/books.js');

  assert.equal(Object.keys(BOOK_CHAPTER_COUNTS).length, 66);
  assert.equal(isValidBookChapter('genesis', 1), true);
  assert.equal(isValidBookChapter('genesis', 50), true);
  assert.equal(isValidBookChapter('genesis', 51), false);
  assert.equal(isValidBookChapter('jude', 1), true);
  assert.equal(isValidBookChapter('jude', 2), false);
  assert.equal(isValidBookChapter('fake-book', 1), false);
});

test('learn progress stamps startedAtMs server-side and submitReview enforces bookId & unique questionIds', () => {
  const progressSrc = fs.readFileSync(path.join(__dirname, '../../src/learn/progress.ts'), 'utf8');
  const reviewsSrc = fs.readFileSync(path.join(__dirname, '../../src/learn/reviews.ts'), 'utf8');

  assert.match(progressSrc, /const startedAtMs = nowMs;/);
  assert.doesNotMatch(progressSrc, /payload\.journeyStarts/);
  assert.match(reviewsSrc, /new Set\(questionIds\)\.size !== questionIds\.length/);
  assert.match(reviewsSrc, /q\.bookId !== bookId/);
  assert.match(reviewsSrc, /SCHEDULED_REVIEW_SIZE\s*=\s*5/);
  assert.match(reviewsSrc, /MIXED_REVIEW_PER_UNIT\s*=\s*3/);
  assert.match(reviewsSrc, /Mixed Learn Review requires at least 2 due books/);
  assert.match(reviewsSrc, /All review questions must be answered before submitting/);
});
