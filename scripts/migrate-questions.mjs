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
const EXPECTED_PROJECT_ID = 'system-overhaul';

export function resolveMigrationTargetProject(argv = process.argv, env = process.env) {
  let cliProject = '';
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--project=')) {
      cliProject = arg.slice('--project='.length).trim();
    } else if (arg === '--project' && argv[i + 1]) {
      cliProject = String(argv[i + 1]).trim();
    }
  }
  return cliProject || String(env.FIREBASE_PROJECT_ID || env.GCLOUD_PROJECT || '').trim();
}

export function assertMigrationProjectSafe({
  apply,
  targetProject,
  serviceAccountProjectId = '',
  allowNonProd = false
}) {
  if (!apply) return;
  if (!targetProject) {
    throw new Error(
      `Refusing --apply without an explicit target project. Pass --project ${EXPECTED_PROJECT_ID} (or set FIREBASE_PROJECT_ID).`
    );
  }
  if (!allowNonProd && targetProject !== EXPECTED_PROJECT_ID) {
    throw new Error(
      `Refusing --apply against unexpected project "${targetProject}". Expected "${EXPECTED_PROJECT_ID}".`
    );
  }
  if (serviceAccountProjectId && serviceAccountProjectId !== targetProject) {
    throw new Error(
      `FIREBASE_SERVICE_ACCOUNT project_id "${serviceAccountProjectId}" does not match target project "${targetProject}".`
    );
  }
}

function resolveManifestOut(argv = process.argv) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--manifest-out=')) {
      return arg.slice('--manifest-out='.length).trim();
    }
    if (arg === '--manifest-out' && argv[i + 1]) {
      return String(argv[i + 1]).trim();
    }
  }
  return '';
}

async function main() {
  const apply = process.argv.includes('--apply');
  const allowNonProd = process.argv.includes('--allow-non-prod-project');
  const targetProject = resolveMigrationTargetProject();
  const manifestOut = resolveManifestOut();
  assertMigrationProjectSafe({ apply, targetProject, allowNonProd });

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
    const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT || '';
    let saProjectId = '';
    try {
      saProjectId = rawSa ? String(JSON.parse(rawSa).project_id || '') : '';
    } catch { /* initFirebaseAdmin will throw a clear parse error */ }
    assertMigrationProjectSafe({ apply, targetProject, serviceAccountProjectId: saProjectId, allowNonProd });

    const { initFirebaseAdmin } = require('./firebaseAdmin.js');
    const admin = initFirebaseAdmin({ projectId: targetProject });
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
    targetProject: targetProject || EXPECTED_PROJECT_ID,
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

  const outPath = manifestOut || join(REPORTS_DIR, 'question-migration-manifest.json');
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(
    outPath,
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  console.log(`[Migrate] Manifest written to ${outPath}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error('✗ Migration failed:', err.message);
    process.exit(1);
  });
}
