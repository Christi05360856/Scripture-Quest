// Single source for all v2 styles. Order matters: tokens first, then legacy fixes, then screens.
import '../styles/tokens-v2.css';
import '../styles/v2-fixes.css';
import '../styles/shell-home-v2.css';
import '../styles/onboarding-v2.css';
import '../styles/learn-v2.css';
import '../styles/quiz-v2.css';
import '../styles/home-v2.css';
import '../styles/leaderboard-v2.css';
import '../styles/chrome-v2.css';
import '../styles/front-door-v2.css';
import { MASCOT_COPY, renderMascot } from './mascot.js';
import { getOnboardingProfile } from './onboarding-v2.js';
import { setTheme, getCurrentTheme } from './services/theme.service.js';
import { getUserProfile, getUserStats } from './state/store.js';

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
const READING_STATE_KEY = 'sq_v2_bible_reading_state';
const MAIN_TABS = ['home', 'learn', 'quiz', 'groups', 'profile'];
const TAB_ALIAS = { battles: 'profile', badges: 'profile', rewards: 'profile', ranks: 'profile', leaderboard: 'profile', revisions: 'learn' };

const NT_CHAPTERS = {
  Matthew: 28, Mark: 16, Luke: 24, John: 21, Acts: 28, Romans: 16, '1 Corinthians': 16, '2 Corinthians': 13,
  Galatians: 6, Ephesians: 6, Philippians: 4, Colossians: 4, '1 Thessalonians': 5, '2 Thessalonians': 3,
  '1 Timothy': 6, '2 Timothy': 4, Titus: 3, Philemon: 1, Hebrews: 13, James: 5, '1 Peter': 5, '2 Peter': 3,
  '1 John': 5, '2 John': 1, '3 John': 1, Jude: 1, Revelation: 22
};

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

export function saveProfile(profile) {
  localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify({ ...getProfile(), ...profile }));
}

/* ---------- reading summary shared by Home + Profile ---------- */
export function getReadingSummary() {
  const book = NT_CHAPTERS[getOnboardingProfile().monthlyBook] ? getOnboardingProfile().monthlyBook : 'Mark';
  const total = NT_CHAPTERS[book];
  let day = 4;
  let done = 3;
  try {
    const raw = JSON.parse(localStorage.getItem(READING_STATE_KEY) || '{}');
    if (raw.book === book && Array.isArray(raw.completedChapters)) {
      done = raw.completedChapters.length;
      day = Number(raw.currentChapter || 1);
    }
  } catch (_) {}
  return { book, total, day, done, pct: Math.round((done / total) * 100) };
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

export function openNotifications() {
  const paintList = (sheet) => {
    const feed = getFeed();
    sheet.querySelector('#sq-notif-list').innerHTML = feed.length
      ? feed.map((n) => `
        <button type="button" class="sq-notif-item ${n.read ? '' : 'is-unread'}" data-nid="${n.id}">
          <span class="sq-notif-icon">${n.icon}</span>
          <span class="sq-notif-text"><strong>${escapeHTML(n.title)}</strong>${n.body ? `<small>${escapeHTML(n.body)}</small>` : ''}</span>
          <span class="sq-notif-time">${escapeHTML(n.time)}</span>
        </button>`).join('')
      : '<p class="sq-notif-empty">You’re all caught up.</p>';
  };

  openSheet(`
    <div class="sq-sheet-head">
      <h3>Notifications</h3>
      <button type="button" id="sq-notif-readall" class="sq-btn-ghost">Mark all read</button>
    </div>
    <div id="sq-notif-list" class="sq-notif-list"></div>
  `, {
    onMount: (sheet) => {
      paintList(sheet);
      sheet.querySelector('#sq-notif-readall').addEventListener('click', () => {
        saveFeed(getFeed().map((n) => ({ ...n, read: true })));
        paintList(sheet);
      });
      sheet.querySelector('#sq-notif-list').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-nid]');
        if (!btn) return;
        const feed = getFeed();
        const item = feed.find((n) => n.id === btn.dataset.nid);
        if (!item) return;
        item.read = true;
        saveFeed(feed);
        closeSheet();
        if (item.target && window.sqRouteV2) window.sqRouteV2(item.target);
      });
    }
  });
}

