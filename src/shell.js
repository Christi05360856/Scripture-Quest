// Single source for all v2 styles. Order matters: tokens first, then legacy fixes, then screens.
import '../styles/tokens-v2.css';
import '../styles/v2-fixes.css';
import '../styles/shell-home-v2.css';
import '../styles/onboarding-v2.css';
import '../styles/learn-v2.css';
import '../styles/quiz-v2.css';
import '../styles/revision-v2.css';
import '../styles/home-v2.css';
import '../styles/leaderboard-v2.css';
import '../styles/chrome-v2.css';
import '../styles/front-door-v2.css';
import '../styles/avatar-v2.css';
import '../styles/settings-v2.css';
import '../styles/profile-v2.css';
import '../styles/friends-v2.css';
import '../styles/reader-v2.css';
import { MASCOT_COPY, renderMascot } from './mascot.js';
import { getOnboardingProfile } from './onboarding-v2.js';
import { setTheme, getCurrentTheme } from './services/theme.service.js';
import { getUserProfile, getUserStats } from './state/store.js';
import { openSettingsV2 } from './settings-v2.js';
import { readingSummary } from './reading-store-v2.js';
import { getBookByName } from './bible/books.js';

const STORAGE_KEYS = {
  theme: 'sq_v2_theme',
  notifications: 'sq_v2_notifications',
  phoneNumber: 'sq_v2_phone_number',
  networkProvider: 'sq_v2_network_provider',
  contactDiscovery: 'sq_v2_contact_discovery',
  nudgeIndex: 'sq_v2_nudge_index',
  preLoginDismissed: 'sq_v2_prelogin_dismissed',
  profile: 'sq_v2_profile',
  feed: 'sq_v2_notif_feed'
};
const NUDGE_SESSION_KEY = 'sq_v2_nudge_shown';
const MAIN_TABS = ['home', 'learn', 'quiz', 'groups', 'profile'];
const TAB_ALIAS = { friends: 'profile', battles: 'profile', badges: 'profile', rewards: 'profile', ranks: 'profile', leaderboard: 'profile', revisions: 'learn' };

const SAMPLE_WEB_VERSE = {
  ref: 'Psalm 119:105 (WEB)',
  text: 'Your word is a lamp to my feet, and a light for my path.'
};

const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
  learn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg>',
  quiz: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L3 14h8l-1 8 10-12h-8z"/></svg>',
  groups: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>'
};

export function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderBackButton(id = 'sq-back-btn') {
  return `<button type="button" id="${id}" class="sq-back-btn" aria-label="Go back">${ICONS.back}</button>`;
}

/* ---------- profile (name / handle / bio) ---------- */
const DEFAULT_PROFILE = { name: 'Grace Adeyemi', handle: '@grace_reads', bio: '' };

export function getProfile() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.profile) || '{}'); } catch (_) { /* ignore */ }
  // Prefer the real account name over the placeholder; a name the user edited locally still wins.
  const account = getUserProfile?.()?.displayName;
  return { ...DEFAULT_PROFILE, ...(account ? { name: account } : {}), ...saved };
}

export function saveProfilePatch(patch) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.profile) || '{}'); } catch (_) { /* ignore */ }
  localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify({ ...saved, ...patch }));
}

export function saveProfile(profile) {
  localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify({ ...getProfile(), ...profile }));
}

/* ---------- reading summary shared by Home + Profile ---------- */
export function getReadingSummary() {
  // The book in progress, or the one picked during onboarding, or Mark.
  return readingSummary(getBookByName(getOnboardingProfile().monthlyBook)?.id);
}

/* ---------- notifications feed (sample data until wired to Firestore) ---------- */
const DEFAULT_FEED = [
  { id: 'n1', icon: '🔄', title: '2 revisions due today', body: 'Keep what you learned fresh.', time: 'Now', target: 'revisions', read: false },
  { id: 'n2', icon: '👥', title: 'Amaka Obi sent you a friend request', body: '', time: '1h', target: 'profile', read: false },
  { id: 'n3', icon: '💬', title: 'New message in Gospel Readers', body: 'Grace posted a reflection.', time: '2h', target: 'groups', read: false },
  { id: 'n4', icon: '🔥', title: 'Keep your streak alive', body: 'A few verses today still counts.', time: 'Yesterday', target: 'learn', read: true }
];

