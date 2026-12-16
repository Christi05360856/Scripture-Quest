import * as functions from 'firebase-functions';
import { admin } from '../firebaseAdmin';

export const onMatchUpdate = functions.firestore
  .document('matches/{matchId}')
  .onWrite(async (change, context) => {
    const after = change.after.data();
    if (!after) return;

    if (after.status === 'completed') return;
    if (!after.creatorDone || !after.opponentDone) return;

    const creatorPct = typeof after.creatorPct === 'number' ? after.creatorPct : null;
    const opponentPct = typeof after.opponentPct === 'number' ? after.opponentPct : null;
    const creatorScore = typeof after.creatorScore === 'number' ? after.creatorScore : 0;
    const opponentScore = typeof after.opponentScore === 'number' ? after.opponentScore : 0;

    const usePct = creatorPct !== null && opponentPct !== null;
    const leftVal = usePct ? creatorPct : creatorScore;
    const rightVal = usePct ? opponentPct : opponentScore;

    let winnerId: string;
    if (leftVal > rightVal) {
      winnerId = after.creatorId;
    } else if (rightVal > leftVal) {
      winnerId = after.opponentId;
    } else {
      winnerId = 'draw';
    }

    await change.after.ref.update({
      status: 'completed',
      winnerId,
      completedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log(`[onMatchUpdate] Match ${context.params.matchId} completed. Winner: ${winnerId}`);
  });
