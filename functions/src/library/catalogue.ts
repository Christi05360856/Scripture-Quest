// ============================================
// SCRIPTUREQUEST v2.0 — Christian Digital Library Catalogue
// Rights-aware catalogue & protected content delivery.
// Separates catalogue metadata (libraryBooks) from
// book content (libraryContent). Never serves unapproved,
// pending-rights, or placeholder/demo entries.
// ============================================

import * as functions from 'firebase-functions';
import { db } from '../firebaseAdmin';
import { logError } from '../utils/helpers';

export const ALLOWED_RIGHTS_STATUSES = new Set(['public_domain', 'licensed']);

export interface LibraryBookMeta {
  id: string;
  title: string;
  author: string;
  publisher?: string;
  edition?: string;
  publishedYear?: string;
  origin?: string;
  categories?: string[];
  tone?: number;
  about?: string;
  bio?: string;
  rightsStatus?: string;
  isApproved?: boolean;
  bookOfWeek?: boolean;
  chapterCount?: number;
  isDemoPlaceholder?: boolean;
}

export function isEligibleLibraryBook(book: LibraryBookMeta | null | undefined): boolean {
  if (!book || typeof book.id !== 'string' || !book.id.trim()) return false;
  if (book.isApproved !== true) return false;
  if (!book.rightsStatus || !ALLOWED_RIGHTS_STATUSES.has(book.rightsStatus)) return false;
  if (book.isDemoPlaceholder === true) return false;
  if (typeof book.author === 'string' && /^demo author/i.test(book.author.trim())) return false;
  if (typeof book.title !== 'string' || !book.title.trim()) return false;
  return true;
}

export function sanitizeBookMeta(book: LibraryBookMeta) {
  return {
    id: book.id,
    title: book.title,
    author: book.author || 'Unknown',
    publisher: book.publisher || '',
    edition: book.edition || '',
    publishedYear: book.publishedYear || 'Not available',
    origin: book.origin || 'intl',
    categories: Array.isArray(book.categories) ? book.categories : [],
    tone: typeof book.tone === 'number' ? book.tone : 0,
    about: book.about || '',
    bio: book.bio || '',
    rightsStatus: book.rightsStatus!,
    bookOfWeek: book.bookOfWeek === true,
    chapterCount: typeof book.chapterCount === 'number' ? book.chapterCount : 0
  };
}

export const getLibraryCatalogue = functions.https.onCall(async (_data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
  }

  try {
    const snap = await db
      .collection('libraryBooks')
      .where('isApproved', '==', true)
      .get();

    const books = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<LibraryBookMeta, 'id'>) }))
      .filter(isEligibleLibraryBook)
      .map(sanitizeBookMeta);

    return { books };
  } catch (err: unknown) {
    if (err instanceof functions.https.HttpsError) throw err;
    logError('getLibraryCatalogue', 'Failed to load catalogue', err);
    throw new functions.https.HttpsError('internal', 'Failed to load library catalogue.');
  }
});

export const getLibraryBookContent = functions.https.onCall(
  async (data: { bookId?: unknown } | undefined, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be logged in.');
    }
    const bookId = typeof data?.bookId === 'string' ? data.bookId.trim() : '';
    if (!bookId) {
      throw new functions.https.HttpsError('invalid-argument', 'bookId is required.');
    }

    try {
      const metaSnap = await db.collection('libraryBooks').doc(bookId).get();
      if (!metaSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Book not found.');
      }

      const meta = { id: metaSnap.id, ...(metaSnap.data() as Omit<LibraryBookMeta, 'id'>) };
      if (!isEligibleLibraryBook(meta)) {
        throw new functions.https.HttpsError(
          'permission-denied',
          'This book is not licensed or approved for distribution.'
        );
      }

      const contentSnap = await db.collection('libraryContent').doc(bookId).get();
      if (!contentSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Book content is not available yet.');
      }

      const content = contentSnap.data()!;
      const chapters = Array.isArray(content.chapters) ? content.chapters : [];

      return {
        bookId,
        rightsStatus: meta.rightsStatus,
        edition: meta.edition || '',
        chapters
      };
    } catch (err: unknown) {
      if (err instanceof functions.https.HttpsError) throw err;
      logError('getLibraryBookContent', 'Failed to fetch book content', err);
      throw new functions.https.HttpsError('internal', 'Failed to load book content.');
    }
  }
);
