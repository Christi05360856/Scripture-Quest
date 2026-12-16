/**
 * ScriptureQuest v2 — Demo mode (controlled dev/preview adapter only)
 *
 * Production builds default strictly to real Firebase Authentication and never permit
 * demo mode unless explicitly enabled at build time via VITE_ENABLE_DEMO=true.
 *
 * When demo mode is permitted (local Vite dev or explicit preview build):
 *   - ?demo=1 or localStorage sq_demo=1 enables demo mode
 *   - ?demo=0 disables demo mode
 *   - VITE_DEFAULT_DEMO=true defaults preview sessions to demo unless ?demo=0
 */
import { setState } from './state/store.js';
import {
  DEMO_STORAGE_KEY as KEY,
  isDemoAllowed as _isDemoAllowed,
  isDemo as _isDemo
} from './utils/demoGate.mjs';

const ATTEMPTS_KEY = 'sq_demo_quiz_attempts';
const DEMO_IDENTITY_KEY = 'sq_demo_identity';
const DEFAULT_ATTEMPTS = 1;

function defaultEnv() {
  try { return import.meta.env || {}; } catch (_) { return {}; }
}

/** True only in Vite dev or an explicitly configured preview build (never in standard prod). */
export function isDemoAllowed(env = defaultEnv()) {
  return _isDemoAllowed(env);
}

/**
 * Evaluates whether demo auth/preview mode is currently active.
 * Always returns false in production unless VITE_ENABLE_DEMO === 'true'.
 */
export function isDemo(
  env = defaultEnv(),
  search = (typeof window !== 'undefined' ? window.location.search : ''),
  storage = (typeof localStorage !== 'undefined' ? localStorage : null)
) {
  return _isDemo(env, search, storage);
}

/** Turn demo mode on (persisted) when allowed in this environment. */
export function enableDemoMode(env = defaultEnv()) {
  if (!isDemoAllowed(env)) return false;
  try { localStorage.setItem(KEY, '1'); return true; } catch (_) { return false; }
}

/** Turn demo mode off and clear demo quiz attempt counters. */
export function disableDemoMode() {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(ATTEMPTS_KEY);
  } catch (_) {}
}

/* ---------------------------------------------------------------- identity */
export const DEMO_USER = {
  uid: 'demo-user',
  isDemo: true,
  email: 'grace@example.com',
  displayName: 'Grace Adeyemi',
  metadata: { creationTime: '2026-11-02T09:00:00Z' }
};

export const DEMO_STATS = {
  unlockedAt: { longest_streak: '2026-12-13', first_quiz: '2026-11-02', streak7: '2026-11-20', xp2000: '2026-12-01' }, // sample dates
  totalXp: 2400, level: 5, currentLevelXp: 300, currentStreak: 8, longestStreak: 12,
  quizzesTaken: 11, bestScore: 93, perfectScores: 1, topThreeFinishes: 0
};

/** Fresh stats for a brand-new demo sign-up (no fabricated history). */
export const DEMO_STATS_NEW = {
  unlockedAt: {},
  totalXp: 0, level: 1, currentLevelXp: 0, currentStreak: 0, longestStreak: 0,
  quizzesTaken: 0, bestScore: 0, perfectScores: 0, topThreeFinishes: 0
};

function readStoredIdentity() {
  try {
    const raw = localStorage.getItem(DEMO_IDENTITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.email) return parsed;
  } catch (_) { /* ignore */ }
  return null;
}

function writeStoredIdentity(identity) {
  try {
    if (!identity) localStorage.removeItem(DEMO_IDENTITY_KEY);
    else localStorage.setItem(DEMO_IDENTITY_KEY, JSON.stringify(identity));
  } catch (_) { /* ignore */ }
}

function buildDemoUser({ name, email, isNew = false } = {}) {
  const stored = readStoredIdentity();
  const displayName = (name || stored?.displayName || DEMO_USER.displayName || 'Demo User').trim();
  const mail = (email || stored?.email || DEMO_USER.email || 'demo@scripturequest.local').trim().toLowerCase();
  const uid = stored?.uid || `demo-${mail.replace(/[^a-z0-9]/g, '').slice(0, 18) || 'user'}`;
  const user = {
    uid,
    isDemo: true,
    email: mail,
    displayName,
    metadata: { creationTime: isNew ? new Date().toISOString() : (stored?.createdAt || DEMO_USER.metadata.creationTime) }
  };
  writeStoredIdentity({ uid, email: mail, displayName, createdAt: user.metadata.creationTime });
  return user;
}

function readAttempts() {
  try {
    const raw = sessionStorage.getItem(ATTEMPTS_KEY);
    if (raw === null || raw === undefined) return DEFAULT_ATTEMPTS;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, n) : DEFAULT_ATTEMPTS;
  } catch (_) {
    return DEFAULT_ATTEMPTS;
  }
}

