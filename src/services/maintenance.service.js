// ============================================
// SCRIPTUREQUEST v2.0 — Maintenance Mode Gate
// Listens to Firestore `config/maintenance` in real time.
// When `enabled === true` (and user is not in `allowedTestUids`),
// shows a full-screen maintenance overlay and blocks gameplay.
// Automatically clears when disabled from `/admin` in January.
// ============================================

import { doc, getDoc, onSnapshot } from 'firebase/firestore';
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
    if (signOutBtn) signOutBtn.style.display = signedIn ? '' : 'none';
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
    </div>
  `;

  document.body.appendChild(overlay);
  overlay.querySelector('#sq-maint-signout')?.addEventListener('click', () => {
    window.sqSignOut?.();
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
