/**
 * ScriptureQuest v2 — Bible book registry (66 books, KJV order).
 * `chapters` are the standard counts (1,189 in total). `group` drives the sections on the Learn screen.
 */
const B = (id, name, short, testament, group, chapters) => ({ id, name, short, testament, group, chapters });

export const GROUPS = {
  law: 'The Law', history: 'History', wisdom: 'Poetry & Wisdom', major: 'Major Prophets', minor: 'Minor Prophets',
  gospels: 'Gospels', acts: 'Acts', paul: 'Letters from Paul', general: 'General Letters', prophecy: 'Prophecy'
};

export const BOOKS = [
  B('genesis', 'Genesis', 'Gen', 'OT', 'law', 50), B('exodus', 'Exodus', 'Exo', 'OT', 'law', 40),
  B('leviticus', 'Leviticus', 'Lev', 'OT', 'law', 27), B('numbers', 'Numbers', 'Num', 'OT', 'law', 36),
  B('deuteronomy', 'Deuteronomy', 'Deu', 'OT', 'law', 34),
  B('joshua', 'Joshua', 'Jos', 'OT', 'history', 24), B('judges', 'Judges', 'Jdg', 'OT', 'history', 21),
  B('ruth', 'Ruth', 'Rut', 'OT', 'history', 4), B('1-samuel', '1 Samuel', '1Sa', 'OT', 'history', 31),
  B('2-samuel', '2 Samuel', '2Sa', 'OT', 'history', 24), B('1-kings', '1 Kings', '1Ki', 'OT', 'history', 22),
  B('2-kings', '2 Kings', '2Ki', 'OT', 'history', 25), B('1-chronicles', '1 Chronicles', '1Ch', 'OT', 'history', 29),
  B('2-chronicles', '2 Chronicles', '2Ch', 'OT', 'history', 36), B('ezra', 'Ezra', 'Ezr', 'OT', 'history', 10),
  B('nehemiah', 'Nehemiah', 'Neh', 'OT', 'history', 13), B('esther', 'Esther', 'Est', 'OT', 'history', 10),
  B('job', 'Job', 'Job', 'OT', 'wisdom', 42), B('psalms', 'Psalms', 'Psa', 'OT', 'wisdom', 150),
  B('proverbs', 'Proverbs', 'Pro', 'OT', 'wisdom', 31), B('ecclesiastes', 'Ecclesiastes', 'Ecc', 'OT', 'wisdom', 12),
  B('song-of-solomon', 'Song of Solomon', 'Son', 'OT', 'wisdom', 8),
  B('isaiah', 'Isaiah', 'Isa', 'OT', 'major', 66), B('jeremiah', 'Jeremiah', 'Jer', 'OT', 'major', 52),
  B('lamentations', 'Lamentations', 'Lam', 'OT', 'major', 5), B('ezekiel', 'Ezekiel', 'Eze', 'OT', 'major', 48),
  B('daniel', 'Daniel', 'Dan', 'OT', 'major', 12),
  B('hosea', 'Hosea', 'Hos', 'OT', 'minor', 14), B('joel', 'Joel', 'Joe', 'OT', 'minor', 3),
  B('amos', 'Amos', 'Amo', 'OT', 'minor', 9), B('obadiah', 'Obadiah', 'Oba', 'OT', 'minor', 1),
  B('jonah', 'Jonah', 'Jon', 'OT', 'minor', 4), B('micah', 'Micah', 'Mic', 'OT', 'minor', 7),
  B('nahum', 'Nahum', 'Nah', 'OT', 'minor', 3), B('habakkuk', 'Habakkuk', 'Hab', 'OT', 'minor', 3),
  B('zephaniah', 'Zephaniah', 'Zep', 'OT', 'minor', 3), B('haggai', 'Haggai', 'Hag', 'OT', 'minor', 2),
  B('zechariah', 'Zechariah', 'Zec', 'OT', 'minor', 14), B('malachi', 'Malachi', 'Mal', 'OT', 'minor', 4),
  B('matthew', 'Matthew', 'Mat', 'NT', 'gospels', 28), B('mark', 'Mark', 'Mar', 'NT', 'gospels', 16),
  B('luke', 'Luke', 'Luk', 'NT', 'gospels', 24), B('john', 'John', 'Joh', 'NT', 'gospels', 21),
  B('acts', 'Acts', 'Act', 'NT', 'acts', 28),
  B('romans', 'Romans', 'Rom', 'NT', 'paul', 16), B('1-corinthians', '1 Corinthians', '1Co', 'NT', 'paul', 16),
  B('2-corinthians', '2 Corinthians', '2Co', 'NT', 'paul', 13), B('galatians', 'Galatians', 'Gal', 'NT', 'paul', 6),
  B('ephesians', 'Ephesians', 'Eph', 'NT', 'paul', 6), B('philippians', 'Philippians', 'Php', 'NT', 'paul', 4),
  B('colossians', 'Colossians', 'Col', 'NT', 'paul', 4), B('1-thessalonians', '1 Thessalonians', '1Th', 'NT', 'paul', 5),
  B('2-thessalonians', '2 Thessalonians', '2Th', 'NT', 'paul', 3), B('1-timothy', '1 Timothy', '1Ti', 'NT', 'paul', 6),
  B('2-timothy', '2 Timothy', '2Ti', 'NT', 'paul', 4), B('titus', 'Titus', 'Tit', 'NT', 'paul', 3),
  B('philemon', 'Philemon', 'Phm', 'NT', 'paul', 1),
  B('hebrews', 'Hebrews', 'Heb', 'NT', 'general', 13), B('james', 'James', 'Jas', 'NT', 'general', 5),
  B('1-peter', '1 Peter', '1Pe', 'NT', 'general', 5), B('2-peter', '2 Peter', '2Pe', 'NT', 'general', 3),
  B('1-john', '1 John', '1Jo', 'NT', 'general', 5), B('2-john', '2 John', '2Jo', 'NT', 'general', 1),
  B('3-john', '3 John', '3Jo', 'NT', 'general', 1), B('jude', 'Jude', 'Jud', 'NT', 'general', 1),
  B('revelation', 'Revelation', 'Rev', 'NT', 'prophecy', 22)
];

export const TOTAL_CHAPTERS = BOOKS.reduce((n, b) => n + b.chapters, 0); // 1189
const BY_ID = new Map(BOOKS.map((b) => [b.id, b]));

export const getBook = (id) => BY_ID.get(id) || null;
export const getBookByName = (name) => BOOKS.find((b) => b.name.toLowerCase() === String(name || '').toLowerCase()) || null;
export const booksIn = (testament) => BOOKS.filter((b) => b.testament === testament);

export function searchBooks(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return BOOKS;
  return BOOKS.filter((b) => b.name.toLowerCase().includes(q) || b.short.toLowerCase() === q);
}

/** The chapter after this one — rolls over into the next book; null after Revelation. */
export function nextChapter(bookId, chapter) {
  const b = getBook(bookId);
  if (!b) return null;
  if (chapter < b.chapters) return { book: b.id, chapter: chapter + 1 };
  const next = BOOKS[BOOKS.indexOf(b) + 1];
  return next ? { book: next.id, chapter: 1 } : null;
}

/** The chapter before this one — rolls back into the previous book; null before Genesis 1. */
export function prevChapter(bookId, chapter) {
  const b = getBook(bookId);
  if (!b) return null;
  if (chapter > 1) return { book: b.id, chapter: chapter - 1 };
  const prev = BOOKS[BOOKS.indexOf(b) - 1];
  return prev ? { book: prev.id, chapter: prev.chapters } : null;
}
