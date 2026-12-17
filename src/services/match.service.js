// ============================================
// SCRIPTUREQUEST V4 — Match Service
// SPARK PLAN COMPATIBLE — NO Cloud Functions.
// submitBattleAnswers: second player to submit
// closes the match. Works reliably in practice.
// ============================================

import { doc, collection, getDoc,
         query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, auth, functions } from '../firebase/config.js';
import { FUNCTIONS } from '../utils/constants.js';

const _createBattleMatch   = httpsCallable(functions, FUNCTIONS.CREATE_BATTLE_MATCH);
const _joinBattleMatch     = httpsCallable(functions, FUNCTIONS.JOIN_BATTLE_MATCH);
const _rematchBattle       = httpsCallable(functions, FUNCTIONS.REMATCH_BATTLE);
const _submitBattleAnswers = httpsCallable(functions, FUNCTIONS.SUBMIT_BATTLE_ANSWERS);

export async function createChallenge() {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be logged in.');
  const res = await _createBattleMatch({ challengeType: 'code' });
  return res.data;
}

export async function joinChallengeByCode(code) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be logged in.');
  const res = await _joinBattleMatch({ code: String(code || '').trim().toUpperCase() });
  return res.data;
}

export async function getChallengeByCode(code) {
  return joinChallengeByCode(code);
}

export const getMatchByCode = getChallengeByCode;

export async function acceptChallenge(matchId) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be logged in.');
  const res = await _joinBattleMatch({ matchId });
  return res.data;
}

// ============================================
// SUBMIT — Server-authoritative via submitBattleAnswers Cloud Function.
// ============================================
export async function submitBattleAnswers(matchId, userAnswers) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not logged in.');
  const res = await _submitBattleAnswers({ matchId, answers: userAnswers });
  return res.data;
}

export async function getMatchResult(matchId) {
  const snap = await getDoc(doc(db, 'matches', matchId));
  if (!snap.exists()) return null;
  return { matchId: snap.id, ...snap.data() };
}

export function listenToMatch(matchId, onUpdate) {
  return onSnapshot(doc(db, 'matches', matchId), snap => {
    if (snap.exists()) onUpdate({ matchId: snap.id, ...snap.data() });
  });
}

export async function sendRematch(oldMatchId) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not logged in.');
  const res = await _rematchBattle({ oldMatchId });
  return res.data;
}

export function generateWhatsAppLink(code, challengerName, appUrl) {
  const msg = encodeURIComponent(
    `⚔️ *${challengerName}* is challenging you to a Bible Quiz Battle on ScriptureQuest!\n\n` +
    `📖 Think you know your Bible better?\n` +
    `🔥 Accept here: ${appUrl}?challenge=${code}\n\n⏰ Expires in 2 hours!`
  );
  return `https://wa.me/?text=${msg}`;
}

export function getChallengeCodeFromURL() {
  return new URLSearchParams(window.location.search).get('challenge') || null;
}

export function clearChallengeFromURL() {
  const url = new URL(window.location.href);
  if (url.searchParams.has('challenge')) {
    url.searchParams.delete('challenge');
    window.history.replaceState({}, document.title, url.pathname + (url.search || ''));
  }
}

export async function getUserMatches(userId) {
  try {
    const [a, b] = await Promise.all([
      getDocs(query(collection(db, 'matches'), where('creatorId',  '==', userId))),
      getDocs(query(collection(db, 'matches'), where('opponentId', '==', userId)))
    ]);
    const matches = [];
    a.forEach(d => matches.push({ matchId: d.id, ...d.data() }));
    b.forEach(d => matches.push({ matchId: d.id, ...d.data() }));
    return matches
      .filter(m => m.status !== 'expired')
      .sort((x, y) => (y.createdAt?.toMillis?.() || 0) - (x.createdAt?.toMillis?.() || 0));
  } catch { return []; }
}

export default {
  createChallenge, getChallengeByCode, getMatchByCode, acceptChallenge,
  submitBattleAnswers, getMatchResult, listenToMatch, sendRematch,
  generateWhatsAppLink, getChallengeCodeFromURL, clearChallengeFromURL, getUserMatches
};
