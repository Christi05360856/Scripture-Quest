// ============================================
// SCRIPTUREQUEST v2.0 — Battle Match Lifecycle
// Server-authoritative match creation, join, reject, and rematch.
// Answer keys are stored ONLY in matchSecrets/{matchId}
// (denied to all clients in firestore.rules) and never
// exposed on matches/{matchId} before completion.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { getCurrentWeekId, log, logError } from '../utils/helpers';
import { assertNotInMaintenance } from '../utils/maintenance';

const CODE_CHALLENGE_TTL_MS = 2 * 60 * 60 * 1000;
const DIRECT_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const BATTLE_QUESTION_COUNT = 15;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface PublicBattleQuestion {
  id: string;
  question: string;
  options: string[];
  category: string;
  verseReference: string;
  difficulty: string;
}

interface SecretBattleAnswer {
  id: string;
  correctAnswer: number;
}

function generateCode(): string {
  let out = 'SQ-';
  for (let i = 0; i < 4; i += 1) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function selectBattleQuestions(): Promise<{
  publicQuestions: PublicBattleQuestion[];
  secretAnswers: SecretBattleAnswer[];
}> {
  const snap = await db
    .collection('questions')
    .where('status', '==', 'approved')
    .where('usage', '==', 'daily_quiz')
    .get();

  const eligible = snap.docs
    .map((d): Record<string, any> => ({ id: d.id, ...d.data() }))
    .filter(
      (q) =>
        typeof q.question === 'string' &&
        q.question.length > 0 &&
        Array.isArray(q.options) &&
        q.options.length >= 2 &&
        typeof q.correctAnswer === 'number' &&
        Number.isInteger(q.correctAnswer) &&
        q.correctAnswer >= 0 &&
        q.correctAnswer < q.options.length
    );

  if (eligible.length < BATTLE_QUESTION_COUNT) {
    throw new functions.https.HttpsError(
      'failed-precondition',
      'Not enough approved questions available for a battle.'
    );
  }

  const picked = shuffle(eligible).slice(0, BATTLE_QUESTION_COUNT);

  const publicQuestions: PublicBattleQuestion[] = picked.map((q) => ({
    id: q.id,
    question: q.question,
    options: q.options,
    category: typeof q.category === 'string' ? q.category : '',
    verseReference: typeof q.verseReference === 'string' ? q.verseReference : '',
    difficulty: typeof q.difficulty === 'string' ? q.difficulty : ''
  }));

  const secretAnswers: SecretBattleAnswer[] = picked.map((q) => ({
    id: q.id,
    correctAnswer: q.correctAnswer
  }));

  return { publicQuestions, secretAnswers };
}

export const createBattleMatch = functions.https.onCall(
  async (
    data: { challengeType?: unknown; targetUid?: unknown; targetName?: unknown } | undefined,
    context
  ) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const challengeType = data?.challengeType === 'direct' ? 'direct' : 'code';
    const targetUid = typeof data?.targetUid === 'string' ? data.targetUid.trim() : '';

    if (challengeType === 'direct') {
      if (!targetUid) {
        throw new functions.https.HttpsError('invalid-argument', 'targetUid is required for direct challenges.');
      }
      if (targetUid === uid) {
        throw new functions.https.HttpsError('invalid-argument', "You can't challenge yourself!");
      }
    }

    try {
      await assertNotInMaintenance(uid);
      const { publicQuestions, secretAnswers } = await selectBattleQuestions();
      const nowMs = Date.now();
      const ttlMs = challengeType === 'direct' ? DIRECT_CHALLENGE_TTL_MS : CODE_CHALLENGE_TTL_MS;
      const expiresAtMs = nowMs + ttlMs;
      const expiresAt = admin.firestore.Timestamp.fromMillis(expiresAtMs);
      const createdAt = admin.firestore.FieldValue.serverTimestamp();
      const code = generateCode();
      const weekId = getCurrentWeekId();

      const creatorRef = db.collection('users').doc(uid);
      const targetRef = challengeType === 'direct' ? db.collection('users').doc(targetUid) : null;
      const matchRef = db.collection('matches').doc();
      const secretRef = db.collection('matchSecrets').doc(matchRef.id);

      const txResult = await db.runTransaction(async (tx) => {
        const creatorSnap = await tx.get(creatorRef);
        const creatorData = creatorSnap.exists ? creatorSnap.data()! : {};
        const creatorName = typeof creatorData.displayName === 'string' && creatorData.displayName.trim()
          ? creatorData.displayName.trim()
          : 'Anonymous';
        const creatorAvatar = typeof creatorData.avatarId === 'string' ? creatorData.avatarId : 'M01';

        let resolvedTargetName: string | null = null;
        if (challengeType === 'direct' && targetRef) {
          const targetSnap = await tx.get(targetRef);
          if (!targetSnap.exists) {
            throw new functions.https.HttpsError('not-found', 'Target player not found.');
          }
          const tData = targetSnap.data()!;
          resolvedTargetName = typeof tData.displayName === 'string' && tData.displayName.trim()
            ? tData.displayName.trim()
            : (typeof data?.targetName === 'string' && data.targetName.trim() ? data.targetName.trim() : 'Player');
        }

        const initialMessage = challengeType === 'direct'
          ? `⚔️ ${creatorName} directly challenged ${resolvedTargetName} to a Bible quiz battle!`
          : `⚔️ ${creatorName} challenged you to a Bible quiz battle!`;

        const matchDoc = {
          code,
          creatorId: uid,
          creatorName,
          creatorAvatar,
          opponentId: challengeType === 'direct' ? targetUid : null,
          opponentName: challengeType === 'direct' ? resolvedTargetName : null,
          opponentAvatar: null,
          status: challengeType === 'direct' ? 'pending' : 'waiting',
          challengeType,
          questions: publicQuestions,
          creatorAnswers: {},
          opponentAnswers: {},
          creatorScore: null,
          opponentScore: null,
          creatorPct: null,
          opponentPct: null,
          creatorDone: false,
          opponentDone: false,
          winnerId: null,
          weekId,
          createdAt,
          expiresAt,
          messages: [{ type: 'challenge', text: initialMessage, timestamp: nowMs }]
        };

        tx.set(matchRef, matchDoc);
        tx.set(secretRef, {
          matchId: matchRef.id,
          creatorId: uid,
          answers: secretAnswers,
          createdAt
        });

        if (challengeType === 'direct') {
          tx.set(db.collection('incomingChallenges').doc(targetUid), {
            matchId: matchRef.id,
            code,
            challengerId: uid,
            challengerName: creatorName,
            challengerAvatar: creatorAvatar,
            targetUid,
            targetName: resolvedTargetName,
            expiresAt,
            createdAt,
            status: 'pending'
          });
        }

        return { creatorName, creatorAvatar, resolvedTargetName };
      });

      log('createBattleMatch', 'Match created', { matchId: matchRef.id, challengeType, uid });

      return {
        matchId: matchRef.id,
        code,
        expiresAt: expiresAtMs,
        questions: publicQuestions,
        creatorName: txResult.creatorName,
        creatorAvatar: txResult.creatorAvatar,
        targetName: txResult.resolvedTargetName
      };
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('createBattleMatch', 'Failed to create battle match', err);
      throw new functions.https.HttpsError('internal', 'Failed to create battle challenge.');
    }
  }
);

