// ============================================
// SCRIPTUREQUEST — Central Firebase Admin SDK
// Single source of Admin initialization.
// Must be imported before any module uses Firestore,
// Auth, or Messaging at module scope.
// ============================================

import * as admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp();
}

export const db = admin.firestore();
export const auth = admin.auth();
export const messaging = admin.messaging();
export { admin };
