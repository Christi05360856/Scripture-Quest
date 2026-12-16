#!/usr/bin/env node
/**
 * Runs the full 66-book KJV Question QA audit and writes:
 *   reports/question-qa-report.json
 *   reports/question-qa-report.md
 *
 * Usage:
 *   node scripts/audit-questions-kjv.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runQuestionQaAudit } from './lib/question-qa.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const REPORTS_DIR = join(ROOT, 'reports');

function formatMarkdownReport(summary, issues) {
  const lines = [
    '# ScriptureQuest v2.0 — 66-Book Question QA & KJV Audit Report',
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    '## Summary',
    '',
    `- **Books scanned:** ${summary.booksScanned}`,
    `- **Total questions audited:** ${summary.totalQuestions}`,
    `- **Approved (ready for migration):** ${summary.approvedCount}`,
    '- **Excluded (`EXACT_WORDING`):** ' + summary.excludedCount,
    `- **Review needed (flagged, not migrated):** ${summary.reviewNeededCount}`,
    `- **Rejected (schema/type error, not migrated):** ${summary.rejectedCount}`,
    '',
    '### Issue Counters',
    `- Duplicate IDs: ${summary.duplicateIds}`,
    `- Duplicate question text: ${summary.duplicateContent}`,
    `- Malformed options: ${summary.malformedOptions}`,
    `- Invalid answer index: ${summary.invalidAnswerIndex}`,
    `- Invalid difficulty: ${summary.invalidDifficulty}`,
    `- Unclassified questionType: ${summary.unclassifiedType}`,
    `- KJV reference resolution failures: ${summary.kjvReferenceFailures}`,
    `- Non-KJV translation markers: ${summary.modernTranslationMarkers}`,
    '',
    '## Pool & Status Breakdown',
    '',
    '| Pool : Status | Count |',
    '| :--- | ---: |',
    ...Object.entries(summary.byPool).sort().map(([k, v]) => `| ${k} | ${v} |`),
    '',
    '## Question Types',
    '',
    '| questionType | Count |',
    '| :--- | ---: |',
    ...Object.entries(summary.byQuestionType).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`),
    '',
    '## Difficulty Levels',
    '',
    '| difficultyLevel | Count |',
    '| :--- | ---: |',
    ...Object.entries(summary.byDifficulty).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`),
    '',
    '## Flagged Items (Rejected / Review Needed)',
    ''
  ];

  const nonExcludedIssues = issues.filter((i) => i.status !== 'excluded');
  if (!nonExcludedIssues.length) {
    lines.push('None.');
  } else {
    lines.push('| ID | Book | Type | Status | Reasons |');
    lines.push('| :--- | :--- | :--- | :--- | :--- |');
    for (const item of nonExcludedIssues) {
      lines.push(`| ${item.id} | ${item.bookId} | ${item.questionType} | ${item.status} | ${item.reasons.join('; ')} |`);
    }
  }

  return `${lines.join('\n')}\n`;
}

async function main() {
  const { summary, issues } = await runQuestionQaAudit(ROOT);

  await mkdir(REPORTS_DIR, { recursive: true });
  await writeFile(
    join(REPORTS_DIR, 'question-qa-report.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), summary, issues }, null, 2),
    'utf8'
  );
  await writeFile(
    join(REPORTS_DIR, 'question-qa-report.md'),
    formatMarkdownReport(summary, issues),
    'utf8'
  );

  console.log(`✓ Audited ${summary.booksScanned} books, ${summary.totalQuestions} questions`);
  console.log(`  Approved:      ${summary.approvedCount}`);
  console.log(`  Excluded:      ${summary.excludedCount} (EXACT_WORDING)`);
  console.log(`  Review needed: ${summary.reviewNeededCount}`);
  console.log(`  Rejected:      ${summary.rejectedCount}`);
  console.log('  Reports written to reports/question-qa-report.json and reports/question-qa-report.md');

  if (process.argv.includes('--strict') && (summary.rejectedCount > 0 || summary.reviewNeededCount > 0)) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('✗ Question QA audit failed:', err);
  process.exit(1);
});
