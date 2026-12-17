/**
 * ScriptureQuest v2 — Revision / Learn Review data layer
 *
 * CONFIRMED PRODUCT RULES:
 *  - Exactly TWO scheduled reviews per book journey: Day 7 and Day 30.
 *  - Journey anchor: starting an individual book in Learn (`startedAt`).
 *  - NO Day 1, NO Day 2, NO 3rd scheduled review.
 *  - NO next-day rescheduling after a failed review.
 *  - Day 30 stays anchored to `startedAt` even if Day 7 is missed or failed.
 *  - Missed/failed Day 30 enters `incomplete_needs_review` (never auto-mastered).
 *  - Exclusive Learn Review question pool: `SEQUENCE` and `ABSENCE` only.
 */
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from './firebase/config.js';
import { BOOKS, getBook } from './bible/books.js';
import { chaptersRead, journeyStartFor, syncLearningProgressWithServer } from './reading-store-v2.js';
import { loadLessonsFor, loadChapter } from './bible-source-v2.js';
import { FUNCTIONS } from './utils/constants.js';
import { isDemo } from './demo-v2.js';

export const INTERVAL_DAYS = [7, 30];
export const PASS_PCT = 60;
export const REVIEW_SIZE = 5;       // questions when reviewing a single unit/book
export const MIXED_PER_UNIT = 3;    // questions per unit when reviewing several at once
export const MIXED_MAX_UNITS = 4;
export const PRACTICE_SIZE = 8;

export const LEARN_REVIEW_TYPES = new Set(['SEQUENCE', 'ABSENCE']);

const KEY = 'sq_v2_revision';
const DAY = 86400000;
const SEEN_CAP = 40;

let _getDueReviewsFn = null;
let _submitReviewFn = null;

function getDueFn() {
  if (!_getDueReviewsFn) _getDueReviewsFn = httpsCallable(functions, FUNCTIONS.GET_DUE_REVIEWS);
  return _getDueReviewsFn;
}

function getSubmitFn() {
  if (!_submitReviewFn) _submitReviewFn = httpsCallable(functions, FUNCTIONS.SUBMIT_REVIEW);
  return _submitReviewFn;
}

function canUseServer() {
  try {
    return Boolean(!isDemo() && auth?.currentUser?.uid);
  } catch (_) {
    return false;
  }
}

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
    return {};
  }
}

/**
 * Exclusive Learn Review pool: approved SEQUENCE and ABSENCE questions only.
 * Never admits EXACT_WORDING or Daily Quiz types.
 */
export function usableQuestions(bank, lessonId) {
  const list = bank?.[lessonId]?.questions;
  if (!Array.isArray(list)) return [];
  return list.filter((q) => q
    && LEARN_REVIEW_TYPES.has(q.questionType)
    && Array.isArray(q.options) && q.options.length >= 2
    && Number.isInteger(q.correctAnswer) && q.correctAnswer >= 0 && q.correctAnswer < q.options.length);
}

function allBookQuestions(bank) {
  const out = [];
  for (const [lessonId, lessonObj] of Object.entries(bank || {})) {
    const qs = usableQuestions(bank, lessonId);
    for (const q of qs) {
      out.push({ ...q, _lessonId: lessonId, _ref: q.verseReference || lessonObj?.passageRef || '' });
    }
  }
  return out;
}

/* ---------------------------------------------------------------- saved schedule (local mirror) */
function loadStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object' && raw.journeys && typeof raw.journeys === 'object') {
      return { journeys: raw.journeys };
    }
  } catch (_) { /* corrupt value: start fresh */ }
  return { journeys: {} };
}

function saveStore(store) {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 2, ...store })); } catch (_) { /* storage unavailable */ }
  try { window.dispatchEvent(new CustomEvent('sq:revision-changed')); } catch (_) { /* no window in tests */ }
}

