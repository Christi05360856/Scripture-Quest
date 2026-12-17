// ============================================
// SCRIPTUREQUEST v2.0 — Library Service (Spark-Compatible)
// Separates demo preview from production Firestore.
// Reads rights-cleared `libraryBooks`, protected `libraryContent`,
// and persists `userLibrary/{uid}` directly in Firestore (no paid Blaze plan needed).
// ============================================

import {
  collection, doc, getDoc, getDocs, setDoc, query, where
} from 'firebase/firestore';
import { auth, db } from '../firebase/config.js';
import { isDemo } from '../demo-v2.js';

const ALLOWED_RIGHTS = new Set(['public_domain', 'licensed']);
const MAX_HISTORY = 25;

export function isProductionLibraryMode() {
  return Boolean(!isDemo() && auth?.currentUser?.uid);
}

function emptyUserLibrary() {
  return {
    savedIds: [],
    likedIds: [],
    completedIds: [],
    history: [],
    progress: {},
    interests: []
  };
}

export async function fetchLibraryCatalogue() {
  if (!isProductionLibraryMode()) return { books: [] };
  const snap = await getDocs(
    query(collection(db, 'libraryBooks'), where('isApproved', '==', true))
  );
  const books = [];
  snap.forEach((d) => {
    const data = d.data() || {};
    if (
      ALLOWED_RIGHTS.has(data.rightsStatus) &&
      data.isDemoPlaceholder !== true &&
      typeof data.title === 'string' &&
      data.title.trim()
    ) {
      books.push({ id: d.id, ...data });
    }
  });
  books.sort((a, b) => (b.bookOfWeek ? 1 : 0) - (a.bookOfWeek ? 1 : 0));
  return { books };
}

export async function fetchLibraryBookContent(bookId) {
  if (!isProductionLibraryMode() || !bookId) return null;
  const snap = await getDoc(doc(db, 'libraryContent', bookId));
  if (!snap.exists()) return null;
  const data = snap.data() || {};
  return {
    bookId,
    chapters: Array.isArray(data.chapters) ? data.chapters : []
  };
}

export async function fetchUserLibrary() {
  const uid = auth?.currentUser?.uid;
  if (!isProductionLibraryMode() || !uid) return null;
  const snap = await getDoc(doc(db, 'userLibrary', uid));
  if (!snap.exists()) return emptyUserLibrary();
  return { ...emptyUserLibrary(), ...snap.data() };
}

export async function mutateUserLibrary(payload = {}) {
  const uid = auth?.currentUser?.uid;
  if (!isProductionLibraryMode() || !uid) return null;

  const ref = doc(db, 'userLibrary', uid);
  const snap = await getDoc(ref);
  const cur = snap.exists() ? { ...emptyUserLibrary(), ...snap.data() } : emptyUserLibrary();
  const { action, bookId } = payload;

  if (action === 'toggle_save' && bookId) {
    const set = new Set(cur.savedIds);
    if (set.has(bookId)) set.delete(bookId); else set.add(bookId);
    cur.savedIds = [...set];
  } else if (action === 'toggle_like' && bookId) {
    const set = new Set(cur.likedIds);
    if (set.has(bookId)) set.delete(bookId); else set.add(bookId);
    cur.likedIds = [...set];
  } else if (action === 'record_open' && bookId) {
    cur.history = [
      { id: bookId, atMs: Date.now() },
      ...(Array.isArray(cur.history) ? cur.history.filter((h) => h?.id !== bookId) : [])
    ].slice(0, MAX_HISTORY);
  } else if (action === 'update_progress' && bookId) {
    const chapter = Number.isInteger(payload.chapter) && payload.chapter >= 0 ? payload.chapter : 0;
    const totalChapters = Number.isInteger(payload.totalChapters) && payload.totalChapters > 0
      ? payload.totalChapters
      : 1;
    const pct = Math.min(100, Math.max(0, Math.round(((chapter + 1) / totalChapters) * 100)));
    cur.progress = {
      ...(cur.progress || {}),
      [bookId]: { chapter, totalChapters, pct, updatedAtMs: Date.now() }
    };
    if (payload.finished === true) {
      cur.completedIds = [...new Set([...(cur.completedIds || []), bookId])];
    }
  } else if (action === 'set_interests' && Array.isArray(payload.interests)) {
    cur.interests = payload.interests.filter((x) => typeof x === 'string' && x.trim()).slice(0, 12);
  }

  await setDoc(ref, { ...cur, updatedAtMs: Date.now() }, { merge: true });
  return cur;
}