function writeAttempts(n) {
  try { sessionStorage.setItem(ATTEMPTS_KEY, String(Math.max(0, n))); } catch (_) {}
}

/** Reset daily quiz attempts so the lobby never opens on "All done" during frontend testing. */
export function resetDemoQuizAttempts(remaining = DEFAULT_ATTEMPTS) {
  writeAttempts(remaining);
}

/**
 * Establish demo auth state in the store and invoke the same onLogin callback
 * the real auth listener uses. Safe to call from Sign in buttons.
 *
 * @param {Function} onLogin
 * @param {{ name?: string, email?: string, isNew?: boolean, seedReading?: boolean }} [opts]
 */
export function startDemoAuth(onLogin, opts = {}) {
  if (!isDemoAllowed()) {
    return () => {};
  }
  enableDemoMode();
  resetDemoQuizAttempts(DEFAULT_ATTEMPTS);
  const isNew = Boolean(opts.isNew);
  if (opts.seedReading !== false) {
    try { // a little reading history so the Learn screen and Home card have something to show
      if (!localStorage.getItem('sq_v2_reading')) {
        localStorage.setItem('sq_v2_reading', JSON.stringify({ v: 1, read: { mark: [1, 2, 3], john: [1] }, last: { book: 'mark', chapter: 3, at: Date.now() }, size: 'md' }));
      }
    } catch (_) { /* ignore */ }
  }
  const user = buildDemoUser({ name: opts.name, email: opts.email, isNew });
  const profile = {
    displayName: user.displayName,
    name: user.displayName,
    email: user.email,
    isDemo: true
  };
  const stats = isNew ? { ...DEMO_STATS_NEW } : { ...DEMO_STATS };
  setState('auth', { user, profile, stats, ready: true, loading: false });
  try { window.sqCurrentUser = user; } catch (_) {}
  Promise.resolve().then(() => {
    if (typeof onLogin === 'function') onLogin(user, profile, stats);
  });
  return () => {};
}

/**
 * One-shot helper for UI buttons: enable demo, sign in as demo user, optionally route.
 * Accepts optional { name, email, isNew } so Sign Up can show the entered identity.
 */
export function simulateDemoSignIn(onLogin, opts = {}) {
  if (!isDemoAllowed()) {
    return Promise.reject(new Error('Demo mode is disabled in this environment.'));
  }
  return new Promise((resolve) => {
    startDemoAuth((user, profile, stats) => {
      if (typeof onLogin === 'function') onLogin(user, profile, stats);
      resolve({ user, profile, stats });
    }, opts);
  });
}

/**
 * Demo Sign Up — accepts any reasonable email + non-empty password (validated by caller).
 * Does NOT create a Firebase account. Isolates identity in localStorage only.
 */
export function simulateDemoRegister({ name, email, password } = {}, onLogin) {
  if (!isDemoAllowed()) {
    return Promise.reject(new Error('Demo mode is disabled in this environment.'));
  }
  if (!email || !String(email).trim()) {
    return Promise.reject(new Error('Please enter a valid email address'));
  }
  if (!password || !String(password).length) {
    return Promise.reject(new Error('Please enter a password'));
  }
  const displayName = (name && String(name).trim()) || String(email).split('@')[0] || 'Demo User';
  // New accounts should re-run onboarding.
  try {
    localStorage.removeItem('sq_onboarding_seen_v1');
    localStorage.removeItem('sq_v2_onboarding_profile');
  } catch (_) { /* ignore */ }
  return simulateDemoSignIn(onLogin, {
    name: displayName,
    email: String(email).trim(),
    isNew: true,
    seedReading: false
  });
}

/** Clear demo identity from the store (caller handles routing / real sign-out). */
export function simulateDemoSignOut() {
  disableDemoMode();
  try { window.sqCurrentUser = null; } catch (_) {}
  setState('auth', { user: null, profile: null, stats: null, ready: true, loading: false });
}

/**
 * Full demo onboarding restart for product-owner review.
 * Clears onboarding seen flag + profile, signs out of demo, keeps demo mode enabled
 * so the next Sign Up / Sign In immediately re-enters the journey.
 */
export function resetDemoOnboardingJourney() {
  if (!isDemoAllowed()) return false;
  try {
    localStorage.removeItem('sq_onboarding_seen_v1');
    localStorage.removeItem('sq_v2_onboarding_profile');
    localStorage.removeItem(DEMO_IDENTITY_KEY);
    sessionStorage.removeItem(ATTEMPTS_KEY);
  } catch (_) { /* ignore */ }
  try { window.sqCurrentUser = null; } catch (_) {}
  setState('auth', { user: null, profile: null, stats: null, ready: true, loading: false });
  enableDemoMode();
  return true;
}

