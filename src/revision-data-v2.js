/**
 * ScriptureQuest v2 — Revision data layer
 *
 * The ONLY file the Revision screen talks to for data. It does not replace the quiz engine:
 * it reads the same question bank (src/data/<book>.js), the same chapter text and key lessons
 * (bible-source-v2.js) and the same reading progress (reading-store-v2.js) the rest of the app uses.
 *
 * How revision works
 *  - A "unit" is one key lesson (a few chapters). It becomes reviewable once every chapter in it is read.
 *  - Each unit is reviewed 3 times: Day 1, Day 7, Day 30 (INTERVAL_DAYS), counted from when it was learned.
 *  - A review passes at PASS_PCT or more. Passing moves the unit to the next review; missing it
 *    repeats the same review tomorrow. After the Day 30 review the unit is "mastered".
 *  - "Practice" is free and never changes the schedule.
 *
 * Everything is stored on this device for now (key below). The saved shape is small and plain so it
 * can be synced to the account later without changing the screen.
 */
import { BOOKS } from './bible/books.js';
import { chaptersRead, readAtFor } from './reading-store-v2.js';
import { loadLessonsFor, loadChapter } from './bible-source-v2.js';

export const INTERVAL_DAYS = [1, 7, 30];
export const PASS_PCT = 60;
export const REVIEW_SIZE = 5;       // questions when reviewing a single unit
export const MIXED_PER_UNIT = 3;    // questions per unit when reviewing several at once
export const MIXED_MAX_UNITS = 4;   // keeps "Review all due" short enough for one sitting
export const PRACTICE_SIZE = 8;

const KEY = 'sq_v2_revision';
const DAY = 86400000;
const SEEN_CAP = 40;

/* ---------------------------------------------------------------- question bank (lazy, per book) */
let bankFiles = {};
try { bankFiles = import.meta.glob(['./data/*.js', '!./data/learning-path.js']); } catch (_) { /* not running under Vite (tests) */ }
const bankCache = new Map();

/** Tests can supply their own loaders: { './data/mark.js': () => import(...) }. */
export function __setSources({ bank } = {}) {
  if (bank) { bankFiles = bank; bankCache.clear(); }
}

/** book id -> data file name. '1-john' -> 'john1', 'song-of-solomon' -> 'songofsongs', others unchanged. */
export function bankFileName(bookId) {
  const m = /^([123])-(.+)$/.exec(bookId);
  if (m) return m[2] + m[1];
  if (bookId === 'song-of-solomon') return 'songofsongs';
  return bookId;
}

async function loadBank(bookId) {
  if (bankCache.has(bookId)) return bankCache.get(bookId);
  const name = bankFileName(bookId);
  const loader = bankFiles[`./data/${name}.js`];
  if (!loader) return {};
  try {
    const mod = await loader();
    const bank = mod[name] || Object.values(mod).find((v) => v && typeof v === 'object') || {};
    bankCache.set(bookId, bank);
    return bank;
  } catch (_) {
    return {}; // offline or a failed chunk: not cached, so the next try can succeed
  }
}

/**
 * Questions that are safe to revise from. "Exact wording" questions are left out: the bank words them
 * from a modern translation, while the verse shown after an answer is the KJV, so they could disagree.
 */
function usableQuestions(bank, lessonId) {
  const list = bank?.[lessonId]?.questions;
  if (!Array.isArray(list)) return [];
  return list.filter((q) => q
    && q.questionType !== 'EXACT_WORDING'
    && Array.isArray(q.options) && q.options.length >= 2
    && Number.isInteger(q.correctAnswer) && q.correctAnswer >= 0 && q.correctAnswer < q.options.length);
}

/* ---------------------------------------------------------------- saved schedule */
function loadStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object' && raw.units && typeof raw.units === 'object') return { units: raw.units };
  } catch (_) { /* corrupt value: start fresh */ }
  return { units: {} };
}

function saveStore(store) {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ...store })); } catch (_) { /* storage unavailable */ }
  try { window.dispatchEvent(new CustomEvent('sq:revision-changed')); } catch (_) { /* no window in tests */ }
}

/* ---------------------------------------------------------------- units */
/** Every lesson whose chapters are all read, with when the last of them was finished. */
async function collectUnits() {
  const out = [];
  for (const book of BOOKS) {
    const read = chaptersRead(book.id);
    if (!read.length) continue;
    const readSet = new Set(read);
    const lessons = new Map();
    for (const ch of read) {
      for (const l of await loadLessonsFor(book.id, ch)) lessons.set(l.id, l);
    }
    for (const l of lessons.values()) {
      let complete = true;
      let learnedAt = 0;
      for (let c = l.from; c <= l.to; c += 1) {
        if (!readSet.has(c)) { complete = false; break; }
        learnedAt = Math.max(learnedAt, readAtFor(book.id, c));
      }
      if (complete) out.push({ lesson: l, book, learnedAt });
    }
  }
  return out;
}

