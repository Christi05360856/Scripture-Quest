// ============================================
// SCRIPTUREQUEST — initialiseUserProfile
// Idempotent server-side account bootstrap.
// Creates missing users/{uid}, userStats/{uid}, and
// userDailyState/{uid} records in one transaction using
// only the authenticated caller's UID.
// Never overwrites existing stats, roles, or progress.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { log, logError } from '../utils/helpers';
import { isValidTimeZone, resolveTimeZone } from '../utils/timezone';

interface InitialiseProfileInput {
  displayName?: unknown;
  timezone?: unknown;
  syncTimezone?: unknown;
}

function cleanDisplayName(raw: unknown, tokenName: unknown, email: string): string {
  const candidate = typeof raw === 'string' && raw.trim()
    ? raw.trim()
    : (typeof tokenName === 'string' && tokenName.trim()
      ? tokenName.trim()
      : (email.includes('@') ? email.split('@')[0] : 'Scholar'));
  return candidate.replace(/\s+/g, ' ').slice(0, 40) || 'Scholar';
}

export const initialiseUserProfile = functions.https.onCall(
  async (data: InitialiseProfileInput | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }

    const uid = context.auth.uid;
    const authEmail = typeof context.auth.token?.email === 'string'
      ? context.auth.token.email.toLowerCase()
      : '';
    const requestedName = data?.displayName;
    const requestedTz = data?.timezone;
    const syncTimezone = data?.syncTimezone === true;

    const tzResolved = resolveTimeZone(requestedTz);
    const displayName = cleanDisplayName(requestedName, context.auth.token?.name, authEmail);

    try {
      const result = await db.runTransaction(async (tx) => {
        const userRef = db.collection('users').doc(uid);
        const statsRef = db.collection('userStats').doc(uid);
        const dailyRef = db.collection('userDailyState').doc(uid);

        // Read all three documents up front before any writes.
        const [userSnap, statsSnap, dailySnap] = await Promise.all([
          tx.get(userRef),
          tx.get(statsRef),
          tx.get(dailyRef)
        ]);

        const now = admin.firestore.FieldValue.serverTimestamp();
        const created = {
          profile: !userSnap.exists,
          stats: !statsSnap.exists,
          dailyState: !dailySnap.exists
        };

        let effectiveRole = 'user';
        let effectiveTimezone = tzResolved.timeZone;
        let effectiveDisplayName = displayName;

        if (!userSnap.exists) {
          tx.set(userRef, {
            displayName,
            email: authEmail,
            role: 'user',
            timezone: tzResolved.timeZone,
            timezoneFallback: tzResolved.usedFallback,
            phoneNumber: '',
            networkProvider: '',
            profileComplete: false,
            themePreference: 'light',
            soundEnabled: true,
            createdAt: now,
            updatedAt: now
          });
        } else {
          const existing = userSnap.data() || {};
          effectiveRole = typeof existing.role === 'string' ? existing.role : 'user';
          effectiveDisplayName = typeof existing.displayName === 'string' && existing.displayName.trim()
            ? existing.displayName
            : displayName;

          const existingTzValid = isValidTimeZone(existing.timezone);
          const patch: Record<string, unknown> = {};

          if (!existing.displayName || !String(existing.displayName).trim()) {
            patch.displayName = displayName;
          }
          if (!existing.email && authEmail) {
            patch.email = authEmail;
          }
          if (!existingTzValid) {
            patch.timezone = tzResolved.timeZone;
            patch.timezoneFallback = tzResolved.usedFallback;
            effectiveTimezone = tzResolved.timeZone;
          } else if (syncTimezone && isValidTimeZone(requestedTz) && requestedTz.trim() !== existing.timezone) {
            patch.timezone = requestedTz.trim();
            patch.timezoneFallback = false;
            effectiveTimezone = requestedTz.trim();
          } else {
            effectiveTimezone = existing.timezone;
          }

          if (Object.keys(patch).length > 0) {
            patch.updatedAt = now;
            tx.set(userRef, patch, { merge: true });
          }
        }

        if (!statsSnap.exists) {
          tx.set(statsRef, {
            totalXp: 0,
            level: 1,
            currentLevelXp: 0,
            currentStreak: 0,
            longestStreak: 0,
            quizzesTaken: 0,
            bestScore: 0,
            perfectScores: 0,
            topThreeFinishes: 0,
            totalRewardsClaimed: 0,
            updatedAt: now
          });
        }

        if (!dailySnap.exists) {
          tx.set(dailyRef, {
            todayQuizCount: 0,
            lastQuizDate: null,
            questionHistory: [],
            updatedAt: now
          });
        }

        return {
          uid,
          created,
          role: effectiveRole,
          timezone: effectiveTimezone,
          displayName: effectiveDisplayName
        };
      });

      log('initialiseUserProfile', 'Bootstrap complete', {
        uid,
        created: result.created,
        timezone: result.timezone
      });

      return result;
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('initialiseUserProfile', 'Bootstrap failed', err);
      throw new functions.https.HttpsError('internal', 'Failed to initialise user profile.');
    }
  }
);
