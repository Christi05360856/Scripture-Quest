// ============================================
// SCRIPTUREQUEST V4 — Quiz Service
// All quiz logic goes through Cloud Functions.
// Frontend = UI only. Server = authority.
// ============================================

import { httpsCallable }       from 'firebase/functions';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { functions, db, auth } from '../firebase/config.js';
import { setState, resetQuiz,
         getState, getUserProfile } from '../state/store.js';
import { showToast }           from '../utils/toast.js';
import { getCurrentWeekId }    from '../utils/week.js';
import { MAX_QUIZZES_PER_DAY,
  QUIZ_STATE_KEY,
  TOTAL_QUESTIONS,
  QUIZ_DURATION_SECS,
  SESSION_MAX_AGE_HOURS,
  POINTS_PER_CORRECT,
  BONUS_PERFECT,
  BONUS_ALL_ANSWERED,
  COLLECTIONS,
  FUNCTIONS,
  CORRECT_EMOJIS,
  WRONG_EMOJIS
} from '../utils/constants.js';

// ── Cloud Function references ──
const _getDailyStatus = httpsCallable(functions, FUNCTIONS.DAILY_QUIZ_STATUS);
const _createSession  = httpsCallable(functions, FUNCTIONS.CREATE_SESSION);
const _submitSession  = httpsCallable(functions, FUNCTIONS.SUBMIT_SESSION);

const DAILY_QUIZ_TYPES = new Set(['WHAT', 'WHO', 'WHERE', 'WHEN', 'HOW_MANY', 'WHY', 'HOW']);
const _sparkSessionKeys = new Map();
let _sparkBankModules = null;
try { _sparkBankModules = import.meta.glob(['../data/*.js', '!../data/learning-path.js']); } catch (_) {}

async function _loadSparkDailyPool() {
  if (!_sparkBankModules) return [];
  const mods = await Promise.all(Object.values(_sparkBankModules).map((fn) => fn().catch(() => null)));
  const pool = [];
  for (const mod of mods) {
    if (!mod || typeof mod !== 'object') continue;
    const bank = Object.values(mod).find((v) => v && typeof v === 'object' && !Array.isArray(v));
    if (!bank) continue;
    for (const lesson of Object.values(bank)) {
      const qs = lesson?.questions;
      if (!Array.isArray(qs)) continue;
      for (const q of qs) {
        if (
          q &&
          DAILY_QUIZ_TYPES.has(q.questionType) &&
          typeof q.question === 'string' &&
          Array.isArray(q.options) &&
          q.options.length >= 2 &&
          Number.isInteger(q.correctAnswer) &&
          q.correctAnswer >= 0 &&
          q.correctAnswer < q.options.length
        ) {
          pool.push(q);
        }
      }
    }
  }
  return pool;
}

function _prevDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().split('T')[0];
}

function _levelFromXp(totalXp) {
  let level = 1;
  let used = 0;
  for (;;) {
    const need = Math.ceil(100 * Math.pow(level, 1.5));
    if (used + need > totalXp) return { newLevel: level, currentLevelXp: totalXp - used };
    used += need;
    level += 1;
  }
}

// ============================================
// SESSION CREATION
// ============================================

/**
 * Request a new quiz session from Cloud Function.
 * Returns { sessionId, questions, expiresAt }
 * Throws if daily limit reached or profile incomplete.
 */