export function getFeed() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.feed) || 'null');
    if (Array.isArray(raw)) return raw;
  } catch (_) {}
  return DEFAULT_FEED.map((n) => ({ ...n }));
}

function saveFeed(feed) {
  localStorage.setItem(STORAGE_KEYS.feed, JSON.stringify(feed));
  refreshBellDots();
}

export function getUnreadCount() {
  return getFeed().filter((n) => !n.read).length;
}

export function refreshBellDots() {
  const n = getUnreadCount();
  document.querySelectorAll('[data-sq-bell-dot]').forEach((el) => {
    el.textContent = n > 9 ? '9+' : String(n);
    el.classList.toggle('sq-hidden', n === 0);
  });
}

/* ---------- toast + bottom sheet ---------- */
export function toast(message, { duration = 2600, type = 'info' } = {}) {
  let el = document.getElementById('sq-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sq-toast';
    document.body.appendChild(el);
  }
  el.className = `sq-toast${type === 'success' || type === 'error' ? ` is-${type}` : ''}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('is-visible'), duration);
}

/**
 * Open sign-in for callers such as quiz-v2.
 * Frontend testing: prefers the demo session path so Profile/Quiz stay reachable
 * without Firebase. Falls back to the auth modal / SQ.openAuthModal when present.
 * Real Firebase auth is unchanged — this only chooses how the UI enters a session.
 */
export function openSignIn() {
  // Prefer explicit app helpers when available (wired in app.js).
  if (typeof window.SQ?.openAuthModal === 'function') {
    try { window.SQ.openAuthModal(); return; } catch (_) { /* fall through */ }
  }
  if (typeof window.openAuthModal === 'function') {
    try { window.openAuthModal(); return; } catch (_) { /* fall through */ }
  }
  // Demo path used during frontend testing (Batch A).
  import('./demo-v2.js')
    .then((demo) => {
      demo.enableDemoMode?.();
      demo.resetDemoQuizAttempts?.();
      return demo.simulateDemoSignIn?.(() => {
        try { window.sqHideSplash?.(); } catch (_) {}
        try { window.sqRouteV2?.('home'); } catch (_) {}
        try { window.showScreen?.('path'); } catch (_) {}
      });
    })
    .catch(() => {
      // Last resort: show the auth modal markup if it exists.
      document.getElementById('auth-modal')?.classList.remove('hidden');
    });
}

let sheetPrevFocus = null;
let sheetKeyHandler = null;

export function closeSheet() {
  const root = document.getElementById('sq-sheet-root');
  document.body.classList.remove('sq-sheet-open');
  if (sheetKeyHandler) {
    document.removeEventListener('keydown', sheetKeyHandler);
    sheetKeyHandler = null;
  }
  if (!root) return;
  root.removeAttribute('id'); // the id is free immediately, so a new sheet can open during the exit animation
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduce) root.remove();
  else { root.classList.add('is-closing'); setTimeout(() => root.remove(), 220); }
  const prev = sheetPrevFocus;
  sheetPrevFocus = null;
  try { prev?.focus?.({ preventScroll: true }); } catch (_) { /* optional */ }
}

export function openSheet(html, { onMount, label = 'Dialog' } = {}) {
  const carry = document.getElementById('sq-sheet-root') ? sheetPrevFocus : document.activeElement;
  closeSheet();
  sheetPrevFocus = carry && carry !== document.body ? carry : null;

  const wrap = document.createElement('div');
  wrap.id = 'sq-sheet-root';
  wrap.className = 'sq-sheet-backdrop';
  wrap.innerHTML = `<div class="sq-sheet" role="dialog" aria-modal="true" aria-label="${escapeHTML(label)}" tabindex="-1"><div class="sq-sheet-handle"></div>${html}</div>`;
  wrap.addEventListener('click', (e) => { if (e.target === wrap) closeSheet(); });
  document.body.appendChild(wrap);
  document.body.classList.add('sq-sheet-open');
  const sheet = wrap.querySelector('.sq-sheet');

  sheetKeyHandler = (e) => { if (e.key === 'Escape') closeSheet(); };
  document.addEventListener('keydown', sheetKeyHandler);

  // Swipe down on the top of the sheet to dismiss.
  let drag = null;
  sheet.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const top = sheet.getBoundingClientRect().top;
    drag = (sheet.scrollTop > 0 || t.clientY - top > 76) ? null : { y: t.clientY, dy: 0 };
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (!drag) return;
    drag.dy = Math.max(0, e.touches[0].clientY - drag.y);
    sheet.classList.add('is-dragging');
    sheet.style.transform = `translateY(${drag.dy}px)`;
  }, { passive: true });
  sheet.addEventListener('touchend', () => {
    if (!drag) return;
    const { dy } = drag;
    drag = null;
    sheet.classList.remove('is-dragging');
    if (dy > 90) closeSheet(); else sheet.style.transform = '';
  });

  if (typeof onMount === 'function') onMount(sheet);
  try { sheet.focus({ preventScroll: true }); } catch (_) { /* optional */ }
  return sheet;
}

/**
 * Dedicated notifications page (issue #4).
 * Informational only — tapping a notification marks it read and does not navigate.
 */
export function renderNotificationsPage(container, { onClose } = {}) {
  if (!container) return;

  const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function listHtml(feed) {
    if (!feed.length) {
      return `<p class="sq-notif-empty">You’re all caught up.</p>`;
    }
    return feed.map((n) => `
      <article class="sq-notif-item ${n.read ? '' : 'is-unread'}" data-nid="${n.id}" role="listitem">
        <span class="sq-notif-icon" aria-hidden="true">${n.icon}</span>
        <span class="sq-notif-text">
          <strong>${escapeHTML(n.title)}</strong>
          ${n.body ? `<small>${escapeHTML(n.body)}</small>` : ''}
        </span>
        <span class="sq-notif-time">${escapeHTML(n.time)}</span>
      </article>`).join('');
  }

  function paint() {
    const feed = getFeed();
    const unread = feed.filter((n) => !n.read).length;
    container.innerHTML = `
      <div class="sq-notif-page" data-sq-notif-page>
        <header class="sq-notif-page-head">
          <div class="sq-notif-page-titles">
            <h1>Notifications</h1>
            <p class="sq-notif-page-sub">${unread ? `${unread} unread` : 'All caught up'}</p>
          </div>
          <button type="button" class="sq-notif-close" id="sq-notif-close" aria-label="Close notifications">${CLOSE}</button>
        </header>
        <div class="sq-notif-page-toolbar">
          <button type="button" id="sq-notif-readall" class="sq-btn-ghost" ${unread ? '' : 'disabled'}>Mark all read</button>
        </div>
        <div id="sq-notif-list" class="sq-notif-list" role="list">${listHtml(feed)}</div>
      </div>`;

    container.querySelector('#sq-notif-close')?.addEventListener('click', () => {
      if (typeof onClose === 'function') onClose();
      else if (typeof window.sqRouteV2 === 'function') window.sqRouteV2('home');
    });

    container.querySelector('#sq-notif-readall')?.addEventListener('click', () => {
      saveFeed(getFeed().map((n) => ({ ...n, read: true })));
      paint();
    });

    // Informational only: mark read on tap, never navigate away.
    container.querySelector('#sq-notif-list')?.addEventListener('click', (e) => {
      const row = e.target.closest('[data-nid]');
      if (!row) return;
      const feedNow = getFeed();
      const item = feedNow.find((n) => n.id === row.dataset.nid);
      if (!item || item.read) return;
      item.read = true;
      saveFeed(feedNow);
      row.classList.remove('is-unread');
      const sub = container.querySelector('.sq-notif-page-sub');
      const left = feedNow.filter((n) => !n.read).length;
      if (sub) sub.textContent = left ? `${left} unread` : 'All caught up';
      const markAll = container.querySelector('#sq-notif-readall');
      if (markAll) markAll.disabled = left === 0;
    });
  }

  paint();
}

/** Opens the dedicated notifications page (no bottom sheet, no navigation on item tap). */
export function openNotifications() {
  if (typeof window.sqRouteV2 === 'function') {
    window.sqRouteV2('notifications');
    return;
  }
  const host = document.getElementById('sq-v2-viewport');
  if (host) {
    renderNotificationsPage(host, {
      onClose: () => {
        if (typeof window.sqRouteV2 === 'function') window.sqRouteV2('home');
      }
    });
  }
}

/**
 * Build month calendar cells: ice (unclaimed) vs fire (completed streak days).
 * @param {number} streak current streak length
 * @param {{ unlockToday?: boolean, previewOnly?: boolean }} opts
 *   unlockToday — today's cell starts as ice so the unlock animation can play
 *   previewOnly — don't mark today as fire yet (same as unlockToday for initial paint)
 */
export function buildStreakCalendarCells(streak = 0, opts = {}) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = now.getDate();
  const firstDow = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const active = new Set();
  for (let i = 0; i < streak; i += 1) {
    const d = new Date(now);
    d.setDate(today - i);
    if (d.getMonth() === m && d.getFullYear() === y) active.add(d.getDate());
  }
  // If we are about to animate today's unlock, keep today as ice initially.
  if (opts.unlockToday || opts.previewOnly) active.delete(today);

  const cells = [];
  for (let i = 0; i < firstDow; i += 1) cells.push('<span class="sq-cal-pad"></span>');
  for (let d = 1; d <= daysInMonth; d += 1) {
    const isToday = d === today;
    const isFire = active.has(d);
    const isFuture = d > today;
    let cls = 'sq-cal-day';
    if (isFire) cls += ' is-on is-fire';
    else if (!isFuture) cls += ' is-ice';
    if (isToday) cls += ' is-today';
    if (isToday && (opts.unlockToday || opts.previewOnly)) cls += ' is-pending-unlock';
    cells.push(`<span class="${cls}" data-day="${d}"><span class="sq-cal-num">${d}</span><span class="sq-cal-fx" aria-hidden="true"></span></span>`);
  }
  return {
    monthLabel: now.toLocaleString('en', { month: 'long', year: 'numeric' }),
    cellsHtml: cells.join(''),
    today
  };
}

/** Su–Sa week strip ending on today. `lit` days glow as fire; others stay icy/empty. */
export function buildWeekStrip(streak = 0, { unlockToday = false } = {}) {
  const labels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const now = new Date();
  const todayDow = now.getDay();
  // Days of the current week (Sunday start), each with whether it falls inside the streak.
  const cells = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - (todayDow - i));
    const daysAgo = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
    const isToday = i === todayDow;
    const inStreak = streak > 0 && daysAgo >= 0 && daysAgo < streak;
    // When unlocking, keep today unlit until the morph finishes.
    const lit = inStreak && !(unlockToday && isToday);
    let cls = 'sq-week-day';
    if (lit) cls += ' is-lit';
    else if (daysAgo >= 0) cls += ' is-ice';
    if (isToday) cls += ' is-today';
    if (isToday && unlockToday) cls += ' is-pending';
    cells.push(`<li class="${cls}" data-i="${i}"><span class="sq-week-label">${labels[i]}</span><span class="sq-week-dot" aria-hidden="true">${lit ? '✓' : ''}</span></li>`);
  }
  return `<ol class="sq-week-strip" aria-label="This week’s streak">${cells.join('')}</ol>`;
}

export function openStreakSheet(streak = 7, friends = []) {
  const { monthLabel, cellsHtml } = buildStreakCalendarCells(streak);
  const best = Math.max(streak, Number(getUserStats?.()?.longestStreak || 0));
  const weekStrip = buildWeekStrip(streak);

  // Compact mobile-first layout: small hero + week strip, then scrollable month.
  const personal = `
    <div class="sq-streak-sheet">
      <div class="sq-streak-hero sq-streak-hero--compact">
        <div class="sq-streak-flame" aria-hidden="true">🔥</div>
        <div class="sq-streak-hero-text">
          <div class="sq-streak-number">${streak}</div>
          <div class="sq-streak-label">day streak</div>
        </div>
        <div class="sq-streak-stats sq-streak-stats--inline">
          <div><strong>${streak}</strong><span>Now</span></div>
          <div><strong>${best}</strong><span>Best</span></div>
        </div>
      </div>
      ${weekStrip}
      <div class="sq-card sq-streak-cal-card">
        <div class="sq-cal-head">${monthLabel}</div>
        <div class="sq-cal-grid sq-cal-grid--compact" aria-label="Streak calendar">
          ${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span class="sq-cal-dow">${d}</span>`).join('')}
          ${cellsHtml}
        </div>
        <p class="sq-cal-legend"><span class="sq-cal-leg is-ice">Ice</span><span class="sq-cal-leg is-fire">Fire</span></p>
      </div>
      <button type="button" id="sq-streak-go" class="sq-btn-primary sq-streak-go">Take today’s quiz</button>
    </div>
  `;
  const friendsHTML = `
    <div class="sq-card sq-row-list">
      ${(friends || []).map((f) => `
        <div class="sq-person-row">
          <div class="sq-person-avatar">${escapeHTML(f.name.charAt(0))}</div>
          <div style="flex:1;font-weight:600;">${escapeHTML(f.name)}</div>
          <span class="sq-stat-pill streak">🔥 ${f.streak}</span>
        </div>`).join('') || '<p class="sq-muted" style="padding:12px;text-align:center;">No friends yet.</p>'}
    </div>
  `;

  openSheet(`
    ${friends.length ? `<div class="sq-tabs-inline">
      <button type="button" class="sq-seg-tab is-active" data-st="personal">Personal</button>
      <button type="button" class="sq-seg-tab" data-st="friends">Friends</button>
    </div>` : ''}
    <div id="sq-streak-body">${personal}</div>
  `, {
    onMount: (sheet) => {
      sheet.classList.add('sq-sheet--streak');
      const body = sheet.querySelector('#sq-streak-body');
      const bindGo = () => sheet.querySelector('#sq-streak-go')?.addEventListener('click', () => {
        closeSheet();
        window.sqRouteV2?.('quiz');
      });
      bindGo();
      sheet.querySelectorAll('[data-st]').forEach((tab) => {
        tab.addEventListener('click', () => {
          sheet.querySelectorAll('[data-st]').forEach((t) => t.classList.toggle('is-active', t === tab));
          body.innerHTML = tab.dataset.st === 'friends' ? friendsHTML : personal;
          bindGo();
        });
      });
    }
  });
}

/**
 * Post-quiz streak celebration: flame morph + count-up + week strip.
 * Only celebrates when `earned` is true (submit result). Continue → leaderboard.
 */
export function renderStreakUnlockScreen(container, {
  streak = 0,
  earned = false,
  streakBroken = false,
  onContinue
} = {}) {
  if (!container) return;

  const showUnlock = Boolean(earned) && !streakBroken && streak > 0;
  const displayStreak = showUnlock ? streak : Math.max(0, streak);
  const weekStrip = buildWeekStrip(displayStreak, { unlockToday: showUnlock });
  const perfectWeek = showUnlock && streak >= 7;

  container.innerHTML = `
    <div class="sq-streak-unlock ${showUnlock ? 'is-celebrating' : ''}" data-sq-streak-unlock>
      <div class="sq-su-hero">
        <div class="sq-flame-morph ${showUnlock ? 'is-animating' : 'is-static'}" aria-hidden="true">
          <span class="sq-flame-morph-shape"></span>
          <span class="sq-flame-morph-glow"></span>
        </div>
        <div class="sq-su-count" id="sq-su-count">${showUnlock ? 0 : displayStreak}</div>
        <p class="sq-su-label">day streak</p>
        <p class="sq-su-sub">${showUnlock
          ? (perfectWeek ? 'You kept the whole week warm.' : 'Today’s flame is yours.')
          : (streakBroken ? 'A fresh start is waiting tomorrow.' : 'Keep showing up.')}</p>
      </div>

      <div class="sq-su-week-wrap">
        ${weekStrip}
        ${perfectWeek ? '<p class="sq-su-perfect">Perfect week</p>' : ''}
      </div>

      <div class="sq-su-actions">
        <button type="button" class="sq-btn-glass" id="sq-su-continue" ${showUnlock ? 'disabled' : ''}>
          Continue
        </button>
      </div>
    </div>`;

  const continueBtn = container.querySelector('#sq-su-continue');
  const countEl = container.querySelector('#sq-su-count');
  const go = () => {
    if (typeof onContinue === 'function') onContinue();
    else if (typeof window.sqRouteV2 === 'function') window.sqRouteV2('ranks');
  };
  continueBtn?.addEventListener('click', go);

  if (!showUnlock) return;

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const finish = () => {
    // Light today’s week pill.
    const pending = container.querySelector('.sq-week-day.is-pending');
    if (pending) {
      pending.classList.remove('is-pending', 'is-ice');
      pending.classList.add('is-lit');
      const dot = pending.querySelector('.sq-week-dot');
      if (dot) dot.textContent = '✓';
    }
    if (countEl) countEl.textContent = String(displayStreak);
    continueBtn.disabled = false;
    continueBtn.classList.add('is-ready');
  };

  if (reduce) {
    container.querySelector('.sq-flame-morph')?.classList.add('is-done');
    finish();
    return;
  }

  // Count-up while the flame morphs (~1.8s).
  const target = displayStreak;
  const start = Math.max(0, target - Math.min(12, target));
  const t0 = performance.now();
  const dur = 1600;
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - (1 - p) ** 3;
    if (countEl) countEl.textContent = String(Math.round(start + (target - start) * eased));
    if (p < 1) requestAnimationFrame(tick);
    else finish();
  };
  requestAnimationFrame(tick);

  // Morph class stages driven by CSS animation length; mark done after.
  const morph = container.querySelector('.sq-flame-morph');
  setTimeout(() => morph?.classList.add('is-done'), 1700);
}

