// ============================================
// SCRIPTUREQUEST v2.0 — Learn Review Schedule Engine
// CONFIRMED PRODUCT RULES:
//   - Exactly TWO scheduled reviews per book journey:
//       Day 7  = startedAt + 7 days
//       Day 30 = startedAt + 30 days
//   - Journey anchor: starting an individual book in Learn.
//   - NO Day 1, NO Day 2, NO 3rd scheduled review.
//   - NO next-day rescheduling after a failed attempt.
//   - Day 30 remains fixed to startedAt even if Day 7 is missed/failed.
//   - Missed/failed Day 30 => 'incomplete_needs_review' (never auto-mastered).
// ============================================

export const REVIEW_INTERVAL_DAYS = [7, 30] as const;
export const REVIEW_PASS_PCT = 60;
export const DAY_MS = 24 * 60 * 60 * 1000;

export type ReviewCheckpointKey = 'day7' | 'day30';
export type CheckpointStatus = 'upcoming' | 'due' | 'passed' | 'failed' | 'missed';
export type JourneyReviewOverallStatus =
  | 'upcoming'
  | 'due'
  | 'incomplete_needs_review'
  | 'completed';

export interface CheckpointResultRecord {
  status: 'passed' | 'failed';
  score: number;
  totalQuestions: number;
  pct: number;
  submittedAtMs: number;
}

export interface BookJourneyRecord {
  bookId: string;
  startedAtMs: number;
  day7?: CheckpointResultRecord | null;
  day30?: CheckpointResultRecord | null;
}

export interface EvaluatedBookJourney {
  bookId: string;
  startedAtMs: number;
  day7DueAtMs: number;
  day30DueAtMs: number;
  day7Status: CheckpointStatus;
  day30Status: CheckpointStatus;
  overallStatus: JourneyReviewOverallStatus;
  dueCheckpoint: ReviewCheckpointKey | null;
  nextCheckpoint: ReviewCheckpointKey | null;
  nextDueAtMs: number | null;
  day7: CheckpointResultRecord | null;
  day30: CheckpointResultRecord | null;
}

export function computeCheckpointDueDates(startedAtMs: number): {
  day7DueAtMs: number;
  day30DueAtMs: number;
} {
  return {
    day7DueAtMs: startedAtMs + REVIEW_INTERVAL_DAYS[0] * DAY_MS,
    day30DueAtMs: startedAtMs + REVIEW_INTERVAL_DAYS[1] * DAY_MS
  };
}

export function evaluateBookJourney(
  journey: BookJourneyRecord,
  nowMs: number = Date.now()
): EvaluatedBookJourney {
  const { day7DueAtMs, day30DueAtMs } = computeCheckpointDueDates(journey.startedAtMs);
  const day7Rec = journey.day7 || null;
  const day30Rec = journey.day30 || null;

  let day7Status: CheckpointStatus;
  if (day7Rec?.status === 'passed') {
    day7Status = 'passed';
  } else if (day7Rec?.status === 'failed') {
    day7Status = 'failed';
  } else if (nowMs >= day30DueAtMs) {
    day7Status = 'missed';
  } else if (nowMs >= day7DueAtMs) {
    day7Status = 'due';
  } else {
    day7Status = 'upcoming';
  }

  let day30Status: CheckpointStatus;
  if (day30Rec?.status === 'passed') {
    day30Status = 'passed';
  } else if (day30Rec?.status === 'failed') {
    day30Status = 'failed';
  } else if (nowMs >= day30DueAtMs) {
    day30Status = 'due';
  } else {
    day30Status = 'upcoming';
  }

  let dueCheckpoint: ReviewCheckpointKey | null = null;
  if (day30Status === 'due') {
    dueCheckpoint = 'day30';
  } else if (day7Status === 'due') {
    dueCheckpoint = 'day7';
  }

  let overallStatus: JourneyReviewOverallStatus;
  let nextCheckpoint: ReviewCheckpointKey | null = null;
  let nextDueAtMs: number | null = null;

  if (day30Status === 'passed') {
    overallStatus = 'completed';
  } else if (day30Status === 'failed') {
    overallStatus = 'incomplete_needs_review';
  } else if (dueCheckpoint !== null) {
    overallStatus = 'due';
  } else if (day7Status === 'failed') {
    // Day 7 failed, Day 30 not yet due — remains incomplete_needs_review until Day 30 opens
    overallStatus = 'incomplete_needs_review';
    nextCheckpoint = 'day30';
    nextDueAtMs = day30DueAtMs;
  } else if (day7Status === 'upcoming') {
    overallStatus = 'upcoming';
    nextCheckpoint = 'day7';
    nextDueAtMs = day7DueAtMs;
  } else {
    // Day 7 passed, waiting for fixed Day 30
    overallStatus = 'upcoming';
    nextCheckpoint = 'day30';
    nextDueAtMs = day30DueAtMs;
  }

  return {
    bookId: journey.bookId,
    startedAtMs: journey.startedAtMs,
    day7DueAtMs,
    day30DueAtMs,
    day7Status,
    day30Status,
    overallStatus,
    dueCheckpoint,
    nextCheckpoint,
    nextDueAtMs,
    day7: day7Rec,
    day30: day30Rec
  };
}
