#!/usr/bin/env node
/**
 * Builds src/bible/kjv/<book-id>.js (66 files) from a public-domain King James Version JSON file.
 *
 *   node scripts/build-kjv.mjs                 # downloads the source, writes the files
 *   node scripts/build-kjv.mjs ./en_kjv.json   # use a local copy instead
 *
 * Each output file is:  export default [ [verse1, verse2, …] /* chapter 1 *\/, [ … ] /* chapter 2 *\/ , … ];
 * i.e. default[chapter - 1][verse - 1] is the text of that verse.
 *
 * Source: github.com/thiagobodruk/bible (json/en_kjv.json) — KJV, public domain.
 * Nothing is written unless every book matches the standard KJV chapter and verse counts
 * (66 books · 1,189 chapters · 31,102 verses), so a bad source cannot produce a broken Bible.
 * Needs Node 18+ (22+ recommended). Output is deterministic, so re-running is safe.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_URL = 'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json';
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'bible', 'kjv');

// [id, name, chapters, verses] in canonical order. Ids match src/bible/books.js.
const BOOKS = [
  ['genesis', "Genesis", 50, 1533],
  ['exodus', "Exodus", 40, 1213],
  ['leviticus', "Leviticus", 27, 859],
  ['numbers', "Numbers", 36, 1288],
  ['deuteronomy', "Deuteronomy", 34, 959],
  ['joshua', "Joshua", 24, 658],
  ['judges', "Judges", 21, 618],
  ['ruth', "Ruth", 4, 85],
  ['1-samuel', "1 Samuel", 31, 810],
  ['2-samuel', "2 Samuel", 24, 695],
  ['1-kings', "1 Kings", 22, 816],
  ['2-kings', "2 Kings", 25, 719],
  ['1-chronicles', "1 Chronicles", 29, 942],
  ['2-chronicles', "2 Chronicles", 36, 822],
  ['ezra', "Ezra", 10, 280],
  ['nehemiah', "Nehemiah", 13, 406],
  ['esther', "Esther", 10, 167],
  ['job', "Job", 42, 1070],
  ['psalms', "Psalms", 150, 2461],
  ['proverbs', "Proverbs", 31, 915],
  ['ecclesiastes', "Ecclesiastes", 12, 222],
  ['song-of-solomon', "Song of Solomon", 8, 117],
  ['isaiah', "Isaiah", 66, 1292],
  ['jeremiah', "Jeremiah", 52, 1364],
  ['lamentations', "Lamentations", 5, 154],
  ['ezekiel', "Ezekiel", 48, 1273],
  ['daniel', "Daniel", 12, 357],
  ['hosea', "Hosea", 14, 197],
  ['joel', "Joel", 3, 73],
  ['amos', "Amos", 9, 146],
  ['obadiah', "Obadiah", 1, 21],
  ['jonah', "Jonah", 4, 48],
  ['micah', "Micah", 7, 105],
  ['nahum', "Nahum", 3, 47],
  ['habakkuk', "Habakkuk", 3, 56],
  ['zephaniah', "Zephaniah", 3, 53],
  ['haggai', "Haggai", 2, 38],
  ['zechariah', "Zechariah", 14, 211],
  ['malachi', "Malachi", 4, 55],
  ['matthew', "Matthew", 28, 1071],
  ['mark', "Mark", 16, 678],
  ['luke', "Luke", 24, 1151],
  ['john', "John", 21, 879],
  ['acts', "Acts", 28, 1007],
  ['romans', "Romans", 16, 433],
  ['1-corinthians', "1 Corinthians", 16, 437],
  ['2-corinthians', "2 Corinthians", 13, 257],
  ['galatians', "Galatians", 6, 149],
  ['ephesians', "Ephesians", 6, 155],
  ['philippians', "Philippians", 4, 104],
  ['colossians', "Colossians", 4, 95],
  ['1-thessalonians', "1 Thessalonians", 5, 89],
  ['2-thessalonians', "2 Thessalonians", 3, 47],
  ['1-timothy', "1 Timothy", 6, 113],
  ['2-timothy', "2 Timothy", 4, 83],
  ['titus', "Titus", 3, 46],
  ['philemon', "Philemon", 1, 25],
  ['hebrews', "Hebrews", 13, 303],
  ['james', "James", 5, 108],
  ['1-peter', "1 Peter", 5, 105],
  ['2-peter', "2 Peter", 3, 61],
  ['1-john', "1 John", 5, 105],
  ['2-john', "2 John", 1, 13],
  ['3-john', "3 John", 1, 14],
  ['jude', "Jude", 1, 25],
  ['revelation', "Revelation", 22, 404]
];

/** The source separates punctuation from the word before it ("the LORD , and"); put it back. */
export function cleanVerse(text) {
  return String(text)
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .trim();
}

async function loadSource(arg) {
  if (arg) return JSON.parse(await readFile(arg, 'utf8'));
  console.log('Downloading', SOURCE_URL);
  const res = await fetch(SOURCE_URL);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  return JSON.parse((await res.text()).replace(/^\uFEFF/, ''));
}

const source = await loadSource(process.argv[2]);
if (!Array.isArray(source) || source.length !== BOOKS.length) {
  throw new Error(`Expected ${BOOKS.length} books, found ${Array.isArray(source) ? source.length : 'none'}`);
}

let totalVerses = 0;
const files = BOOKS.map(([id, name, chapterCount, verseCount], i) => {
  const chapters = source[i].chapters.map((c) => c.map(cleanVerse));
  const verses = chapters.reduce((n, c) => n + c.length, 0);
  if (chapters.length !== chapterCount) throw new Error(`${name}: expected ${chapterCount} chapters, got ${chapters.length}`);
  if (verses !== verseCount) throw new Error(`${name}: expected ${verseCount} verses, got ${verses}`);
  if (chapters.some((c) => !c.length || c.some((v) => !v))) throw new Error(`${name}: empty chapter or verse`);
  totalVerses += verses;
  return [id, `// ${name} — King James Version (public domain). default[chapter - 1][verse - 1]. Generated by scripts/build-kjv.mjs — do not edit by hand.\nexport default ${JSON.stringify(chapters)};\n`];
});
if (totalVerses !== 31102) throw new Error(`Expected 31,102 verses in total, got ${totalVerses}`);

await mkdir(OUT_DIR, { recursive: true });
for (const [id, code] of files) await writeFile(join(OUT_DIR, `${id}.js`), code);
console.log(`Wrote ${files.length} books (${totalVerses.toLocaleString()} verses) to ${OUT_DIR}`);
