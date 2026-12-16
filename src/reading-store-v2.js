/**
 * ScriptureQuest v2 — reading progress & book-journey persistence.
 *
 * Keeps fast synchronous localStorage state for offline UX, and syncs
 * monotonically with the server (`saveLearningProgress` / `getLearningProgress`)
 * when signed into a real Firebase account.
 */
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from './firebase/config.js';
import { getBook } from './bible/books.js';
import { FUNCTIONS } from './utils/constants.js';
import { isDemo } from './demo-v2.js';

const KEY = 'sq_v2_reading';
const SIZES = ['sm', 'md', 'lg', 'xl'];

let _saveProgressFn = null;
let _getProgressFn = null;
let _syncTimer = null;

function getSaveFn() {
  if (!_saveProgressFn) _saveProgressFn = httpsCallable(functions, FUNCTIONS.SAVE_LEARNING_PROGRESS);
  return _saveProgressFn;
}

function getLoadFn() {
  if (!_getProgressFn) _getProgressFn = httpsCallable(functions, FUNCTIONS.GET_LEARNING_PROGRESS);
  return _getProgressFn;
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        read: raw.read || {},
        at: raw.at || {},
        last: raw.last || null,
        size: SIZES.includes(raw.size) ? raw.size : 'md',
        journeys: raw.journeys && typeof raw.journeys === 'object' ? raw.journeys : {},
        updatedAt: Number(raw.updatedAt) || 0
      };
    }
  } catch (_) { /* corrupt value: start fresh */ }
  return { read: {}, at: {}, last: null, size: 'md', journeys: {}, updatedAt: 0 };
}