export function evaluateJourneySchedule(bookId, startedAt, rec = {}, now = Date.now()) {
  const day7DueAt = startedAt + INTERVAL_DAYS[0] * DAY;
  const day30DueAt = startedAt + INTERVAL_DAYS[1] * DAY;
  const day7 = rec?.day7 || null;
  const day30 = rec?.day30 || null;

  let day7Status;
  if (day7?.status === 'passed') day7Status = 'passed';
  else if (day7?.status === 'failed') day7Status = 'failed';
  else if (now >= day30DueAt) day7Status = 'missed';
  else if (now >= day7DueAt) day7Status = 'due';
  else day7Status = 'upcoming';

  let day30Status;
  if (day30?.status === 'passed') day30Status = 'passed';
  else if (day30?.status === 'failed') day30Status = 'failed';
  else if (now >= day30DueAt) day30Status = 'due';
  else day30Status = 'upcoming';

  let dueCheckpoint = null;
  if (day30Status === 'due') dueCheckpoint = 'day30';
  else if (day7Status === 'due') dueCheckpoint = 'day7';

  let status;
  let nextDueAt = null;
  let label;

  if (day30Status === 'passed') {
    status = 'mastered';
    label = 'Completed';
  } else if (day30Status === 'failed') {
    status = 'incomplete';
    label = 'Incomplete · Needs Review';
  } else if (dueCheckpoint === 'day30') {
    status = 'due';
    label = 'Day 30 review';
    nextDueAt = day30DueAt;
  } else if (dueCheckpoint === 'day7') {
    status = 'due';
    label = 'Day 7 review';
    nextDueAt = day7DueAt;
  } else if (day7Status === 'failed') {
    status = 'incomplete';
    label = 'Day 7 incomplete · Day 30 ahead';
    nextDueAt = day30DueAt;
  } else if (day7Status === 'upcoming') {
    status = 'upcoming';
    label = 'Day 7 review';
    nextDueAt = day7DueAt;
  } else {
    status = 'upcoming';
    label = 'Day 30 review';
    nextDueAt = day30DueAt;
  }

  return {
    bookId,
    startedAt,
    day7DueAt,
    day30DueAt,
    day7Status,
    day30Status,
    dueCheckpoint,
    status,
    dueAt: nextDueAt,
    label,
    day7,
    day30
  };
}

function describeJourney(book, startedAt, rec, questionCount, now) {
  const evald = evaluateJourneySchedule(book.id, startedAt, rec, now);
  const lastAt = Math.max(rec?.day7?.submittedAtMs || 0, rec?.day30?.submittedAtMs || 0);
  const lastPct = rec?.day30?.pct ?? rec?.day7?.pct ?? null;

  return {
    id: book.id,
    bookId: book.id,
    bookName: book.name,
    ref: book.name,
    title: `Started ${new Date(startedAt).toLocaleDateString()}`,
    from: 1,
    startedAt,
    day7DueAt: evald.day7DueAt,
    day30DueAt: evald.day30DueAt,
    day7Status: evald.day7Status,
    day30Status: evald.day30Status,
    checkpoint: evald.dueCheckpoint,
    label: evald.label,
    dueAt: evald.dueAt,
    lastAt,
    lastPct,
    questionCount,
    minutes: Math.max(1, Math.round(Math.min(questionCount, REVIEW_SIZE) * 0.5)),
    status: evald.status
  };
}

/**
 * Everything the Revision home needs:
 * { hasReading, due[], upcoming[], incomplete[], mastered[], practice[], nextDueAt }
 */
