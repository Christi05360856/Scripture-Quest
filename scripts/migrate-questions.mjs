#!/usr/bin/env node
/**
 * Idempotent canonical question migration script.
 *
 * Safety guarantees:
 *   - Runs in DRY-RUN mode by default (no Firestore writes unless --apply is passed).
 *   - Runs the full 66-book KJV QA audit first.
 *   - Only migrates records with status === 'approved' (never excluded/review_needed/rejected).
 *   - Uses deterministic document IDs (`questions/{question.id}`) with merge upserts.
 *   - Never deletes existing collections or legacy question documents.
 *   - Writes a migration manifest to reports/question-migration-manifest.json.
 *
 * Usage:
 *   node scripts/migrate-questions.mjs             # Dry-run (safe, no DB writes)
 *   node scripts/migrate-questions.mjs --apply     # Writes approved questions to Firestore
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runQuestionQaAudit } from './lib/question-qa.mjs';

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const REPORTS_DIR = join(ROOT, 'reports');
const BATCH_LIMIT = 400;

async function main() {
  const apply = process.argv.includes('--apply');
  const { summary, approved } = await runQuestionQaAudit(ROOT);

  const byUsage = {};
  for (const q of approved) {
    byUsage[q.usage] = (byUsage[q.usage] || 0) + 1;
  }

  console.log(`[Migrate] Mode: ${apply ? 'APPLY (LIVE FIRESTORE WRITES)' : 'DRY-RUN (no writes)'}`);
  console.log(`[Migrate] Audited ${summary.totalQuestions} total questions`);
  console.log(`[Migrate] Eligible approved questions: ${approved.length}`);
  console.log(`[Migrate] Pool breakdown:`, byUsage);
  console.log(`[Migrate] Skipped -> excluded: ${summary.excludedCount}, review_needed: ${summary.reviewNeededCount}, rejected: ${summary.rejectedCount}`);

  let batchesCommitted = 0;
  let written = 0;

  if (apply) {
    const { initFirebaseAdmin } = require('./firebaseAdmin.js');
    const admin = initFirebaseAdmin();
    const db = admin.firestore();
    const now = admin.firestore.FieldValue.serverTimestamp();

    for (let i = 0; i < approved.length; i += BATCH_LIMIT) {
      const slice = approved.slice(i, i + BATCH_LIMIT);
      const batch = db.batch();
      for (const q of slice) {
        const ref = db.collection('questions').doc(q.id);
        batch.set(ref, {
          ...q,
          migratedFrom: q.sourcePath,
          updatedAt: now
        }, { merge: true });
      }
      await batch.commit();
      batchesCommitted += 1;
      written += slice.length;
      console.log(`[Migrate] Committed batch ${batchesCommitted} (${written}/${approved.length})`);
    }
  }

  await mkdir(REPORTS_DIR, { recursive: true });
  const manifest = {
    generatedAt: new Date().toISOString(),
    mode: apply ? 'apply' : 'dry-run',
    totalAudited: summary.totalQuestions,
    approvedCount: approved.length,
    writtenCount: written,
    batchesCommitted,
    byUsage,
    skippedCounts: {
      excluded: summary.excludedCount,
      reviewNeeded: summary.reviewNeededCount,
      rejected: summary.rejectedCount
    }
  };

  await writeFile(
    join(REPORTS_DIR, 'question-migration-manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  console.log('[Migrate] Manifest written to reports/question-migration-manifest.json');
}

main().catch((err) => {
  console.error('✗ Migration failed:', err.message);
  process.exit(1);
});
