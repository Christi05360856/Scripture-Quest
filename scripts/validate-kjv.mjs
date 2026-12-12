#!/usr/bin/env node
/**
 * Checks every file in src/bible/kjv/ without running any app code:
 *   node scripts/validate-kjv.mjs
 * Verifies all 66 books exist, chapter and verse counts match the standard KJV (31,102 verses),
 * no verse is empty, and there is no leftover markup or stray spacing before punctuation.
 * Exits with code 1 on any problem, so it can gate a build.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'bible', 'kjv');
// [id, name, chapters, verses] — same list as build-kjv.mjs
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

const problems = [];
let total = 0;
for (const [id, name, chapterCount, verseCount] of BOOKS) {
  let chapters;
  try {
    const text = await readFile(join(DIR, `${id}.js`), 'utf8');
    chapters = JSON.parse(text.slice(text.indexOf('[['), text.lastIndexOf(']]') + 2));
  } catch (err) {
    problems.push(`${name}: missing or unreadable (${id}.js) — ${err.code || err.message}`);
    continue;
  }
  const verses = chapters.reduce((n, c) => n + c.length, 0);
  total += verses;
  if (chapters.length !== chapterCount) problems.push(`${name}: ${chapters.length} chapters, expected ${chapterCount}`);
  if (verses !== verseCount) problems.push(`${name}: ${verses} verses, expected ${verseCount}`);
  chapters.forEach((c, ci) => c.forEach((v, vi) => {
    const where = `${name} ${ci + 1}:${vi + 1}`;
    if (typeof v !== 'string' || !v.trim()) problems.push(`${where}: empty verse`);
    else if (/[\[\]{}<>¶]/.test(v)) problems.push(`${where}: markup character`);
    else if (/\s[,.;:!?]/.test(v) || /\s{2,}/.test(v)) problems.push(`${where}: stray spacing`);
  }));
}
if (!problems.length && total !== 31102) problems.push(`Total verses ${total}, expected 31102`);

if (problems.length) {
  console.error(`✗ KJV check failed (${problems.length} problem${problems.length === 1 ? '' : 's'}):`);
  problems.slice(0, 40).forEach((p) => console.error('  - ' + p));
  process.exit(1);
}
console.log(`✓ KJV OK — ${BOOKS.length} books, ${total.toLocaleString()} verses`);
