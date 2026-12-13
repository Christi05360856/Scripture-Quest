/**
 * ScriptureQuest v2 — reading progress (this device).
 * Stored locally for now; syncing it to the account belongs to the backend phase, and the shape
 * below ({ read: { bookId: [chapters] }, last, size }) is what that sync will carry.
 */
import { getBook } from './bible/books.js';

const KEY = 'sq_v2_reading';
const SIZES = ['sm', 'md', 'lg', 'xl'];

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') return { read: raw.read || {}, at: raw.at || {}, last: raw.last || null, size: SIZES.includes(raw.size) ? raw.size : 'md' };
  } catch (_) { /* corrupt value: start fresh */ }
  return { read: {}, at: {}, last: null, size: 'md' };
}

function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ...state })); } catch (_) { /* storage unavailable */ }
  window.dispatchEvent(new CustomEvent('sq:reading-changed'));
}

export function chaptersRead(bookId) {
  const book = getBook(bookId);
  const list = load().read[bookId] || [];
  return book ? list.filter((c) => Number.isInteger(c) && c >= 1 && c <= book.chapters) : [];
}

export const isRead = (bookId, chapter) => chaptersRead(bookId).includes(chapter);
export const readCount = (bookId) => chaptersRead(bookId).length;

export function markRead(bookId, chapter) {
  const book = getBook(bookId);
  if (!book || chapter < 1 || chapter > book.chapters) return false;
  const s = load();
  const set = new Set(s.read[bookId] || []);
  set.add(chapter);
  s.read[bookId] = [...set].sort((a, b) => a - b);
  // First time this chapter was finished; Revision schedules its 1 / 7 / 30-day reviews from it.
  const key = `${bookId}:${chapter}`;
  if (!s.at[key]) s.at[key] = Date.now();
  s.last = { book: bookId, chapter, at: Date.now() };
  save(s);
  return true;
}

export function unmarkRead(bookId, chapter) {
  const s = load();
  s.read[bookId] = (s.read[bookId] || []).filter((c) => c !== chapter);
  delete s.at[`${bookId}:${chapter}`];
  save(s);
}

/** When this chapter was first finished (ms), or 0 when unknown (read before dates were recorded). */
export const readAtFor = (bookId, chapter) => Number(load().at[`${bookId}:${chapter}`]) || 0;

export function setLast(bookId, chapter) {
  const s = load();
  s.last = { book: bookId, chapter, at: Date.now() };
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