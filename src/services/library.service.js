// ============================================
// SCRIPTUREQUEST v2.0 — Library Service
// Separates demo preview from production backend.
// In production, loads only approved & rights-cleared
// books via Cloud Functions and persists userLibrary/{uid}.
// ============================================

import { httpsCallable } from 'firebase/functions';
import { auth, functions } from '../firebase/config.js';
import { FUNCTIONS } from '../utils/constants.js';
import { isDemo } from '../demo-v2.js';

const _getCatalogue = httpsCallable(functions, FUNCTIONS.GET_LIBRARY_CATALOGUE);
const _getBookContent = httpsCallable(functions, FUNCTIONS.GET_LIBRARY_BOOK_CONTENT);
const _getUserLibrary = httpsCallable(functions, FUNCTIONS.GET_USER_LIBRARY);
const _updateUserLibrary = httpsCallable(functions, FUNCTIONS.UPDATE_USER_LIBRARY);

export function isProductionLibraryMode() {
  return Boolean(!isDemo() && auth?.currentUser?.uid);
}

export async function fetchLibraryCatalogue() {
  if (!isProductionLibraryMode()) return { books: [] };
  const res = await _getCatalogue({});
  return res.data || { books: [] };
}

export async function fetchLibraryBookContent(bookId) {
  if (!isProductionLibraryMode()) return null;
  const res = await _getBookContent({ bookId });
  return res.data || null;
}

export async function fetchUserLibrary() {
  if (!isProductionLibraryMode()) return null;
  const res = await _getUserLibrary({});
  return res.data || null;
}

export async function mutateUserLibrary(payload) {
  if (!isProductionLibraryMode()) return null;
  const res = await _updateUserLibrary(payload);
  return res.data || null;
}