const labelFor = (stage) => (stage >= INTERVAL_DAYS.length ? 'Mastered' : `Day ${INTERVAL_DAYS[stage]} review`);

function describe({ lesson, book, learnedAt }, rec, questionCount, now) {
  const stage = Math.min(rec?.stage ?? 0, INTERVAL_DAYS.length);
  const mastered = stage >= INTERVAL_DAYS.length;
  const dueAt = mastered ? null : (rec?.dueAt ?? learnedAt + INTERVAL_DAYS[0] * DAY);
  return {
    id: lesson.id,
    bookId: book.id,
    bookName: book.name,
    ref: lesson.ref,
    title: lesson.title,
    from: lesson.from,
    stage,
    label: labelFor(stage),
    dueAt,
    lastAt: rec?.lastAt || 0,
    lastPct: Number.isFinite(rec?.lastPct) ? rec.lastPct : null,
    questionCount,
    minutes: Math.max(1, Math.round(Math.min(questionCount, REVIEW_SIZE) * 0.5)),
    status: mastered ? 'mastered' : (dueAt <= now ? 'due' : 'upcoming')
  };
}

/**
 * Everything the Revision home needs.
 * { hasReading, due[], upcoming[], mastered[], practice[], nextDueAt }
 */
export async function getOverview({ now = Date.now() } = {}) {
  const store = loadStore();
  const units = await collectUnits();
  const banks = new Map();
  const described = [];

  for (const u of units) {
    if (!banks.has(u.book.id)) banks.set(u.book.id, await loadBank(u.book.id));
    const count = usableQuestions(banks.get(u.book.id), u.lesson.id).length;
    if (count < 2) continue; // nothing to ask: keep it out of the list rather than show a broken card
    described.push(describe(u, store.units[u.lesson.id], count, now));
  }

  const due = described.filter((u) => u.status === 'due').sort((a, b) => a.dueAt - b.dueAt);
  const upcoming = described.filter((u) => u.status === 'upcoming').sort((a, b) => a.dueAt - b.dueAt);
  const mastered = described.filter((u) => u.status === 'mastered').sort((a, b) => b.lastAt - a.lastAt);

  const byBook = new Map();
  for (const u of described) byBook.set(u.bookId, (byBook.get(u.bookId) || 0) + 1);
  const practice = BOOKS.filter((b) => byBook.has(b.id)).map((b) => ({ bookId: b.id, name: b.name, units: byBook.get(b.id) }));

  return {
    hasReading: units.length > 0,
    due, upcoming, mastered, practice,
    nextDueAt: upcoming.length ? upcoming[0].dueAt : null
  };
}

/* ---------------------------------------------------------------- sessions */
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * The bank puts the correct answer in position B for about half of its questions, so options are
 * shuffled here. Questions that point at other options ("all of the above") keep their order.
 */
function shuffledOptions(q) {
  const order = q.options.map((_, i) => i);
  const orderMatters = q.options.some((o) => /\b(above|both of|all of|none of)\b/i.test(o));
  const idx = orderMatters ? order : shuffle(order);
  return { options: idx.map((i) => q.options[i]), answer: idx.indexOf(q.correctAnswer) };
}

/** Prefers questions not asked recently, and a spread of question types. */
function pickQuestions(pool, n, seen) {
  const seenSet = new Set(seen || []);
  const fresh = shuffle(pool.filter((q) => !seenSet.has(q.id)));
  const stale = shuffle(pool.filter((q) => seenSet.has(q.id)));
  const ordered = [...fresh, ...stale];
  const picked = [];
  const types = new Set();
  for (const q of ordered) {
    if (picked.length >= n) break;
    if (!types.has(q.questionType)) { picked.push(q); types.add(q.questionType); }
  }
  for (const q of ordered) {
    if (picked.length >= n) break;
    if (!picked.includes(q)) picked.push(q);
  }
  return picked;
}

function toItem(q, unit, bookId) {
  const { options, answer } = shuffledOptions(q);
  return {
    key: q.id,
    lessonId: unit.id,
    bookId,
    question: q.question,
    options,
    answer,
    ref: q.verseReference || unit.ref,
    type: q.questionType || '',
    difficulty: q.difficultyLevel || ''
  };
}

/**
 * Builds a session. { mode: 'due', unitIds } for scheduled reviews (one unit = 5 questions,
 * several = 3 each, at most 4 units) or { mode: 'practice', bookId } for free practice in one book.
 * Resolves to null when there is nothing to ask.
 */