export async function getOverview({ now = Date.now() } = {}) {
  if (canUseServer()) {
    try {
      await syncLearningProgressWithServer();
      const serverRes = await getDueFn()({});
      const sData = serverRes?.data;
      if (sData) {
        const store = loadStore();
        const mergeList = (arr = []) => {
          for (const j of arr) {
            store.journeys[j.bookId] = {
              ...(store.journeys[j.bookId] || {}),
              startedAt: j.startedAtMs,
              day7: j.day7 || null,
              day30: j.day30 || null
            };
          }
        };
        mergeList(sData.due);
        mergeList(sData.upcoming);
        mergeList(sData.incomplete);
        mergeList(sData.completed);
        saveStore(store);
      }
    } catch (_) { /* fall back cleanly to local mirror */ }
  }

  const store = loadStore();
  const described = [];
  let hasAnyStarted = false;

  for (const book of BOOKS) {
    const startedAt = journeyStartFor(book.id) || store.journeys[book.id]?.startedAt || 0;
    const readChapters = chaptersRead(book.id);
    if (!startedAt && !readChapters.length) continue;

    hasAnyStarted = true;
    const effectiveStart = startedAt || now;
    const bank = await loadBank(book.id);
    const qs = allBookQuestions(bank);
    if (qs.length < 2) continue;

    described.push(describeJourney(book, effectiveStart, store.journeys[book.id], qs.length, now));
  }

  const due = described.filter((u) => u.status === 'due').sort((a, b) => a.dueAt - b.dueAt);
  const upcoming = described.filter((u) => u.status === 'upcoming').sort((a, b) => a.dueAt - b.dueAt);
  const incomplete = described.filter((u) => u.status === 'incomplete').sort((a, b) => b.lastAt - a.lastAt);
  const mastered = described.filter((u) => u.status === 'mastered').sort((a, b) => b.lastAt - a.lastAt);

  const practice = described.map((u) => ({ bookId: u.bookId, name: u.bookName, units: u.questionCount }));

  return {
    hasReading: hasAnyStarted,
    due,
    upcoming,
    incomplete,
    mastered,
    practice,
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

function shuffledOptions(q) {
  const order = q.options.map((_, i) => i);
  const orderMatters = q.options.some((o) => /\b(above|both of|all of|none of)\b/i.test(o));
  const idx = orderMatters ? order : shuffle(order);
  return { options: idx.map((i) => q.options[i]), answer: idx.indexOf(q.correctAnswer) };
}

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

function toItem(q, unit) {
  const { options, answer } = shuffledOptions(q);
  return {
    key: q.id,
    lessonId: unit.id,
    bookId: unit.bookId,
    question: q.question,
    options,
    answer,
    ref: q._ref || unit.ref,
    type: q.questionType || '',
    difficulty: q.difficultyLevel || ''
  };
}

/**
 * Builds a review or unscheduled practice session.
 * Opening a session never advances or mutates schedule state.
 */
export async function buildSession({ mode = 'due', unitIds = [], bookId = null, now = Date.now() } = {}) {
  const overview = await getOverview({ now });
  const everything = [...overview.due, ...overview.incomplete, ...overview.upcoming, ...overview.mastered];
  const store = loadStore();

  let chosen;
  let perUnit;
  if (mode === 'practice') {
    const target = everything.find((u) => u.bookId === bookId) || (bookId && getBook(bookId) ? {
      id: bookId,
      bookId,
      bookName: getBook(bookId).name,
      ref: getBook(bookId).name,
      title: 'Practice',
      label: 'Practice',
      checkpoint: null
    } : null);
    chosen = target ? [target] : [];
    perUnit = PRACTICE_SIZE;
  } else {
    const wanted = unitIds.length ? unitIds : overview.due.map((u) => u.id);
    chosen = wanted.map((id) => everything.find((u) => u.id === id)).filter(Boolean).slice(0, MIXED_MAX_UNITS);
    perUnit = chosen.length === 1 ? REVIEW_SIZE : MIXED_PER_UNIT;
  }
  if (!chosen.length) return null;

  const items = [];
  const units = {};
  for (const u of chosen) {
    const bank = await loadBank(u.bookId);
    const pool = allBookQuestions(bank);
    const picked = pickQuestions(pool, perUnit, store.journeys[u.bookId]?.seen);
    if (!picked.length) continue;

    const lessons = await loadLessonsFor(u.bookId, 1).catch(() => []);
    units[u.id] = {
      id: u.id,
      bookId: u.bookId,
      bookName: u.bookName,
      ref: u.ref,
      title: u.title,
      startedAt: u.startedAt,
      checkpoint: u.checkpoint,
      label: u.label,
      takeaways: lessons?.[0]?.takeaways || [],
      keyVerse: lessons?.[0]?.keyVerse || null
    };
    for (const q of picked) items.push(toItem(q, u));
  }
  if (!items.length) return null;

  const mixed = mode === 'due' && chosen.length > 1 ? shuffle(items) : items;
  return {
    mode,
    id: `${mode}-${now}`,
    items: mixed,
    units,
    title: mode === 'practice'
      ? `${chosen[0].bookName} practice`
      : (Object.keys(units).length === 1 ? Object.values(units)[0].bookName : 'Today’s review'),
    remainingDue: mode === 'due' ? Math.max(0, overview.due.length - Object.keys(units).length) : 0
  };
}

/* ---------------------------------------------------------------- verse shown after an answer */
const CROSS_CHAPTER = /\d+:\d+\s*[–-]\s*\d+:\d+/;
const VERSE_TAIL = /(\d+):(\d+)(?:\s*[–-]\s*(\d+))?\s*$/;
const MAX_VERSES = 4;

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
 * Scores a finished session.
 *  - Only a valid submitted `due` review updates Day 7 or Day 30.
 *  - Never creates Day 1/2, never adds a 3rd scheduled review, and never reschedules next-day.
 *  - Day 30 failed => incomplete_needs_review (never auto-mastered).
 *  - Practice never mutates schedule.
 */
export async function recordResult(session, answers, { now = Date.now() } = {}) {
  const perUnit = {};
  session.items.forEach((item, i) => {
    const u = perUnit[item.lessonId] || (perUnit[item.lessonId] = {
      correct: 0,
      total: 0,
      keys: [],
      answers: {}
    });
    u.answers[String(u.total)] = answers[i];
    u.total += 1;
    u.keys.push(item.key);
    if (answers[i] === item.answer) u.correct += 1;
  });

  const store = loadStore();
  const results = [];

  for (const [id, s] of Object.entries(perUnit)) {
    const unit = session.units[id];
    const pct = Math.round((s.correct / s.total) * 100);
    const passed = pct >= PASS_PCT;
    const checkpoint = unit.checkpoint;

    let mastered = false;
    let incompleteNeedsReview = false;
    let nextLabel = null;
    let nextDueAt = null;

    if (session.mode === 'due' && (checkpoint === 'day7' || checkpoint === 'day30')) {
      const prev = store.journeys[id] || { startedAt: unit.startedAt || now };
      let serverRes = null;

      if (canUseServer()) {
        serverRes = await getSubmitFn()({
          bookId: unit.bookId,
          checkpoint,
          questionIds: s.keys,
          answers: s.answers,
          mode: 'due',
          isMixed: Object.keys(session.units || {}).length > 1
        });
      }

      const srv = serverRes?.data;
      const resolvedPct = typeof srv?.pct === 'number' ? srv.pct : pct;
      const resolvedPassed = typeof srv?.passed === 'boolean' ? srv.passed : passed;
      const resolvedCorrect = typeof srv?.correct === 'number' ? srv.correct : s.correct;

      const rec = {
        status: resolvedPassed ? 'passed' : 'failed',
        score: resolvedCorrect,
        totalQuestions: s.total,
        pct: resolvedPct,
        submittedAtMs: now
      };
      const updated = {
        ...prev,
        startedAt: prev.startedAt || unit.startedAt || now,
        [checkpoint]: rec,
        seen: [...(prev.seen || []), ...s.keys].slice(-SEEN_CAP)
      };
      store.journeys[id] = updated;

      const evald = evaluateJourneySchedule(id, updated.startedAt, updated, now);
      mastered = srv?.overallStatus ? srv.overallStatus === 'completed' : evald.status === 'mastered';
      incompleteNeedsReview = srv?.overallStatus ? srv.overallStatus === 'incomplete_needs_review' : evald.status === 'incomplete';
      nextDueAt = evald.dueAt;
      nextLabel = evald.label;
    }

    results.push({
      id,
      title: unit.bookName,
      ref: unit.ref,
      bookId: unit.bookId,
      checkpoint,
      correct: s.correct,
      total: s.total,
      pct,
      passed,
      mastered,
      incompleteNeedsReview,
      nextLabel,
      nextDueAt,
      takeaways: unit.takeaways,
      keyVerse: unit.keyVerse
    });
  }

  if (session.mode === 'due') saveStore(store);

  const correct = results.reduce((n, r) => n + r.correct, 0);
  const total = results.reduce((n, r) => n + r.total, 0);
  return {
    mode: session.mode,
    correct,
    total,
    pct: total ? Math.round((correct / total) * 100) : 0,
    results
  };
}
