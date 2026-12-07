import { MASCOT_COPY, renderMascot } from './mascot.js';

const STORAGE_KEYS = {
  theme: 'sq_v2_theme',
  notifications: 'sq_v2_notifications',
  phoneNumber: 'sq_v2_phone_number',
  networkProvider: 'sq_v2_network_provider',
  contactDiscovery: 'sq_v2_contact_discovery',
  nudgeIndex: 'sq_v2_nudge_index',
  preLoginDismissed: 'sq_v2_prelogin_dismissed'
};

const SAMPLE_WEB_VERSE = {
  ref: 'Psalm 119:105 (WEB)',
  text: 'Your word is a lamp to my feet, and a light for my path.'
};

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
    '[data-challenge-code]',
    '[name="challengeCode"]',
    '#challenge-code-input',
    '.challenge-code-box',
    '.battle-fab',
    '#battle-fab',
    '[data-action="battle-fab"]',
    '[data-screen="path"]',
    '[data-screen="journey"]',
    '#screen-path',
    '#screen-journey',
    '[data-nav="path"]',
    '[data-nav="journey"]'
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

function applyTheme(theme) {
  const resolved = theme || 'light';
  localStorage.setItem(STORAGE_KEYS.theme, resolved);
  document.documentElement.setAttribute('data-sq-theme', resolved);
}

function renderNavBar(activeTab) {
  const tabs = [
    { id: 'home', label: 'Home', icon: '⌂' },
    { id: 'learn', label: 'Learn', icon: '◫' },
    { id: 'quiz', label: 'Quiz', icon: '⚡', center: true },
    { id: 'groups', label: 'Groups', icon: '👥' },
    { id: 'profile', label: 'Profile', icon: '◉' }
  ];
  return `
    <nav class="sq-5tab-nav" aria-label="Primary navigation">
      ${tabs.map((t) => `
        <button
          type="button"
          class="sq-tab-btn ${t.center ? 'sq-tab-center' : ''} ${activeTab === t.id ? 'is-active' : ''}"
          data-sq-tab="${t.id}"
          aria-current="${activeTab === t.id ? 'page' : 'false'}"
        >
          <span class="sq-tab-icon" aria-hidden="true">${t.icon}</span>
          <span class="sq-tab-label">${t.label}</span>
        </button>
      `).join('')}
    </nav>
  `;
}

