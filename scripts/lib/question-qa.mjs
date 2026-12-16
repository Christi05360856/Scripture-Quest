import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BOOKS, getBook } from '../../src/bible/books.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');

export const DAILY_QUIZ_TYPES = new Set([
  'WHAT', 'WHO', 'WHERE', 'WHEN', 'HOW_MANY', 'WHY', 'HOW'
]);
export const LEARN_REVIEW_TYPES = new Set(['SEQUENCE', 'ABSENCE']);
export const EXCLUDED_TYPES = new Set(['EXACT_WORDING']);
export const VALID_DIFFICULTIES = new Set(['HARD', 'VERY_HARD', 'EXPERT']);

const BOOK_NAME_ALIASES = new Map([
  ['psalm', 'psalms'],
  ['song of songs', 'song-of-solomon'],
  ['songs of solomon', 'song-of-solomon'],
  ['revelations', 'revelation']
]);

export function bankFileName(bookId) {
  const m = /^([123])-(.+)$/.exec(bookId);
  if (m) return m[2] + m[1];
  if (bookId === 'song-of-solomon') return 'songofsongs';
  return bookId;
}

function resolveBookName(rawName) {
  const cleaned = String(rawName || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const alias = BOOK_NAME_ALIASES.get(cleaned);
  if (alias) return getBook(alias);
  return BOOKS.find((b) => b.name.toLowerCase() === cleaned) || null;
}

function normalizeQuestionText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasModernTranslationMarker(q) {
  const combined = [q.question, ...(Array.isArray(q.options) ? q.options : [])].join(' ');
  return /\b(NIV|ESV|NLT|NASB|NRSV|CSB|MSG)\b/.test(combined);
}

/**
 * Resolves a verseReference string against the KJV chapter/verse arrays.
 * Supports single verses, verse ranges, chapter-only, cross-chapter ranges,
 * single-chapter books (e.g. "Jude 4"), and comma/semicolon multi-part refs
 * (e.g. "Genesis 1:4, 1:10, 1:12", "Exodus 16:14-15, 31", "Psalms 6; 13; 22").
 */
export function validateKjvReference(verseReference, kjvByBookId) {
  const raw = String(verseReference || '').trim();
  if (!raw) return { ok: false, reason: 'Empty verseReference' };

  const bookMatch = /^((?:[123]\s+)?[A-Za-z]+(?:\s+of\s+[A-Za-z]+)?)\s+(.+)$/i.exec(raw);
  if (!bookMatch) {
    return { ok: false, reason: `Unrecognized reference format: "${raw}"` };
  }

  const book = resolveBookName(bookMatch[1]);
  if (!book) {
    return { ok: false, reason: `Unknown book name in reference: "${raw}"` };
  }

  const chapters = kjvByBookId.get(book.id);
  if (!Array.isArray(chapters) || chapters.length !== book.chapters) {
    return { ok: false, reason: `KJV data missing or incomplete for ${book.name}` };
  }

  const rest = bookMatch[2].trim();
  const segments = rest.split(/\s*[;,]\s*/).filter(Boolean);
  if (!segments.length) {
    return { ok: false, reason: `No chapter/verse segments in "${raw}"` };
  }

  let currentChapter = null;
  let verseCountResolved = 0;

  for (const seg of segments) {
    const normalizedSeg = seg.replace(/[–—]/g, '-').trim();

    // Case 1: Cross-chapter range "ch1:v1-ch2:v2"
    let m = /^(\d+):(\d+)\s*-\s*(\d+):(\d+)$/.exec(normalizedSeg);
    if (m) {
      const ch1 = Number(m[1]);
      const v1 = Number(m[2]);
      const ch2 = Number(m[3]);
      const v2 = Number(m[4]);
      if (ch1 < 1 || ch2 > book.chapters || ch1 > ch2) {
        return { ok: false, reason: `Chapter range out of bounds in "${raw}"` };
      }
      for (let c = ch1; c <= ch2; c += 1) {
        const chVerses = chapters[c - 1];
        const startV = c === ch1 ? v1 : 1;
        const endV = c === ch2 ? v2 : chVerses.length;
        if (startV < 1 || endV > chVerses.length || startV > endV) {
          return { ok: false, reason: `Verse range out of bounds in "${raw}" (ch ${c})` };
        }
        verseCountResolved += (endV - startV + 1);
      }
      currentChapter = ch2;
      continue;
    }

    // Case 2: Single chapter with verse or verse range "ch:v1" or "ch:v1-v2"
    m = /^(\d+):(\d+)(?:\s*-\s*(\d+))?$/.exec(normalizedSeg);
    if (m) {
      const ch = Number(m[1]);
      const v1 = Number(m[2]);
      const v2 = m[3] ? Number(m[3]) : v1;
      if (ch < 1 || ch > book.chapters) {
        return { ok: false, reason: `Chapter ${ch} out of bounds for ${book.name} in "${raw}"` };
      }
      const chVerses = chapters[ch - 1];
      if (v1 < 1 || v2 > chVerses.length || v1 > v2) {
        return { ok: false, reason: `Verse ${v1}-${v2} out of bounds for ${book.name} ${ch} in "${raw}"` };
      }
      currentChapter = ch;
      verseCountResolved += (v2 - v1 + 1);
      continue;
    }

    // Case 3: Bare number or range "N" or "N-M"
    m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(normalizedSeg);
    if (m) {
      const n1 = Number(m[1]);
      const n2 = m[2] ? Number(m[2]) : n1;
      if (currentChapter !== null) {
        // Continuation verse(s) in currentChapter (e.g. "Exodus 16:14-15, 31")
        const chVerses = chapters[currentChapter - 1];
        if (n1 < 1 || n2 > chVerses.length || n1 > n2) {
          return { ok: false, reason: `Continuation verse ${n1}-${n2} out of bounds in "${raw}"` };
        }
        verseCountResolved += (n2 - n1 + 1);
      } else if (book.chapters === 1 && n2 <= chapters[0].length && n1 >= 1 && n1 <= n2) {
        // Single-chapter book verse ref (e.g. "Jude 4" or "Obadiah 1-4")
        currentChapter = 1;
        verseCountResolved += (n2 - n1 + 1);
      } else {
        // Whole chapter or chapter range (e.g. "Genesis 1" or "Psalms 6; 13")
        if (n1 < 1 || n2 > book.chapters || n1 > n2) {
          return { ok: false, reason: `Chapter ${n1}-${n2} out of bounds for ${book.name} in "${raw}"` };
        }
        for (let c = n1; c <= n2; c += 1) {
          verseCountResolved += chapters[c - 1].length;
        }
      }
      continue;
    }

    return { ok: false, reason: `Unrecognized segment "${seg}" in "${raw}"` };
  }

  if (verseCountResolved <= 0) {
    return { ok: false, reason: `No verses resolved for "${raw}"` };
  }

  return { ok: true, bookId: book.id, versesResolved: verseCountResolved };
}

export async function loadAllKjvBooks(rootDir = ROOT) {
  const kjvByBookId = new Map();
  for (const book of BOOKS) {
    const mod = await import(pathToFileURL(join(rootDir, 'src', 'bible', 'kjv', `${book.id}.js`)).href);
    kjvByBookId.set(book.id, mod.default);
  }
  return kjvByBookId;
}

export function classifyUsage(questionType) {
  if (DAILY_QUIZ_TYPES.has(questionType)) return { usage: 'daily_quiz', eligible: true };
  if (LEARN_REVIEW_TYPES.has(questionType)) return { usage: 'learn_review', eligible: true };
  if (EXCLUDED_TYPES.has(questionType)) return { usage: 'excluded_exact_wording', eligible: false };
  return { usage: 'unclassified', eligible: false };
}

export async function runQuestionQaAudit(rootDir = ROOT) {
  const kjvByBookId = await loadAllKjvBooks(rootDir);

  const seenIds = new Map();
  const seenNormalizedText = new Map();

  const records = [];
  const approved = [];
  const issues = [];

  const summary = {
    booksScanned: 0,
    totalQuestions: 0,
    approvedCount: 0,
    excludedCount: 0,
    reviewNeededCount: 0,
    rejectedCount: 0,
    duplicateIds: 0,
    duplicateContent: 0,
    malformedOptions: 0,
    invalidAnswerIndex: 0,
    invalidDifficulty: 0,
    unclassifiedType: 0,
    kjvReferenceFailures: 0,
    modernTranslationMarkers: 0,
    byQuestionType: {},
    byDifficulty: {},
    byPool: {},
    byBook: {}
  };

  const inc = (map, key) => { map[key] = (map[key] || 0) + 1; };

  for (const book of BOOKS) {
    const fileName = bankFileName(book.id);
    const sourcePath = `src/data/${fileName}.js`;
    const fullPath = join(rootDir, sourcePath);
    const mod = await import(pathToFileURL(fullPath).href);
    const bank = mod[fileName] || Object.values(mod).find((v) => v && typeof v === 'object') || {};

    summary.booksScanned += 1;
    const bookStats = {
      bookId: book.id,
      bookName: book.name,
      sourcePath,
      total: 0,
      approved: 0,
      excluded: 0,
      reviewNeeded: 0,
      rejected: 0
    };

    for (const [lessonKey, lessonObj] of Object.entries(bank)) {
      const lessonId = lessonObj?.lessonId || lessonKey;
      const list = Array.isArray(lessonObj?.questions) ? lessonObj.questions : [];

      for (const q of list) {
        summary.totalQuestions += 1;
        bookStats.total += 1;

        const id = typeof q?.id === 'string' ? q.id.trim() : '';
        const qType = typeof q?.questionType === 'string' ? q.questionType.trim() : 'MISSING';
        const diff = typeof q?.difficultyLevel === 'string' ? q.difficultyLevel.trim() : 'MISSING';
        const qText = typeof q?.question === 'string' ? q.question.trim() : '';
        const options = Array.isArray(q?.options) ? q.options : [];
        const correctAnswer = q?.correctAnswer;
        const verseReference = typeof q?.verseReference === 'string' ? q.verseReference.trim() : '';

        inc(summary.byQuestionType, qType);
        inc(summary.byDifficulty, diff);

        const itemIssues = [];
        let hardReject = false;
        let needsReview = false;

        if (!id) {
          hardReject = true;
          itemIssues.push('Missing question id');
        } else if (seenIds.has(id)) {
          hardReject = true;
          summary.duplicateIds += 1;
          itemIssues.push(`Duplicate question id (already seen in ${seenIds.get(id)})`);
        } else {
          seenIds.set(id, sourcePath);
        }

        if (!qText) {
          hardReject = true;
          itemIssues.push('Empty question text');
        }

        const cleanOptions = options.map((o) => (typeof o === 'string' ? o.trim() : ''));
        const uniqueOpts = new Set(cleanOptions.map((o) => o.toLowerCase()));
        if (options.length < 2 || cleanOptions.some((o) => !o) || uniqueOpts.size !== cleanOptions.length) {
          hardReject = true;
          summary.malformedOptions += 1;
          itemIssues.push('Malformed or duplicate options');
        }

        if (!Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer >= options.length) {
          hardReject = true;
          summary.invalidAnswerIndex += 1;
          itemIssues.push(`Invalid correctAnswer index: ${correctAnswer}`);
        }

        if (!VALID_DIFFICULTIES.has(diff)) {
          hardReject = true;
          summary.invalidDifficulty += 1;
          itemIssues.push(`Unexpected difficultyLevel: ${diff}`);
        }

        const poolInfo = classifyUsage(qType);
        if (poolInfo.usage === 'unclassified') {
          hardReject = true;
          summary.unclassifiedType += 1;
          itemIssues.push(`Unclassified questionType: ${qType}`);
        }

        const kjvCheck = validateKjvReference(verseReference, kjvByBookId);
        if (!kjvCheck.ok) {
          needsReview = true;
          summary.kjvReferenceFailures += 1;
          itemIssues.push(`KJV reference check failed: ${kjvCheck.reason}`);
        }

        const norm = normalizeQuestionText(qText);
        if (norm) {
          if (seenNormalizedText.has(norm)) {
            needsReview = true;
            summary.duplicateContent += 1;
            itemIssues.push(`Duplicate question text with ${seenNormalizedText.get(norm)}`);
          } else {
            seenNormalizedText.set(norm, id || `${sourcePath}:${lessonId}`);
          }
        }

        if (!EXCLUDED_TYPES.has(qType) && hasModernTranslationMarker(q || {})) {
          needsReview = true;
          summary.modernTranslationMarkers += 1;
          itemIssues.push('Contains non-KJV translation marker');
        }

        let status;
        if (hardReject) {
          status = 'rejected';
          summary.rejectedCount += 1;
          bookStats.rejected += 1;
        } else if (EXCLUDED_TYPES.has(qType)) {
          status = 'excluded';
          summary.excludedCount += 1;
          bookStats.excluded += 1;
        } else if (needsReview) {
          status = 'review_needed';
          summary.reviewNeededCount += 1;
          bookStats.reviewNeeded += 1;
        } else {
          status = 'approved';
          summary.approvedCount += 1;
          bookStats.approved += 1;
        }

        inc(summary.byPool, `${poolInfo.usage}:${status}`);

        const canonical = {
          id,
          bookId: book.id,
          lessonId,
          sourcePath,
          questionType: qType,
          difficultyLevel: diff,
          question: qText,
          options: cleanOptions,
          correctAnswer,
          verseReference,
          usage: poolInfo.usage,
          translation: 'KJV',
          status,
          isActive: status === 'approved'
        };

        records.push(canonical);
        if (status === 'approved') {
          approved.push(canonical);
        }
        if (itemIssues.length > 0) {
          issues.push({
            id: id || `${lessonId}#unknown`,
            bookId: book.id,
            lessonId,
            sourcePath,
            questionType: qType,
            status,
            reasons: itemIssues
          });
        }
      }
    }

    summary.byBook[book.id] = bookStats;
  }

  return { summary, records, approved, issues };
}