export function openStreakSheet(streak = 7, friends = []) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const firstDow = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const active = new Set();
  for (let i = 0; i < streak; i += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    if (d.getMonth() === m && d.getFullYear() === y) active.add(d.getDate());
  }
  const cells = [];
  for (let i = 0; i < firstDow; i += 1) cells.push('<span></span>');
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(`<span class="sq-cal-day ${active.has(d) ? 'is-on' : ''} ${d === now.getDate() ? 'is-today' : ''}">${d}</span>`);
  }

  const best = Math.max(streak, Number(getUserStats?.()?.longestStreak || 0));
  const personal = `
    <div class="sq-streak-hero" style="text-align:center;color:#fff;">
      <div class="sq-streak-flame">🔥</div>
      <div class="sq-streak-number">${streak}</div>
      <div class="sq-streak-label">day streak</div>
    </div>
    <div class="sq-streak-stats">
      <div><strong>${streak}</strong><span>Current</span></div>
      <div><strong>${best}</strong><span>Best</span></div>
    </div>
    <div class="sq-card">
      <div class="sq-cal-head">${now.toLocaleString('en', { month: 'long', year: 'numeric' })}</div>
      <div class="sq-cal-grid">
        ${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span class="sq-cal-dow">${d}</span>`).join('')}
        ${cells.join('')}
      </div>
    </div>
    <button type="button" id="sq-streak-go" class="sq-btn-primary" style="width:100%;margin-top:16px;">Take today’s quiz</button>
  `;
  const friendsHTML = `
    <div class="sq-card sq-row-list">
      ${friends.map((f) => `
        <div class="sq-person-row">
          <div class="sq-person-avatar">${escapeHTML(f.name.charAt(0))}</div>
          <div style="flex:1;font-weight:600;">${escapeHTML(f.name)}</div>
          <span class="sq-stat-pill streak">🔥 ${f.streak}</span>
        </div>`).join('')}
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
  const current = Number(localStorage.getItem(STORAGE_KEYS.nudgeIndex) || '0');
  const list = MASCOT_COPY.rotatingNudges;
  const text = list[current % list.length];
  localStorage.setItem(STORAGE_KEYS.nudgeIndex, String((current + 1) % list.length));
  return text;
}