function renderSettingsDrawer() {
  const theme = localStorage.getItem(STORAGE_KEYS.theme) || 'light';
  const notifications = localStorage.getItem(STORAGE_KEYS.notifications) !== 'false';
  const phoneNumber = localStorage.getItem(STORAGE_KEYS.phoneNumber) || '';
  const networkProvider = localStorage.getItem(STORAGE_KEYS.networkProvider) || '';
  const contactDiscovery = localStorage.getItem(STORAGE_KEYS.contactDiscovery) === 'true';

  return `
    <section id="sq-v2-settings-view" class="sq-settings-panel sq-hidden" aria-label="Settings">
      <div class="sq-settings-header">
        <h2>Settings</h2>
        <button type="button" id="sq-close-settings-btn" class="sq-btn-secondary">Done</button>
      </div>
      <div class="sq-card">
        <h3>Appearance & Notifications</h3>
        <label class="sq-field">
          <span>Theme</span>
          <select id="sq-setting-theme">
            <option value="light" ${theme === 'light' ? 'selected' : ''}>Light</option>
            <option value="sepia" ${theme === 'sepia' ? 'selected' : ''}>Sepia</option>
            <option value="dark" ${theme === 'dark' ? 'selected' : ''}>Dark</option>
          </select>
        </label>
        <label class="sq-toggle-row">
          <input type="checkbox" id="sq-setting-notifications" ${notifications ? 'checked' : ''} />
          <span>Study & revision reminders</span>
        </label>
      </div>
      <div class="sq-card" aria-label="Account and Contact settings">
        <h3>Account & Contact settings</h3>
        <p class="sq-muted">Private to your account. Never shared publicly on leaderboards or communities.</p>
        <label class="sq-field">
          <span>Phone number</span>
          <input type="tel" id="sq-setting-phone" value="${phoneNumber}" placeholder="+234 800 000 0000" autocomplete="tel" />
        </label>
        <label class="sq-field">
          <span>Network provider</span>
          <input type="text" id="sq-setting-provider" value="${networkProvider}" placeholder="e.g. MTN, Airtel, Glo, 9mobile" />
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
    </section>
  `;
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
    </div>
  `;
}

export function syncPhaseAShellState(activeScreen = 'home') {
  purgeLegacyChallengeAndPathArtifacts();
  const normalized = ['home', 'learn', 'quiz', 'groups', 'profile'].includes(activeScreen)
    ? activeScreen
    : 'home';

  document.querySelectorAll('[data-sq-tab]').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-sq-tab') === normalized;
    btn.classList.toggle('is-active', isCurrent);
    btn.setAttribute('aria-current', isCurrent ? 'page' : 'false');
  });

  const profileHeader = document.querySelector('[data-screen="profile"] header, #screen-profile header, .profile-header');
  if (profileHeader && !profileHeader.querySelector('#sq-profile-settings-gear')) {
    const gearBtn = document.createElement('button');
    gearBtn.type = 'button';
    gearBtn.id = 'sq-profile-settings-gear';
    gearBtn.className = 'sq-icon-btn';
    gearBtn.setAttribute('aria-label', 'Open Settings');
    gearBtn.title = 'Settings';
    gearBtn.textContent = '⚙';
    gearBtn.addEventListener('click', () => {
      document.getElementById('sq-v2-settings-view')?.classList.remove('sq-hidden');
    });
    profileHeader.appendChild(gearBtn);
  }

  const nudgeEl = document.getElementById('sq-rotating-nudge-text');
  if (nudgeEl) nudgeEl.textContent = getNextRotatingNudge();
}

export function initPhaseAShell({ navigate } = {}) {
  applyTheme(localStorage.getItem(STORAGE_KEYS.theme) || 'light');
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
    <div class="sq-nudge-strip" aria-label="Daily encouragement">
      <span class="sq-nudge-badge">Nudge</span>
      <span id="sq-rotating-nudge-text">${getNextRotatingNudge()}</span>
    </div>
    ${renderNavBar('home')}
    ${renderSettingsDrawer()}
  `;
  root.prepend(shellContainer);

  const updateOfflineStatus = () => {
    const banner = document.getElementById('sq-offline-banner');
    if (banner) banner.classList.toggle('sq-hidden', navigator.onLine);
  };
  window.addEventListener('online', updateOfflineStatus);
  window.addEventListener('offline', updateOfflineStatus);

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
    const nudgeEl = document.getElementById('sq-rotating-nudge-text');
    if (nudgeEl) nudgeEl.textContent = getNextRotatingNudge();
    if (typeof window.sqSignOut === 'function') {
      window.sqSignOut();
    }
    document.getElementById('sq-prelogin-modal')?.classList.remove('sq-hidden');
  });

  window.sqShell = {
    showLoading: (visible = true) => {
      document.getElementById('sq-loading-screen')?.classList.toggle('sq-hidden', !visible);
    },
    showPreLoginPrompt: (visible = true) => {
      document.getElementById('sq-prelogin-modal')?.classList.toggle('sq-hidden', !visible);
    },
    openSettings: () => {
      document.getElementById('sq-v2-settings-view')?.classList.remove('sq-hidden');
    },
    rotateNudge: () => {
      const nudgeEl = document.getElementById('sq-rotating-nudge-text');
      if (nudgeEl) nudgeEl.textContent = getNextRotatingNudge();
    }
  };

  syncPhaseAShellState('home');
}
