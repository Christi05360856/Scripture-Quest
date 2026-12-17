// ============================================
// SCRIPTUREQUEST v2.0 — User Library Persistence
// Manages authenticated user's saved books, liked books,
// completed books, history, reading progress, and preferences
// in userLibrary/{uid} via Firestore transactions.
// ============================================

import * as functions from 'firebase-functions';
import { admin, db } from '../firebaseAdmin';
import { logError } from '../utils/helpers';
import { isEligibleLibraryBook, LibraryBookMeta } from './catalogue';
import { assertNotInMaintenance } from '../utils/maintenance';

const VALID_THEMES = new Set(['light', 'sepia', 'dark']);
const MAX_HISTORY = 50;
const MAX_INTERESTS = 20;

interface UpdateUserLibraryInput {
  action?: unknown;
  bookId?: unknown;
  chapter?: unknown;
  pct?: unknown;
  finished?: unknown;
  interests?: unknown;
  readerSize?: unknown;
  readerTheme?: unknown;
}

function emptyUserLibrary() {
  return {
    savedIds: [] as string[],
    likedIds: [] as string[],
    completedIds: [] as string[],
    history: [] as Array<{ id: string; atMs: number }>,
    progress: {} as Record<string, { chapter: number; pct: number; updatedAtMs: number }>,
    interests: [] as string[],
    readerSize: 18,
    readerTheme: 'light'
  };
}

export const getUserLibrary = functions.https.onCall(async (_data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }
  const uid = context.auth.uid;

  try {
    const snap = await db.collection('userLibrary').doc(uid).get();
    if (!snap.exists) return emptyUserLibrary();
    const d = snap.data()!;
    return {
      savedIds: Array.isArray(d.savedIds) ? d.savedIds : [],
      likedIds: Array.isArray(d.likedIds) ? d.likedIds : [],
      completedIds: Array.isArray(d.completedIds) ? d.completedIds : [],
      history: Array.isArray(d.history) ? d.history : [],
      progress: d.progress && typeof d.progress === 'object' ? d.progress : {},
      interests: Array.isArray(d.interests) ? d.interests : [],
      readerSize: typeof d.readerSize === 'number' ? d.readerSize : 18,
      readerTheme: VALID_THEMES.has(d.readerTheme) ? d.readerTheme : 'light'
    };
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('getUserLibrary', 'Failed to fetch user library', err);
    throw new functions.https.HttpsError('internal', 'Failed to load user library.');
  }
});

export const updateUserLibrary = functions.https.onCall(
  async (data: UpdateUserLibraryInput | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const uid = context.auth.uid;
    const action = typeof data?.action === 'string' ? data.action : '';
    const bookId = typeof data?.bookId === 'string' ? data.bookId.trim() : '';

    const bookActions = new Set(['toggle_save', 'toggle_like', 'record_open', 'update_progress']);
    if (!bookActions.has(action) && action !== 'update_prefs') {
      throw new functions.https.HttpsError('invalid-argument', 'Unsupported library action.');
    }
    if (bookActions.has(action) && !bookId) {
      throw new functions.https.HttpsError('invalid-argument', 'bookId is required.');
    }

    try {
      await assertNotInMaintenance(uid);
      if (bookActions.has(action)) {
        const metaSnap = await db.collection('libraryBooks').doc(bookId).get();
        if (!metaSnap.exists) {
          throw new functions.https.HttpsError('not-found', 'Book not found.');
        }
        const meta = { id: metaSnap.id, ...(metaSnap.data() as Omit<LibraryBookMeta, 'id'>) };
        if (!isEligibleLibraryBook(meta)) {
          throw new functions.https.HttpsError('permission-denied', 'Book is not approved.');
        }
      }

      const libRef = db.collection('userLibrary').doc(uid);

      const updated = await db.runTransaction(async (tx) => {
        const snap = await tx.get(libRef);
        const cur = snap.exists ? { ...emptyUserLibrary(), ...snap.data() } : emptyUserLibrary();
        const nowMs = Date.now();

        if (action === 'toggle_save') {
          const set = new Set<string>(cur.savedIds);
          if (set.has(bookId)) set.delete(bookId);
          else set.add(bookId);
          cur.savedIds = [...set];
        } else if (action === 'toggle_like') {
          const set = new Set<string>(cur.likedIds);
          if (set.has(bookId)) set.delete(bookId);
          else set.add(bookId);
          cur.likedIds = [...set];
        } else if (action === 'record_open') {
          cur.history = [
            { id: bookId, atMs: nowMs },
            ...(Array.isArray(cur.history) ? cur.history.filter((h: any) => h?.id !== bookId) : [])
          ].slice(0, MAX_HISTORY);
        } else if (action === 'update_progress') {
          const chapter = typeof data?.chapter === 'number' && Number.isInteger(data.chapter) && data.chapter >= 0
            ? data.chapter
            : 0;
          const pct = typeof data?.pct === 'number' && Number.isFinite(data.pct)
            ? Math.max(0, Math.min(100, Math.round(data.pct)))
            : 0;
          cur.progress = {
            ...(cur.progress || {}),
            [bookId]: { chapter, pct, updatedAtMs: nowMs }
          };
          const completedSet = new Set<string>(cur.completedIds);
          if (data?.finished === true || pct >= 100) completedSet.add(bookId);
          cur.completedIds = [...completedSet];
        } else if (action === 'update_prefs') {
          if (Array.isArray(data?.interests)) {
            cur.interests = data.interests
              .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
              .map((x) => x.trim().slice(0, 40))
              .slice(0, MAX_INTERESTS);
          }
          if (typeof data?.readerSize === 'number' && Number.isFinite(data.readerSize)) {
            cur.readerSize = Math.max(15, Math.min(26, Math.round(data.readerSize)));
          }
          if (typeof data?.readerTheme === 'string' && VALID_THEMES.has(data.readerTheme)) {
            cur.readerTheme = data.readerTheme;
          }
        }

        tx.set(libRef, {
          userId: uid,
          ...cur,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        return cur;
      });

      return updated;
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('updateUserLibrary', 'Failed to update user library', err);
      throw new functions.https.HttpsError('internal', 'Failed to update library.');
    }
  }
);
