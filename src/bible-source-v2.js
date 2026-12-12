/**
 * ScriptureQuest v2 — where the Bible text and key lessons come from.
 *
 * Each book is its own file and is loaded only when someone opens it:
 *   src/bible/kjv/<book-id>.js      KJV text   default[chapter - 1][verse - 1]
 *   src/bible/lessons/<book-id>.js  key lessons built from the v1 study cards
 * Vite discovers the files with import.meta.glob, so adding or replacing a book needs no import line.
 */
import { getBook } from './bible/books.js';

let kjvFiles = {};
let lessonFiles = {};
try { kjvFiles = import.meta.glob('./bible/kjv/*.js'); } catch (_) { /* not running under Vite (tests) */ }
try { lessonFiles = import.meta.glob('./bible/lessons/*.js'); } catch (_) { /* not running under Vite (tests) */ }

/** Tests (and storybook-style previews) can supply their own loaders. */
export function __setSources({ kjv, lessons } = {}) {
  if (kjv) { kjvFiles = kjv; textCache.clear(); }
  if (lessons) { lessonFiles = lessons; lessonCache.clear(); }
}

const textCache = new Map();
const lessonCache = new Map();

export function isBookAvailable(id) {
  return Boolean(kjvFiles[`./bible/kjv/${id}.js`]);
}

async function loadBookText(id) {
  if (textCache.has(id)) return textCache.get(id);
  const loader = kjvFiles[`./bible/kjv/${id}.js`];
  if (!loader) return null;
  const mod = await loader();
  textCache.set(id, mod.default);
  return mod.default;
}

/** { book, chapter, verses: string[] } or null when the text is not available. */
export async function loadChapter(bookId, chapter) {
  const book = getBook(bookId);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  const text = await loadBookText(bookId);
  const verses = text?.[chapter - 1];
  return Array.isArray(verses) && verses.length ? { book, chapter, verses } : null;
}

/** Key lessons (study cards) whose passage covers this chapter. Never throws: lessons are a bonus. */
export async function loadLessonsFor(bookId, chapter) {
  try {
    if (!lessonCache.has(bookId)) {
      const loader = lessonFiles[`./bible/lessons/${bookId}.js`];
      lessonCache.set(bookId, loader ? (await loader()).default : []);
    }
    return lessonCache.get(bookId).filter((l) => l.from <= chapter && chapter <= l.to);
  } catch (_) {
    return [];
  }
}
