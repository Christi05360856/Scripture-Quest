/**
 * Usernames. One doc per name: usernames/{name} = { uid }.
 * The doc id is the name, so two users can never hold the same one.
 */
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import { db } from '../firebase/config.js';
import { getCurrentUser } from '../state/store.js';
import { isDemo } from '../demo-v2.js';

const RESERVED = ['admin', 'support', 'scripturequest', 'moderator'];
const cacheKey = (uid) => `sq_username_${uid}`;

export const cleanUsername = (raw) => String(raw || '').trim().replace(/^@/, '').toLowerCase();

export function usernameError(name) {
  if (name.length < 3) return 'Use at least 3 characters.';
  if (!/^[a-z0-9_]{3,20}$/.test(name)) return 'Up to 20 letters, numbers or _ only.';
  if (RESERVED.includes(name)) return 'That username is reserved.';
  return '';
}

export function cachedUsername() {
  const uid = getCurrentUser()?.uid;
  try { return (uid && localStorage.getItem(cacheKey(uid))) || ''; } catch (_) { return ''; }
}

function remember(uid, name) {
  try { localStorage.setItem(cacheKey(uid), name); } catch (_) { /* ignore */ }
}

export async function fetchUsername() {
  const uid = getCurrentUser()?.uid;
  if (!uid || isDemo()) return cachedUsername();
  const snap = await getDoc(doc(db, 'users', uid));
  const name = snap.data()?.username || '';
  remember(uid, name);
  return name;
}

export async function isUsernameFree(name) {
  if (isDemo()) return true;
  const snap = await getDoc(doc(db, 'usernames', name));
  return !snap.exists() || snap.data().uid === getCurrentUser()?.uid;
}

/** Reserve the name and release the old one in a single transaction. */
export async function claimUsername(name) {
  const uid = getCurrentUser()?.uid;
  if (!uid) throw new Error('Sign in to choose a username.');
  if (!isDemo()) {
    await runTransaction(db, async (tx) => {
      const nameRef = doc(db, 'usernames', name);
      const userRef = doc(db, 'users', uid);
      const taken = await tx.get(nameRef);
      const old = (await tx.get(userRef)).data()?.username;
      if (taken.exists() && taken.data().uid !== uid) throw new Error('Username not available.');
      if (!taken.exists()) tx.set(nameRef, { uid });
      if (old && old !== name) tx.delete(doc(db, 'usernames', old));
      tx.set(userRef, { username: name }, { merge: true });
    });
  }
  remember(uid, name);
  window.dispatchEvent(new CustomEvent('sq:username-changed'));
}