function save(state, { sync = true } = {}) {
  const next = { v: 2, ...state, updatedAt: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (_) { /* storage unavailable */ }
  try { window.dispatchEvent(new CustomEvent('sq:reading-changed')); } catch (_) { /* optional */ }
  if (sync) scheduleServerSync();
}

function canSyncServer() {
  try {
    return Boolean(!isDemo() && auth?.currentUser?.uid);
  } catch (_) {
    return false;
  }
}

export function scheduleServerSync() {
  if (!canSyncServer()) return;
  if (_syncTimer) clearTimeout(_syncTimer);
  _syncTimer = setTimeout(() => {
    pushLearningProgressToServer().catch(() => {});
  }, 600);
}

export async function pushLearningProgressToServer() {
  if (!canSyncServer()) return null;
  const s = load();
  const journeyStarts = {};
  for (const [bookId, j] of Object.entries(s.journeys || {})) {
    if (j && typeof j.startedAt === 'number' && j.startedAt > 0) {
      journeyStarts[bookId] = j.startedAt;
    }
  }
  const checkin = getLearnCheckinToday();
  const res = await getSaveFn()({
    read: s.read,
    at: s.at,
    last: s.last,
    size: s.size,
    journeyStarts,
    checkin,
    clientUpdatedAtMs: s.updatedAt || Date.now()
  });
  if (res?.data) applyServerProgress(res.data);
  return res?.data || null;
}

export async function syncLearningProgressWithServer() {
  if (!canSyncServer()) return null;
  try {
    const res = await getLoadFn()({});
    const server = res?.data;
    if (server) applyServerProgress(server);
    return server || null;
  } catch (err) {
    console.warn('[Reading] Server sync skipped:', err?.message || err);
    return null;
  }
}

function applyServerProgress(server) {
  const local = load();
  const mergedRead = { ...local.read };
  for (const [bookId, chapters] of Object.entries(server.read || {})) {
    const set = new Set([...(mergedRead[bookId] || []), ...(Array.isArray(chapters) ? chapters : [])]);
    mergedRead[bookId] = [...set].sort((a, b) => a - b);
  }

  const mergedAt = { ...local.at };
  for (const [k, ts] of Object.entries(server.at || {})) {
    if (typeof ts === 'number' && ts > 0) {
      mergedAt[k] = mergedAt[k] ? Math.min(mergedAt[k], ts) : ts;
    }
  }

  const mergedJourneys = { ...local.journeys };
  for (const [bookId, j] of Object.entries(server.journeys || {})) {
    if (!j || typeof j.startedAtMs !== 'number') continue;
    const localStart = mergedJourneys[bookId]?.startedAt;
    mergedJourneys[bookId] = {
      ...(mergedJourneys[bookId] || {}),
      startedAt: localStart ? Math.min(localStart, j.startedAtMs) : j.startedAtMs
    };
  }

  const serverLastAt = Number(server.last?.at) || 0;
  const localLastAt = Number(local.last?.at) || 0;
  const mergedLast = serverLastAt >= localLastAt ? (server.last || local.last) : local.last;
  const mergedSize = (Number(server.serverUpdatedAtMs) || 0) >= (local.updatedAt || 0)
    ? (SIZES.includes(server.size) ? server.size : local.size)
    : local.size;

  save({
    read: mergedRead,
    at: mergedAt,
    last: mergedLast,
    size: mergedSize,
    journeys: mergedJourneys
  }, { sync: false });
}

export function chaptersRead(bookId) {
  const book = getBook(bookId);
  const list = load().read[bookId] || [];
  return book ? list.filter((c) => Number.isInteger(c) && c >= 1 && c <= book.chapters) : [];
}

export const isRead = (bookId, chapter) => chaptersRead(bookId).includes(chapter);
export const readCount = (bookId) => chaptersRead(bookId).length;

/**
 * Records the canonical start timestamp for an individual book's Learn journey
 * (only set once when the user first starts that book in Learn).
 */
export function startBookJourney(bookId, startedAtMs = Date.now()) {
  const book = getBook(bookId);
  if (!book) return 0;
  const s = load();
  if (s.journeys[bookId]?.startedAt) {
    return s.journeys[bookId].startedAt;
  }
  s.journeys[bookId] = { startedAt: startedAtMs };
  save(s);
  return startedAtMs;
}

export function journeyStartFor(bookId) {
  const s = load();
  const explicit = Number(s.journeys?.[bookId]?.startedAt) || 0;
  if (explicit > 0) return explicit;
  // Fallback for legacy local reading before journeys map existed: earliest chapter timestamp
  let earliest = 0;
  for (const [k, ts] of Object.entries(s.at || {})) {
    if (k.startsWith(`${bookId}:`) && Number(ts) > 0) {
      earliest = earliest ? Math.min(earliest, Number(ts)) : Number(ts);
    }
  }
  return earliest;
}

export function markRead(bookId, chapter) {
  const book = getBook(bookId);
  if (!book || chapter < 1 || chapter > book.chapters) return false;
  const s = load();
  const now = Date.now();
  const set = new Set(s.read[bookId] || []);
  set.add(chapter);
  s.read[bookId] = [...set].sort((a, b) => a - b);
  const key = `${bookId}:${chapter}`;
  if (!s.at[key]) s.at[key] = now;
  if (!s.journeys[bookId]?.startedAt) {
    s.journeys[bookId] = { startedAt: now };
  }
  s.last = { book: bookId, chapter, at: now };
  save(s);
  return true;
}

export function unmarkRead(bookId, chapter) {
  const s = load();
  s.read[bookId] = (s.read[bookId] || []).filter((c) => c !== chapter);
  delete s.at[`${bookId}:${chapter}`];
  save(s);
}

/** When this chapter was first finished (ms), or 0 when unknown. */
export const readAtFor = (bookId, chapter) => Number(load().at[`${bookId}:${chapter}`]) || 0;

export function setLast(bookId, chapter) {
  const s = load();
  const now = Date.now();
  if (getBook(bookId) && !s.journeys[bookId]?.startedAt) {
    s.journeys[bookId] = { startedAt: now };
  }
  s.last = { book: bookId, chapter, at: now };
  save(s);
}

export const getLast = () => load().last;
export const getFontSize = () => load().size;
export function setFontSize(size) {
  if (!SIZES.includes(size)) return;
  const s = load();
  s.size = size;
  save(s);
}
export const FONT_SIZES = SIZES;

export const totalChaptersRead = () => Object.keys(load().read).reduce((n, id) => n + chaptersRead(id).length, 0);

/** For Home's reading card: the book in progress (or `fallbackBook`), how far through it, and where to resume. */
export function readingSummary(fallbackBookId = 'mark') {
  const last = getLast();
  const book = getBook(last?.book) || getBook(fallbackBookId) || getBook('mark');
  const done = readCount(book.id);
  const resumeChapter = last?.book === book.id
    ? Math.min(book.chapters, done >= book.chapters ? book.chapters : Math.max(1, last.chapter + (isRead(book.id, last.chapter) ? 1 : 0)))
    : Math.min(book.chapters, done + 1);
  return { bookId: book.id, book: book.name, total: book.chapters, done, day: resumeChapter, pct: Math.round((done / book.chapters) * 100) };
}

/* ---------- daily honesty check-in (Learn) ---------- */
const CHECKIN_KEY = 'sq_v2_learn_checkin';

function localDayKey(d = new Date()) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Returns today's check-in record or null if the user has not answered yet today. */
export function getLearnCheckinToday() {
  try {
    const raw = JSON.parse(localStorage.getItem(CHECKIN_KEY) || 'null');
    if (raw && typeof raw === 'object' && raw.day === localDayKey()) {
      return { day: raw.day, answer: raw.answer === 'yes' ? 'yes' : 'no', at: Number(raw.at) || 0 };
    }
  } catch (_) { /* corrupt: treat as unanswered */ }
  return null;
}

/** Persist today's answer. answer must be 'yes' | 'no'. */
export function saveLearnCheckin(answer) {
  const value = answer === 'yes' ? 'yes' : 'no';
  const record = { day: localDayKey(), answer: value, at: Date.now() };
  try { localStorage.setItem(CHECKIN_KEY, JSON.stringify(record)); } catch (_) { /* storage unavailable */ }
  try { window.dispatchEvent(new CustomEvent('sq:learn-checkin', { detail: record })); } catch (_) { /* optional */ }
  scheduleServerSync();
  return record;
}
