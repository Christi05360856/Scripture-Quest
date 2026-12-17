// ============================================
// SCRIPTUREQUEST v2.0 — Learn Reading & Journey Progress
// Server-authoritative persistence for userProgress/{uid}.
// Supports multi-device sync and prevents stale local state
// from overwriting newer server state.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { log, logError } from '../utils/helpers';
import { BOOK_CHAPTER_COUNTS, isValidBookChapter } from './books';
import { computeCheckpointDueDates } from './reviewSchedule';
import { assertNotInMaintenance } from '../utils/maintenance';

const VALID_SIZES = new Set(['sm', 'md', 'lg', 'xl']);

interface SaveProgressInput {
  read?: Record<string, number[]>;
  at?: Record<string, number>;
  last?: { book?: string; chapter?: number; at?: number } | null;
  size?: string;
  journeyStarts?: Record<string, number>;
  checkin?: { day?: string; answer?: string; at?: number } | null;
  clientUpdatedAtMs?: number;
}

export const getLearningProgress = functions.https.onCall(async (_data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }
  const uid = context.auth.uid;

  try {
    const snap = await db.collection('userProgress').doc(uid).get();
    if (!snap.exists) {
      return {
        read: {},
        at: {},
        last: null,
        size: 'md',
        journeys: {},
        checkin: null,
        serverUpdatedAtMs: 0
      };
    }

    const d = snap.data()!;
    return {
      read: d.read || {},
      at: d.at || {},
      last: d.last || null,
      size: VALID_SIZES.has(d.size) ? d.size : 'md',
      journeys: d.journeys || {},
      checkin: d.checkin || null,
      serverUpdatedAtMs: typeof d.serverUpdatedAtMs === 'number' ? d.serverUpdatedAtMs : 0
    };
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('getLearningProgress', 'Failed to fetch progress', err);
    throw new functions.https.HttpsError('internal', 'Failed to load learning progress.');
  }
});

