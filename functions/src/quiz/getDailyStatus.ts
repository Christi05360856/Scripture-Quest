// ============================================
// SCRIPTUREQUEST v2.0 — getDailyQuizStatus
// Returns server-authoritative daily quiz availability
// and reset timestamp in the user's saved timezone.
// ============================================

import * as functions from 'firebase-functions';
import { db } from '../firebaseAdmin';
import { getNextQuizResetMs, getTodayDateString, logError } from '../utils/helpers';
import { resolveTimeZone } from '../utils/timezone';
import { MAX_DAILY_QUIZZES } from './createSession';

export const getDailyQuizStatus = functions.https.onCall(async (_data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }
  const uid = context.auth.uid;

  try {
    const [userSnap, dailySnap] = await Promise.all([
      db.collection('users').doc(uid).get(),
      db.collection('userDailyState').doc(uid).get()
    ]);

    const userData = userSnap.exists ? userSnap.data()! : {};
    const { timeZone } = resolveTimeZone(userData.timezone);
    const now = new Date();
    const dayKey = getTodayDateString(timeZone, now);
    const nextResetAtMs = getNextQuizResetMs(timeZone, now);

    const attemptSnap = await db.collection('quizAttempts').doc(`${uid}_${dayKey}`).get();
    const dailyData = dailySnap.exists ? dailySnap.data()! : {};
    const completedToday = attemptSnap.exists || dailyData.lastQuizDate === dayKey;
    const takenToday = completedToday ? 1 : 0;
    const remaining = Math.max(0, MAX_DAILY_QUIZZES - takenToday);

    return {
      blocked: remaining <= 0,
      remaining,
      takenToday,
      dayKey,
      timezone: timeZone,
      msUntilReset: Math.max(0, nextResetAtMs - now.getTime()),
      nextResetAtMs,
      nextQuizTime: new Date(nextResetAtMs).toISOString()
    };
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('getDailyQuizStatus', 'Failed to load status', err);
    throw new functions.https.HttpsError('internal', 'Failed to load daily quiz status.');
  }
});
