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

export async function submitAnswers(session) {
  return submitQuizSession(session.sessionId, session.answers);
}

export function discardSession() {
  clearQuizStorage();
}

export async function getAttemptsLeft() {
  try {
    const limit = await checkDailyLimit();
    return limit.remaining ?? null;
  } catch (_) {
    return null;
  }
}

export { checkDailyLimit };