export const saveLearningProgress = functions.https.onCall(
  async (data: SaveProgressInput | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const payload = data || {};

    try {
      await assertNotInMaintenance(uid);
      const progressRef = db.collection('userProgress').doc(uid);

      const merged = await db.runTransaction(async (tx) => {
        const snap = await tx.get(progressRef);
        const existing = snap.exists ? snap.data()! : {};
        const nowMs = Date.now();

        const serverUpdatedAtMs = typeof existing.serverUpdatedAtMs === 'number'
          ? existing.serverUpdatedAtMs
          : 0;
        const clientUpdatedAtMs = typeof payload.clientUpdatedAtMs === 'number'
          && Number.isFinite(payload.clientUpdatedAtMs)
          ? Math.min(payload.clientUpdatedAtMs, nowMs + 60_000)
          : nowMs;
        const isClientNewer = clientUpdatedAtMs >= serverUpdatedAtMs;

        // 1. Merge read chapters monotonically (never lose read chapters from another device)
        const nextRead: Record<string, number[]> = { ...(existing.read || {}) };
        if (payload.read && typeof payload.read === 'object') {
          for (const [bookId, chapters] of Object.entries(payload.read)) {
            if (!BOOK_CHAPTER_COUNTS[bookId] || !Array.isArray(chapters)) continue;
            const prevSet = new Set<number>(Array.isArray(nextRead[bookId]) ? nextRead[bookId] : []);
            for (const ch of chapters) {
              if (isValidBookChapter(bookId, ch)) prevSet.add(ch);
            }
            nextRead[bookId] = [...prevSet].sort((a, b) => a - b);
          }
        }

        // 2. Merge earliest completion timestamps per chapter
        const nextAt: Record<string, number> = { ...(existing.at || {}) };
        if (payload.at && typeof payload.at === 'object') {
          for (const [key, ts] of Object.entries(payload.at)) {
            const [bookId, chStr] = key.split(':');
            const ch = Number(chStr);
            if (!isValidBookChapter(bookId, ch)) continue;
            if (typeof ts !== 'number' || !Number.isFinite(ts) || ts <= 0) continue;
            const safeTs = Math.min(ts, nowMs);
            nextAt[key] = nextAt[key] ? Math.min(nextAt[key], safeTs) : safeTs;
          }
        }

        // 3. Merge last-read position (only update if newer than server's last.at)
        let nextLast = existing.last || null;
        if (
          payload.last &&
          typeof payload.last === 'object' &&
          isValidBookChapter(payload.last.book, payload.last.chapter)
        ) {
          const incomingAt = typeof payload.last.at === 'number' && Number.isFinite(payload.last.at)
            ? Math.min(payload.last.at, nowMs)
            : nowMs;
          const currentAt = typeof nextLast?.at === 'number' ? nextLast.at : 0;
          if (incomingAt >= currentAt) {
            nextLast = {
              book: payload.last.book,
              chapter: payload.last.chapter,
              at: incomingAt
            };
          }
        }

        // 4. Font size (accept only if client state is newer or server has none)
        let nextSize = VALID_SIZES.has(existing.size) ? existing.size : 'md';
        if (VALID_SIZES.has(payload.size as string) && (isClientNewer || !existing.size)) {
          nextSize = payload.size as string;
        }

        // 5. Book journeys (anchor Day 7 / Day 30 ONLY on a validated server-side start event:
        //    at least one valid chapter read in `nextRead[bookId]` or a valid `nextLast` chapter)
        const nextJourneys: Record<string, any> = { ...(existing.journeys || {}) };
        const candidateBookIds = new Set<string>(
          Object.keys(nextRead).filter((b) => Array.isArray(nextRead[b]) && nextRead[b].length > 0)
        );
        if (nextLast && isValidBookChapter(nextLast.book, nextLast.chapter)) {
          candidateBookIds.add(nextLast.book);
        }

        for (const bookId of candidateBookIds) {
          if (!BOOK_CHAPTER_COUNTS[bookId]) continue;
          const prevJourney = nextJourneys[bookId];
          if (prevJourney && typeof prevJourney.startedAtMs === 'number') {
            // Canonical anchor already established; never overwrite
            continue;
          }
          // Server-authoritative journey start timestamp: never accept client-supplied timestamps
          const startedAtMs = nowMs;
          const { day7DueAtMs, day30DueAtMs } = computeCheckpointDueDates(startedAtMs);
          nextJourneys[bookId] = {
            bookId,
            startedAtMs,
            day7DueAtMs,
            day30DueAtMs,
            day7: null,
            day30: null
          };
        }

        // 6. Daily Learn honesty check-in
        let nextCheckin = existing.checkin || null;
        if (
          payload.checkin &&
          typeof payload.checkin === 'object' &&
          typeof payload.checkin.day === 'string' &&
          (payload.checkin.answer === 'yes' || payload.checkin.answer === 'no')
        ) {
          const inAt = typeof payload.checkin.at === 'number' && Number.isFinite(payload.checkin.at)
            ? Math.min(payload.checkin.at, nowMs)
            : nowMs;
          const curAt = typeof nextCheckin?.at === 'number' ? nextCheckin.at : 0;
          if (inAt >= curAt) {
            nextCheckin = {
              day: payload.checkin.day.slice(0, 16),
              answer: payload.checkin.answer,
              at: inAt
            };
          }
        }

        const nextServerUpdatedAtMs = Math.max(nowMs, serverUpdatedAtMs);
        tx.set(progressRef, {
          userId: uid,
          read: nextRead,
          at: nextAt,
          last: nextLast,
          size: nextSize,
          journeys: nextJourneys,
          checkin: nextCheckin,
          serverUpdatedAtMs: nextServerUpdatedAtMs,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        return {
          read: nextRead,
          at: nextAt,
          last: nextLast,
          size: nextSize,
          journeys: nextJourneys,
          checkin: nextCheckin,
          serverUpdatedAtMs: nextServerUpdatedAtMs
        };
      });

      log('saveLearningProgress', 'Progress synced', { uid });
      return merged;
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('saveLearningProgress', 'Failed to save progress', err);
      throw new functions.https.HttpsError('internal', 'Failed to save learning progress.');
    }
  }
);
