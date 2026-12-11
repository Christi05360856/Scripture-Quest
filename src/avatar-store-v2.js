/**
 * ScriptureQuest v2 — saved avatar
 *
 * Saves instantly on the device, then syncs to users/{uid}.avatar in the background.
 * NOTE (backend phase): firestore.rules `isSafeProfileUpdate()` does not allow the `avatar`
 * field yet, so the cloud write is rejected today and silently ignored. Add 'avatar' to that
 * allowlist (and expose a public profile for other players to read) when we reach the backend.
 */
import { doc, updateDoc } from 'firebase/firestore';
import { db, auth } from './firebase/config.js';
import { getUserProfile, getCurrentUser, setState } from './state/store.js';
import { avatarHTML, normalizeAvatarConfig } from './avatar-v2.js';

const KEY = 'sq_v2_avatar';

function uid() {
  return getCurrentUser()?.uid || auth?.currentUser?.uid || '';
}

/** Saved config (account first, then this device) or null if the user never customised. */
export function getSavedAvatar() {
  const account = getUserProfile?.()?.avatar;
  if (account && typeof account === 'object') return normalizeAvatarConfig(account, uid());
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') return normalizeAvatarConfig(raw, uid());
  } catch (_) { /* ignore corrupt value */ }
  return null;
}

/** Config to edit / render for the signed-in user (saved one, else their generated default). */
export function getMyAvatar() {
  return getSavedAvatar() || uid() || 'guest';
}

export function myAvatarHTML(opts = {}) {
  return avatarHTML(getMyAvatar(), { seed: uid(), ...opts });
}

export async function saveMyAvatar(config) {
  const cfg = normalizeAvatarConfig(config, uid());
  try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) { /* storage unavailable */ }

  const profile = getUserProfile?.();
  if (profile) setState('auth', { profile: { ...profile, avatar: cfg } });
  window.dispatchEvent(new CustomEvent('sq:avatar-changed', { detail: cfg }));

  let synced = false;
  const id = uid();
  if (id) {
    try {
      await updateDoc(doc(db, 'users', id), { avatar: cfg });
      synced = true;
    } catch (err) {
      console.warn('[Avatar] cloud sync skipped:', err?.code || err?.message);
    }
  }
  return { config: cfg, synced };
}