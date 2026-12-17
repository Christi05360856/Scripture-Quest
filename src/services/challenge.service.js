// ============================================
// SCRIPTUREQUEST V4 — Challenge Service
// Handles DIRECT challenges from the leaderboard.
// This is SEPARATE from the WhatsApp-code flow
// in match.service.js.
//
// FLOW:
//   User A taps ⚔️ next to User B on leaderboard
//   → sendDirectChallenge(targetUid) called
//   → Creates match doc (status:'waiting')
//   → Writes to incomingChallenges/{targetUid}
//   → Calls sendChallengeNotification CF (FCM)
//   → User B's listener fires in-app modal OR
//     they get a push notification if offline
//   → User B accepts → match goes active → battle
//   → User B rejects → User A gets toast
//   → 5-minute TTL auto-expires if no response
// ============================================

import { doc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, auth, functions } from '../firebase/config.js';
import { COLLECTIONS, FUNCTIONS } from '../utils/constants.js';

let _incomingUnsub    = null; // listener for incoming challenges
let _outgoingUnsub    = null; // listener for outgoing challenge response
let _sendNotifFn      = null;

function getSendNotifFn() {
  if (!_sendNotifFn) {
    _sendNotifFn = httpsCallable(functions, FUNCTIONS.SEND_CHALLENGE_NOTIFICATION);
  }
  return _sendNotifFn;
}

// ============================================
// SEND DIRECT CHALLENGE
// Called when User A taps ⚔️ on leaderboard
// ============================================

export async function sendDirectChallenge(targetUid, targetName) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be logged in.');
  if (user.uid === targetUid) throw new Error("You can't challenge yourself!");

  const createFn = httpsCallable(functions, FUNCTIONS.CREATE_BATTLE_MATCH);
  const res = await createFn({
    challengeType: 'direct',
    targetUid,
    targetName
  });
  const { matchId, code, expiresAt, creatorName } = res.data;

  // Send FCM push notification (for offline users)
  try {
    const notifFn = getSendNotifFn();
    await notifFn({
      targetUid,
      challengerName: creatorName || 'Someone',
      challengeCode:  code,
      matchId
    });
  } catch (e) {
    console.warn('[Challenge] Notification skipped:', e?.message || e);
  }

  return { matchId, code, expiresAt };
}

// ============================================
// LISTEN FOR INCOMING CHALLENGES
// Call this on login. Fires callback whenever
// someone sends a direct challenge to this user.
// Shows the full-screen accept modal.
// ============================================

export function listenForIncomingChallenges(uid, onChallenge) {
  if (_incomingUnsub) { _incomingUnsub(); _incomingUnsub = null; }

  _incomingUnsub = onSnapshot(
    doc(db, COLLECTIONS.INCOMING_CHALLENGES, uid),
    async (snap) => {
      if (!snap.exists()) return;

      const data = snap.data();

      // Ignore expired or already-handled challenges
      if (data.status !== 'pending') return;
      if (data.expiresAt?.toMillis?.() < Date.now()) {
        // Clean up expired challenge silently
        await deleteDoc(snap.ref).catch(() => {});
        return;
      }

      // Valid incoming challenge — fire callback
      onChallenge({
        matchId:         data.matchId,
        code:            data.code,
        challengerId:    data.challengerId,
        challengerName:  data.challengerName,
        challengerAvatar:data.challengerAvatar,
        expiresAt:       data.expiresAt?.toMillis?.() || 0
      });
    },
    err => console.warn('[Challenge] Incoming listener error:', err.message)
  );

  return () => { if (_incomingUnsub) { _incomingUnsub(); _incomingUnsub = null; } };
}

export function stopIncomingChallengeListener() {
  if (_incomingUnsub) { _incomingUnsub(); _incomingUnsub = null; }
}

// ============================================
// ACCEPT DIRECT CHALLENGE
// Called when User B taps "Accept Challenge"
// ============================================

export async function acceptDirectChallenge(matchId) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be logged in.');

  const joinFn = httpsCallable(functions, FUNCTIONS.JOIN_BATTLE_MATCH);
  const res = await joinFn({ matchId });
  return {
    matchId: res.data.matchId,
    questions: res.data.questions,
    match: res.data.match
  };
}

// ============================================
// REJECT DIRECT CHALLENGE
// Called when User B taps "Maybe Later" / rejects
// ============================================

export async function rejectDirectChallenge(matchId) {
  try {
    const rejectFn = httpsCallable(functions, FUNCTIONS.REJECT_BATTLE_MATCH);
    await rejectFn({ matchId });
  } catch (e) {
    console.warn('[Challenge] Reject error:', e.message);
  }
}

// ============================================
// LISTEN FOR OUTGOING CHALLENGE RESPONSE
// User A calls this after sending a challenge
// to know if User B accepted or rejected.
// ============================================

export function listenForChallengeResponse(matchId, callbacks) {
  if (_outgoingUnsub) { _outgoingUnsub(); _outgoingUnsub = null; }

  _outgoingUnsub = onSnapshot(doc(db, COLLECTIONS.MATCHES, matchId), snap => {
    if (!snap.exists()) return;
    const match = { matchId: snap.id, ...snap.data() };

    if (match.status === 'active') {
      if (_outgoingUnsub) { _outgoingUnsub(); _outgoingUnsub = null; }
      callbacks.onAccepted?.(match);
    } else if (match.status === 'rejected') {
      if (_outgoingUnsub) { _outgoingUnsub(); _outgoingUnsub = null; }
      callbacks.onRejected?.(match);
    }
    // 'pending' = still waiting, do nothing
  });

  return () => { if (_outgoingUnsub) { _outgoingUnsub(); _outgoingUnsub = null; } };
}

export function stopOutgoingChallengeListener() {
  if (_outgoingUnsub) { _outgoingUnsub(); _outgoingUnsub = null; }
}

export default {
  sendDirectChallenge, listenForIncomingChallenges, stopIncomingChallengeListener,
  acceptDirectChallenge, rejectDirectChallenge,
  listenForChallengeResponse, stopOutgoingChallengeListener
};
