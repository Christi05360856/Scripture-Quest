// ============================================
// SCRIPTUREQUEST v2.0 — createQuizSession
// Transaction-safe daily slot & session creation.
// Enforces user-saved timezone day boundary,
// canonical daily_quiz/approved pool, and safe DTOs.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import {
  getCurrentWeekId,
  getNextQuizResetMs,
  getTodayDateString,
  log,
  logError
} from '../utils/helpers';
import { resolveTimeZone } from '../utils/timezone';
import { assertNotInMaintenance } from '../utils/maintenance';

export interface CanonicalQuestionDoc {
  id: string;
  bookId?: string;
  lessonId?: string;
  questionType?: string;
  difficultyLevel?: string;
  category?: string;
  difficulty?: string;
  question?: string;
  options?: string[];
  correctAnswer?: number;
  verseReference?: string;
  usage?: string;
  translation?: string;
  status?: string;
}

export interface PublicQuestionDto {
  id: string;
  question: string;
  options: string[];
  questionType: string;
  difficultyLevel: string;
  category: string;
  difficulty: string;
  verseReference: string;
}

export const TOTAL_QUESTIONS = 15;
export const MAX_DAILY_QUIZZES = 1;
export const SESSION_TTL_SECS = 390; // 6.5 min

export function isEligibleDailyQuestion(q: CanonicalQuestionDoc): boolean {
  return Boolean(
    q &&
    q.status === 'approved' &&
    q.usage === 'daily_quiz' &&
    typeof q.question === 'string' &&
    q.question.trim().length > 0 &&
    Array.isArray(q.options) &&
    q.options.length >= 2 &&
    Number.isInteger(q.correctAnswer) &&
    (q.correctAnswer as number) >= 0 &&
    (q.correctAnswer as number) < q.options.length
  );
}

export function toPublicQuestionDto(q: CanonicalQuestionDoc): PublicQuestionDto {
  const qType = q.questionType || q.category || '';
  const diff = q.difficultyLevel || q.difficulty || '';
  return {
    id: q.id,
    question: q.question || '',
    options: Array.isArray(q.options) ? [...q.options] : [],
    questionType: qType,
    difficultyLevel: diff,
    category: qType,
    difficulty: diff,
    verseReference: q.verseReference || ''
  };
}

export function selectDailyQuestionsFromPool(
  pool: CanonicalQuestionDoc[],
  history: string[],
  count: number = TOTAL_QUESTIONS
): CanonicalQuestionDoc[] {
  const validPool = pool.filter(isEligibleDailyQuestion);
  if (validPool.length < count) return [];
  const recent = new Set(history);
  let filtered = validPool.filter((q) => !recent.has(q.id));
  if (filtered.length < count) filtered = validPool;
  return shuffle(filtered).slice(0, count);
}

