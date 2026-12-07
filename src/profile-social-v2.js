const CONTACT_OPT_IN_KEY = 'sq_v2_contact_match_opt_in';

const FRIENDS_LIST = [
  { id: 'u1', name: 'Daniel Park', handle: '@daniel_p', streak: 21, online: true },
  { id: 'u2', name: 'Maria Lopez', handle: '@maria_l', streak: 14, online: false },
  { id: 'u3', name: 'Tunde Bello', handle: '@tunde_b', streak: 5, online: false }
];

const REQUEST_LIST = [
  { id: 'r1', name: 'Amaka Obi', handle: '@amaka_o', note: 'Reading Mark together this month.' }
];

const DISCOVER_LIST = [
  { id: 'd1', name: 'Priya N.', handle: '@priya_n', requested: false },
  { id: 'd2', name: 'Joon Kim', handle: '@joon_k', requested: true }
];

export function renderProfileAndFriends(container, { onNavigate, onOpenSettings } = {}) {
  if (!container) return;
  const state = {
    subtab: 'profile',
    friendsTab: 'friends',
    search: '',
    contactModalOpen: false,
    contactOptIn: localStorage.getItem(CONTACT_OPT_IN_KEY) === 'true',
    requests: REQUEST_LIST.map((r) => ({ ...r })),
    discover: DISCOVER_LIST.map((d) => ({ ...d }))
  };

  function paint() {
    if (state.subtab === 'profile') {
      container.innerHTML = `
        <section class="sq-card" aria-label="Profile Overview">
          <div class="sq-settings-header">
            <div>
              <h2>Grace Adeyemi</h2>
              <p class="sq-muted">@grace_reads · Level 6</p>
            </div>
            <button type="button" id="sq-profile-gear-v2" class="sq-btn-secondary" aria-label="Open Settings">⚙ Settings</button>
          </div>
          <p class="sq-muted">7-day streak · 1,240 XP · Best 15/15</p>
          <div class="sq-settings-actions">
            <button type="button" id="sq-open-friends-tab" class="sq-btn-primary">Friends (${FRIENDS_LIST.length})</button>
            <button type="button" id="sq-open-battles-tab" class="sq-btn-secondary">Battles & Ranks</button>
            <button type="button" id="sq-open-rewards-tab" class="sq-btn-secondary">Badges & Rewards</button>
          </div>
        </section>
      `;

      container.querySelector('#sq-profile-gear-v2')?.addEventListener('click', () => {
        if (typeof onOpenSettings === 'function') onOpenSettings();
        else if (window.sqShell?.openSettings) window.sqShell.openSettings();
      });
      container.querySelector('#sq-open-friends-tab')?.addEventListener('click', () => {
        state.subtab = 'friends';
        paint();
      });
      container.querySelector('#sq-open-battles-tab')?.addEventListener('click', () => {
        if (typeof onNavigate === 'function') onNavigate('battles');
      });
      container.querySelector('#sq-open-rewards-tab')?.addEventListener('click', () => {
        if (typeof onNavigate === 'function') onNavigate('rewards');
      });
      return;
    }

    const q = state.search.trim().toLowerCase();
    const filteredFriends = FRIENDS_LIST.filter(
      (f) => !q || f.name.toLowerCase().includes(q) || f.handle.toLowerCase().includes(q)
    );

    container.innerHTML = `
      <section class="sq-card" aria-label="Friends">
        <div class="sq-settings-header">
          <h2>Friends</h2>
          <button type="button" id="sq-back-to-profile" class="sq-btn-secondary">← Profile</button>
        </div>
        <div class="sq-settings-actions">
          <button type="button" id="sq-ftab-friends" class="sq-btn-secondary">Friends (${FRIENDS_LIST.length})</button>
          <button type="button" id="sq-ftab-requests" class="sq-btn-secondary">Requests (${state.requests.length})</button>
          <button type="button" id="sq-ftab-find" class="sq-btn-secondary">Find</button>
        </div>
        <div class="sq-field">
          <input type="search" id="sq-friend-search" placeholder="Search friends" value="${state.search}" />
        </div>
        <button type="button" id="sq-contact-match-btn" class="sq-card sq-rewards-link">
          <strong>Find friends from your contacts</strong> — ${state.contactOptIn ? 'Opted in (privacy-safe)' : 'Tap to review privacy'}
        </button>

        ${state.contactModalOpen ? `
          <div class="sq-verse-box" role="region" aria-label="Contact matching privacy">
            <strong>Here's how this works</strong>
            <p class="sq-muted">We only check which of your contacts already use ScriptureQuest. Your contacts are not shown to anyone, and you can turn this off anytime.</p>
            <div class="sq-settings-actions">
              <button type="button" id="sq-contact-continue" class="sq-btn-primary">Continue (Opt In)</button>
              <button type="button" id="sq-contact-not-now" class="sq-btn-secondary">Not now</button>
            </div>
          </div>
        ` : ''}

        ${state.friendsTab === 'friends' ? filteredFriends.map((f) => `
          <div class="sq-card">
            <strong>${f.name}</strong> <span class="sq-muted">${f.handle}</span>
            <p class="sq-muted">${f.online ? '● Online now' : 'Offline'} · Streak: ${f.streak} days</p>
          </div>
        `).join('') : ''}

        ${state.friendsTab === 'requests' ? (state.requests.length ? state.requests.map((r) => `
          <div class="sq-card">
            <strong>${r.name}</strong> <span class="sq-muted">${r.handle}</span>
            <p class="sq-muted">${r.note}</p>
            <div class="sq-settings-actions">
              <button type="button" class="sq-btn-primary sq-req-accept" data-rid="${r.id}">Accept</button>
              <button type="button" class="sq-btn-secondary sq-req-decline" data-rid="${r.id}">Decline</button>
            </div>
          </div>
        `).join('') : '<p class="sq-muted">No pending requests.</p>') : ''}

        ${state.friendsTab === 'find' ? state.discover.map((d) => `
          <div class="sq-card">
            <strong>${d.name}</strong> <span class="sq-muted">${d.handle}</span>
            <button type="button" class="sq-btn-primary sq-add-friend-btn" data-did="${d.id}" ${d.requested ? 'disabled' : ''}>
              ${d.requested ? 'Requested' : 'Add friend'}
            </button>
          </div>
        `).join('') : ''}
      </section>
    `;

    container.querySelector('#sq-back-to-profile')?.addEventListener('click', () => { state.subtab = 'profile'; paint(); });
    container.querySelector('#sq-ftab-friends')?.addEventListener('click', () => { state.friendsTab = 'friends'; paint(); });
    container.querySelector('#sq-ftab-requests')?.addEventListener('click', () => { state.friendsTab = 'requests'; paint(); });
    container.querySelector('#sq-ftab-find')?.addEventListener('click', () => { state.friendsTab = 'find'; paint(); });
    container.querySelector('#sq-friend-search')?.addEventListener('input', (e) => { state.search = e.target.value; paint(); });
    container.querySelector('#sq-contact-match-btn')?.addEventListener('click', () => {
      state.contactModalOpen = !state.contactModalOpen;
      paint();
    });
    container.querySelector('#sq-contact-continue')?.addEventListener('click', () => {
      state.contactOptIn = true;
      state.contactModalOpen = false;
      localStorage.setItem(CONTACT_OPT_IN_KEY, 'true');
      paint();
    });
    container.querySelector('#sq-contact-not-now')?.addEventListener('click', () => {
      state.contactOptIn = false;
      state.contactModalOpen = false;
      localStorage.setItem(CONTACT_OPT_IN_KEY, 'false');
      paint();
    });
    container.querySelectorAll('.sq-req-accept, .sq-req-decline').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-rid');
        state.requests = state.requests.filter((r) => r.id !== rid);
        paint();
      });
    });
    container.querySelectorAll('.sq-add-friend-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const did = btn.getAttribute('data-did');
        state.discover = state.discover.map((d) => (d.id === did ? { ...d, requested: true } : d));
        paint();
      });
    });
  }

  paint();
}
