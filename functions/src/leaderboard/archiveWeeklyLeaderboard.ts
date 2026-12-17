// ============================================
// SCRIPTUREQUEST v2.0 — archiveWeeklyLeaderboard
// Uses canonical week ID helper & idempotent transaction
// guard on weeklyWinners/{prevWeekId} so retries never
// double-credit XP or duplicate notifications/claims.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { log } from '../utils/helpers';
import { getPreviousWeekId, loadConfiguredWeekEpochMs } from '../utils/week';

const WEEKLY_XP_PRIZES = [5000, 2500, 1000]; // [1st, 2nd, 3rd]
const WEEKLY_XP_LABELS = ['5,000 XP', '2,500 XP', '1,000 XP'];
const WEEKLY_MEDALS = ['🥇', '🥈', '🥉'];

export function sortLeaderboardTieBreak<T extends { points?: number; updatedAt?: any; userId?: string }>(
  entries: T[]
): T[] {
  return [...entries].sort((a, b) => {
    const ptsDiff = (b.points || 0) - (a.points || 0);
    if (ptsDiff !== 0) return ptsDiff;
    const ta = typeof a.updatedAt?.toMillis === 'function' ? a.updatedAt.toMillis() : Number.MAX_SAFE_INTEGER;
    const tb = typeof b.updatedAt?.toMillis === 'function' ? b.updatedAt.toMillis() : Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb; // earlier achievement wins tie
    return String(a.userId || '').localeCompare(String(b.userId || ''));
  });
}

// Runs every Monday at 09:00 WAT (08:00 UTC)
export const archiveWeeklyLeaderboard = functions.pubsub
  .schedule('0 8 * * 1')
  .timeZone('UTC')
  .onRun(async () => {
    const epochMs = await loadConfiguredWeekEpochMs();
    const prevWeekId = getPreviousWeekId(Date.now(), epochMs);
    if (!prevWeekId) {
      log('archiveWeek', 'No previous week to archive yet');
      return null;
    }

    log('archiveWeek', 'Archiving', { prevWeekId });

    const entriesSnap = await db.collection('leaderboardWeekly')
      .doc(prevWeekId).collection('entries')
      .orderBy('points', 'desc').limit(15).get();

    const rawEntries: any[] = [];
    entriesSnap.forEach((d) => rawEntries.push({ userId: d.id, ...d.data() }));
    if (rawEntries.length === 0) {
      log('archiveWeek', 'No entries to archive', { prevWeekId });
      return null;
    }

    const entries = sortLeaderboardTieBreak(rawEntries);
    const top3 = entries.slice(0, 3);
    const winnerRef = db.collection('weeklyWinners').doc(prevWeekId);

    const archived = await db.runTransaction(async (tx) => {
      const winnerSnap = await tx.get(winnerRef);
      if (winnerSnap.exists) {
        return false; // Idempotent guard: already archived
      }

      const now = admin.firestore.Timestamp.now();
      tx.set(winnerRef, {
        firstPlace: top3[0] || null,
        secondPlace: top3[1] || null,
        thirdPlace: top3[2] || null,
        rewardType: 'xp',
        rewardsSent: true,
        archivedAt: now
      });

      top3.forEach((entry, i) => {
        const xpAward = WEEKLY_XP_PRIZES[i];
        const statsRef = db.collection('userStats').doc(entry.userId);
        tx.set(statsRef, {
          totalXp: admin.firestore.FieldValue.increment(xpAward)
        }, { merge: true });

        const claimRef = db.collection('rewardClaims').doc(`${prevWeekId}_rank${i + 1}_${entry.userId}`);
        tx.set(claimRef, {
          userId: entry.userId,
          type: 'weekly',
          rank: i + 1,
          rewardType: WEEKLY_XP_LABELS[i],
          xpAwarded: xpAward,
          weekId: prevWeekId,
          status: 'auto_credited',
          createdAt: now
        });

        const notifRef = db.collection('pendingNotifications').doc(`${prevWeekId}_win_${entry.userId}`);
        tx.set(notifRef, {
          userId: entry.userId,
          type: 'weekly_win',
          rank: i + 1,
          medal: WEEKLY_MEDALS[i],
          xpAwarded: xpAward,
          weekId: prevWeekId,
          message: `${WEEKLY_MEDALS[i]} You placed #${i + 1} last week — +${WEEKLY_XP_LABELS[i]} awarded!`,
          seen: false,
          createdAt: now
        });
      });

      return true;
    });

    log('archiveWeek', archived ? 'Archived + XP credited' : 'Already archived (idempotent skip)', {
      prevWeekId,
      top3Count: top3.length
    });
    return null;
  });
