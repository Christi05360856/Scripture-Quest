// ============================================
// SCRIPTUREQUEST v2.0 — Maintenance Mode Gate
// Listens to Firestore `config/maintenance` in real time.
// When `enabled === true` (and user is not in `allowedTestUids`),
// shows a full-screen maintenance overlay and blocks gameplay.
// Automatically clears when disabled from `/admin` in January.
// ============================================

import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { db, auth } from '../firebase/config.js';

const DEFAULT_MSG =
  'ScriptureQuest v2.0 is currently undergoing scheduled maintenance. Your streaks, XP, badges, and learning progress are safe. We will reopen soon!';

let _unsub = null;
let _latest = { enabled: false, message: DEFAULT_MSG, allowedTestUids: [] };

function isBypassedForCurrentUser(cfg) {
  const uid = auth?.currentUser?.uid;
  if (!uid) return false;
  return Array.isArray(cfg?.allowedTestUids) && cfg.allowedTestUids.includes(uid);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function applyMaintenanceOverlay(cfg = _latest) {
  const existing = document.getElementById('sq-maintenance-overlay');
  const active = Boolean(cfg?.enabled) && !isBypassedForCurrentUser(cfg);

  if (!active) {
    if (existing) existing.remove();
    document.body.classList.remove('sq-maintenance-active');
    return false;
  }

  document.body.classList.add('sq-maintenance-active');
  const msg = cfg.message || DEFAULT_MSG;
  const signedIn = Boolean(auth?.currentUser?.uid);

  if (existing) {
    const msgEl = existing.querySelector('#sq-maint-msg');
    if (msgEl) msgEl.textContent = msg;
    const signOutBtn = existing.querySelector('#sq-maint-signout');
    if (signOutBtn) signOutBtn.style.display = signedIn ? 'inline-flex' : 'none';
    const qaWrap = existing.querySelector('#sq-maint-qa-wrap');
    if (qaWrap) qaWrap.style.display = signedIn ? 'none' : 'block';
    return true;
  }

  const overlay = document.createElement('div');
  overlay.id = 'sq-maintenance-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Scheduled Maintenance');
  overlay.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:99999',
    'display:flex', 'align-items:center', 'justify-content:center',
    'padding:24px',
    'background:linear-gradient(160deg,#0f172a 0%,#1e1b4b 100%)',
    'color:#f8fafc', 'font-family:inherit', 'text-align:center'
  ].join(';');

  overlay.innerHTML = `
    <div style="max-width:440px;width:100%;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);border-radius:20px;padding:32px 24px;box-shadow:0 20px 50px rgba(0,0,0,0.45)">
      <div style="font-size:46px;margin-bottom:14px" aria-hidden="true">🛠️</div>
      <h1 style="font-size:22px;font-weight:800;margin:0 0 10px;letter-spacing:-0.3px">ScriptureQuest v2.0 Maintenance</h1>
      <p id="sq-maint-msg" style="font-size:15px;line-height:1.6;color:#cbd5e1;margin:0 0 20px">${escapeHtml(msg)}</p>
      <div style="background:rgba(52,211,153,0.12);border:1px solid rgba(52,211,153,0.3);border-radius:12px;padding:12px 14px;font-size:13px;color:#a7f3d0;margin-bottom:20px">
        🔥 Your streaks, XP, badges, and reading progress are safely preserved during maintenance.
      </div>
      <button type="button" id="sq-maint-signout" style="display:${signedIn ? 'inline-flex' : 'none'};align-items:center;justify-content:center;padding:10px 18px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:transparent;color:#f8fafc;font-weight:600;font-size:14px;cursor:pointer">
        Sign Out
      </button>
      <div id="sq-maint-qa-wrap" style="display:${signedIn ? 'none' : 'block'};margin-top:8px">
        <button type="button" id="sq-maint-qa-toggle" style="background:none;border:none;color:#94a3b8;font-size:12px;text-decoration:underline;cursor:pointer">
          QA Tester Sign In
        </button>
        <form id="sq-maint-qa-form" style="display:none;margin-top:14px;text-align:left;gap:8px;flex-direction:column">
          <input type="email" id="sq-maint-email" required placeholder="QA account email" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.7);color:#f8fafc;font-size:14px"/>
          <input type="password" id="sq-maint-pass" required placeholder="Password" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.7);color:#f8fafc;font-size:14px"/>
          <div id="sq-maint-qa-err" style="font-size:12px;color:#fca5a5;min-height:16px"></div>
          <button type="submit" id="sq-maint-qa-submit" style="padding:10px 14px;border-radius:10px;border:none;background:#6c74e8;color:#fff;font-weight:700;font-size:14px;cursor:pointer">
            Sign In to QA Account
          </button>
        </form>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  overlay.querySelector('#sq-maint-signout')?.addEventListener('click', () => {
    window.sqSignOut?.();
  });
  overlay.querySelector('#sq-maint-qa-toggle')?.addEventListener('click', () => {
    const form = overlay.querySelector('#sq-maint-qa-form');
    if (form) form.style.display = form.style.display === 'none' ? 'flex' : 'none';
  });
  overlay.querySelector('#sq-maint-qa-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = overlay.querySelector('#sq-maint-email')?.value?.trim() || '';
    const pass = overlay.querySelector('#sq-maint-pass')?.value || '';
    const errEl = overlay.querySelector('#sq-maint-qa-err');
    const subBtn = overlay.querySelector('#sq-maint-qa-submit');
    if (errEl) errEl.textContent = '';
    if (subBtn) { subBtn.disabled = true; subBtn.textContent = 'Signing in…'; }
    try {
      const cred = await signInWithEmailAndPassword(auth, email, pass);
      if (!isBypassedForCurrentUser(_latest)) {
        if (errEl) errEl.textContent = `Signed in (${cred.user.uid}), but this UID is not in QA Test Account UIDs.`;
      } else {
        applyMaintenanceOverlay(_latest);
      }
    } catch (err) {
      if (errEl) errEl.textContent = err?.message || 'Sign-in failed.';
    } finally {
      if (subBtn) { subBtn.disabled = false; subBtn.textContent = 'Sign In to QA Account'; }
    }
  });
  return true;
}

export async function initMaintenanceWatcher() {
  try {
    const snap = await getDoc(doc(db, 'config', 'maintenance'));
    if (snap.exists()) {
      _latest = { ..._latest, ...snap.data() };
      applyMaintenanceOverlay(_latest);
    }
  } catch (_) { /* fail open if config doc doesn't exist yet */ }

  if (!_unsub) {
    _unsub = onSnapshot(
      doc(db, 'config', 'maintenance'),
      (snap) => {
        _latest = snap.exists()
          ? { enabled: false, message: DEFAULT_MSG, allowedTestUids: [], ...snap.data() }
          : { enabled: false, message: DEFAULT_MSG, allowedTestUids: [] };
        applyMaintenanceOverlay(_latest);
      },
      () => {}
    );
  }
  return _latest;
}

export function refreshMaintenanceGateForUser() {
  return applyMaintenanceOverlay(_latest);
}