export async function createQuizSession() {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be logged in to start a quiz');

  try {
    const result = await _createSession({});
    const { sessionId, questions, expiresAt, dailyRemaining } = result.data;

    setState('quiz', {
      session:      { sessionId, expiresAt },
      questions,
      currentIndex: 0,
      userAnswers:  {},
      timeLeft:     QUIZ_DURATION_SECS,
      submitted:    false
    });

    _saveQuizStateToStorage({
      sessionId,
      questions,
      currentIndex: 0,
      userAnswers:  {},
      expiresAt,
      savedAt:      Date.now()
    });

    return { sessionId, questions, expiresAt, dailyRemaining };
  } catch (err) {
    // Spark plan fallback: Cloud Functions are unavailable on Spark; create session from approved 66-book pool
    try {
      const tz = getUserProfile()?.timezone || 'UTC';
      const dayKey = _dateKeyInTimeZone(tz);
      const dailySnap = await getDoc(doc(db, COLLECTIONS.USER_DAILY, user.uid));
      const dailyData = dailySnap.exists() ? dailySnap.data() : {};
      if (dailyData?.lastQuizDate === dayKey) {
        throw new Error("You've completed today's quiz. Come back tomorrow!");
      }

      const fullPool = await _loadSparkDailyPool();
      if (fullPool.length < TOTAL_QUESTIONS) {
        throw new Error('Quiz questions are still loading. Please try again.');
      }

      const history = new Set(Array.isArray(dailyData?.questionHistory) ? dailyData.questionHistory : []);
      let candidates = fullPool.filter((q) => !history.has(q.id));
      if (candidates.length < TOTAL_QUESTIONS) candidates = fullPool;
      const selected = [...candidates].sort(() => Math.random() - 0.5).slice(0, TOTAL_QUESTIONS);

      const sessionId = `spark_${user.uid}_${Date.now()}`;
      const expiresAt = Date.now() + QUIZ_DURATION_SECS * 1000;
      const publicQuestions = selected.map((q) => ({
        id: q.id,
        question: q.question,
        options: q.options,
        category: q.category || '',
        difficulty: q.difficultyLevel || 'HARD',
        verseReference: q.verseReference || ''
      }));

      _sparkSessionKeys.set(sessionId, {
        dayKey,
        timezone: tz,
        questionIds: selected.map((q) => q.id),
        answers: selected.map((q) => q.correctAnswer)
      });

      setState('quiz', {
        session:      { sessionId, expiresAt },
        questions:    publicQuestions,
        currentIndex: 0,
        userAnswers:  {},
        timeLeft:     QUIZ_DURATION_SECS,
        submitted:    false
      });

      _saveQuizStateToStorage({
        sessionId,
        questions:    publicQuestions,
        currentIndex: 0,
        userAnswers:  {},
        expiresAt,
        savedAt:      Date.now()
      });

      return { sessionId, questions: publicQuestions, expiresAt, dailyRemaining: 0 };
    } catch (fallbackErr) {
      const msg = fallbackErr?.message || err?.details?.userMessage || err?.message || 'Failed to start quiz';
      throw new Error(msg);
    }
  }
}

// ============================================
// SESSION SUBMISSION
// ============================================

/**
 * Submit completed quiz to Cloud Function for server-side scoring.
 * Returns full result payload — no second Firestore read needed.
 */