/* ---------- legacy cleanup ---------- */
function purgeLegacyChallengeAndPathArtifacts() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('challenge') || url.searchParams.has('challengeCode')) {
      url.searchParams.delete('challenge');
      url.searchParams.delete('challengeCode');
      window.history.replaceState({}, document.title, url.toString());
    }
  } catch (_) {}

  const legacySelectors = [
    '[data-challenge-code]', '[name="challengeCode"]', '#challenge-code-input', '.challenge-code-box',
    '.battle-fab', '#battle-fab', '[data-action="battle-fab"]',
    '[data-screen="path"]', '[data-screen="journey"]', '#screen-path', '#screen-journey',
    '[data-nav="path"]', '[data-nav="journey"]'
  ];
  document.querySelectorAll(legacySelectors.join(',')).forEach((el) => el.remove());
}

function getNextRotatingNudge() {
  // Nudge copy retained for potential reuse; the rotating toast itself is disabled (issue #8).
  const current = Number(localStorage.getItem(STORAGE_KEYS.nudgeIndex) || '0');
  const list = MASCOT_COPY.rotatingNudges || [];
  if (!list.length) return '';
  const text = list[current % list.length];
  localStorage.setItem(STORAGE_KEYS.nudgeIndex, String((current + 1) % list.length));
  return text;
}

