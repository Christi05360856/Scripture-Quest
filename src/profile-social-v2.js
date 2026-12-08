import { renderMascot } from './mascot.js';
import {
  renderBackButton, getProfile, saveProfile, getReadingSummary,
  openSheet, closeSheet, openStreakSheet, toast, escapeHTML
} from './shell.js';

const CONTACT_OPT_IN_KEY = 'sq_v2_contact_match_opt_in';

const FRIENDS_LIST = [
  { id: 'u1', name: 'Daniel Park', handle: '@daniel_p', streak: 21, online: true },
  { id: 'u2', name: 'Maria Lopez', handle: '@maria_l', streak: 14, online: false },
  { id: 'u3', name: 'Tunde Bello', handle: '@tunde_b', streak: 5, online: false }
];

const REQUEST_LIST = [
  { id: 'r1', name: 'Amaka Obi', handle: '@amaka_o', note: 'Reading Mark together this month.', streak: 9 },
  { id: 'r2', name: 'Priya N.', handle: '@priya_n', note: "I'd love to read the Gospels with others this year.", streak: 12 }
];

const DISCOVER_LIST = [
  { id: 'd1', name: 'Priya N.', handle: '@priya_n', requested: false, streak: 12 },
  { id: 'd2', name: 'Joon Kim', handle: '@joon_k', requested: true, streak: 4 }
];

// ids match the BADGES list in battles-rewards-v2.js
const FEATURED_BADGES = [
  { id: 'bg2', icon: '🏆', name: 'Week Warrior' },
  { id: 'bg4', icon: '📖', name: 'Mark explorer' },
  { id: 'bg3', icon: '⚡', name: 'First quiz' },
  { id: 'bg1', icon: '🔥', name: '7-day streak' },
  { id: 'bg7', icon: '🤝', name: 'Good Friend' }
];

const ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>';
const ICON_GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';

