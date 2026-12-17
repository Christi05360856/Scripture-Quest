/**
 * ScriptureQuest v2 — Quiz data layer
 *
 * The ONLY file the v2 quiz UI talks to for data. It wraps the existing v1 services
 * (server-authoritative sessions, daily limit, resume storage) so the UI never touches
 * Firebase directly. All scoring stays on the server.
 */
import {
  createQuizSession,
  submitQuizSession,
  checkDailyLimit,
  loadQuizStateFromStorage,
  saveQuizStateToStorage,
  clearQuizStorage
} from './services/quiz.service.js';
import { TOTAL_QUESTIONS, QUIZ_DURATION_SECS, MAX_QUIZZES_PER_DAY } from './utils/constants.js';
import { getUserStats, setState } from './state/store.js';
import { isDemo, demoLobby, demoStartSession, demoSubmit } from './demo-v2.js';

export { TOTAL_QUESTIONS, QUIZ_DURATION_SECS, MAX_QUIZZES_PER_DAY };

const DURATION_MS = QUIZ_DURATION_SECS * 1000;

/**
 * Instant per-question feedback (Duolingo-style).
 *
 * The server currently strips correct answers from the questions it sends, so there is
 * nothing truthful to reveal until the backend supports it. The UI is fully built for it:
 * flip this to true and implement revealAnswer() once the backend contract below exists.
 *
 * Backend contract (callable `checkQuizAnswer`, to be added with the v2 backend):
 *   in : { sessionId, questionIndex, selectedIndex }
 *   out: { correct: boolean, correctIndex: number, explanation?: string, verse?: string }
 * The server must record the answer so it cannot be changed after it is revealed.
 */
export const INSTANT_FEEDBACK_AVAILABLE = false;

export async function revealAnswer(/* session, questionIndex, selectedIndex */) {
  return null;
}

/** What the lobby needs: today's attempts and any in-progress quiz. */
export async function loadLobbyState() {
  if (isDemo()) return demoLobby();
  const [limit, saved] = await Promise.all([
    checkDailyLimit(),
    Promise.resolve(loadQuizStateFromStorage())
  ]);

  let resume = null;
  if (saved && Array.isArray(saved.questions) && saved.questions.length) {
    const deadline = saved.deadline
      || Math.min(saved.expiresAt || Infinity, (saved.savedAt || Date.now()) + DURATION_MS);
    if (deadline - Date.now() > 1000) {
      resume = toSession(saved, deadline);
    } else {
      clearQuizStorage();
    }
  }

  return { limit, resume };
}

/** Starts (or, if the server already has an open session, rejoins) a quiz. */
export async function startSession() {
  if (isDemo()) return demoStartSession();
  const res = await createQuizSession();
  const deadline = Math.min(Date.now() + DURATION_MS, res.expiresAt || Infinity);
  saveQuizStateToStorage({ deadline });
  return toSession({
    sessionId: res.sessionId,
    questions: res.questions,
    currentIndex: 0,
    userAnswers: {}
  }, deadline);
}

function toSession(src, deadline) {
  return {
    sessionId: src.sessionId,
    questions: src.questions,
    index: Math.min(Number(src.currentIndex) || 0, src.questions.length - 1),
    answers: { ...(src.userAnswers || {}) },
    deadline
  };
}

/** Saves progress so a reload or an accidental exit does not lose answers. */
export function persistProgress(session) {
  saveQuizStateToStorage({
    currentIndex: session.index,
    userAnswers: session.answers,
    deadline: session.deadline
  });
}

/** Same level curve as the server (functions/utils/helpers.ts): required XP = ceil(100 × level^1.5). */
export function levelFromXp(totalXp) {
  let level = 1;
  let used = 0;
  for (;;) {
    const need = Math.ceil(100 * Math.pow(level, 1.5));
    if (used + need > totalXp) return { level, into: totalXp - used, need };
    used += need;
    level += 1;
  }
}

/**
 * The server returns the new totals but nothing writes them into the app's cached stats, so Home
 * and Profile would keep showing the old numbers until a reload. Mirror the result into the store.
 */
export function syncStatsFromResult(r) {
  if (!r || typeof r !== 'object') return;
  const cur = getUserStats() || {};
  const totalXp = Number.isFinite(r.totalXp) ? r.totalXp : (cur.totalXp || 0);
  const lvl = levelFromXp(totalXp);
  setState('auth', {
    stats: {
      ...cur,
      totalXp,
      level: r.newLevel ?? lvl.level,
      currentLevelXp: lvl.into,
      currentStreak: r.streak ?? cur.currentStreak ?? 0,
      longestStreak: Math.max(cur.longestStreak || 0, r.longestStreak || 0, r.streak || 0),
      quizzesTaken: (cur.quizzesTaken || 0) + 1,
      bestScore: Math.max(cur.bestScore || 0, r.percentage || 0),
      perfectScores: (cur.perfectScores || 0) + (r.score && r.score === r.totalQuestions ? 1 : 0)
    }
  });
}

export async function submitAnswers(session, { timedOut = false } = {}) {
  const snapshot = { ...(session.answers || {}) };
  const res = isDemo()
    ? demoSubmit(snapshot)
    : await submitQuizSession(session.sessionId, snapshot, { timedOut });
  syncStatsFromResult(res);
  return res;
}

export function discardSession() {
  clearQuizStorage();
}

export async function getAttemptsLeft() {
  if (isDemo()) return demoLobby().limit.remaining;
  try {
    const limit = await checkDailyLimit();
    return limit.remaining ?? null;
  } catch (_) {
    return null;
  }
}

export { checkDailyLimit };