function showNudgeOnce() {
  // Intentionally disabled — the automatic nudge is no longer needed.
  return;
}

// Theme: the v1 theme service owns light / dark / system (data-theme on <html>, synced to Firestore).
// v2 only adds the "sepia" reading tone on top of light, stored as data-sq-tone.
const BASE_THEMES = ['light', 'dark', 'system'];

function applyTone(tone) {
  const root = document.documentElement;
  if (tone === 'sepia') {
    root.setAttribute('data-sq-tone', 'sepia');
    localStorage.setItem(STORAGE_KEYS.theme, 'sepia');
  } else {
    root.removeAttribute('data-sq-tone');
    localStorage.removeItem(STORAGE_KEYS.theme);
  }
}

function applyTheme(choice) {
  const next = choice || 'light';
  if (next === 'sepia') {
    applyTone('sepia');
    Promise.resolve(setTheme('light')).catch(() => {});
    return;
  }
  applyTone(null);
  Promise.resolve(setTheme(BASE_THEMES.includes(next) ? next : 'light')).catch(() => {});
}

function getThemeChoice() {
  if (document.documentElement.getAttribute('data-sq-tone') === 'sepia') return 'sepia';
  const current = getCurrentTheme?.()?.current;
  if (BASE_THEMES.includes(current)) return current;
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function setImmersive(on) {
  document.body.classList.toggle('sq-hide-nav', Boolean(on));
}

function renderNavBar(activeTab) {
  const tabs = [
    { id: 'home', label: 'Home' },
    { id: 'learn', label: 'Learn' },
    { id: 'quiz', label: 'Quiz', center: true },
    { id: 'groups', label: 'Groups' },
    { id: 'profile', label: 'Profile' }
  ];
  return `
    <nav class="sq-5tab-nav" aria-label="Primary navigation">
      ${tabs.map((t) => `
        <button type="button"
          class="sq-tab-btn ${t.center ? 'sq-tab-center' : ''} ${activeTab === t.id ? 'is-active' : ''}"
          data-sq-tab="${t.id}" aria-current="${activeTab === t.id ? 'page' : 'false'}">
          <span class="sq-tab-icon" aria-hidden="true">${ICONS[t.id]}</span>
          <span class="sq-tab-label">${t.label}</span>
        </button>`).join('')}
    </nav>`;
}

function renderPreLoginModal() {
  return `
    <div id="sq-prelogin-modal" class="sq-prelogin-overlay sq-hidden" role="dialog" aria-modal="true" aria-labelledby="sq-prelogin-title">
      <div class="sq-prelogin-card">
        ${renderMascot({ size: 92 })}
        <h2 id="sq-prelogin-title">${MASCOT_COPY.preLoginTitle}</h2>
        <p class="sq-muted">${MASCOT_COPY.preLoginSubtitle}</p>
        <div id="sq-verse-preview" class="sq-verse-box sq-hidden">
          <strong>${SAMPLE_WEB_VERSE.ref}</strong>
          <p>“${SAMPLE_WEB_VERSE.text}”</p>
        </div>
        <div class="sq-prelogin-actions">
          <button type="button" id="sq-prelogin-get-started" class="sq-btn-primary">Get Started</button>
          <button type="button" id="sq-prelogin-existing" class="sq-btn-secondary">I already have an account</button>
          <button type="button" id="sq-prelogin-read-verse" class="sq-btn-ghost">Read a verse first</button>
        </div>
      </div>
    </div>`;
}

export function syncPhaseAShellState(activeScreen = 'home', { immersive = false } = {}) {
  purgeLegacyChallengeAndPathArtifacts();
  const resolved = TAB_ALIAS[activeScreen] || activeScreen;
  const normalized = MAIN_TABS.includes(resolved) ? resolved : 'home';

  document.querySelectorAll('[data-sq-tab]').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-sq-tab') === normalized;
    btn.classList.toggle('is-active', isCurrent);
    btn.setAttribute('aria-current', isCurrent ? 'page' : 'false');
  });
  setImmersive(immersive);
  closeSheet();
  refreshBellDots();
}

