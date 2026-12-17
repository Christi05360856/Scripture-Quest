// ============================================
// SCRIPTUREQUEST v2.0 — processRewardClaim
// Transaction-safe, tier-validated milestone claim.
// Uses deterministic ID `rewardClaims/${uid}_milestone_${threshold}`
// so concurrent requests can never create duplicate claims.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { assertNotInMaintenance } from '../utils/maintenance';
import { getCurrentWeekId, log, logError } from '../utils/helpers';

export const ALLOWED_REWARD_TIERS: Record<number, string> = {
  5000: '1GB Data',
  10000: '2.5GB Data',
  20000: '5GB Data'
};

export function validateRewardTier(threshold: unknown): { ok: boolean; tier?: number; rewardLabel?: string } {
  if (typeof threshold !== 'number' || !Number.isInteger(threshold)) {
    return { ok: false };
  }
  const rewardLabel = ALLOWED_REWARD_TIERS[threshold];
  if (!rewardLabel) return { ok: false };
  return { ok: true, tier: threshold, rewardLabel };
}

export const processRewardClaim = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Login required.');
  }
  const uid = context.auth.uid;
  const tierCheck = validateRewardTier(data?.threshold);
  if (!tierCheck.ok || !tierCheck.tier || !tierCheck.rewardLabel) {
    throw new functions.https.HttpsError('invalid-argument', 'Invalid reward tier.');
  }

  const threshold = tierCheck.tier;
  const rewardLabel = tierCheck.rewardLabel;
  const claimId = `${uid}_milestone_${threshold}`;

  try {
    await assertNotInMaintenance(uid);
    const statsRef = db.collection('userStats').doc(uid);
    const userRef = db.collection('users').doc(uid);
    const claimRef = db.collection('rewardClaims').doc(claimId);

    await db.runTransaction(async (tx) => {
      const [statsSnap, userSnap, claimSnap] = await Promise.all([
        tx.get(statsRef),
        tx.get(userRef),
        tx.get(claimRef)
      ]);

      if (!statsSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Stats not found.');
      }
      if (claimSnap.exists) {
        throw new functions.https.HttpsError('already-exists', 'Already claimed.', {
          userMessage: 'You have already claimed this reward.'
        });
      }

      const totalXp = statsSnap.data()!.totalXp || 0;
      if (totalXp < threshold) {
        throw new functions.https.HttpsError('failed-precondition', 'Threshold not reached.', {
          userMessage: `You need ${threshold.toLocaleString()} points. You have ${totalXp.toLocaleString()}.`
        });
      }

      const profile = userSnap.data() || {};
      if (!profile.phoneNumber || !profile.networkProvider) {
        throw new functions.https.HttpsError('failed-precondition', 'Profile incomplete.', {
          userMessage: 'Complete your profile (phone + network) before claiming rewards.'
        });
      }

      tx.set(claimRef, {
        userId: uid,
        type: 'milestone',
        tier: threshold,
        rewardType: rewardLabel,
        phoneNumber: profile.phoneNumber,
        networkProvider: profile.networkProvider,
        displayName: profile.displayName || 'Scholar',
        status: 'pending',
        weekId: getCurrentWeekId(),
        createdAt: admin.firestore.Timestamp.now()
      });
    });

    log('processRewardClaim', 'Claim created', { uid, threshold, rewardLabel, claimId });
    return { success: true, message: 'Reward claim submitted! We will process within 24 hours.' };
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('processRewardClaim', 'Claim failed', err);
    throw new functions.https.HttpsError('internal', 'Failed to process reward claim.');
  }
});
