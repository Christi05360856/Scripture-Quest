// ============================================
// SCRIPTUREQUEST v2.0 — Learn Review Callables
// getDueReviews & submitReview
//
// Enforces:
//   - Day 7 & Day 30 only (anchored to book journey start)
//   - Exclusive learn_review/approved question pool (SEQUENCE, ABSENCE)
//   - Server-side scoring (PASS_PCT = 60)
//   - No Day 1/2, no 3rd scheduled review, no next-day reschedule
//   - Opening does not advance state; Day 30 failed/missed => incomplete_needs_review
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { log, logError } from '../utils/helpers';
import { BOOK_CHAPTER_COUNTS } from './books';
import { assertNotInMaintenance } from '../utils/maintenance';
import {
  REVIEW_PASS_PCT,
  BookJourneyRecord,
  ReviewCheckpointKey,
  evaluateBookJourney
} from './reviewSchedule';

const SCHEDULED_REVIEW_SIZE = 5;
const MIXED_REVIEW_PER_UNIT = 3;
const PRACTICE_MAX_SIZE = 8;

interface SubmitReviewInput {
  bookId: unknown;
  checkpoint: unknown;
  questionIds: unknown;
  answers: unknown;
  mode?: unknown;
  isMixed?: unknown;
}

export const getDueReviews = functions.https.onCall(async (_data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }
  const uid = context.auth.uid;

  try {
    const progressSnap = await db.collection('userProgress').doc(uid).get();
    const journeysMap: Record<string, BookJourneyRecord> = progressSnap.exists
      ? (progressSnap.data()?.journeys || {})
      : {};

    const nowMs = Date.now();
    const evaluated = Object.values(journeysMap)
      .filter((j) => j && typeof j.bookId === 'string' && typeof j.startedAtMs === 'number')
      .map((j) => evaluateBookJourney(j, nowMs));

    return {
      nowMs,
      due: evaluated.filter((j) => j.overallStatus === 'due'),
      upcoming: evaluated.filter((j) => j.overallStatus === 'upcoming'),
      incomplete: evaluated.filter((j) => j.overallStatus === 'incomplete_needs_review'),
      completed: evaluated.filter((j) => j.overallStatus === 'completed')
    };
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('getDueReviews', 'Failed to fetch reviews', err);
    throw new functions.https.HttpsError('internal', 'Failed to load due reviews.');
  }
});

