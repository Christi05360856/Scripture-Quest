#!/usr/bin/env node
/**
 * Builds src/bible/lessons/<book-id>.js — the "Key lessons" shown after a reader finishes a passage —
 * from the v1 study cards (src/data/<book>.js in the old app). Questions are NOT copied: they move
 * to the Daily Quiz pool.
 *
 *   node scripts/build-lessons.mjs <path-to-v1>/src/data
 *
 * Copyright note: the v1 key verses are quoted from the NIV. We keep only each verse's REFERENCE
 * and re-quote its text from the public-domain KJV so the app never displays NIV text.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BOOKS, getBook } from '../src/bible/books.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.argv[2];
const OUT = path.join(here, '../src/bible/lessons');
const KJV = path.join(here, '../src/bible/kjv');
if (!SRC) { console.error('usage: node scripts/build-lessons.mjs <v1 src/data dir>'); process.exit(1); }

// v1 data file name → v2 book id
const FILE_TO_ID = {
  genesis: 'genesis', exodus: 'exodus', leviticus: 'leviticus', numbers: 'numbers', deuteronomy: 'deuteronomy', joshua: 'joshua', judges: 'judges', ruth: 'ruth',
  samuel1: '1-samuel', samuel2: '2-samuel', kings1: '1-kings', kings2: '2-kings', chronicles1: '1-chronicles', chronicles2: '2-chronicles',
  ezra: 'ezra', nehemiah: 'nehemiah', esther: 'esther', job: 'job', psalms: 'psalms', proverbs: 'proverbs', ecclesiastes: 'ecclesiastes', songofsongs: 'song-of-solomon',
  isaiah: 'isaiah', jeremiah: 'jeremiah', lamentations: 'lamentations', ezekiel: 'ezekiel', daniel: 'daniel', hosea: 'hosea', joel: 'joel', amos: 'amos', obadiah: 'obadiah',
  jonah: 'jonah', micah: 'micah', nahum: 'nahum', habakkuk: 'habakkuk', zephaniah: 'zephaniah', haggai: 'haggai', zechariah: 'zechariah', malachi: 'malachi',
  matthew: 'matthew', mark: 'mark', luke: 'luke', john: 'john', acts: 'acts', romans: 'romans', corinthians1: '1-corinthians', corinthians2: '2-corinthians',
  galatians: 'galatians', ephesians: 'ephesians', philippians: 'philippians', colossians: 'colossians', thessalonians1: '1-thessalonians', thessalonians2: '2-thessalonians',
  timothy1: '1-timothy', timothy2: '2-timothy', titus: 'titus', philemon: 'philemon', hebrews: 'hebrews', james: 'james', peter1: '1-peter', peter2: '2-peter',
  john1: '1-john', john2: '2-john', john3: '3-john', jude: 'jude', revelation: 'revelation'
};
const NAME_ALIAS = { psalm: 'psalms', 'song of songs': 'song-of-solomon', 'songs of solomon': 'song-of-solomon', revelations: 'revelation' };
const nameToId = (n) => {
  const k = String(n).trim().toLowerCase().replace(/\s+/g, ' ');
  return NAME_ALIAS[k] || BOOKS.find((b) => b.name.toLowerCase() === k)?.id || null;
};

const kjvCache = new Map();
async function kjv(id) {
  if (!kjvCache.has(id)) kjvCache.set(id, (await import(pathToFileURL(path.join(KJV, `${id}.js`)).href)).default);
  return kjvCache.get(id);
}

/** "Mark 6:1-8:30" → [6, 8] · "Daniel 5:1-31" → [5, 5] · "Jude 1-25" → [1, 1] · "Isaiah 40-42" → [40, 42] */
export function chapterRange(ref, chapterCount) {
  const tail = String(ref).match(/(\d+(?::\d+)?(?:\s*[-–—]\s*\d+(?::\d+)?)?)\s*$/)?.[1];
  if (!tail) return null;
  const colons = (tail.match(/:/g) || []).length;
  const nums = tail.split(/[-–—]/).map((s) => parseInt(s, 10));
  let from; let to;
  if (colons === 2) { from = nums[0]; to = parseInt(tail.split(/[-–—]/)[1].split(':')[0], 10); }
  else if (colons === 1) { from = to = parseInt(tail.split(':')[0], 10); }
  else if (chapterCount === 1) { from = to = 1; }
  else { from = nums[0]; to = nums[1] ?? nums[0]; }
  if (!(from >= 1 && to >= from && to <= chapterCount)) return null;
  return [from, to];
}