export function renderProfileAndFriends(container, {
  onNavigate,
  onOpenSettings,
  streak = 7,
  xp = 1240,
  level = 6,
  rank = 12,
  best = '15/15'
} = {}) {
  if (!container) return;

  const state = {
    subtab: 'profile',      // profile | friends
    tab: 'overview',        // overview | badges | battles
    friendsTab: 'friends',  // friends | requests | find
    search: '',
    contactModalOpen: false,
    contactOptIn: localStorage.getItem(CONTACT_OPT_IN_KEY) === 'true',
    requests: REQUEST_LIST.map((r) => ({ ...r })),
    discover: DISCOVER_LIST.map((d) => ({ ...d }))
  };

  const go = (screen, params) => { if (typeof onNavigate === 'function') onNavigate(screen, params); };
  const openSettings = () => {
    if (typeof onOpenSettings === 'function') onOpenSettings();
    else window.sqShell?.openSettings?.();
  };

  function openEditProfile() {
    const p = getProfile();
    openSheet(`
      <h3>Edit profile</h3>
      <label class="sq-field"><span>Name</span><input id="sq-edit-name" value="${escapeHTML(p.name)}" maxlength="40" autocomplete="name" /></label>
      <label class="sq-field"><span>Username</span><input id="sq-edit-handle" value="${escapeHTML(p.handle)}" maxlength="24" autocapitalize="none" /></label>
      <label class="sq-field"><span>Bio</span><input id="sq-edit-bio" value="${escapeHTML(p.bio)}" maxlength="80" placeholder="A line about your walk with the Word" /></label>
      <p id="sq-edit-error" class="sq-muted" style="color:#DC2626;min-height:1.2em;"></p>
      <div class="sq-sheet-actions">
        <button type="button" id="sq-edit-cancel" class="sq-btn-secondary">Cancel</button>
        <button type="button" id="sq-edit-save" class="sq-btn-primary">Save</button>
      </div>
    `, {
      onMount: (sheet) => {
        sheet.querySelector('#sq-edit-cancel').addEventListener('click', closeSheet);
        sheet.querySelector('#sq-edit-save').addEventListener('click', () => {
          const name = sheet.querySelector('#sq-edit-name').value.trim();
          let handle = sheet.querySelector('#sq-edit-handle').value.trim().replace(/\s+/g, '_');
          const bio = sheet.querySelector('#sq-edit-bio').value.trim();
          if (!name) { sheet.querySelector('#sq-edit-error').textContent = 'Please enter your name.'; return; }
          if (!handle) handle = '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          if (!handle.startsWith('@')) handle = '@' + handle;
          saveProfile({ name, handle, bio });
          closeSheet();
          toast('Profile updated');
          paint();
        });
      }
    });
  }

  function shareProfile() {
    const text = `I'm on a ${streak}-day streak on ScriptureQuest!`;
    if (navigator.share) {
      navigator.share({ title: 'ScriptureQuest', text, url: window.location.origin }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(`${text} ${window.location.origin}`).then(() => toast('Link copied'));
    }
  }

  function overviewHTML() {
    const r = getReadingSummary();
    return `
      <button type="button" class="sq-card sq-link-card" id="sq-profile-book">
        <span class="sq-link-icon">📖</span>
        <span style="flex:1;">
          <strong>${escapeHTML(r.book)} · Day ${r.day} of ${r.total}</strong>
          <span class="sq-progress" style="display:block;margin-top:8px;height:5px;"><span style="width:${r.pct}%"></span></span>
        </span>
        <span class="sq-chev">›</span>
      </button>
      <div class="sq-card sq-row-list">
        ${[
          { id: 'friends', icon: '👥', label: 'Friends', value: FRIENDS_LIST.length },
          { id: 'ranks', icon: '📊', label: 'Leaderboard', value: `#${rank}` },
          { id: 'battles', icon: '⚔️', label: 'Battles', value: '' },
          { id: 'badges', icon: '🏅', label: 'All badges', value: '' }
        ].map((item) => `
          <button type="button" class="sq-row-btn" data-link="${item.id}">
            <span style="font-size:1.15rem;">${item.icon}</span>
            <span class="grow">${item.label}</span>
            ${item.value ? `<span class="sq-muted">${item.value}</span>` : ''}
            <span class="sq-chev">›</span>
          </button>`).join('')}
      </div>
      <div class="sq-muted" style="text-align:center;font-size:0.8rem;">Best quiz score: ${best}</div>`;
  }

  function badgesHTML() {
    return `
      <div class="sq-badge-grid" style="margin-bottom:14px;">
        ${FEATURED_BADGES.map((b) => `
          <button type="button" class="sq-badge-tile" data-badge="${b.id}">
            <div class="ico">${b.icon}</div><span>${escapeHTML(b.name)}</span>
          </button>`).join('')}
      </div>
      <button type="button" class="sq-btn-secondary" id="sq-open-badges" style="width:100%;">View all badges</button>`;
  }

  function battlesHTML() {
    return `
      <div class="sq-card" style="text-align:center;">
        <div style="font-size:2rem;">⚔️</div>
        <h3 style="margin:6px 0;">Your battle record</h3>
        <p class="sq-muted">1 win · 1 loss · 1 draw</p>
        <button type="button" class="sq-btn-primary" id="sq-open-battles" style="width:100%;margin-top:8px;">Open battles</button>
      </div>`;
  }

  function paintProfile() {
    const p = getProfile();
    const tabs = [['overview', 'Overview'], ['badges', 'Badges'], ['battles', 'Battles']];
    const body = state.tab === 'badges' ? badgesHTML() : state.tab === 'battles' ? battlesHTML() : overviewHTML();

    container.innerHTML = `
      <div class="sq-animate-in">
        <section class="sq-profile-hero">
          <div class="sq-profile-hero-actions">
            <button type="button" id="sq-profile-share" class="sq-hero-icon" aria-label="Share">${ICON_SHARE}</button>
            <button type="button" id="sq-profile-gear-v2" class="sq-hero-icon" aria-label="Settings">${ICON_GEAR}</button>
          </div>
          <div class="sq-profile-id">
            <div class="sq-profile-avatar">${escapeHTML(p.name.charAt(0).toUpperCase())}</div>
            <div>
              <h2>${escapeHTML(p.name)}</h2>
              <p>${escapeHTML(p.handle)} · Level ${level} ⭐</p>
              ${p.bio ? `<p style="font-size:0.8rem;">${escapeHTML(p.bio)}</p>` : ''}
              <button type="button" id="sq-profile-edit" class="sq-hero-chip">Edit profile</button>
            </div>
          </div>
        </section>

        <div class="sq-stat-tiles">
          <button type="button" class="sq-stat-tile" id="sq-tile-streak"><span class="ico">🔥</span><b>${streak}</b><small>Day streak</small></button>
          <div class="sq-stat-tile" style="cursor:default;"><span class="ico">⭐</span><b>${xp.toLocaleString()}</b><small>Total XP</small></div>
          <button type="button" class="sq-stat-tile" id="sq-tile-rank"><span class="ico">🏆</span><b>#${rank}</b><small>Weekly rank</small></button>
        </div>

        <div class="sq-seg-tabs">
          ${tabs.map(([id, label]) => `<button type="button" class="sq-seg-tab ${state.tab === id ? 'is-active' : ''}" data-profile-tab="${id}">${label}</button>`).join('')}
        </div>

        ${body}
      </div>`;

    container.querySelector('#sq-profile-gear-v2')?.addEventListener('click', openSettings);
    container.querySelector('#sq-profile-share')?.addEventListener('click', shareProfile);
    container.querySelector('#sq-profile-edit')?.addEventListener('click', openEditProfile);
    container.querySelector('#sq-tile-streak')?.addEventListener('click', () => openStreakSheet(streak, FRIENDS_LIST));
    container.querySelector('#sq-tile-rank')?.addEventListener('click', () => go('ranks'));
    container.querySelector('#sq-profile-book')?.addEventListener('click', () => go('learn'));
    container.querySelector('#sq-open-badges')?.addEventListener('click', () => go('badges'));
    container.querySelector('#sq-open-battles')?.addEventListener('click', () => go('battles'));
    container.querySelectorAll('[data-badge]').forEach((btn) => {
      btn.addEventListener('click', () => go('badges', { badgeId: btn.getAttribute('data-badge') }));
    });
    container.querySelectorAll('[data-profile-tab]').forEach((btn) => {
      btn.addEventListener('click', () => { state.tab = btn.getAttribute('data-profile-tab'); paintProfile(); });
    });
    container.querySelectorAll('[data-link]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const link = btn.getAttribute('data-link');
        if (link === 'friends') { state.subtab = 'friends'; paint(); } else go(link);
      });
    });
  }

  const avatarHTML = (name, online) => `<div class="sq-person-avatar">${escapeHTML(name.charAt(0))}${online ? '<span class="on"></span>' : ''}</div>`;

  function friendListHTML() {
    const q = state.search.trim().toLowerCase();
    const list = FRIENDS_LIST.filter((f) => !q || f.name.toLowerCase().includes(q) || f.handle.toLowerCase().includes(q));
    return list.map((f) => `
      <div class="sq-person-row">
        ${avatarHTML(f.name, f.online)}
        <div style="flex:1;min-width:0;"><div style="font-weight:600;">${escapeHTML(f.name)}</div><div class="sq-muted" style="font-size:0.8rem;">${escapeHTML(f.handle)}</div></div>
        <span class="sq-stat-pill streak" style="font-size:0.75rem;">🔥 ${f.streak}</span>
      </div>`).join('') || '<div style="padding:24px;text-align:center;" class="sq-muted">No friends match your search.</div>';
  }

  function paintFriends() {
    container.innerHTML = `
      <div class="sq-animate-in">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
          ${renderBackButton('sq-back-to-profile')}
          <h2 style="margin:0;font-size:1.25rem;">Friends</h2>
        </div>

        <div class="sq-seg-tabs" style="margin-top:0;">
          ${[{ id: 'friends', label: 'Friends' }, { id: 'requests', label: 'Requests', badge: state.requests.length }, { id: 'find', label: 'Find' }].map((t) => `
            <button type="button" class="sq-seg-tab ${state.friendsTab === t.id ? 'is-active' : ''}" data-ftab="${t.id}">
              ${t.label}${t.badge ? `<span class="sq-count-dot">${t.badge}</span>` : ''}
            </button>`).join('')}
        </div>

        ${state.friendsTab === 'friends' ? `
          <div class="sq-field" style="margin:0 0 12px;"><input type="search" id="sq-friend-search" placeholder="Search friends" value="${escapeHTML(state.search)}" /></div>

          <button type="button" id="sq-contact-match-btn" class="sq-card sq-link-card" style="background:linear-gradient(135deg,#EEF2FF,#E0E7FF);border-color:#C7D2FE;">
            <span class="sq-link-icon">📲</span>
            <span style="flex:1;"><strong style="font-size:0.92rem;">Find friends from your contacts</strong>
              <span class="sq-muted" style="display:block;font-size:0.8rem;">${state.contactOptIn ? 'Opted in · privacy-safe matching' : 'Tap to review how it works'}</span></span>
            <span class="sq-chev">›</span>
          </button>

          ${state.contactModalOpen ? `
            <div class="sq-card" style="text-align:center;padding:24px 20px;">
              ${renderMascot({ size: 72 })}
              <h3 style="margin:12px 0 8px;">Here's how this works</h3>
              <div style="text-align:left;margin:16px 0;">
                <div class="sq-toggle-row" style="cursor:default;"><span>🔍</span><span style="font-size:0.9rem;">We only check which of your contacts already use ScriptureQuest.</span></div>
                <div class="sq-toggle-row" style="cursor:default;"><span>👁️</span><span style="font-size:0.9rem;">Your contacts are not shown to anyone.</span></div>
                <div class="sq-toggle-row" style="cursor:default;"><span>🗑️</span><span style="font-size:0.9rem;">You can turn this off and delete match data anytime.</span></div>
              </div>
              <button type="button" id="sq-contact-continue" class="sq-btn-primary" style="width:100%;">Continue</button>
              <button type="button" id="sq-contact-not-now" class="sq-btn-secondary" style="width:100%;margin-top:8px;">Not now</button>
            </div>` : ''}

          <div class="sq-card sq-row-list" id="sq-friend-list">${friendListHTML()}</div>
        ` : ''}

        ${state.friendsTab === 'requests' ? `
          <div style="display:grid;gap:12px;">
            ${state.requests.length ? state.requests.map((r) => `
              <div class="sq-card" style="padding:16px;margin:0;">
                <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
                  ${avatarHTML(r.name)}
                  <div style="flex:1;"><div style="font-weight:600;">${escapeHTML(r.name)}</div><div class="sq-muted" style="font-size:0.8rem;">${escapeHTML(r.handle)} · 🔥 ${r.streak || '—'}</div></div>
                </div>
                ${r.note ? `<p class="sq-muted" style="font-size:0.88rem;margin:0 0 12px;font-style:italic;">"${escapeHTML(r.note)}"</p>` : ''}
                <div style="display:flex;gap:8px;">
                  <button type="button" class="sq-btn-primary sq-accept-req" data-id="${r.id}" style="flex:1;">Approve</button>
                  <button type="button" class="sq-btn-secondary sq-decline-req" data-id="${r.id}" style="flex:1;">Decline</button>
                </div>
              </div>`).join('') : `
              <div class="sq-card" style="text-align:center;padding:32px 20px;">
                ${renderMascot({ size: 72 })}
                <h3 style="margin:12px 0 6px;">All caught up</h3>
                <p class="sq-muted">No pending friend requests.</p>
              </div>`}
          </div>` : ''}

        ${state.friendsTab === 'find' ? `
          <div class="sq-card sq-row-list">
            ${state.discover.map((d) => `
              <div class="sq-person-row">
                ${avatarHTML(d.name)}
                <div style="flex:1;"><div style="font-weight:600;">${escapeHTML(d.name)}</div><div class="sq-muted" style="font-size:0.8rem;">${escapeHTML(d.handle)}</div></div>
                ${d.requested
                  ? '<button type="button" class="sq-btn-secondary" disabled style="padding:7px 12px;font-size:0.8rem;">Requested</button>'
                  : `<button type="button" class="sq-btn-primary sq-add-friend" data-id="${d.id}" style="padding:7px 12px;font-size:0.8rem;">Add friend</button>`}
              </div>`).join('')}
          </div>` : ''}
      </div>`;

    container.querySelector('#sq-back-to-profile')?.addEventListener('click', () => { state.subtab = 'profile'; paint(); });
    container.querySelectorAll('[data-ftab]').forEach((btn) => {
      btn.addEventListener('click', () => { state.friendsTab = btn.getAttribute('data-ftab'); paint(); });
    });
    // Only the list is redrawn while typing, so the input keeps focus and the page doesn't jump
    container.querySelector('#sq-friend-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      const list = container.querySelector('#sq-friend-list');
      if (list) list.innerHTML = friendListHTML();
    });
    container.querySelector('#sq-contact-match-btn')?.addEventListener('click', () => { state.contactModalOpen = true; paint(); });
    container.querySelector('#sq-contact-continue')?.addEventListener('click', () => {
      state.contactOptIn = true;
      localStorage.setItem(CONTACT_OPT_IN_KEY, 'true');
      state.contactModalOpen = false;
      paint();
    });
    container.querySelector('#sq-contact-not-now')?.addEventListener('click', () => { state.contactModalOpen = false; paint(); });
    const dropRequest = (btn) => {
      state.requests = state.requests.filter((r) => r.id !== btn.getAttribute('data-id'));
      paint();
    };
    container.querySelectorAll('.sq-accept-req').forEach((btn) => btn.addEventListener('click', () => dropRequest(btn)));
    container.querySelectorAll('.sq-decline-req').forEach((btn) => btn.addEventListener('click', () => dropRequest(btn)));
    container.querySelectorAll('.sq-add-friend').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        state.discover = state.discover.map((d) => (d.id === id ? { ...d, requested: true } : d));
        paint();
      });
    });
  }

  function paint() {
    if (state.subtab === 'profile') paintProfile();
    else paintFriends();
  }

  paint();
}