export async function submitQuizSession(sessionId, userAnswers, { timedOut = false } = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be logged in to submit a quiz');

  try {
    if (!String(sessionId || '').startsWith('spark_')) {
      const result = await _submitSession({ sessionId, answers: userAnswers, timedOut: Boolean(timedOut) });
      const payload = result.data;
      clearQuizStorage();
      setState('quiz', { submitted: true, lastResult: payload, session: null });
      return payload;
    }
  } catch (err) {
    if (!String(sessionId || '').startsWith('spark_') && err?.code && err.code !== 'functions/internal' && err.code !== 'functions/unavailable' && err.code !== 'functions/not-found') {
      const msg = err?.details?.userMessage || err.message || 'Submission failed. Please try again';
      throw new Error(msg);
    }
  }

  // Spark plan fallback scoring & Firestore persistence
  const keyMeta = _sparkSessionKeys.get(sessionId);
  const stored = _loadQuizStateFromStorage();
  const totalQuestions = keyMeta?.answers?.length || stored?.questions?.length || TOTAL_QUESTIONS;
  const tz = keyMeta?.timezone || getUserProfile()?.timezone || 'UTC';
  const dayKey = keyMeta?.dayKey || _dateKeyInTimeZone(tz);

  let score = 0;
  let answeredCount = 0;
  if (keyMeta?.answers) {
    for (let i = 0; i < totalQuestions; i += 1) {
      const chosen = userAnswers?.[String(i)] ?? userAnswers?.[i];
      if (Number.isInteger(chosen)) {
        answeredCount += 1;
        if (chosen === keyMeta.answers[i]) score += 1;
      }
    }
  }

  const percentage = totalQuestions ? Math.round((score / totalQuestions) * 100) : 0;
  const allAnswered = answeredCount === totalQuestions;
  const [statsSnap, dailySnap, maintSnap] = await Promise.all([
    getDoc(doc(db, COLLECTIONS.USER_STATS, user.uid)),
    getDoc(doc(db, COLLECTIONS.USER_DAILY, user.uid)),
    getDoc(doc(db, 'config', 'maintenance')).catch(() => null)
  ]);

  const stats = statsSnap.exists() ? statsSnap.data() : { totalXp: 0, level: 1, currentStreak: 0, longestStreak: 0, quizzesTaken: 0, bestScore: 0, perfectScores: 0 };
  const dailyData = dailySnap.exists() ? dailySnap.data() : {};
  const lastDate = dailyData?.lastQuizDate || null;
  const yesterday = _prevDateKey(dayKey);

  let newStreak = 1;
  if (!lastDate) newStreak = 1;
  else if (lastDate === dayKey) newStreak = stats.currentStreak || 1;
  else if (lastDate === yesterday) newStreak = (stats.currentStreak || 0) + 1;
  else {
    const intervals = maintSnap?.exists?.() ? (maintSnap.data()?.pausedIntervals || []) : [];
    const ranges = intervals.map((iv) => ({
      startKey: new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iv.startMs)),
      endKey: new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iv.endMs ?? Date.now()))
    }));
    let cursor = yesterday;
    let allPaused = ranges.length > 0;
    let steps = 0;
    while (cursor > lastDate && steps < 400) {
      if (!ranges.some((r) => cursor >= r.startKey && cursor <= r.endKey)) { allPaused = false; break; }
      cursor = _prevDateKey(cursor);
      steps += 1;
    }
    newStreak = (allPaused && cursor === lastDate) ? (stats.currentStreak || 0) + 1 : 1;
  }

  const baseXp = score * POINTS_PER_CORRECT;
  const accuracyBonus = percentage === 100 ? BONUS_PERFECT : percentage >= 90 ? 90 : percentage >= 80 ? 60 : percentage >= 70 ? 40 : 0;
  const completionBonus = allAnswered ? BONUS_ALL_ANSWERED : 0;
  const streakBonus = Math.min(newStreak * 10, 150);
  const subtotal = baseXp + accuracyBonus + completionBonus + streakBonus;
  const xpEarned = subtotal * 2; // Confirmed 2x Daily Quiz XP
  const newTotalXp = (stats.totalXp || 0) + xpEarned;
  const { newLevel, currentLevelXp } = _levelFromXp(newTotalXp);
  const longestStreak = Math.max(stats.longestStreak || 0, newStreak);
  const weekId = getCurrentWeekId();

  await Promise.all([
    setDoc(doc(db, COLLECTIONS.QUIZ_ATTEMPTS, `${user.uid}_${dayKey}`), {
      userId: user.uid,
      dayKey,
      score,
      totalQuestions,
      percentage,
      xpEarned,
      timestamp: serverTimestamp()
    }, { merge: true }),
    setDoc(doc(db, COLLECTIONS.USER_STATS, user.uid), {
      totalXp: newTotalXp,
      level: newLevel,
      currentLevelXp,
      currentStreak: newStreak,
      longestStreak,
      quizzesTaken: (stats.quizzesTaken || 0) + 1,
      bestScore: Math.max(stats.bestScore || 0, percentage),
      perfectScores: (stats.perfectScores || 0) + (percentage === 100 ? 1 : 0),
      updatedAt: serverTimestamp()
    }, { merge: true }),
    setDoc(doc(db, COLLECTIONS.USER_DAILY, user.uid), {
      lastQuizDate: dayKey,
      questionHistory: [...(Array.isArray(dailyData?.questionHistory) ? dailyData.questionHistory : []), ...(keyMeta?.questionIds || [])].slice(-120),
      updatedAt: serverTimestamp()
    }, { merge: true }),
    setDoc(doc(db, COLLECTIONS.LEADERBOARD, weekId, 'entries', user.uid), {
      userId: user.uid,
      displayName: getUserProfile()?.displayName || user.displayName || 'Scholar',
      points: xpEarned,
      level: newLevel,
      streak: newStreak,
      updatedAt: serverTimestamp()
    }, { merge: true })
  ]);

  _sparkSessionKeys.delete(sessionId);
  const payload = {
    xpEarned,
    xpBreakdown: { base: baseXp, accuracy: accuracyBonus, completion: completionBonus, streak: streakBonus, subtotal, multiplier: 2, total: xpEarned },
    totalXp: newTotalXp,
    newLevel,
    streak: newStreak,
    longestStreak,
    score,
    totalQuestions,
    percentage
  };
  clearQuizStorage();
  setState('quiz', { submitted: true, lastResult: payload, session: null });
  return payload;
}