/* ---------------------------------------------------------------- weekly leaderboard */
export function demoLeaderboard() {
  const p = (userId, displayName, points, level, streak) => ({ userId, displayName, points, level, streak });
  return [
    p('d-daniel', 'Daniel Park', 2480, 9, 21), p('d-miriam', 'Miriam Joy', 2140, 8, 14),
    p('d-james', 'James Okafor', 1980, 7, 11), p('d-hannah', 'Hannah Mensah', 1760, 6, 9),
    p('demo-user', 'Grace Adeyemi', 1240, 5, 8), p('d-tunde', 'Tunde Bello', 1105, 5, 5),
    p('d-amaka', 'Amaka Obi', 980, 4, 9), p('d-priya', 'Priya N.', 910, 4, 12),
    p('d-joon', 'Joon Kim', 760, 3, 4), p('d-ngozi', 'Ngozi Eze', 640, 3, 6),
    p('d-samuel', 'Samuel Adu', 520, 3, 3), p('d-faith', 'Faith Ayomiposi', 430, 2, 2),
    p('d-chidi', 'Chidi Nwosu', 280, 2, 1), p('d-ruth', 'Ruth Bassey', 150, 1, 1)
  ];
}

/* ---------------------------------------------------------------- daily quiz */
const Q = (question, options, answer, category, difficulty, verseReference) =>
  ({ question, options, answer, category, difficulty, verseReference });

const DEMO_QUESTIONS = [
  Q('Who built the ark?', ['Moses', 'Noah', 'Abraham', 'David'], 1, 'OLD_TESTAMENT', 'easy', 'Genesis 6:14'),
  Q('How many days did God take to create the heavens and the earth?', ['Three', 'Five', 'Six', 'Seven'], 2, 'OLD_TESTAMENT', 'easy', 'Genesis 1'),
  Q('Who was swallowed by a great fish?', ['Elijah', 'Jonah', 'Daniel', 'Job'], 1, 'OLD_TESTAMENT', 'easy', 'Jonah 1:17'),
  Q('Which disciple betrayed Jesus?', ['Peter', 'Thomas', 'Judas Iscariot', 'Andrew'], 2, 'NEW_TESTAMENT', 'easy', 'Matthew 26:14-16'),
  Q('In which town was Jesus born?', ['Nazareth', 'Jerusalem', 'Bethlehem', 'Capernaum'], 2, 'NEW_TESTAMENT', 'easy', 'Luke 2:4-7'),
  Q('Who led the Israelites out of Egypt?', ['Joshua', 'Aaron', 'Moses', 'Samuel'], 2, 'OLD_TESTAMENT', 'easy', 'Exodus 3:10'),
  Q('Who defeated Goliath?', ['Saul', 'David', 'Jonathan', 'Samson'], 1, 'OLD_TESTAMENT', 'easy', '1 Samuel 17'),
  Q('What was Jesus’ first miracle recorded in John’s Gospel?', ['Healing a blind man', 'Feeding the 5,000', 'Water into wine', 'Raising Lazarus'], 2, 'NEW_TESTAMENT', 'medium', 'John 2:1-11'),
  Q('How many books are in the New Testament?', ['21', '27', '39', '33'], 1, 'NEW_TESTAMENT', 'medium', ''),
  Q('Who was thrown into the lions’ den?', ['Daniel', 'Shadrach', 'Elijah', 'Ezekiel'], 0, 'OLD_TESTAMENT', 'easy', 'Daniel 6:16'),
  Q('Which sea did Moses part?', ['Dead Sea', 'Sea of Galilee', 'Red Sea', 'Mediterranean Sea'], 2, 'OLD_TESTAMENT', 'easy', 'Exodus 14:21'),
  Q('Which son of Jacob was sold into slavery by his brothers?', ['Benjamin', 'Joseph', 'Judah', 'Levi'], 1, 'OLD_TESTAMENT', 'medium', 'Genesis 37:28'),
  Q('Which disciple walked on water toward Jesus?', ['John', 'James', 'Peter', 'Philip'], 2, 'NEW_TESTAMENT', 'medium', 'Matthew 14:29'),
  Q('What is the shortest verse in the King James Bible?', ['Jesus wept.', 'God is love.', 'Pray without ceasing.', 'Rejoice evermore.'], 0, 'NEW_TESTAMENT', 'medium', 'John 11:35'),
  Q('Who wrote most of the New Testament letters?', ['Peter', 'John', 'Paul', 'James'], 2, 'NEW_TESTAMENT', 'medium', '')
];

export function demoLobby() {
  const remaining = readAttempts();
  return {
    limit: {
      blocked: remaining <= 0,
      remaining,
      nextQuizTime: new Date(Date.now() + 6 * 3600 * 1000)
    },
    resume: null
  };
}

