// ============================================
// SCRIPTUREQUEST v2.0 — submitBattleAnswers
// Server-authoritative scoring & atomic match completion.
// Participants submit ONLY their answers; the server
// scores against match.questions, prevents double-submit,
// and determines winnerId inside a Firestore transaction.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { log, logError } from '../utils/helpers';
import { assertNotInMaintenance } from '../utils/maintenance';

const BATTLE_EXPIRY_GRACE_MS = 60 * 1000;

export function computeBattleScore(
  userAnswers: Record<string, unknown>,
  questions: Array<{ correctAnswer?: number; options?: string[] }>
) {
  let score = 0;
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    const ans = userAnswers[String(i)];
    if (
      typeof ans === 'number' &&
      Number.isInteger(ans) &&
      typeof q?.correctAnswer === 'number' &&
      ans === q.correctAnswer
    ) {
      score += 1;
    }
  }
  const total = questions.length;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  return { score, total, pct };
}

export function determineBattleWinner(
  creatorId: string,
  opponentId: string,
  creatorPct: number,
  opponentPct: number
): string {
  if (creatorPct > opponentPct) return creatorId;
  if (opponentPct > creatorPct) return opponentId;
  return 'draw';
}

export const submitBattleAnswers = functions.https.onCall(
  async (data: { matchId?: unknown; answers?: unknown } | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const matchId = typeof data?.matchId === 'string' ? data.matchId.trim() : '';
    const rawAnswers = data?.answers;

    if (!matchId) {
      throw new functions.https.HttpsError('invalid-argument', 'matchId is required.');
    }
    if (!rawAnswers || typeof rawAnswers !== 'object' || Array.isArray(rawAnswers)) {
      throw new functions.https.HttpsError('invalid-argument', 'answers must be an object.');
    }

    try {
      await assertNotInMaintenance(uid);
      const matchRef = db.collection('matches').doc(matchId);
      const secretRef = db.collection('matchSecrets').doc(matchId);

      const result = await db.runTransaction(async (tx) => {
        const [snap, secretSnap] = await Promise.all([tx.get(matchRef), tx.get(secretRef)]);
        if (!snap.exists) {
          throw new functions.https.HttpsError('not-found', 'Match not found.');
        }

        const match = snap.data()!;
        const isCreator = match.creatorId === uid;
        const isOpponent = match.opponentId === uid;
        if (!isCreator && !isOpponent) {
          throw new functions.https.HttpsError('permission-denied', 'You are not a participant in this match.');
        }

        const rawQuestions: Array<{ options?: string[] }> = Array.isArray(match.questions)
          ? match.questions
          : [];
        const secretAnswers: Array<{ correctAnswer?: number }> = secretSnap.exists && Array.isArray(secretSnap.data()?.answers)
          ? secretSnap.data()!.answers
          : [];

        if (!secretSnap.exists || secretAnswers.length !== rawQuestions.length || rawQuestions.length === 0) {
          throw new functions.https.HttpsError(
            'failed-precondition',
            'Match answer key is missing or invalid.'
          );
        }

        const questions = rawQuestions.map((q, idx) => {
          const ans = secretAnswers[idx]?.correctAnswer;
          if (typeof ans !== 'number' || !Number.isInteger(ans)) {
            throw new functions.https.HttpsError(
              'failed-precondition',
              'Match answer key is corrupted.'
            );
          }
          return {
            options: Array.isArray(q?.options) ? q.options : [],
            correctAnswer: ans
          };
        });

        if (match.status === 'completed') {
          return {
            score: isCreator ? match.creatorScore : match.opponentScore,
            percentage: isCreator ? match.creatorPct : match.opponentPct,
            totalQuestions: questions.length,
            bothDone: true,
            matchId,
            winnerId: match.winnerId,
            alreadyCompleted: true
          };
        }

        if (match.status === 'cancelled' || match.status === 'rejected' || match.status === 'expired') {
          throw new functions.https.HttpsError('failed-precondition', `This match is ${match.status}.`);
        }

        const expiresAtMs = match.expiresAt?.toMillis?.() ?? 0;
        if (expiresAtMs > 0 && Date.now() > expiresAtMs + BATTLE_EXPIRY_GRACE_MS) {
          throw new functions.https.HttpsError('deadline-exceeded', 'This match has expired.');
        }

        if ((isCreator && match.creatorDone) || (isOpponent && match.opponentDone)) {
          return {
            score: isCreator ? match.creatorScore : match.opponentScore,
            percentage: isCreator ? match.creatorPct : match.opponentPct,
            totalQuestions: questions.length,
            bothDone: Boolean(match.creatorDone && match.opponentDone),
            matchId,
            winnerId: match.winnerId || null,
            alreadySubmitted: true
          };
        }

        // Sanitize answer map
        const sanitizedAnswers: Record<string, number> = {};
        for (const [k, v] of Object.entries(rawAnswers as Record<string, unknown>)) {
          if (!/^\d+$/.test(k)) continue;
          const idx = Number(k);
          if (idx < 0 || idx >= questions.length) continue;
          const optLen = Array.isArray(questions[idx]?.options) ? questions[idx].options!.length : 4;
          if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < optLen) {
            sanitizedAnswers[k] = v;
          }
        }

        const { score, total, pct } = computeBattleScore(sanitizedAnswers, questions);
        const now = admin.firestore.FieldValue.serverTimestamp();

        const patch: Record<string, unknown> = isCreator
          ? {
              creatorAnswers: sanitizedAnswers,
              creatorScore: score,
              creatorPct: pct,
              creatorDone: true,
              creatorDoneAt: now
            }
          : {
              opponentAnswers: sanitizedAnswers,
              opponentScore: score,
              opponentPct: pct,
              opponentDone: true,
              opponentDoneAt: now
            };

        const otherDone = isCreator ? Boolean(match.opponentDone) : Boolean(match.creatorDone);
        const bothDone = otherDone;
        let winnerId: string | null = null;

        if (bothDone) {
          const creatorPct = isCreator ? pct : (typeof match.creatorPct === 'number' ? match.creatorPct : 0);
          const opponentPct = isOpponent ? pct : (typeof match.opponentPct === 'number' ? match.opponentPct : 0);
          winnerId = determineBattleWinner(match.creatorId, match.opponentId, creatorPct, opponentPct);

          const winnerName = winnerId === match.creatorId
            ? match.creatorName
            : winnerId === match.opponentId
              ? match.opponentName
              : null;
          const resultText = winnerId === 'draw'
            ? "🤝 It's a draw! Well played by both!"
            : `🏆 ${winnerName || winnerId} wins the battle!`;
          const existingMessages = Array.isArray(match.messages) ? match.messages : [];

          patch.status = 'completed';
          patch.winnerId = winnerId;
          patch.completedAt = now;
          patch.messages = [
            ...existingMessages,
            { type: 'result', text: resultText, timestamp: Date.now() }
          ];
        }

        tx.update(matchRef, patch);

        return {
          score,
          percentage: pct,
          totalQuestions: total,
          bothDone,
          matchId,
          winnerId
        };
      });

      log('submitBattleAnswers', 'Processed', { uid, matchId, bothDone: result.bothDone });
      return result;
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('submitBattleAnswers', 'Failed', err);
      throw new functions.https.HttpsError('internal', 'Failed to submit battle answers.');
    }
  }
);