// ============================================
// DAILY LIMIT CHECK (frontend lightweight check)
// Used only to show UI state — NOT authoritative.
// Cloud Function is the real enforcer.
// ============================================

function _dateKeyInTimeZone(tz) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

export async function checkDailyLimit() {
  const user = auth.currentUser;
  if (!user) return { blocked: true, remaining: 0, reason: 'not_logged_in' };

  try {
    const res = await _getDailyStatus({});
    const d = res.data || {};
    return {
      blocked: Boolean(d.blocked),
      remaining: Number.isFinite(d.remaining) ? d.remaining : MAX_QUIZZES_PER_DAY,
      takenToday: Number.isFinite(d.takenToday) ? d.takenToday : 0,
      dayKey: d.dayKey || null,
      timezone: d.timezone || 'UTC',
      msUntilMidnight: d.msUntilReset ?? null,
      nextQuizTime: d.nextQuizTime ? new Date(d.nextQuizTime) : null
    };
  } catch (err) {
    console.warn('[Quiz] Status callable failed, checking userDailyState fallback:', err?.message);
    try {
      const tz = getUserProfile()?.timezone || 'UTC';
      const dayKey = _dateKeyInTimeZone(tz);
      const dailySnap = await getDoc(doc(db, COLLECTIONS.USER_DAILY, user.uid));
      const blocked = dailySnap.exists() && dailySnap.data()?.lastQuizDate === dayKey;
      return {
        blocked,
        remaining: blocked ? 0 : MAX_QUIZZES_PER_DAY,
        takenToday: blocked ? 1 : 0,
        dayKey,
        timezone: tz
      };
    } catch (fallbackErr) {
      console.error('[Quiz] Daily limit check error:', fallbackErr);
      return { blocked: false, remaining: 1, takenToday: 0, error: fallbackErr.message };
    }
  }
}

// ============================================
// LOCAL QUIZ STATE (localStorage)
// Used for UX only: resume, timer persistence.
// Never sent to backend as authoritative data.
// ============================================

const STATE_VERSION = 4;

export function saveQuizStateToStorage(updates) {
  _saveQuizStateToStorage(updates);
}

