// ============================================
// SCRIPTUREQUEST v2.0 — submitQuizSession
// Transaction-safe, idempotent Daily Quiz scoring.
// Enforces session ownership, expiry, input bounds,
// deterministic daily attempt ID, 2x Daily Quiz XP,
// user-timezone streak, and canonical achievements.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import {
  getCurrentWeekId,
  getTodayDateString,
  calculateXp,
  calculateLevel,
  calculateStreak,
  calculateScore,
  isSuspiciousSubmission,
  log,
  logError
} from '../utils/helpers';
import { resolveTimeZone } from '../utils/timezone';
import { assertNotInMaintenance, getMaintenanceConfig } from '../utils/maintenance';

interface SubmitData {
  sessionId: unknown;
  answers: unknown;
  timedOut?: unknown;
}

const EXPIRY_GRACE_MS = 60 * 1000;

export function validateAndSanitizeAnswers(
  rawAnswers: unknown,
  questionDocs: Array<{ options?: string[] }>
): Record<string, number> {
  if (!rawAnswers || typeof rawAnswers !== 'object' || Array.isArray(rawAnswers)) {
    throw new functions.https.HttpsError('invalid-argument', 'answers must be an object.');
  }

  const sanitized: Record<string, number> = {};
  const entries = Object.entries(rawAnswers as Record<string, unknown>);

  for (const [key, val] of entries) {
    if (!/^\d+$/.test(key)) {
      throw new functions.https.HttpsError('invalid-argument', `Invalid question index: ${key}`);
    }
    const qIdx = Number(key);
    if (!Number.isInteger(qIdx) || qIdx < 0 || qIdx >= questionDocs.length) {
      throw new functions.https.HttpsError('invalid-argument', `Question index out of bounds: ${key}`);
    }
    const optionCount = Array.isArray(questionDocs[qIdx]?.options)
      ? questionDocs[qIdx].options!.length
      : 4;
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val >= optionCount) {
      throw new functions.https.HttpsError('invalid-argument', `Invalid option index for question ${key}`);
    }
    sanitized[key] = val;
  }

  return sanitized;
}

export interface AchievementAward {
  id: string;
  label: string;
}

export function evaluateAchievements(
  alreadyUnlockedIds: Set<string>,
  quizzesTakenAfter: number,
  percentage: number,
  streak: number,
  level: number
): AchievementAward[] {
  const candidates: AchievementAward[] = [];
  if (percentage === 100) candidates.push({ id: 'perfect_score', label: 'Perfect Score! 🏆' });
  if (streak >= 7) candidates.push({ id: 'streak_7', label: '7-Day Streak! 🔥' });
  if (streak >= 30) candidates.push({ id: 'streak_30', label: '30-Day Streak! 🌟' });
  if (quizzesTakenAfter >= 10) candidates.push({ id: 'quizzes_10', label: '10 Quizzes Completed! 📚' });
  if (quizzesTakenAfter >= 50) candidates.push({ id: 'quizzes_50', label: '50 Quizzes — Bible Scholar! 🎓' });
  if (quizzesTakenAfter >= 100) candidates.push({ id: 'quizzes_100', label: '100 Quizzes — Legend! 👑' });
  if (level >= 5) candidates.push({ id: 'level_5', label: 'Level 5 Reached! ⭐' });
  if (level >= 10) candidates.push({ id: 'level_10', label: 'Level 10 — Bible Expert! 🏅' });

  return candidates.filter((a) => !alreadyUnlockedIds.has(a.id));
}

