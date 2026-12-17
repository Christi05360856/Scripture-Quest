#!/usr/bin/env node
/**
 * Free, Spark-plan-compatible Firestore JSON backup script.
 * Reads top-level collections and leaderboardWeekly week entries using
 * FIREBASE_SERVICE_ACCOUNT and writes a timestamped snapshot to backups/.
 *
 * Usage:
 *   FIREBASE_SERVICE_ACCOUNT='...' node scripts/backup-firestore.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

async function dumpCollection(colRef) {
  const snap = await colRef.get();
  const docs = {};
  for (const d of snap.docs) {
    docs[d.id] = d.data();
  }
  return docs;
}

async function main() {
  const { initFirebaseAdmin } = require('./firebaseAdmin.js');
  const admin = initFirebaseAdmin({ projectId: 'system-overhaul' });
  const db = admin.firestore();

  const cols = await db.listCollections();
  const snapshot = {
    exportedAt: new Date().toISOString(),
    projectId: 'system-overhaul',
    collections: {}
  };

  for (const col of cols) {
    const docs = await dumpCollection(col);
    snapshot.collections[col.id] = docs;

    // Also include leaderboardWeekly/{weekId}/entries subcollections
    if (col.id === 'leaderboardWeekly') {
      snapshot.collections.leaderboardWeeklyEntries = {};
      for (const weekId of Object.keys(docs)) {
        const entries = await dumpCollection(col.doc(weekId).collection('entries'));
        snapshot.collections.leaderboardWeeklyEntries[weekId] = entries;
      }
    }

    // Also include questions/{id}/analytics subcollections if present
    console.log(`[Backup] ${col.id}: ${Object.keys(docs).length} docs`);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = join(ROOT, 'backups');
  await mkdir(outDir, { recursive: true });
  const outFile = join(outDir, `firestore-backup-${stamp}.json`);
  await writeFile(outFile, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(`\n✓ Backup saved to ${outFile}`);
}

main().catch((err) => {
  console.error('✗ Backup failed:', err.message);
  process.exit(1);
});
