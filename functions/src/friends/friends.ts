// ============================================
// SCRIPTUREQUEST v2.0 — Friends & Privacy-Aware Discovery
//
// Security & privacy guarantees:
//   - Never exposes private email or phoneNumber in search/snapshots.
//   - Deterministic pair IDs (`minUid__maxUid`) prevent duplicate requests.
//   - Recipient-only accept/decline; sender-only cancel.
//   - Confirmed friendships are created strictly inside Firestore transactions.
//   - Banned/missing users are excluded from discovery and requests.
//   - Contact matching requires explicit consent flag and does not store raw contacts.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { logError } from '../utils/helpers';
import { assertNotInMaintenance } from '../utils/maintenance';

export type FriendRelationStatus = 'none' | 'friend' | 'incoming' | 'outgoing' | 'blocked';

export function canonicalPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`;
}

export function sanitizePublicPerson(
  uid: string,
  userData: Record<string, any> | undefined,
  statsData: Record<string, any> | undefined,
  status: FriendRelationStatus
) {
  return {
    id: uid,
    name: typeof userData?.displayName === 'string' && userData.displayName.trim()
      ? userData.displayName.trim()
      : (typeof userData?.username === 'string' && userData.username ? `@${userData.username}` : 'Scholar'),
    username: typeof userData?.username === 'string' ? userData.username : '',
    streak: typeof statsData?.currentStreak === 'number' ? statsData.currentStreak : 0,
    level: typeof statsData?.level === 'number' ? statsData.level : 1,
    xp: typeof statsData?.totalXp === 'number' ? statsData.totalXp : 0,
    status
  };
}

export function canAcceptOrDecline(
  rel: { status?: string; requesterId?: string; recipientId?: string } | null | undefined,
  actorUid: string
): boolean {
  return Boolean(rel && rel.status === 'pending' && rel.recipientId === actorUid);
}

export function canCancelRequest(
  rel: { status?: string; requesterId?: string; recipientId?: string } | null | undefined,
  actorUid: string
): boolean {
  return Boolean(rel && rel.status === 'pending' && rel.requesterId === actorUid);
}

async function loadPublicPeople(
  uids: string[],
  statusByUid: Map<string, FriendRelationStatus>
) {
  if (!uids.length) return [];
  const results: ReturnType<typeof sanitizePublicPerson>[] = [];

  for (let i = 0; i < uids.length; i += 30) {
    const chunk = uids.slice(i, i + 30);
    const [uSnaps, sSnaps] = await Promise.all([
      db.collection('users').where(admin.firestore.FieldPath.documentId(), 'in', chunk).get(),
      db.collection('userStats').where(admin.firestore.FieldPath.documentId(), 'in', chunk).get()
    ]);

    const statsMap = new Map<string, any>();
    sSnaps.forEach((d) => statsMap.set(d.id, d.data()));

    uSnaps.forEach((d) => {
      const u = d.data();
      if (!u || u.isBanned === true || u.deleted === true) return;
      results.push(sanitizePublicPerson(d.id, u, statsMap.get(d.id), statusByUid.get(d.id) || 'none'));
    });
  }

  return results;
}

async function getUserRelationships(uid: string) {
  const snap = await db
    .collection('friendships')
    .where('participants', 'array-contains', uid)
    .get();

  const friends: string[] = [];
  const incoming: string[] = [];
  const outgoing: string[] = [];
  const blocked = new Set<string>();
  const statusByUid = new Map<string, FriendRelationStatus>();

  snap.forEach((d) => {
    const data = d.data();
    const otherUid = Array.isArray(data.participants)
      ? data.participants.find((p: string) => p !== uid)
      : null;
    if (!otherUid) return;

    if (data.status === 'accepted') {
      friends.push(otherUid);
      statusByUid.set(otherUid, 'friend');
    } else if (data.status === 'pending') {
      if (data.recipientId === uid) {
        incoming.push(otherUid);
        statusByUid.set(otherUid, 'incoming');
      } else if (data.requesterId === uid) {
        outgoing.push(otherUid);
        statusByUid.set(otherUid, 'outgoing');
      }
    } else if (data.status === 'blocked') {
      blocked.add(otherUid);
      statusByUid.set(otherUid, 'blocked');
    }
  });

  return { friends, incoming, outgoing, blocked, statusByUid };
}

export const getFriendsSnapshot = functions.https.onCall(async (_data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }
  const uid = context.auth.uid;

  try {
    const rels = await getUserRelationships(uid);
    const allKnown = [...new Set([...rels.friends, ...rels.incoming, ...rels.outgoing])];
    const people = await loadPublicPeople(allKnown, rels.statusByUid);
    const byId = new Map(people.map((p) => [p.id, p]));

    // Suggestions: limited non-private discovery sample excluding self, friends, pending, blocked
    const sugSnap = await db.collection('users').limit(20).get();
    const sugIds: string[] = [];
    sugSnap.forEach((d) => {
      const u = d.data();
      if (
        d.id !== uid &&
        !rels.statusByUid.has(d.id) &&
        u &&
        u.isBanned !== true &&
        u.deleted !== true
      ) {
        sugIds.push(d.id);
      }
    });
    const suggestions = await loadPublicPeople(sugIds.slice(0, 5), rels.statusByUid);

    return {
      friends: rels.friends.map((id) => byId.get(id)).filter(Boolean),
      incoming: rels.incoming.map((id) => byId.get(id)).filter(Boolean),
      outgoing: rels.outgoing.map((id) => byId.get(id)).filter(Boolean),
      suggestions
    };
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('getFriendsSnapshot', 'Failed to load friends', err);
    throw new functions.https.HttpsError('internal', 'Failed to load friends.');
  }
});

export const searchFriends = functions.https.onCall(
  async (data: { query?: unknown } | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const term = typeof data?.query === 'string' ? data.query.trim().toLowerCase() : '';
    if (term.length < 2 || term.length > 50) return { results: [] };

    try {
      const rels = await getUserRelationships(uid);
      const usersSnap = await db.collection('users').limit(100).get();
      const matchedIds: string[] = [];

      usersSnap.forEach((d) => {
        if (d.id === uid || rels.blocked.has(d.id)) return;
        const u = d.data();
        if (!u || u.isBanned === true || u.deleted === true) return;
        // Discovery strictly over public displayName & username only — never email or phone
        const name = typeof u.displayName === 'string' ? u.displayName.toLowerCase() : '';
        const uname = typeof u.username === 'string' ? u.username.toLowerCase() : '';
        if (name.includes(term) || uname.includes(term)) {
          matchedIds.push(d.id);
        }
      });

      const results = await loadPublicPeople(matchedIds.slice(0, 20), rels.statusByUid);
      return { results };
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('searchFriends', 'Search failed', err);
      throw new functions.https.HttpsError('internal', 'Search failed.');
    }
  }
);

export const matchContacts = functions.https.onCall(
  async (data: { consented?: unknown; phones?: unknown } | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    if (data?.consented !== true) {
      throw new functions.https.HttpsError('failed-precondition', 'Explicit contact permission is required.');
    }
    const uid = context.auth.uid;
    const rawPhones = Array.isArray(data?.phones) ? data!.phones : [];
    const normalizedPhones = [...new Set(
      rawPhones
        .filter((p): p is string => typeof p === 'string')
        .map((p) => p.replace(/[^0-9+]/g, '').trim())
        .filter((p) => p.length >= 7 && p.length <= 20)
    )].slice(0, 25);

    if (!normalizedPhones.length) return { matches: [] };

    try {
      const rels = await getUserRelationships(uid);
      const matchedIds: string[] = [];

      for (let i = 0; i < normalizedPhones.length; i += 10) {
        const snap = await db
          .collection('users')
          .where('phoneNumber', 'in', normalizedPhones.slice(i, i + 10))
          .get();
        snap.forEach((d) => {
          const u = d.data();
          if (
            d.id !== uid &&
            !rels.blocked.has(d.id) &&
            u &&
            u.isBanned !== true &&
            u.deleted !== true &&
            u.contactDiscovery !== false
          ) {
            matchedIds.push(d.id);
          }
        });
      }

      const matches = await loadPublicPeople(matchedIds, rels.statusByUid);
      return { matches };
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('matchContacts', 'Contact match failed', err);
      throw new functions.https.HttpsError('internal', 'Failed to match contacts.');
    }
  }
);

export const friendAction = functions.https.onCall(
  async (data: { action?: unknown; targetUid?: unknown } | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const action = typeof data?.action === 'string' ? data.action : '';
    const targetUid = typeof data?.targetUid === 'string' ? data.targetUid.trim() : '';

    const validActions = new Set(['request', 'cancel', 'accept', 'decline', 'remove', 'block']);
    if (!validActions.has(action)) {
      throw new functions.https.HttpsError('invalid-argument', 'Invalid friend action.');
    }
    if (!targetUid || targetUid === uid) {
      throw new functions.https.HttpsError('invalid-argument', 'Valid targetUid is required.');
    }

    const pairId = canonicalPairId(uid, targetUid);
    const pairRef = db.collection('friendships').doc(pairId);
    const targetUserRef = db.collection('users').doc(targetUid);

    try {
      await assertNotInMaintenance(uid);
      const outcome = await db.runTransaction(async (tx) => {
        const [pairSnap, targetSnap] = await Promise.all([
          tx.get(pairRef),
          tx.get(targetUserRef)
        ]);

        if (!targetSnap.exists || targetSnap.data()?.isBanned === true || targetSnap.data()?.deleted === true) {
          throw new functions.https.HttpsError('not-found', 'User not available.');
        }

        const existing = pairSnap.exists ? pairSnap.data()! : null;
        const now = admin.firestore.FieldValue.serverTimestamp();

        if (action === 'request') {
          if (existing?.status === 'blocked') {
            throw new functions.https.HttpsError('permission-denied', 'Cannot send friend request.');
          }
          if (existing?.status === 'accepted') {
            return { ok: true, status: 'friend' };
          }
          if (existing?.status === 'pending') {
            if (existing.requesterId === uid) return { ok: true, status: 'outgoing' };
            throw new functions.https.HttpsError('already-exists', 'Incoming request already pending.');
          }
          tx.set(pairRef, {
            participants: [uid, targetUid].sort(),
            requesterId: uid,
            recipientId: targetUid,
            status: 'pending',
            createdAt: now,
            updatedAt: now
          });
          return { ok: true, status: 'outgoing' };
        }

        if (action === 'cancel') {
          if (!canCancelRequest(existing, uid)) {
            throw new functions.https.HttpsError('permission-denied', 'Only the sender can cancel this request.');
          }
          tx.delete(pairRef);
          return { ok: true, status: 'none' };
        }

        if (action === 'accept') {
          if (!canAcceptOrDecline(existing, uid)) {
            throw new functions.https.HttpsError('permission-denied', 'Only the recipient can accept this request.');
          }
          tx.update(pairRef, {
            status: 'accepted',
            acceptedAt: now,
            updatedAt: now
          });
          return { ok: true, status: 'friend' };
        }

        if (action === 'decline') {
          if (!canAcceptOrDecline(existing, uid)) {
            throw new functions.https.HttpsError('permission-denied', 'Only the recipient can decline this request.');
          }
          tx.delete(pairRef);
          return { ok: true, status: 'none' };
        }

        if (action === 'remove') {
          if (!existing || existing.status !== 'accepted') {
            return { ok: true, status: 'none' };
          }
          tx.delete(pairRef);
          return { ok: true, status: 'none' };
        }

        // action === 'block'
        tx.set(pairRef, {
          participants: [uid, targetUid].sort(),
          blockedBy: uid,
          status: 'blocked',
          updatedAt: now
        });
        return { ok: true, status: 'blocked' };
      });

      return outcome;
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('friendAction', 'Friend action failed', err);
      throw new functions.https.HttpsError('internal', 'Friend action failed.');
    }
  }
);
