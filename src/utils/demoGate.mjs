/**
 * ScriptureQuest v2 — Pure demo-mode environment gate.
 * Shared by src/demo-v2.js and Node automated tests (.mjs).
 *
 * Production builds (where DEV !== true and VITE_ENABLE_DEMO !== 'true')
 * strictly disallow demo mode regardless of URL params or localStorage.
 */

export const DEMO_STORAGE_KEY = 'sq_demo';

export function isDemoAllowed(env = {}) {
  return Boolean(env?.DEV === true || env?.VITE_ENABLE_DEMO === 'true');
}

export function isDemo(env = {}, search = '', storage = null) {
  if (!isDemoAllowed(env)) {
    try { storage?.removeItem?.(DEMO_STORAGE_KEY); } catch (_) {}
    return false;
  }
  try {
    const q = new URLSearchParams(search || '');
    if (q.get('demo') === '0') {
      storage?.removeItem?.(DEMO_STORAGE_KEY);
      return false;
    }
    if (q.has('demo') && q.get('demo') !== '0') {
      storage?.setItem?.(DEMO_STORAGE_KEY, '1');
      return true;
    }
    if (storage?.getItem?.(DEMO_STORAGE_KEY) === '1') {
      return true;
    }
    return env?.VITE_DEFAULT_DEMO === 'true';
  } catch (_) {
    return false;
  }
}
