// ============================================
// SCRIPTUREQUEST — Local Quiz Fallback (Disabled for Authoritative Security)
//
// SECURITY RECONCILIATION (Batch 3):
//   - Browser clients must NEVER create quizSessions, write quizAttempts,
//     compute authoritative XP, or mutate userStats / leaderboardWeekly.
//   - Daily Quiz is strictly server-authoritative via Cloud Functions
//     (createQuizSession / submitQuizSession).
// ============================================

export async function isCloudFunctionsAvailable() {
  return true;
}

export async function createLocalQuizSession() {
  throw new Error('Client-side quiz session creation is disabled. Please use the server Daily Quiz.');
}

export async function submitLocalQuizSession() {
  throw new Error('Client-side quiz submission is disabled. Please use the server Daily Quiz.');
}

export default {
  isCloudFunctionsAvailable,
  createLocalQuizSession,
  submitLocalQuizSession
};
