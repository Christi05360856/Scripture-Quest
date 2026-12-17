// ============================================
// SCRIPTUREQUEST v2.0 — Canonical Week ID Helper
// Single source of truth for all Cloud Functions:
//   - createQuizSession / submitQuizSession
//   - processRewardClaim
//   - archiveWeeklyLeaderboard
//   - scheduler (overtake notifications)
// Matches frontend src/utils/week.js (`2026-W${weekNum}`).
// ============================================

import { db } from '../firebaseAdmin';

export const DEFAULT_WEEK_EPOCH_MS = new Date('2026-05-04T08:00:00Z').getTime();
export const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

export function computeWeekInfo(nowMs: number = Date.now(), epochMs: number = DEFAULT_WEEK_EPOCH_MS) {
  const diff = nowMs - epochMs;
  const weekIdx = Math.floor(diff / MS_PER_WEEK); // 0-indexed
  const weekNum = weekIdx + 1;                    // 1-indexed
  return {
    weekNumber: weekNum,
    currentWeekId: `2026-W${weekNum}`,
    previousWeekId: weekNum > 1 ? `2026-W${weekNum - 1}` : null
  };
}

export function getCurrentWeekId(nowMs: number = Date.now(), epochMs: number = DEFAULT_WEEK_EPOCH_MS): string {
  return computeWeekInfo(nowMs, epochMs).currentWeekId;
}

export function getPreviousWeekId(nowMs: number = Date.now(), epochMs: number = DEFAULT_WEEK_EPOCH_MS): string | null {
  return computeWeekInfo(nowMs, epochMs).previousWeekId;
}

export async function loadConfiguredWeekEpochMs(): Promise<number> {
  try {
    const snap = await db.collection('config').doc('leaderboard').get();
    if (snap.exists && snap.data()?.weekEpoch) {
      const raw = snap.data()!.weekEpoch;
      const ms = typeof raw?.toMillis === 'function' ? raw.toMillis() : new Date(raw).getTime();
      if (Number.isFinite(ms) && ms > 0) return ms;
    }
  } catch {
    // Fall back to default epoch safely
  }
  return DEFAULT_WEEK_EPOCH_MS;
}