export function demoStartSession() {
  return {
    sessionId: `demo-${Date.now()}`,
    questions: DEMO_QUESTIONS.map((q, i) => ({
      id: `dq${i}`,
      question: q.question,
      options: q.options,
      category: q.category,
      difficulty: q.difficulty,
      verseReference: q.verseReference
    })),
    index: 0,
    answers: {},
    deadline: Date.now() + 210 * 1000
  };
}

export function demoSubmit(answers) {
  const remaining = Math.max(0, readAttempts() - 1);
  writeAttempts(remaining);
  const score = DEMO_QUESTIONS.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  const total = DEMO_QUESTIONS.length;
  const percentage = Math.round((score / total) * 100);
  const base = score * 10;
  const accuracy = percentage >= 80 ? 25 : 0;
  const completion = Object.keys(answers).length === total ? 30 : 0;
  const xpEarned = base + accuracy + completion;
  const totalXp = DEMO_STATS.totalXp + xpEarned;
  return {
    score, totalQuestions: total, percentage, passed: percentage >= 50,
    xpEarned, xpBreakdown: { base, accuracy, completion, streak: 0 }, totalXp,
    leveledUp: false, oldLevel: 5, newLevel: 5, streak: DEMO_STATS.currentStreak + 1, streakBroken: false,
    longestStreak: Math.max(DEMO_STATS.longestStreak, DEMO_STATS.currentStreak + 1),
    weeklyPoints: xpEarned, achievementUnlocks: percentage === 100 ? ['Perfect Score! 🏆'] : [], badgeUnlocks: []
  };
}

/* ---------------------------------------------------------------- friends */
const person = (id, name, streak, level, xp, extra = {}) => ({ id, name, streak, level, xp, ...extra });

export function demoFriendsApi() {
  const wait = (ms = 320) => new Promise((r) => setTimeout(r, ms));
  // Test hook: lets us verify that the UI rolls back when the server rejects an action.
  const mutate = async () => { await wait(); if (globalThis.__SQ_DEMO_FAIL) throw new Error('demo failure'); };
  const directory = [
    person('d-daniel', 'Daniel Park', 21, 9, 2480), person('d-miriam', 'Miriam Joy', 14, 8, 2140),
    person('d-james', 'James Okafor', 11, 7, 1980), person('d-hannah', 'Hannah Mensah', 9, 6, 1760),
    person('d-tunde', 'Tunde Bello', 5, 5, 1105), person('d-amaka', 'Amaka Obi', 9, 4, 980),
    person('d-priya', 'Priya N.', 12, 4, 910), person('d-joon', 'Joon Kim', 4, 3, 760),
    person('d-ngozi', 'Ngozi Eze', 6, 3, 640), person('d-samuel', 'Samuel Adu', 3, 3, 520),
    person('d-faith', 'Faith Ayomiposi', 2, 2, 430), person('d-chidi', 'Chidi Nwosu', 1, 2, 280)
  ];
  const state = {
    friends: new Set(['d-daniel', 'd-miriam', 'd-tunde', 'd-ngozi']),
    incoming: new Set(['d-amaka', 'd-priya']),
    outgoing: new Set(['d-joon'])
  };
  const byId = (id) => directory.find((p) => p.id === id);
  const status = (id) => (state.friends.has(id) ? 'friend' : state.incoming.has(id) ? 'incoming' : state.outgoing.has(id) ? 'outgoing' : 'none');
  const view = (p) => ({ ...p, status: status(p.id) });

  return {
    available: true,
    async snapshot() {
      await wait();
      return {
        friends: [...state.friends].map(byId).filter(Boolean).map(view),
        incoming: [...state.incoming].map(byId).filter(Boolean).map(view),
        outgoing: [...state.outgoing].map(byId).filter(Boolean).map(view),
        suggestions: directory.filter((p) => status(p.id) === 'none').slice(0, 5).map(view)
      };
    },
    async search(q) {
      await wait(260);
      const term = String(q || '').trim().toLowerCase();
      if (term.length < 2) return [];
      return directory.filter((p) => p.name.toLowerCase().includes(term)).map(view);
    },
    async matchContacts() { await wait(700); return directory.filter((p) => ['d-faith', 'd-samuel', 'd-chidi', 'd-hannah'].includes(p.id)).map(view); },
    async request(id) { await mutate(); state.outgoing.add(id); return true; },
    async cancel(id) { await mutate(); state.outgoing.delete(id); return true; },
    async accept(id) { await mutate(); state.incoming.delete(id); state.friends.add(id); return true; },
    async decline(id) { await mutate(); state.incoming.delete(id); return true; },
    async remove(id) { await mutate(); state.friends.delete(id); return true; }
  };
}