function showNudgeOnce() {
  if (sessionStorage.getItem(NUDGE_SESSION_KEY)) return;
  sessionStorage.setItem(NUDGE_SESSION_KEY, '1');
  toast(getNextRotatingNudge(), { duration: 3200 });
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

function renderSettingsDrawer() {
  const theme = getThemeChoice();
  const notifications = localStorage.getItem(STORAGE_KEYS.notifications) !== 'false';
  const phoneNumber = localStorage.getItem(STORAGE_KEYS.phoneNumber) || '';
  const networkProvider = localStorage.getItem(STORAGE_KEYS.networkProvider) || '';
  const contactDiscovery = localStorage.getItem(STORAGE_KEYS.contactDiscovery) === 'true';

  return `
    <section id="sq-v2-settings-view" class="sq-settings-panel sq-hidden" aria-label="Settings">
      <div class="sq-settings-header">
        <div style="display:flex;align-items:center;gap:12px;">
          ${renderBackButton('sq-close-settings-btn')}
          <h2 style="margin:0;">Settings</h2>
        </div>
      </div>
      <div class="sq-card">
        <h3>Appearance &amp; Notifications</h3>
        <label class="sq-field">
          <span>Theme</span>
          <select id="sq-setting-theme">
            <option value="light" ${theme === 'light' ? 'selected' : ''}>Light</option>
            <option value="sepia" ${theme === 'sepia' ? 'selected' : ''}>Sepia</option>
            <option value="dark" ${theme === 'dark' ? 'selected' : ''}>Dark</option>
            <option value="system" ${theme === 'system' ? 'selected' : ''}>Match device</option>
          </select>
        </label>
        <label class="sq-toggle-row">
          <input type="checkbox" id="sq-setting-notifications" ${notifications ? 'checked' : ''} />
          <span>Study &amp; revision reminders</span>
        </label>
      </div>
      <div class="sq-card" aria-label="Account and Contact settings">
        <h3>Account &amp; Contact</h3>
        <p class="sq-muted">Private to your account. Never shared publicly on leaderboards or communities.</p>
        <label class="sq-field">
          <span>Phone number</span>
          <input type="tel" id="sq-setting-phone" value="${escapeHTML(phoneNumber)}" placeholder="+234 800 000 0000" autocomplete="tel" />
        </label>
        <label class="sq-field">
          <span>Network provider</span>
          <input type="text" id="sq-setting-provider" value="${escapeHTML(networkProvider)}" placeholder="e.g. MTN, Airtel, Glo, 9mobile" />
        </label>
        <label class="sq-toggle-row">
          <input type="checkbox" id="sq-setting-contact-discovery" ${contactDiscovery ? 'checked' : ''} />
          <span>Allow opt-in contact discovery</span>
        </label>
        <div class="sq-settings-actions">
          <button type="button" id="sq-save-settings-btn" class="sq-btn-primary">Save settings</button>
          <button type="button" id="sq-sign-out-btn" class="sq-btn-danger">Sign out</button>
        </div>
        <p id="sq-settings-status" class="sq-status-msg" role="status" aria-live="polite"></p>
      </div>
    </section>`;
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
    ${renderSettingsDrawer()}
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

  document.getElementById('sq-close-settings-btn')?.addEventListener('click', () => {
    document.getElementById('sq-v2-settings-view')?.classList.add('sq-hidden');
  });

  document.getElementById('sq-save-settings-btn')?.addEventListener('click', () => {
    const nextTheme = document.getElementById('sq-setting-theme')?.value || 'light';
    const notifEnabled = Boolean(document.getElementById('sq-setting-notifications')?.checked);
    const phone = (document.getElementById('sq-setting-phone')?.value || '').trim();
    const provider = (document.getElementById('sq-setting-provider')?.value || '').trim();
    const discovery = Boolean(document.getElementById('sq-setting-contact-discovery')?.checked);

    applyTheme(nextTheme);
    localStorage.setItem(STORAGE_KEYS.notifications, String(notifEnabled));
    localStorage.setItem(STORAGE_KEYS.phoneNumber, phone);
    localStorage.setItem(STORAGE_KEYS.networkProvider, provider);
    localStorage.setItem(STORAGE_KEYS.contactDiscovery, String(discovery));

    const statusEl = document.getElementById('sq-settings-status');
    if (statusEl) statusEl.textContent = 'Settings saved.';
  });

  document.getElementById('sq-sign-out-btn')?.addEventListener('click', () => {
    document.getElementById('sq-v2-settings-view')?.classList.add('sq-hidden');
    if (typeof window.sqSignOut === 'function') window.sqSignOut();
    document.getElementById('sq-prelogin-modal')?.classList.remove('sq-hidden');
  });

  window.sqShell = {
    showLoading: (visible = true) => document.getElementById('sq-loading-screen')?.classList.toggle('sq-hidden', !visible),
    showPreLoginPrompt: (visible = true) => document.getElementById('sq-prelogin-modal')?.classList.toggle('sq-hidden', !visible),
    openSettings: () => document.getElementById('sq-v2-settings-view')?.classList.remove('sq-hidden'),
    openNotifications,
    openStreak: (streak, friends) => openStreakSheet(streak, friends),
    setImmersive,
    toast,
    rotateNudge: () => {}   // nudge is now a one-time toast; kept so old calls don't break
  };

  syncPhaseAShellState('home');
  setTimeout(showNudgeOnce, 700);
}