export async function buildSession({ mode = 'due', unitIds = [], bookId = null, now = Date.now() } = {}) {
  const overview = await getOverview({ now });
  const everything = [...overview.due, ...overview.upcoming, ...overview.mastered];
  const store = loadStore();

  let chosen;
  let perUnit;
  let total;
  if (mode === 'practice') {
    chosen = shuffle(everything.filter((u) => u.bookId === bookId));
    perUnit = 2;
    total = PRACTICE_SIZE;
  } else {
    const wanted = unitIds.length ? unitIds : overview.due.map((u) => u.id);
    chosen = wanted.map((id) => everything.find((u) => u.id === id)).filter(Boolean).slice(0, MIXED_MAX_UNITS);
    perUnit = chosen.length === 1 ? REVIEW_SIZE : MIXED_PER_UNIT;
    total = Infinity;
  }
  if (!chosen.length) return null;

  const items = [];
  const units = {};
  for (const u of chosen) {
    if (items.length >= total) break;
    const bank = await loadBank(u.bookId);
    const lesson = (await loadLessonsFor(u.bookId, u.from)).find((l) => l.id === u.id) || null;
    const picked = pickQuestions(usableQuestions(bank, u.id), Math.min(perUnit, total - items.length), store.units[u.id]?.seen);
    if (!picked.length) continue;
    units[u.id] = {
      id: u.id, bookId: u.bookId, bookName: u.bookName, ref: u.ref, title: u.title,
      stage: u.stage, label: u.label,
      takeaways: lesson?.takeaways || [],
      keyVerse: lesson?.keyVerse || null
    };
    for (const q of picked) items.push(toItem(q, u, u.bookId));
  }
  if (!items.length) return null;

  // Spread units through the session instead of asking one lesson's questions back to back.
  const mixed = mode === 'due' && chosen.length > 1 ? shuffle(items) : items;
  return {
    mode,
    id: `${mode}-${now}`,
    items: mixed,
    units,
    title: mode === 'practice'
      ? `${chosen[0].bookName} practice`
      : (Object.keys(units).length === 1 ? Object.values(units)[0].ref : 'Today’s review'),
    remainingDue: mode === 'due' ? Math.max(0, overview.due.length - Object.keys(units).length) : 0
  };
}

/* ---------------------------------------------------------------- verse shown after an answer */
const CROSS_CHAPTER = /\d+:\d+\s*[–-]\s*\d+:\d+/;
const VERSE_TAIL = /(\d+):(\d+)(?:\s*[–-]\s*(\d+))?\s*$/;
const MAX_VERSES = 4;

/** KJV text for a reference like "Mark 1:12" or "Mark 1:6-8"; null for longer or cross-chapter passages. */
export async function getVerse(bookId, ref) {
  const text = String(ref || '');
  if (CROSS_CHAPTER.test(text)) return null;
  const m = VERSE_TAIL.exec(text);
  if (!m) return null;
  const chapter = Number(m[1]);
  const from = Number(m[2]);
  const to = m[3] ? Number(m[3]) : from;
  if (to < from || to - from + 1 > MAX_VERSES) return null;
  const ch = await loadChapter(bookId, chapter);
  if (!ch) return null;
  const verses = ch.verses.slice(from - 1, to);
  if (!verses.length || verses.some((v) => !v)) return null;
  return { ref: text, text: verses.join(' ') };
}

/* ---------------------------------------------------------------- results */
/**
 * Scores a finished session. `answers` maps item index -> chosen option index.
 * Scheduled reviews update each unit's schedule; practice never does.
 */
export function recordResult(session, answers, { now = Date.now() } = {}) {
  const perUnit = {};
  session.items.forEach((item, i) => {
    const u = perUnit[item.lessonId] || (perUnit[item.lessonId] = { correct: 0, total: 0, keys: [] });
    u.total += 1;
    u.keys.push(item.key);
    if (answers[i] === item.answer) u.correct += 1;
  });

  const store = loadStore();
  const results = Object.entries(perUnit).map(([id, s]) => {
    const unit = session.units[id];
    const pct = Math.round((s.correct / s.total) * 100);
    const passed = pct >= PASS_PCT;
    let nextStage = unit.stage;
    let nextDueAt = null;

    if (session.mode === 'due') {
      const prev = store.units[id] || {};
      nextStage = passed ? unit.stage + 1 : unit.stage;
      nextDueAt = nextStage >= INTERVAL_DAYS.length
        ? null
        : now + (passed ? INTERVAL_DAYS[nextStage] : 1) * DAY;
      store.units[id] = {
        stage: nextStage,
        dueAt: nextDueAt,
        lastAt: now,
        lastPct: pct,
        seen: [...(prev.seen || []), ...s.keys].slice(-SEEN_CAP)
      };
    }
    return {
      id, title: unit.title, ref: unit.ref, bookId: unit.bookId,
      correct: s.correct, total: s.total, pct, passed,
      mastered: session.mode === 'due' && nextStage >= INTERVAL_DAYS.length,
      nextLabel: session.mode === 'due' ? labelFor(nextStage) : null,
      nextDueAt,
      takeaways: unit.takeaways,
      keyVerse: unit.keyVerse
    };
  });

  if (session.mode === 'due') saveStore(store);

  const correct = results.reduce((n, r) => n + r.correct, 0);
  const total = results.reduce((n, r) => n + r.total, 0);
  return { mode: session.mode, correct, total, pct: total ? Math.round((correct / total) * 100) : 0, results };
}