export const submitQuizSession = functions.https.onCall(async (data: SubmitData, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }
  const uid = context.auth.uid;
  const sessionId = typeof data?.sessionId === 'string' ? data.sessionId.trim() : '';

  if (!sessionId) {
    throw new functions.https.HttpsError('invalid-argument', 'sessionId required.');
  }
  if (!data?.answers || typeof data.answers !== 'object' || Array.isArray(data.answers)) {
    throw new functions.https.HttpsError('invalid-argument', 'answers required.');
  }

  log('submitQuizSession', 'Submission received', { uid, sessionId });

  try {
    await assertNotInMaintenance(uid);
    const maintenanceCfg = await getMaintenanceConfig();
    const sessionRef = db.collection('quizSessions').doc(sessionId);
    const initialSessionSnap = await sessionRef.get();
    if (!initialSessionSnap.exists) {
      throw new functions.https.HttpsError('not-found', 'Session not found.', {
        userMessage: 'Quiz session not found. Please start a new quiz.'
      });
    }

    const initialSession = initialSessionSnap.data()!;
    if (initialSession.userId !== uid) {
      throw new functions.https.HttpsError('permission-denied', 'Not your session.');
    }

    const questionIds = Array.isArray(initialSession.questionIds)
      ? (initialSession.questionIds as string[])
      : [];
    if (!questionIds.length) {
      throw new functions.https.HttpsError('failed-precondition', 'Session has no questions.');
    }

    const questionDocs = await fetchFullQuestions(questionIds);
    if (questionDocs.length !== questionIds.length) {
      throw new functions.https.HttpsError('internal', 'Failed to load session questions.');
    }

    const sanitizedAnswers = validateAndSanitizeAnswers(data.answers, questionDocs);
    const timedOut = data?.timedOut === true;
    if (!timedOut && Object.keys(sanitizedAnswers).length < questionIds.length) {
      throw new functions.https.HttpsError('invalid-argument', 'Incomplete quiz submission.', {
        userMessage: 'Please answer all questions before submitting.'
      });
    }

    const userRef = db.collection('users').doc(uid);
    const statsRef = db.collection('userStats').doc(uid);
    const dailyRef = db.collection('userDailyState').doc(uid);
    const achievementsRef = db.collection('userAchievements').doc(uid);

    const txResult = await db.runTransaction(async (tx) => {
      const [sessionSnap, userSnap, statsSnap, dailySnap, achievementsSnap] = await Promise.all([
        tx.get(sessionRef),
        tx.get(userRef),
        tx.get(statsRef),
        tx.get(dailyRef),
        tx.get(achievementsRef)
      ]);

      if (!sessionSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Session not found.');
      }

      const session = sessionSnap.data()!;
      if (session.userId !== uid) {
        throw new functions.https.HttpsError('permission-denied', 'Not your session.');
      }
      if (session.completed === true || session.status === 'submitted') {
        throw new functions.https.HttpsError('already-exists', 'Already submitted.', {
          userMessage: 'This quiz has already been submitted.'
        });
      }

      const now = new Date();
      const expiresAtMs = session.expiresAt?.toMillis?.() ?? 0;
      if (expiresAtMs > 0 && now.getTime() > expiresAtMs + EXPIRY_GRACE_MS) {
        throw new functions.https.HttpsError('deadline-exceeded', 'Session expired.', {
          userMessage: 'This quiz session has expired. Please start a new quiz.'
        });
      }

      const userData = userSnap.exists ? userSnap.data()! : {};
      const { timeZone } = resolveTimeZone(session.timezone || userData.timezone);
      const dayKey = typeof session.dayKey === 'string' && session.dayKey
        ? session.dayKey
        : getTodayDateString(timeZone, now);

      const attemptRef = db.collection('quizAttempts').doc(`${uid}_${dayKey}`);
      const weekId = typeof session.weekId === 'string' && session.weekId
        ? session.weekId
        : getCurrentWeekId();
      const leaderboardRef = db.collection('leaderboardWeekly').doc(weekId).collection('entries').doc(uid);

      // All reads must complete before any writes in a Firestore transaction.
      const attemptSnap = await tx.get(attemptRef);
      if (attemptSnap.exists) {
        throw new functions.https.HttpsError('already-exists', 'Daily attempt already recorded.', {
          userMessage: "You've already completed today's quiz."
        });
      }

      const stats = statsSnap.exists
        ? statsSnap.data()!
        : {
            totalXp: 0,
            level: 1,
            currentLevelXp: 0,
            currentStreak: 0,
            longestStreak: 0,
            quizzesTaken: 0,
            bestScore: 0,
            perfectScores: 0
          };

      const dailyData = dailySnap.exists ? dailySnap.data()! : {};
      const lastDate = typeof dailyData.lastQuizDate === 'string' ? dailyData.lastQuizDate : null;

      const { score, percentage, allAnswered, passed } = calculateScore(
        sanitizedAnswers,
        questionDocs,
        questionIds.length
      );

      const streakResult = calculateStreak(
        lastDate,
        stats.currentStreak || 0,
        stats.longestStreak || 0,
        dayKey,
        {
          timeZone,
          pausedIntervals: maintenanceCfg.pausedIntervals,
          nowMs: now.getTime()
        }
      );

      const xpResult = calculateXp(score, questionIds.length, streakResult.newStreak, allAnswered);
      const newTotalXp = (stats.totalXp || 0) + xpResult.totalXp;
      const levelResult = calculateLevel(newTotalXp, stats.level || 1);
      const newQuizzesTaken = (stats.quizzesTaken || 0) + 1;

      const existingUnlockedMap: Record<string, unknown> = achievementsSnap.exists
        ? (achievementsSnap.data()?.unlocked || {})
        : {};
      const alreadyUnlockedIds = new Set(Object.keys(existingUnlockedMap));
      const newAchievements = evaluateAchievements(
        alreadyUnlockedIds,
        newQuizzesTaken,
        percentage,
        streakResult.newStreak,
        levelResult.newLevel
      );

      const submittedTs = admin.firestore.Timestamp.fromDate(now);
      const xpBreakdown = {
        base: xpResult.baseXp,
        accuracy: xpResult.accuracyBonus,
        completion: xpResult.completionBonus,
        streak: xpResult.streakBonus,
        subtotal: xpResult.subtotalXp,
        multiplier: xpResult.multiplier,
        total: xpResult.totalXp
      };

      // 1. Transition session active -> submitted
      tx.update(sessionRef, {
        status: 'submitted',
        completed: true,
        validated: true,
        submittedAt: submittedTs,
        answers: sanitizedAnswers,
        score,
        percentage,
        xpEarned: xpResult.totalXp,
        xpBreakdown
      });

      // 2. Deterministic daily attempt record
      tx.set(attemptRef, {
        userId: uid,
        sessionId,
        dayKey,
        score,
        totalQuestions: questionIds.length,
        percentage,
        xpEarned: xpResult.totalXp,
        xpBreakdown,
        allAnswered,
        timestamp: submittedTs,
        weekId,
        validated: true
      });

      // 3. Authoritative userStats
      tx.set(statsRef, {
        totalXp: newTotalXp,
        level: levelResult.newLevel,
        currentLevelXp: levelResult.currentLevelXp,
        currentStreak: streakResult.newStreak,
        longestStreak: streakResult.longestStreak,
        quizzesTaken: newQuizzesTaken,
        bestScore: Math.max(stats.bestScore || 0, percentage),
        perfectScores: score === questionIds.length
          ? admin.firestore.FieldValue.increment(1)
          : (stats.perfectScores || 0),
        updatedAt: submittedTs
      }, { merge: true });

      // 4. Authoritative userDailyState
      const existingHistory: string[] = Array.isArray(dailyData.questionHistory)
        ? dailyData.questionHistory
        : [];
      const newHistory = [...new Set([...existingHistory, ...questionIds])].slice(-100);
      tx.set(dailyRef, {
        todayQuizCount: lastDate === dayKey ? (dailyData.todayQuizCount || 0) + 1 : 1,
        lastQuizDate: dayKey,
        activeSessionId: null,
        activeSessionDayKey: null,
        questionHistory: newHistory,
        updatedAt: submittedTs
      }, { merge: true });

      // 5. Weekly leaderboard entry
      const displayName = userData.displayName || context.auth?.token?.name || 'Anonymous';
      tx.set(leaderboardRef, {
        userId: uid,
        displayName,
        points: admin.firestore.FieldValue.increment(xpResult.totalXp),
        level: levelResult.newLevel,
        streak: streakResult.newStreak,
        quizzesTaken: admin.firestore.FieldValue.increment(1),
        updatedAt: submittedTs
      }, { merge: true });

      // 6. Canonical achievements persistence (idempotent)
      if (newAchievements.length > 0) {
        const unlockedPatch: Record<string, unknown> = {};
        for (const ach of newAchievements) {
          unlockedPatch[ach.id] = {
            id: ach.id,
            label: ach.label,
            unlockedAt: submittedTs,
            sessionId
          };
        }
        tx.set(achievementsRef, {
          userId: uid,
          unlocked: unlockedPatch,
          updatedAt: submittedTs
        }, { merge: true });
      }

      return {
        suspiciousSpeed: isSuspiciousSubmission(session.createdAt, now, questionIds.length),
        payload: {
          score,
          totalQuestions: questionIds.length,
          percentage,
          passed,
          xpEarned: xpResult.totalXp,
          xpBreakdown,
          totalXp: newTotalXp,
          leveledUp: levelResult.leveledUp,
          oldLevel: levelResult.oldLevel,
          newLevel: levelResult.newLevel,
          streak: streakResult.newStreak,
          streakBroken: streakResult.streakBroken,
          longestStreak: streakResult.longestStreak,
          weeklyPoints: xpResult.totalXp,
          achievementUnlocks: newAchievements.map((a) => a.label),
          badgeUnlocks: []
        }
      };
    });

    // Non-blocking audit/analytics writes outside the transaction
    if (txResult.suspiciousSpeed) {
      log('submitQuizSession', 'SUSPICIOUS: impossible speed', { uid, sessionId });
      db.collection('adminLogs').add({
        adminId: 'SYSTEM',
        action: 'suspicious_activity',
        targetId: uid,
        metadata: { sessionId, type: 'impossible_speed' },
        timestamp: admin.firestore.Timestamp.now()
      }).catch(() => {});
    }
    updateQuestionAnalytics(questionDocs, sanitizedAnswers).catch(() => {});

    log('submitQuizSession', 'Complete', {
      uid,
      score: txResult.payload.score,
      percentage: txResult.payload.percentage,
      xpEarned: txResult.payload.xpEarned
    });

    return txResult.payload;
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('submitQuizSession', 'Error', err);
    throw new functions.https.HttpsError('internal', 'Submission failed. Please try again.');
  }
});

async function fetchFullQuestions(ids: string[]): Promise<any[]> {
  const results: any[] = [];
  for (let i = 0; i < ids.length; i += 30) {
    const snap = await db
      .collection('questions')
      .where(admin.firestore.FieldPath.documentId(), 'in', ids.slice(i, i + 30))
      .get();
    snap.forEach((d) => results.push({ id: d.id, ...d.data() }));
  }
  return ids.map((id) => results.find((q) => q.id === id)).filter(Boolean);
}

async function updateQuestionAnalytics(questions: any[], answers: Record<string, number>) {
  const batch = db.batch();
  questions.forEach((q, i) => {
    const correct = answers[i.toString()] === q.correctAnswer;
    batch.set(db.collection('questions').doc(q.id).collection('analytics').doc('stats'), {
      attempts: admin.firestore.FieldValue.increment(1),
      correctAttempts: admin.firestore.FieldValue.increment(correct ? 1 : 0),
      incorrectAttempts: admin.firestore.FieldValue.increment(correct ? 0 : 1),
      lastUpdated: admin.firestore.Timestamp.now()
    }, { merge: true });
  });
  await batch.commit();
}