/** Re-quotes "text — John 1:14 (NIV)" from the KJV. Returns { ref, text } (text '' if it cannot be resolved). */
async function keyVerseFromKjv(raw) {
  const cut = String(raw || '').lastIndexOf('—');
  if (cut < 0) return null;
  const tail = raw.slice(cut + 1).replace(/\([A-Za-z]+\)\s*$/, '').trim();
  const m = tail.match(/^(.+?)\s+(\d+):(\d+)(?:\s*[-–]\s*(\d+))?$/);
  if (!m) return { ref: tail, text: '' };
  const id = nameToId(m[1]);
  const book = id && getBook(id);
  if (!book) return { ref: tail, text: '' };
  const [, , ch, v1, v2] = m;
  const chapter = (await kjv(id))[Number(ch) - 1];
  if (!chapter) return { ref: tail, text: '' };
  const last = Number(v2 || v1);
  const verses = [];
  for (let v = Number(v1); v <= last; v += 1) if (chapter[v - 1]) verses.push(chapter[v - 1]);
  return { ref: `${book.name} ${ch}:${v1}${v2 ? `–${v2}` : ''}`, text: verses.join(' ') };
}

fs.mkdirSync(OUT, { recursive: true });
const report = { books: 0, lessons: 0, noRange: [], noVerse: [] };

for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith('.js') && f !== 'learning-path.js').sort()) {
  const id = FILE_TO_ID[file.replace(/\.js$/, '')];
  const book = id && getBook(id);
  if (!book) { console.warn(`skip ${file}: no matching book id`); continue; }
  const mod = await import(pathToFileURL(path.join(SRC, file)).href);
  const data = Object.values(mod)[0];
  const lessons = [];
  for (const [lessonId, l] of Object.entries(data)) {
    const range = chapterRange(l.passageRef, book.chapters);
    if (!range) { report.noRange.push(`${lessonId} "${l.passageRef}"`); continue; }
    const c = l.studyCard || {};
    const kv = await keyVerseFromKjv(c.keyVerse);
    if (!kv || !kv.text) report.noVerse.push(`${lessonId} "${c.keyVerse}"`);
    lessons.push({
      id: lessonId, from: range[0], to: range[1], ref: l.passageRef,
      title: c.title || l.lessonTitle || '', hook: c.hook || '', takeaways: c.keyTakeaways || [],
      keyVerse: kv, memoryPrompt: c.memoryPrompt || '', challengeFact: c.challengeFact || '', teaching: c.teaching || ''
    });
  }
  lessons.sort((a, b) => a.to - b.to || a.from - b.from);
  fs.writeFileSync(path.join(OUT, `${id}.js`), `// ${book.name} — key lessons (study cards). Key verses are quoted from the KJV.\nexport default ${JSON.stringify(lessons)};\n`);
  report.books += 1; report.lessons += lessons.length;
}
console.log(`✔ ${report.books} books, ${report.lessons} lessons`);
if (report.noRange.length) console.log('could not read the passage range for:\n  ' + report.noRange.join('\n  '));
if (report.noVerse.length) console.log(`key verse left as reference-only for ${report.noVerse.length} lesson(s):\n  ` + report.noVerse.slice(0, 15).join('\n  '));
