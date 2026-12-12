/**
 * ScriptureQuest v2 — Demo mode (development + Vercel preview deployments only)
 *
 * Lets every screen be previewed without signing in or touching Firebase:
 *   open your dev URL or Vercel preview URL with  ?demo=1      (turn off with ?demo=0)
 *   ?demo=out   starts signed out so you can see the landing page and sign-in sheet
 *
 * It can only run when ONE of these is true:
 *   • `npm run dev` (import.meta.env.DEV)
 *   • the build was made with the env var VITE_ENABLE_DEMO=1
 *   • the page is on a Vercel *preview* address (…-git-<branch>-… or …-<hash>-….vercel.app,
 *     never the production alias or a custom domain)
 * and the URL has asked for it. A real production site can never switch it on.
 */
import { setState } from './state/store.js';

const KEY = 'sq_demo';

/** True on `npm run dev`, on builds made with VITE_ENABLE_DEMO=1, and on Vercel preview URLs. */
export function demoAllowed() {
  try {
    if (import.meta.env?.DEV) return true;
    if (import.meta.env?.VITE_ENABLE_DEMO === '1') return true;
    const host = window.location.hostname;
    if (!host.endsWith('.vercel.app')) return false;
    const branchPreview = host.includes('-git-') && !/-git-(main|master)-/.test(host);
    const deployPreview = /-[a-z0-9]{9}-[a-z0-9-]+\.vercel\.app$/.test(host);
    return branchPreview || deployPreview;
  } catch (_) {
    return false;
  }
}

export function isDemo() {
  try {
    if (!demoAllowed()) return false;
    const q = new URLSearchParams(window.location.search);
    const flag = q.get('demo');
    if (flag === '0') { localStorage.removeItem(KEY); sessionStorage.removeItem('sq_demo_out'); return false; }
    if (flag === 'out') { localStorage.setItem(KEY, '1'); sessionStorage.setItem('sq_demo_out', '1'); return true; }
    if (q.has('demo')) { localStorage.setItem(KEY, '1'); return true; }
    return localStorage.getItem(KEY) === '1';
  } catch (_) {
    return false;
  }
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
  totalXp: 2400, level: 5, currentLevelXp: 300, currentStreak: 8, longestStreak: 12,
  quizzesTaken: 11, bestScore: 93, perfectScores: 1, topThreeFinishes: 0
};

function showDemoBadge() {
  if (document.getElementById('sq-demo-badge')) return;
  const b = document.createElement('div');
  b.id = 'sq-demo-badge';
  b.textContent = 'DEMO PREVIEW';
  b.setAttribute('aria-hidden', 'true');
  b.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:2000;padding:2px 10px;border-radius:99px;'
    + 'background:#F59E0B;color:#1F2937;font:800 10px/1.6 system-ui,sans-serif;letter-spacing:.08em;pointer-events:none;opacity:.92';
  document.body.appendChild(b);
}

function addPreviewButton() {
  const actions = document.querySelector('.sq-fd-actions');
  if (!actions || document.getElementById('sq-demo-enter')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'sq-demo-enter';
  btn.className = 'sq-fd-link';
  btn.textContent = 'Preview as demo user';
  btn.addEventListener('click', () => {
    try { sessionStorage.removeItem('sq_demo_out'); } catch (_) { /* ignore */ }
    window.location.reload();
  });
  actions.appendChild(btn);
}

export function startDemoAuth(onLogin, onLogout) {
  document.documentElement.dataset.sqDemo = '1';
  showDemoBadge();
  try {
    // ?replay=1 clears the "already seen" flags so the notification prompt and onboarding show again.
    if (new URLSearchParams(window.location.search).has('replay')) {
      ['sq_onboarding_seen_v1', 'sq_notif_gate_seen_v1'].forEach((k) => localStorage.removeItem(k));
    }
    if (sessionStorage.getItem('sq_demo_out') === '1') {
      // Start signed out so the landing screen and sign-in sheet can be previewed.
      setState('auth', { user: null, profile: null, stats: null, ready: true, loading: false });
      Promise.resolve().then(() => { addPreviewButton(); if (typeof onLogout === 'function') onLogout(); });
      return () => {};
    }
  } catch (_) { /* storage unavailable: fall through to the signed-in demo */ }
  const profile = { displayName: DEMO_USER.displayName };
  const stats = { ...DEMO_STATS };
  setState('auth', { user: DEMO_USER, profile, stats, ready: true, loading: false });
  Promise.resolve().then(() => onLogin(DEMO_USER, profile, stats));
  return () => {};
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

let demoAttempts = 2;

export function demoLobby() {
  return { limit: { blocked: demoAttempts <= 0, remaining: demoAttempts, nextQuizTime: new Date(Date.now() + 6 * 3600 * 1000) }, resume: null };
}

export function demoStartSession() {
  return {
    sessionId: `demo-${Date.now()}`,
    questions: DEMO_QUESTIONS.map((q, i) => ({ id: `dq${i}`, question: q.question, options: q.options, category: q.category, difficulty: q.difficulty, verseReference: q.verseReference })),
    index: 0,
    answers: {},
    deadline: Date.now() + 210 * 1000
  };
}

export function demoSubmit(answers) {
  demoAttempts = Math.max(0, demoAttempts - 1);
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
