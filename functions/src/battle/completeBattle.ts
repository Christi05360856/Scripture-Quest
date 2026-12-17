import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { log, logError } from '../utils/helpers';
import { assertNotInMaintenance } from '../utils/maintenance';

export const completeBattle = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }

  const { matchId } = data;
  if (!matchId || typeof matchId !== 'string') {
    throw new functions.https.HttpsError('invalid-argument', 'matchId is required.');
  }

  const uid = context.auth.uid;
  log('completeBattle', 'Called', { uid, matchId });

  try {
    await assertNotInMaintenance(uid);
    const matchRef = db.collection('matches').doc(matchId);

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(matchRef);
      if (!snap.exists) {
        throw new functions.https.HttpsError('not-found', 'Match not found.');
      }

      const match = snap.data()!;
      if (match.creatorId !== uid && match.opponentId !== uid) {
        throw new functions.https.HttpsError('permission-denied', 'You are not a participant in this match.');
      }

      if (match.status === 'completed') {
        return { alreadyCompleted: true, winnerId: match.winnerId };
      }

      if (match.status === 'waiting') {
        return { waiting: true };
      }

      if (!match.creatorDone || !match.opponentDone) {
        return { bothDone: false };
      }

      const creatorPct = typeof match.creatorPct === 'number' ? match.creatorPct : null;
      const opponentPct = typeof match.opponentPct === 'number' ? match.opponentPct : null;
      const creatorScore = typeof match.creatorScore === 'number' ? match.creatorScore : 0;
      const opponentScore = typeof match.opponentScore === 'number' ? match.opponentScore : 0;

      const usePct = creatorPct !== null && opponentPct !== null;
      const leftVal = usePct ? creatorPct : creatorScore;
      const rightVal = usePct ? opponentPct : opponentScore;

      let winnerId: string;
      let winnerName: string | null = null;

      if (leftVal > rightVal) {
        winnerId = match.creatorId;
        winnerName = match.creatorName ?? null;
      } else if (rightVal > leftVal) {
        winnerId = match.opponentId;
        winnerName = match.opponentName ?? null;
      } else {
        winnerId = 'draw';
      }

      const resultText = winnerId === 'draw'
        ? "🤝 It's a draw! Well played by both!"
        : `🏆 ${winnerName || winnerId} wins the battle!`;

      const existingMessages = Array.isArray(match.messages) ? match.messages : [];

      tx.update(matchRef, {
        status: 'completed',
        winnerId,
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
        messages: [
          ...existingMessages,
          {
            type: 'result',
            text: resultText,
            timestamp: Date.now()
          }
        ]
      });

      log('completeBattle', 'Match completed', { matchId, winnerId });
      return { bothDone: true, winnerId };
    });

    return result;
  } catch (err: any) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('completeBattle', 'Unexpected error', err);
    throw new functions.https.HttpsError('internal', 'Failed to complete battle.');
  }
});