function _saveQuizStateToStorage(data) {
  try {
    const existing = _loadQuizStateFromStorage() || {};
    const state = {
      ...existing,
      ...data,
      version: STATE_VERSION,
      savedAt: Date.now()
    };
    localStorage.setItem(QUIZ_STATE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('[Quiz] Failed to save state:', e);
  }
}

export function loadQuizStateFromStorage() {
  return _loadQuizStateFromStorage();
}

function _loadQuizStateFromStorage() {
  try {
    const raw = localStorage.getItem(QUIZ_STATE_KEY);
    if (!raw) return null;

    const state = JSON.parse(raw);

    // Version check
    if (state.version !== STATE_VERSION) {
      localStorage.removeItem(QUIZ_STATE_KEY);
      return null;
    }

    // Age check — discard if older than SESSION_MAX_AGE_HOURS
    const ageMs = Date.now() - (state.savedAt || 0);
    if (ageMs > SESSION_MAX_AGE_HOURS * 60 * 60 * 1000) {
      localStorage.removeItem(QUIZ_STATE_KEY);
      return null;
    }

    // Timer check — discard if expired
    const remaining = state.expiresAt
      ? Math.max(0, Math.floor((state.expiresAt - Date.now()) / 1000))
      : 0;

    if (remaining <= 0) {
      localStorage.removeItem(QUIZ_STATE_KEY);
      return null;
    }

    // Question integrity check
    if (!Array.isArray(state.questions) || state.questions.length === 0) {
      localStorage.removeItem(QUIZ_STATE_KEY);
      return null;
    }

    return { ...state, timeLeft: remaining };
  } catch (e) {
    console.error('[Quiz] Failed to load state:', e);
    localStorage.removeItem(QUIZ_STATE_KEY);
    return null;
  }
}

export function clearQuizStorage() {
  localStorage.removeItem(QUIZ_STATE_KEY);
}

export function hasResumableQuiz() {
  return _loadQuizStateFromStorage() !== null;
}

// ============================================
// QUESTION HELPERS (client-side only)
// ============================================

export function getRandomEmoji(isCorrect) {
  const pool = isCorrect ? CORRECT_EMOJIS : WRONG_EMOJIS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function calculateClientPoints(score, totalQuestions, allAnswered) {
  // Client-side estimate for immediate UI feedback only.
  // Server recalculates authoritatively.
  const percentage = score / totalQuestions;
  let pts = score * 10;
  if (percentage >= 0.9) pts += 100;
  if (allAnswered) pts += 50;
  return pts;
}

export function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ============================================
// FALLBACK: Local question pool
// Used when Cloud Functions are unavailable
// (dev mode / emulator).
// ============================================

export async function getQuestionsFromLocalPool(allQuestions, count = TOTAL_QUESTIONS) {
  const user = auth.currentUser;

  if (!user) {
    return shuffleArray(allQuestions).slice(0, count);
  }

  try {
    const userRef  = doc(db, COLLECTIONS.USERS, user.uid);
    const userSnap = await getDoc(userRef);
    const history  = userSnap.data()?.questionHistory || [];

    const oneWeekAgo   = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentlySeen = new Set();
    const prunedHistory = [];

    history.forEach(h => {
      const ts = h.seenAt?.toDate ? h.seenAt.toDate() : new Date(h.seenAt);
      if (ts > oneWeekAgo) {
        recentlySeen.add(h.question);
        prunedHistory.push(h);
      }
    });

    let pool = allQuestions.filter(q => !recentlySeen.has(q.question));
    if (pool.length < count) pool = allQuestions;

    return shuffleArray(pool).slice(0, count);
  } catch (err) {
    console.error('[Quiz] Local pool error:', err);
    return shuffleArray(allQuestions).slice(0, count);
  }
}

export default {
  createQuizSession,
  submitQuizSession,
  checkDailyLimit,
  saveQuizStateToStorage,
  loadQuizStateFromStorage,
  clearQuizStorage,
  hasResumableQuiz,
  getRandomEmoji,
  shuffleArray,
  getQuestionsFromLocalPool
};