export const createQuizSession = functions.https.onCall(async (_data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }
  const uid = context.auth.uid;
  log('createQuizSession', 'Session request', { uid });

  try {
    await assertNotInMaintenance(uid);
    // Load canonical approved Daily Quiz pool outside the transaction (read-only reference data)
    const poolSnap = await db
      .collection('questions')
      .where('usage', '==', 'daily_quiz')
      .where('status', '==', 'approved')
      .get();

    const fullPool: CanonicalQuestionDoc[] = poolSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CanonicalQuestionDoc, 'id'>)
    }));

    const userRef = db.collection('users').doc(uid);
    const dailyRef = db.collection('userDailyState').doc(uid);

    const txResult = await db.runTransaction(async (tx) => {
      const [userSnap, dailySnap] = await Promise.all([
        tx.get(userRef),
        tx.get(dailyRef)
      ]);

      if (!userSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'User not found.');
      }

      const userData = userSnap.data()!;
      if (userData.isBanned) {
        throw new functions.https.HttpsError('permission-denied', 'Account suspended.', {
          userMessage: 'Your account has been suspended. Contact support.'
        });
      }

      const now = new Date();
      const { timeZone } = resolveTimeZone(userData.timezone);
      const dayKey = getTodayDateString(timeZone, now);
      const nextResetAtMs = getNextQuizResetMs(timeZone, now);

      const dailyData = dailySnap.exists ? dailySnap.data()! : {};
      const attemptRef = db.collection('quizAttempts').doc(`${uid}_${dayKey}`);
      const activeSessionId = typeof dailyData.activeSessionId === 'string' && dailyData.activeSessionId
        ? dailyData.activeSessionId
        : null;
      const activeSessionRef = activeSessionId
        ? db.collection('quizSessions').doc(activeSessionId)
        : null;

      const [attemptSnap, activeSessionSnap] = await Promise.all([
        tx.get(attemptRef),
        activeSessionRef ? tx.get(activeSessionRef) : Promise.resolve(null)
      ]);

      if (attemptSnap.exists || dailyData.lastQuizDate === dayKey) {
        const msLeft = Math.max(0, nextResetAtMs - now.getTime());
        throw new functions.https.HttpsError('resource-exhausted', 'Daily limit reached.', {
          userMessage: "You've completed today's quiz. Come back tomorrow!",
          msUntilReset: msLeft,
          nextQuizTime: new Date(nextResetAtMs).toISOString(),
          dayKey
        });
      }

      if (activeSessionSnap && activeSessionSnap.exists) {
        const existing = activeSessionSnap.data()!;
        const notExpired = existing.expiresAt?.toMillis?.() > now.getTime();
        if (
          existing.userId === uid &&
          existing.completed !== true &&
          existing.status !== 'submitted' &&
          existing.dayKey === dayKey &&
          notExpired &&
          Array.isArray(existing.questionIds) &&
          existing.questionIds.length === TOTAL_QUESTIONS
        ) {
          return {
            resumed: true,
            sessionId: activeSessionSnap.id,
            questionIds: existing.questionIds as string[],
            expiresAtMs: existing.expiresAt.toMillis() as number,
            dayKey,
            nextResetAtMs
          };
        }
      }

      const history: string[] = Array.isArray(dailyData.questionHistory) ? dailyData.questionHistory : [];
      const selected = selectDailyQuestionsFromPool(fullPool, history, TOTAL_QUESTIONS);
      if (selected.length < TOTAL_QUESTIONS) {
        throw new functions.https.HttpsError('internal', 'Not enough approved questions.', {
          userMessage: 'Quiz temporarily unavailable. Please try again shortly.'
        });
      }

      const expiresAtMs = now.getTime() + SESSION_TTL_SECS * 1000;
      const expiresAt = admin.firestore.Timestamp.fromMillis(expiresAtMs);
      const createdAt = admin.firestore.Timestamp.fromDate(now);
      const sessionRef = db.collection('quizSessions').doc();
      const questionIds = selected.map((q) => q.id);

      tx.set(sessionRef, {
        userId: uid,
        status: 'active',
        dayKey,
        timezone: timeZone,
        createdAt,
        expiresAt,
        completed: false,
        validated: false,
        submittedAt: null,
        questionIds,
        answers: {},
        score: null,
        percentage: null,
        xpEarned: null,
        weekId: getCurrentWeekId()
      });

      tx.set(dailyRef, {
        activeSessionId: sessionRef.id,
        activeSessionDayKey: dayKey,
        updatedAt: createdAt
      }, { merge: true });

      return {
        resumed: false,
        sessionId: sessionRef.id,
        questionIds,
        selectedDtos: selected.map(toPublicQuestionDto),
        expiresAtMs,
        dayKey,
        nextResetAtMs
      };
    });

    const questions = txResult.selectedDtos
      ? txResult.selectedDtos
      : await fetchQuestionsById(txResult.questionIds);

    log('createQuizSession', txResult.resumed ? 'Resumed' : 'Created', {
      uid,
      sessionId: txResult.sessionId,
      dayKey: txResult.dayKey
    });

    return {
      sessionId: txResult.sessionId,
      questions,
      expiresAt: txResult.expiresAtMs,
      dayKey: txResult.dayKey,
      nextQuizTime: new Date(txResult.nextResetAtMs).toISOString(),
      dailyRemaining: 0,
      resumed: txResult.resumed
    };
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('createQuizSession', 'Unexpected error', err);
    throw new functions.https.HttpsError('internal', 'Session creation failed.');
  }
});

async function fetchQuestionsById(ids: string[]): Promise<PublicQuestionDto[]> {
  const byId = new Map<string, CanonicalQuestionDoc>();
  for (let i = 0; i < ids.length; i += 30) {
    const snap = await db
      .collection('questions')
      .where(admin.firestore.FieldPath.documentId(), 'in', ids.slice(i, i + 30))
      .get();
    snap.forEach((d) => byId.set(d.id, { id: d.id, ...(d.data() as Omit<CanonicalQuestionDoc, 'id'>) }));
  }
  return ids
    .map((id) => byId.get(id))
    .filter((q): q is CanonicalQuestionDoc => Boolean(q))
    .map(toPublicQuestionDto);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
