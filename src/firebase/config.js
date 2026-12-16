// ============================================
// SCRIPTUREQUEST V4 — Firebase Configuration
// Single source of truth. Modular SDK (v10).
// Imported by all services — never duplicated.
// ============================================

import { initializeApp }         from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import { getAnalytics }           from 'firebase/analytics';

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCqe7f1APzzWX4s9gsIxF-byiU7qJ9eT7g",
  authDomain: "system-overhaul.firebaseapp.com",
  projectId: "system-overhaul",
  storageBucket: "system-overhaul.firebasestorage.app",
  messagingSenderId: "902227040128",
  appId: "1:902227040128:web:fb38d004fabf8ef35e5365",
  measurementId: "G-46V13WEGT2"
};

// ── Initialize app ──
const app = initializeApp(firebaseConfig);

// ── Services ──
export const auth      = getAuth(app);
export const db        = getFirestore(app);
export const functions = getFunctions(app);
export const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null;

// ── Optional Firebase Emulator Suite connection (dev only, explicit opt-in) ──
const useEmulators = Boolean(import.meta.env?.DEV && import.meta.env?.VITE_USE_EMULATORS === 'true');
if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  console.log('[Firebase] Connected to local Emulator Suite (Auth 9099, Firestore 8080, Functions 5001)');
}

// ── Auth persistence: LOCAL
// Users stay logged in across sessions and browser restarts.
// Resolves the "must re-login every time" complaint.
setPersistence(auth, browserLocalPersistence)
  .then(() => console.log('[Auth] Persistence: LOCAL — users stay logged in'))
  .catch(err => console.error('[Auth] Persistence error:', err));

export default app;