export const joinBattleMatch = functions.https.onCall(
  async (data: { matchId?: unknown; code?: unknown } | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const rawMatchId = typeof data?.matchId === 'string' ? data.matchId.trim() : '';
    const rawCode = typeof data?.code === 'string' ? data.code.trim().toUpperCase() : '';

    if (!rawMatchId && !rawCode) {
      throw new functions.https.HttpsError('invalid-argument', 'matchId or code is required.');
    }

    try {
      await assertNotInMaintenance(uid);
      let targetMatchId = rawMatchId;
      if (!targetMatchId && rawCode) {
        const snap = await db
          .collection('matches')
          .where('code', '==', rawCode)
          .limit(1)
          .get();
        if (snap.empty) {
          throw new functions.https.HttpsError('not-found', 'Challenge not found. Check the code and try again.');
        }
        targetMatchId = snap.docs[0].id;
      }

      const matchRef = db.collection('matches').doc(targetMatchId);
      const userRef = db.collection('users').doc(uid);
      const inboxRef = db.collection('incomingChallenges').doc(uid);

      const result = await db.runTransaction(async (tx) => {
        const [matchSnap, userSnap, inboxSnap] = await Promise.all([
          tx.get(matchRef),
          tx.get(userRef),
          tx.get(inboxRef)
        ]);

        if (!matchSnap.exists) {
          throw new functions.https.HttpsError('not-found', 'Challenge not found.');
        }

        const match = matchSnap.data()!;
        const expiresAtMs = match.expiresAt?.toMillis?.() ?? 0;

        // Creator rejoining their own waiting match
        if (match.creatorId === uid) {
          if (match.status === 'completed') {
            throw new functions.https.HttpsError('failed-precondition', 'This challenge has already been completed.');
          }
          if (match.status !== 'waiting' && match.status !== 'pending') {
            throw new functions.https.HttpsError('failed-precondition', 'Challenge no longer available.');
          }
          return {
            matchId: matchRef.id,
            rejoined: true,
            questions: Array.isArray(match.questions) ? match.questions : [],
            match: {
              matchId: matchRef.id,
              code: match.code,
              creatorId: match.creatorId,
              creatorName: match.creatorName,
              creatorAvatar: match.creatorAvatar,
              opponentId: match.opponentId || null,
              opponentName: match.opponentName || null,
              opponentAvatar: match.opponentAvatar || null,
              status: match.status,
              challengeType: match.challengeType || 'code',
              expiresAtMs,
              questions: Array.isArray(match.questions) ? match.questions : []
            }
          };
        }

        if (match.status !== 'waiting' && match.status !== 'pending') {
          throw new functions.https.HttpsError('failed-precondition', 'Challenge no longer available.');
        }
        if (match.status === 'pending' && match.opponentId && match.opponentId !== uid) {
          throw new functions.https.HttpsError('permission-denied', 'This direct challenge is for another player.');
        }
        if (expiresAtMs > 0 && expiresAtMs < Date.now()) {
          throw new functions.https.HttpsError('deadline-exceeded', 'Challenge has expired.');
        }

        const uData = userSnap.exists ? userSnap.data()! : {};
        const displayName = typeof uData.displayName === 'string' && uData.displayName.trim()
          ? uData.displayName.trim()
          : 'Anonymous';
        const avatarId = typeof uData.avatarId === 'string' ? uData.avatarId : 'M01';

        tx.update(matchRef, {
          opponentId: uid,
          opponentName: displayName,
          opponentAvatar: avatarId,
          status: 'active',
          acceptedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        if (inboxSnap.exists && inboxSnap.data()?.matchId === matchRef.id) {
          tx.delete(inboxRef);
        }

        return {
          matchId: matchRef.id,
          rejoined: false,
          questions: Array.isArray(match.questions) ? match.questions : [],
          match: {
            matchId: matchRef.id,
            code: match.code,
            creatorId: match.creatorId,
            creatorName: match.creatorName,
            creatorAvatar: match.creatorAvatar,
            opponentId: uid,
            opponentName: displayName,
            opponentAvatar: avatarId,
            status: 'active',
            challengeType: match.challengeType || 'code',
            expiresAtMs,
            questions: Array.isArray(match.questions) ? match.questions : []
          }
        };
      });

      log('joinBattleMatch', result.rejoined ? 'Creator rejoined' : 'Opponent joined', {
        matchId: result.matchId,
        uid
      });
      return result;
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('joinBattleMatch', 'Failed to join battle match', err);
      throw new functions.https.HttpsError('internal', 'Failed to join challenge.');
    }
  }
);

export const rejectBattleMatch = functions.https.onCall(
  async (data: { matchId?: unknown } | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const matchId = typeof data?.matchId === 'string' ? data.matchId.trim() : '';
    if (!matchId) {
      throw new functions.https.HttpsError('invalid-argument', 'matchId is required.');
    }

    try {
      const matchRef = db.collection('matches').doc(matchId);
      const inboxRef = db.collection('incomingChallenges').doc(uid);

      await db.runTransaction(async (tx) => {
        const [matchSnap, inboxSnap] = await Promise.all([
          tx.get(matchRef),
          tx.get(inboxRef)
        ]);
        if (!matchSnap.exists) {
          throw new functions.https.HttpsError('not-found', 'Match not found.');
        }
        const match = matchSnap.data()!;
        if (match.opponentId !== uid) {
          throw new functions.https.HttpsError('permission-denied', 'Not your challenge to decline.');
        }
        if (match.status === 'pending' || match.status === 'waiting') {
          tx.update(matchRef, {
            status: 'rejected',
            rejectedAt: admin.firestore.FieldValue.serverTimestamp()
          });
        }
        if (inboxSnap.exists && inboxSnap.data()?.matchId === matchId) {
          tx.delete(inboxRef);
        }
      });

      return { ok: true, matchId };
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('rejectBattleMatch', 'Failed to reject battle match', err);
      throw new functions.https.HttpsError('internal', 'Failed to reject challenge.');
    }
  }
);

export const rematchBattle = functions.https.onCall(
  async (data: { oldMatchId?: unknown } | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const oldMatchId = typeof data?.oldMatchId === 'string' ? data.oldMatchId.trim() : '';
    if (!oldMatchId) {
      throw new functions.https.HttpsError('invalid-argument', 'oldMatchId is required.');
    }

    try {
      await assertNotInMaintenance(uid);
      const { publicQuestions, secretAnswers } = await selectBattleQuestions();
      const nowMs = Date.now();
      const expiresAtMs = nowMs + CODE_CHALLENGE_TTL_MS;
      const expiresAt = admin.firestore.Timestamp.fromMillis(expiresAtMs);
      const createdAt = admin.firestore.FieldValue.serverTimestamp();
      const code = generateCode();
      const weekId = getCurrentWeekId();

      const oldRef = db.collection('matches').doc(oldMatchId);
      const userRef = db.collection('users').doc(uid);
      const newRef = db.collection('matches').doc();
      const secretRef = db.collection('matchSecrets').doc(newRef.id);

      await db.runTransaction(async (tx) => {
        const [oldSnap, userSnap] = await Promise.all([tx.get(oldRef), tx.get(userRef)]);
        if (!oldSnap.exists) {
          throw new functions.https.HttpsError('not-found', 'Original match not found.');
        }
        const old = oldSnap.data()!;
        if (old.creatorId !== uid && old.opponentId !== uid) {
          throw new functions.https.HttpsError('permission-denied', 'You are not a participant in this match.');
        }

        const uData = userSnap.exists ? userSnap.data()! : {};
        const displayName = typeof uData.displayName === 'string' && uData.displayName.trim()
          ? uData.displayName.trim()
          : 'Anonymous';
        const avatarId = typeof uData.avatarId === 'string' ? uData.avatarId : 'M01';

        tx.set(newRef, {
          code,
          creatorId: uid,
          creatorName: displayName,
          creatorAvatar: avatarId,
          opponentId: null,
          opponentName: null,
          opponentAvatar: null,
          status: 'waiting',
          challengeType: 'code',
          rematchOf: oldMatchId,
          questions: publicQuestions,
          creatorAnswers: {},
          opponentAnswers: {},
          creatorScore: null,
          opponentScore: null,
          creatorPct: null,
          opponentPct: null,
          creatorDone: false,
          opponentDone: false,
          winnerId: null,
          weekId,
          createdAt,
          expiresAt,
          messages: [{ type: 'rematch', text: `🔄 ${displayName} wants a rematch!`, timestamp: nowMs }]
        });

        tx.set(secretRef, {
          matchId: newRef.id,
          creatorId: uid,
          answers: secretAnswers,
          createdAt
        });

        const oldMessages = Array.isArray(old.messages) ? [...old.messages] : [];
        oldMessages.push({
          type: 'rematch',
          text: `🔄 ${displayName} started a rematch! Code: ${code}`,
          rematchCode: code,
          rematchMatchId: newRef.id,
          timestamp: nowMs
        });

        tx.update(oldRef, {
          rematchMatchId: newRef.id,
          rematchCode: code,
          messages: oldMessages
        });
      });

      return {
        matchId: newRef.id,
        code,
        expiresAt: expiresAtMs,
        questions: publicQuestions
      };
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('rematchBattle', 'Failed to create rematch', err);
      throw new functions.https.HttpsError('internal', 'Failed to create rematch.');
    }
  }
);