let keyboardListenersBound = false;

export function initPhaseAShell({ navigate } = {}) {
  // Restore only the v2 sepia tone here; light/dark/system is restored by the v1 theme service on boot.
  if (localStorage.getItem(STORAGE_KEYS.theme) === 'sepia') applyTone('sepia');
  purgeLegacyChallengeAndPathArtifacts();

  const root = document.getElementById('sq-v2-shell-root') || document.body;
  const shellContainer = document.createElement('div');
  shellContainer.id = 'sq-v2-shell-chrome';
  shellContainer.innerHTML = `
    <div id="sq-offline-banner" class="sq-offline-banner ${navigator.onLine ? 'sq-hidden' : ''}" role="status" aria-live="polite">
      You're offline. Changes will sync once connection returns.
    </div>
    <div id="sq-loading-screen" class="sq-loading-overlay sq-hidden" aria-live="polite">
      <div class="sq-loading-card">
        ${renderMascot({ size: 88 })}
        <p class="sq-loading-title">${MASCOT_COPY.loadingTitle}</p>
        <p class="sq-muted">${MASCOT_COPY.loadingSubtitle}</p>
      </div>
    </div>
    ${renderPreLoginModal()}
    ${renderNavBar('home')}
  `;
  root.prepend(shellContainer);

  const updateOfflineStatus = () => {
    document.getElementById('sq-offline-banner')?.classList.toggle('sq-hidden', navigator.onLine);
  };
  window.addEventListener('online', updateOfflineStatus);
  window.addEventListener('offline', updateOfflineStatus);

  if (!keyboardListenersBound) {
    keyboardListenersBound = true;
    const isField = (el) => el && el.matches && el.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea');
    document.addEventListener('focusin', (e) => {
      if (isField(e.target)) document.body.classList.add('sq-keyboard-open');
    });
    document.addEventListener('focusout', () => {
      setTimeout(() => {
        if (!isField(document.activeElement)) document.body.classList.remove('sq-keyboard-open');
      }, 80);
    });
  }

  shellContainer.querySelectorAll('[data-sq-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-sq-tab');
      if (typeof navigate === 'function') navigate(tab);
      else if (typeof window.showScreen === 'function') window.showScreen(tab);
    });
  });

  document.getElementById('sq-prelogin-read-verse')?.addEventListener('click', () => {
    document.getElementById('sq-verse-preview')?.classList.toggle('sq-hidden');
  });

  const dismissPreLogin = (targetScreen) => {
    localStorage.setItem(STORAGE_KEYS.preLoginDismissed, 'true');
    document.getElementById('sq-prelogin-modal')?.classList.add('sq-hidden');
    if (targetScreen && typeof navigate === 'function') navigate(targetScreen);
  };
  document.getElementById('sq-prelogin-get-started')?.addEventListener('click', () => dismissPreLogin('learn'));
  document.getElementById('sq-prelogin-existing')?.addEventListener('click', () => dismissPreLogin('home'));

  // Settings is rendered on demand by settings-v2.js; the shell only supplies its dependencies.
  const settingsCtx = {
    escapeHTML, toast, STORAGE_KEYS, getProfile, saveProfilePatch, getThemeChoice, applyTheme,
    signOut: () => {
      if (typeof window.sqSignOut === 'function') window.sqSignOut();
    }
  };

  window.sqShell = {
    showLoading: (visible = true) => document.getElementById('sq-loading-screen')?.classList.toggle('sq-hidden', !visible),
    showPreLoginPrompt: (visible = true) => document.getElementById('sq-prelogin-modal')?.classList.toggle('sq-hidden', !visible),
    openSettings: (opts) => openSettingsV2(settingsCtx, opts),
    openNotifications,
    openStreak: (streak, friends) => openStreakSheet(streak, friends),
    setImmersive,
    toast,
    rotateNudge: () => {}   // nudge is now a one-time toast; kept so old calls don't break
  };

  syncPhaseAShellState('home');
  // Automatic rotating nudge removed (issue #8).
}