export const submitReview = functions.https.onCall(
  async (data: SubmitReviewInput | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const bookId = typeof data?.bookId === 'string' ? data.bookId.trim() : '';
    const mode = data?.mode === 'practice' ? 'practice' : 'due';
    const checkpoint = data?.checkpoint as ReviewCheckpointKey;
    const questionIds = Array.isArray(data?.questionIds) ? data!.questionIds : [];
    const rawAnswers = data?.answers;

    if (!bookId || !BOOK_CHAPTER_COUNTS[bookId]) {
      throw new functions.https.HttpsError('invalid-argument', 'Valid bookId is required.');
    }
    if (mode === 'due' && checkpoint !== 'day7' && checkpoint !== 'day30') {
      throw new functions.https.HttpsError('invalid-argument', 'checkpoint must be day7 or day30.');
    }
    if (!questionIds.length || questionIds.length > 20 || !questionIds.every((id) => typeof id === 'string' && id)) {
      throw new functions.https.HttpsError('invalid-argument', 'Valid questionIds array is required.');
    }
    if (new Set(questionIds).size !== questionIds.length) {
      throw new functions.https.HttpsError('invalid-argument', 'Duplicate questionIds are not allowed.');
    }
    if (!rawAnswers || typeof rawAnswers !== 'object' || Array.isArray(rawAnswers)) {
      throw new functions.https.HttpsError('invalid-argument', 'answers must be an object.');
    }

    try {
      await assertNotInMaintenance(uid);
      // Load canonical Learn Review pool for this book to validate exact question count & eligibility
      const poolSnap = await db
        .collection('questions')
        .where('bookId', '==', bookId)
        .where('usage', '==', 'learn_review')
        .where('status', '==', 'approved')
        .get();

      const byId = new Map<string, any>();
      poolSnap.forEach((d) => byId.set(d.id, { id: d.id, ...d.data() }));
      const bookPoolSize = byId.size;

      if (bookPoolSize === 0) {
        throw new functions.https.HttpsError(
          'failed-precondition',
          `No approved Learn Review questions exist for ${bookId}.`
        );
      }

      if (mode === 'due') {
        const isMixed = data?.isMixed === true;
        const expectedCount = isMixed
          ? Math.min(MIXED_REVIEW_PER_UNIT, bookPoolSize)
          : Math.min(SCHEDULED_REVIEW_SIZE, bookPoolSize);
        if (questionIds.length !== expectedCount) {
          throw new functions.https.HttpsError(
            'invalid-argument',
            `Scheduled Learn Review for ${bookId} requires exactly ${expectedCount} questions.`
          );
        }
      } else {
        const maxPractice = Math.min(PRACTICE_MAX_SIZE, bookPoolSize);
        if (questionIds.length > maxPractice) {
          throw new functions.https.HttpsError(
            'invalid-argument',
            `Practice review for ${bookId} cannot exceed ${maxPractice} questions.`
          );
        }
      }

      const questionDocs: Array<{ id: string; correctAnswer: number; options: string[] }> = [];
      for (const qid of questionIds) {
        const q = byId.get(qid);
        if (!q || q.status !== 'approved' || q.usage !== 'learn_review' || q.bookId !== bookId) {
          throw new functions.https.HttpsError(
            'failed-precondition',
            `Question ${qid} is not eligible for Learn Review in ${bookId}.`
          );
        }
        questionDocs.push({
          id: q.id,
          correctAnswer: q.correctAnswer,
          options: Array.isArray(q.options) ? q.options : []
        });
      }

      // Strict answer validation: valid integer keys 0..N-1, valid option bounds, all questions answered
      const answerEntries = Object.entries(rawAnswers as Record<string, unknown>);
      const sanitizedAnswers: Record<string, number> = {};
      for (const [key, val] of answerEntries) {
        if (!/^\d+$/.test(key)) {
          throw new functions.https.HttpsError('invalid-argument', `Invalid answer index: ${key}`);
        }
        const idx = Number(key);
        if (!Number.isInteger(idx) || idx < 0 || idx >= questionDocs.length) {
          throw new functions.https.HttpsError('invalid-argument', `Answer index out of bounds: ${key}`);
        }
        const optLen = questionDocs[idx].options.length;
        if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val >= optLen) {
          throw new functions.https.HttpsError('invalid-argument', `Invalid option index for question ${key}`);
        }
        sanitizedAnswers[key] = val;
      }

      if (Object.keys(sanitizedAnswers).length !== questionDocs.length) {
        throw new functions.https.HttpsError(
          'invalid-argument',
          'All review questions must be answered before submitting.'
        );
      }

      let correct = 0;
      questionDocs.forEach((q, idx) => {
        if (sanitizedAnswers[String(idx)] === q.correctAnswer) {
          correct += 1;
        }
      });

      const totalQuestions = questionDocs.length;
      const pct = Math.round((correct / totalQuestions) * 100);
      const passed = pct >= REVIEW_PASS_PCT;
      const nowMs = Date.now();

      if (mode === 'practice') {
        return {
          mode: 'practice',
          bookId,
          correct,
          totalQuestions,
          pct,
          passed,
          scheduleChanged: false
        };
      }

      const progressRef = db.collection('userProgress').doc(uid);

      const evaluated = await db.runTransaction(async (tx) => {
        const snap = await tx.get(progressRef);
        const dataMap = snap.exists ? snap.data()! : {};
        const journeys = { ...(dataMap.journeys || {}) };
        const journey: BookJourneyRecord | undefined = journeys[bookId];

        if (!journey || typeof journey.startedAtMs !== 'number') {
          throw new functions.https.HttpsError(
            'failed-precondition',
            'Book learning journey has not started yet.'
          );
        }

        if (data?.isMixed === true) {
          const dueCount = Object.values(journeys)
            .filter((j: any) => j && typeof j.bookId === 'string' && typeof j.startedAtMs === 'number')
            .filter((j: any) => evaluateBookJourney(j as BookJourneyRecord, nowMs).overallStatus === 'due')
            .length;
          if (dueCount < 2) {
            throw new functions.https.HttpsError(
              'failed-precondition',
              'Mixed Learn Review requires at least 2 due books.'
            );
          }
        }

        const currentEval = evaluateBookJourney(journey, nowMs);
        const targetStatus = checkpoint === 'day7' ? currentEval.day7Status : currentEval.day30Status;

        if (targetStatus === 'passed') {
          throw new functions.https.HttpsError('already-exists', `${checkpoint} review already passed.`);
        }
        if (targetStatus === 'upcoming') {
          throw new functions.https.HttpsError('failed-precondition', `${checkpoint} review is not due yet.`);
        }

        const record = {
          status: passed ? ('passed' as const) : ('failed' as const),
          score: correct,
          totalQuestions,
          pct,
          submittedAtMs: nowMs
        };

        const updatedJourney: BookJourneyRecord = {
          ...journey,
          [checkpoint]: record
        };
        journeys[bookId] = updatedJourney;

        tx.set(progressRef, {
          journeys,
          serverUpdatedAtMs: nowMs,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        return evaluateBookJourney(updatedJourney, nowMs);
      });

      log('submitReview', 'Review recorded', { uid, bookId, checkpoint, pct, passed });

      return {
        mode: 'due',
        bookId,
        checkpoint,
        correct,
        totalQuestions,
        pct,
        passed,
        journey: evaluated
      };
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('submitReview', 'Failed to submit review', err);
      throw new functions.https.HttpsError('internal', 'Failed to submit review.');
    }
  }
);
