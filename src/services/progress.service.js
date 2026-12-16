// ============================================
// SCRIPTUREQUEST — Progress Service (Reconciled Read-Only Client Adapter)
//
// SECURITY RECONCILIATION (Batch 3):
//   - Firestore rules restrict writes on userProgress/{uid} and userStats/{uid}
//     to server/admin authority only.
//   - Client-side score calculation, cascading completion writes, and XP awards
//     have been removed from the browser.
//   - Read helpers remain intact so existing screens do not crash; authoritative
//     Learn progress persistence is delivered server-side in Batch 6.
// ============================================

import { db, auth } from '../firebase/config.js';
import { doc, getDoc } from 'firebase/firestore';
import { computeLockState } from './path.service.js';

export const PASS_THRESHOLD = 70;
export const XP_UNLOCK_COST = 500;

function _emptyProgress() {
  return {
    completedRounds: {},
    completedLessons: {},
    completedUnits: {},
    completedSections: {},
    totalPathXp: 0,
    totalRoundsCompleted: 0,
    currentSectionId: null,
    currentLessonKey: null,
    currentRoundId: null,
    xpUnlockedRounds: {}
  };
}

export async function getUserProgress(uid) {
  if (!uid) return _emptyProgress();
  try {
    const snap = await getDoc(doc(db, 'userProgress', uid));
    if (!snap.exists()) return _emptyProgress();
    const data = snap.data();
    return {
      completedRounds: data.completedRounds || {},
      completedLessons: data.completedLessons || {},
      completedUnits: data.completedUnits || {},
      completedSections: data.completedSections || {},
      totalPathXp: data.totalPathXp || 0,
      totalRoundsCompleted: data.totalRoundsCompleted || 0,
      currentSectionId: data.currentSectionId || null,
      currentLessonKey: data.currentLessonKey || null,
      currentRoundId: data.currentRoundId || null,
      xpUnlockedRounds: data.xpUnlockedRounds || {}
    };
  } catch (e) {
    console.warn('[Progress] Fetch error:', e.message);
    return _emptyProgress();
  }
}

export async function getXpBalance(uid) {
  if (!uid) return { totalXp: 0, xpSpent: 0, balance: 0 };
  try {
    const snap = await getDoc(doc(db, 'userStats', uid));
    const data = snap.exists() ? snap.data() : {};
    const totalXp = data.totalXp || 0;
    const xpSpent = data.xpSpent || 0;
    return { totalXp, xpSpent, balance: Math.max(0, totalXp - xpSpent) };
  } catch (e) {
    console.warn('[Progress] getXpBalance error:', e.message);
    return { totalXp: 0, xpSpent: 0, balance: 0 };
  }
}

export async function getLockState(uid) {
  const progress = await getUserProgress(uid);
  return computeLockState(progress);
}

/**
 * Disabled on client: legacy Learning Path scoring/XP writes cannot be authoritative.
 */
export async function submitRound(_roundId, _userAnswers) {
  if (!auth.currentUser) throw new Error('You must be logged in.');
  throw new Error('Direct client progress writes are disabled. Progress must be validated server-side.');
}

/**
 * Disabled on client: XP deduction and unlock state are server-authoritative only.
 */
export async function unlockRoundWithXP(_roundId) {
  if (!auth.currentUser) throw new Error('You must be logged in.');
  throw new Error('Direct client XP unlock writes are disabled.');
}

export default {
  getUserProgress,
  submitRound,
  getLockState,
  getXpBalance,
  unlockRoundWithXP,
  PASS_THRESHOLD,
  XP_UNLOCK_COST
};
