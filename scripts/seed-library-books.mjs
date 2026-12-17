#!/usr/bin/env node
/**
 * Seeds the 12 public-domain Christian Library books into Firestore
 * (`libraryBooks` + `libraryContent`) on the free Spark plan.
 *
 * Usage:
 *   FIREBASE_SERVICE_ACCOUNT="$(cat Downloads/*firebase-adminsdk*.json)" node scripts/seed-library-books.mjs
 */
import { createRequire } from 'node:module';
import { PUBLIC_LIBRARY_BOOKS } from '../src/data/public-library-books.js';

const require = createRequire(import.meta.url);

async function main() {
  const { initFirebaseAdmin } = require('./firebaseAdmin.js');
  const admin = initFirebaseAdmin({ projectId: 'system-overhaul' });
  const db = admin.firestore();
  const now = admin.firestore.FieldValue.serverTimestamp();

  const batch = db.batch();
  for (const b of PUBLIC_LIBRARY_BOOKS) {
    const { chapters, ...meta } = b;
    batch.set(db.collection('libraryBooks').doc(b.id), {
      ...meta,
      chapterCount: chapters.length,
      isDemoPlaceholder: false,
      updatedAt: now
    }, { merge: true });

    batch.set(db.collection('libraryContent').doc(b.id), {
      bookId: b.id,
      chapters,
      updatedAt: now
    }, { merge: true });
  }

  await batch.commit();
  console.log(`✓ Seeded ${PUBLIC_LIBRARY_BOOKS.length} public-domain books into libraryBooks + libraryContent.`);
}

main().catch((err) => {
  console.error('✗ Library seed failed:', err.message);
  process.exit(1);
});
