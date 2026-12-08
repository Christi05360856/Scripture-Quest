import { renderMascot } from './mascot.js';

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

export function renderProfileAndFriends(container, {
  onNavigate,
  onOpenSettings,
  userName = 'Grace Adeyemi',
  handle = '@grace_reads',
  level = 6,
  streak = 7,
  xp = 1240,
  best = '15/15'
} = {}) {
  if (!container) return;

  const state = {
    subtab: 'profile', // profile | friends
    friendsTab: 'friends', // friends | requests | find
    search: '',
    contactModalOpen: false,
    contactOptIn: localStorage.getItem(CONTACT_OPT_IN_KEY) === 'true',
    requests: REQUEST_LIST.map((r) => ({ ...r })),
    discover: DISCOVER_LIST.map((d) => ({ ...d }))
  };

  function paint() {
    // ========== PROFILE HOME ==========
    if (state.subtab === 'profile') {
      container.innerHTML = `
        <div class="sq-animate-in">
          <!-- Hero header -->
          <div style="
            background:var(--sq-gradient-hero);
            color:#fff;
            margin:-12px -16px 0;
            padding:28px 16px 48px;
            border-radius:0 0 24px 24px;
            position:relative;
          ">
            <div style="display:flex;justify-content:flex-end;gap:8px;">
              <button type="button" id="sq-profile-share" style="background:rgba(255,255,255,0.2);border:0;color:#fff;width:36px;height:36px;border-radius:50%;cursor:pointer;">⤴</button>
              <button type="button" id="sq-profile-gear-v2" style="background:rgba(255,255,255,0.2);border:0;color:#fff;width:36px;height:36px;border-radius:50%;cursor:pointer;">⚙</button>
            </div>
            <div style="display:flex;align-items:center;gap:14px;margin-top:8px;">
              <div style="
                width:72px;height:72px;border-radius:50%;
                background:rgba(255,255,255,0.25);
                border:3px solid rgba(255,255,255,0.5);
                display:flex;align-items:center;justify-content:center;
                font-size:1.8rem;font-weight:700;
              ">${userName.charAt(0)}</div>
              <div>
                <h2 style="margin:0;font-size:1.3rem;color:#fff;">${userName}</h2>
                <p style="margin:2px 0 0;opacity:0.9;font-size:0.88rem;">${handle} · Level ${level} ⭐</p>
                <button type="button" class="sq-btn-secondary" style="margin-top:8px;padding:6px 12px;font-size:0.78rem;background:rgba(255,255,255,0.2);border-color:rgba(255,255,255,0.3);color:#fff;">
                  Edit profile
                </button>
              </div>
            </div>
          </div>

          <!-- Stats row -->
          <div class="sq-card" style="margin-top:-28px;display:grid;grid-template-columns:repeat(3,1fr);gap:0;padding:0;overflow:hidden;text-align:center;">
            <div style="padding:16px 8px;border-right:1px solid var(--sq-border-subtle);">
              <div style="font-size:1.25rem;font-weight:700;color:#C2410C;">🔥 ${streak}</div>
              <div class="sq-muted" style="font-size:0.72rem;font-weight:600;letter-spacing:0.04em;">STREAK</div>
            </div>
            <div style="padding:16px 8px;border-right:1px solid var(--sq-border-subtle);">
              <div style="font-size:1.25rem;font-weight:700;color:#4338CA;">⭐ ${xp.toLocaleString()}</div>
              <div class="sq-muted" style="font-size:0.72rem;font-weight:600;letter-spacing:0.04em;">XP</div>
            </div>
            <div style="padding:16px 8px;">
              <div style="font-size:1.25rem;font-weight:700;color:var(--sq-emerald);">◎ ${best}</div>
              <div class="sq-muted" style="font-size:0.72rem;font-weight:600;letter-spacing:0.04em;">BEST</div>
            </div>
          </div>

          <!-- Sub nav -->
          <div style="display:flex;gap:4px;margin:14px 0;border-bottom:1px solid var(--sq-border-subtle);">
            ${['Overview', 'Badges', 'Battles'].map((t, i) => `
              <button type="button" style="
                flex:1;padding:12px 8px;border:0;background:transparent;cursor:pointer;
                font-weight:${i === 0 ? '600' : '500'};
                color:${i === 0 ? 'var(--sq-primary)' : 'var(--sq-text-muted)'};
                border-bottom:2px solid ${i === 0 ? 'var(--sq-primary)' : 'transparent'};
                font-size:0.88rem;
              " data-profile-tab="${t.toLowerCase()}">${t}</button>
            `).join('')}
          </div>

          <!-- Current book -->
          <div class="sq-card" style="display:flex;align-items:center;gap:12px;cursor:pointer;" id="sq-profile-book">
            <div style="font-size:1.4rem;">📖</div>
            <div style="flex:1;">
              <div style="font-weight:600;">Mark · Day 4 of 16</div>
              <div class="sq-progress" style="margin-top:6px;height:4px;">
                <span style="width:25%"></span>
              </div>
            </div>
            <span style="opacity:0.5;">→</span>
          </div>

          <!-- Featured badges -->
          <div style="margin:16px 0 8px;display:flex;justify-content:space-between;align-items:center;">
            <h3 style="margin:0;font-size:0.95rem;">Featured badges</h3>
            <button type="button" id="sq-open-badges" class="sq-btn-ghost" style="font-size:0.85rem;">See all</button>
          </div>
          <div style="display:flex;gap:10px;margin-bottom:16px;">
            ${['🏆', '📖', '⚡', '🔥'].map((icon, i) => `
              <div style="
                width:52px;height:52px;border-radius:14px;
                background:${i === 0 ? 'linear-gradient(135deg,#FBBF24,#F59E0B)' : i === 1 ? '#E0E7FF' : i === 2 ? '#DBEAFE' : '#FEF3C7'};
                display:flex;align-items:center;justify-content:center;font-size:1.4rem;
                box-shadow:var(--sq-shadow-sm);
              ">${icon}</div>
            `).join('')}
          </div>

          <!-- Quick links -->
          <div class="sq-card" style="padding:0;overflow:hidden;">
            ${[
              { id: 'friends', icon: '👥', label: 'Friends', value: FRIENDS_LIST.length },
              { id: 'ranks', icon: '📊', label: 'Ranks', value: '' },
              { id: 'rewards', icon: '🎁', label: 'Rewards', value: '' },
              { id: 'battles', icon: '⚔️', label: 'Battles', value: '' },
              { id: 'settings', icon: '🔒', label: 'Account & Contact settings', value: '' }
            ].map((item, i, arr) => `
              <button type="button" class="sq-profile-link" data-link="${item.id}" style="
                display:flex;align-items:center;gap:12px;width:100%;
                padding:14px 16px;border:0;background:transparent;cursor:pointer;text-align:left;
                border-bottom:${i < arr.length - 1 ? '1px solid var(--sq-border-subtle)' : 'none'};
              ">
                <span style="font-size:1.15rem;">${item.icon}</span>
                <span style="flex:1;font-weight:500;">${item.label}</span>
                ${item.value ? `<span class="sq-muted">${item.value}</span>` : ''}
                <span style="opacity:0.4;">→</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;

      container.querySelector('#sq-profile-gear-v2')?.addEventListener('click', () => {
        if (typeof onOpenSettings === 'function') onOpenSettings();
        else if (window.sqShell?.openSettings) window.sqShell.openSettings();
      });
      container.querySelector('#sq-open-badges')?.addEventListener('click', () => {
        if (typeof onNavigate === 'function') onNavigate('rewards');
      });
      container.querySelector('#sq-profile-book')?.addEventListener('click', () => {
        if (typeof onNavigate === 'function') onNavigate('learn');
      });
      container.querySelectorAll('.sq-profile-link').forEach((btn) => {
        btn.addEventListener('click', () => {
          const link = btn.getAttribute('data-link');
          if (link === 'friends') { state.subtab = 'friends'; paint(); }
          else if (link === 'settings') {
            if (typeof onOpenSettings === 'function') onOpenSettings();
            else if (window.sqShell?.openSettings) window.sqShell.openSettings();
          }
          else if (typeof onNavigate === 'function') onNavigate(link === 'rewards' ? 'rewards' : link);
        });
      });
      return;
    }

    // ========== FRIENDS ==========
    const q = state.search.trim().toLowerCase();
    const filteredFriends = FRIENDS_LIST.filter(
      (f) => !q || f.name.toLowerCase().includes(q) || f.handle.toLowerCase().includes(q)
    );

    container.innerHTML = `
      <div class="sq-animate-in">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
          <button type="button" id="sq-back-to-profile" class="sq-btn-ghost">←</button>
          <h2 style="margin:0;font-size:1.25rem;">Friends</h2>
        </div>

        <!-- Tabs -->
        <div style="display:flex;gap:4px;margin-bottom:14px;border-bottom:1px solid var(--sq-border-subtle);">
          ${[
            { id: 'friends', label: `Friends` },
            { id: 'requests', label: `Requests`, badge: state.requests.length },
            { id: 'find', label: 'Find' }
          ].map((t) => `
            <button type="button" class="sq-ftab ${state.friendsTab === t.id ? 'is-active' : ''}" data-ftab="${t.id}"
              style="
                flex:1;padding:12px 8px;border:0;background:transparent;cursor:pointer;
                font-weight:${state.friendsTab === t.id ? '600' : '500'};
                color:${state.friendsTab === t.id ? 'var(--sq-primary)' : 'var(--sq-text-muted)'};
                border-bottom:2px solid ${state.friendsTab === t.id ? 'var(--sq-primary)' : 'transparent'};
                font-size:0.88rem;position:relative;
              ">
              ${t.label}
              ${t.badge ? `<span style="
                position:absolute;top:8px;right:12px;
                background:#EF4444;color:#fff;font-size:0.65rem;font-weight:700;
                width:16px;height:16px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;
              ">${t.badge}</span>` : ''}
            </button>
          `).join('')}
        </div>

        <div class="sq-field" style="margin-bottom:12px;">
          <input type="search" id="sq-friend-search" placeholder="Search friends" value="${state.search}" />
        </div>

        ${state.friendsTab === 'friends' ? `
          <button type="button" id="sq-contact-match-btn" class="sq-card" style="
            display:flex;align-items:center;gap:12px;cursor:pointer;width:100%;text-align:left;
            background:linear-gradient(135deg,#EEF2FF,#E0E7FF);border-color:#C7D2FE;
          ">
            <span style="font-size:1.3rem;">📲</span>
            <div style="flex:1;">
              <strong style="font-size:0.92rem;">Find friends from your contacts</strong>
              <div class="sq-muted" style="font-size:0.8rem;">${state.contactOptIn ? 'Opted in · privacy-safe matching' : 'Tap to review how it works'}</div>
            </div>
            <span style="opacity:0.5;">→</span>
          </button>

          ${state.contactModalOpen ? `
            <div class="sq-card" style="margin-top:12px;text-align:center;padding:24px 20px;">
              ${renderMascot({ size: 72 })}
              <h3 style="margin:12px 0 8px;">Here’s how this works</h3>
              <div style="text-align:left;margin:16px 0;">
                <div class="sq-toggle-row" style="cursor:default;border:0;background:#F8FAFC;">
                  <span>🔍</span>
                  <span style="font-size:0.9rem;">We only check which of your contacts already use ScriptureQuest.</span>
                </div>
                <div class="sq-toggle-row" style="cursor:default;border:0;background:#F8FAFC;">
                  <span>👁️</span>
                  <span style="font-size:0.9rem;">Your contacts are not shown to anyone.</span>
                </div>
                <div class="sq-toggle-row" style="cursor:default;border:0;background:#F8FAFC;">
                  <span>🗑️</span>
                  <span style="font-size:0.9rem;">You can turn this off and delete match data anytime.</span>
                </div>
              </div>
              <button type="button" id="sq-contact-continue" class="sq-btn-primary" style="width:100%;">Continue</button>
              <button type="button" id="sq-contact-not-now" class="sq-btn-secondary" style="width:100%;margin-top:8px;">Not now</button>
            </div>
          ` : ''}

          <div class="sq-card" style="padding:0;margin-top:12px;overflow:hidden;">
            ${filteredFriends.map((f, i) => `
              <div style="
                display:flex;align-items:center;gap:12px;padding:14px 16px;
                border-bottom:${i < filteredFriends.length - 1 ? '1px solid var(--sq-border-subtle)' : 'none'};
              ">
                <div style="position:relative;">
                  <div style="
                    width:42px;height:42px;border-radius:50%;background:#EEF2FF;
                    display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--sq-primary);
                  ">${f.name.charAt(0)}</div>
                  ${f.online ? `<span style="position:absolute;bottom:0;right:0;width:12px;height:12px;background:var(--sq-emerald);border:2px solid #fff;border-radius:50%;"></span>` : ''}
                </div>
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:600;">${f.name}</div>
                  <div class="sq-muted" style="font-size:0.8rem;">${f.handle}</div>
                </div>
                <span class="sq-stat-pill streak" style="font-size:0.75rem;">🔥 ${f.streak}</span>
              </div>
            `).join('') || `<div style="padding:24px;text-align:center;" class="sq-muted">No friends match your search.</div>`}
          </div>
        ` : ''}

        ${state.friendsTab === 'requests' ? `
          <div style="display:grid;gap:12px;">
            ${state.requests.length ? state.requests.map((r) => `
              <div class="sq-card" style="padding:16px;">
                <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
                  <div style="
                    width:42px;height:42px;border-radius:50%;background:#EEF2FF;
                    display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--sq-primary);
                  ">${r.name.charAt(0)}</div>
                  <div style="flex:1;">
                    <div style="font-weight:600;">${r.name}</div>
                    <div class="sq-muted" style="font-size:0.8rem;">${r.handle} · 🔥 ${r.streak || '—'}</div>
                  </div>
                </div>
                ${r.note ? `<p class="sq-muted" style="font-size:0.88rem;margin:0 0 12px;font-style:italic;">"${r.note}"</p>` : ''}
                <div style="display:flex;gap:8px;">
                  <button type="button" class="sq-btn-primary sq-accept-req" data-id="${r.id}" style="flex:1;">Approve</button>
                  <button type="button" class="sq-btn-secondary sq-decline-req" data-id="${r.id}" style="flex:1;">Decline</button>
                </div>
              </div>
            `).join('') : `
              <div class="sq-card" style="text-align:center;padding:32px 20px;">
                ${renderMascot({ size: 72 })}
                <h3 style="margin:12px 0 6px;">All caught up</h3>
                <p class="sq-muted">No pending friend requests.</p>
              </div>
            `}
          </div>
        ` : ''}

        ${state.friendsTab === 'find' ? `
          <div class="sq-card" style="padding:0;overflow:hidden;">
            ${state.discover.map((d, i) => `
              <div style="
                display:flex;align-items:center;gap:12px;padding:14px 16px;
                border-bottom:${i < state.discover.length - 1 ? '1px solid var(--sq-border-subtle)' : 'none'};
              ">
                <div style="
                  width:42px;height:42px;border-radius:50%;background:#EEF2FF;
                  display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--sq-primary);
                ">${d.name.charAt(0)}</div>
                <div style="flex:1;">
                  <div style="font-weight:600;">${d.name}</div>
                  <div class="sq-muted" style="font-size:0.8rem;">${d.handle}</div>
                </div>
                ${d.requested
                  ? `<button type="button" class="sq-btn-secondary" disabled style="padding:7px 12px;font-size:0.8rem;">Requested</button>`
                  : `<button type="button" class="sq-btn-primary sq-add-friend" data-id="${d.id}" style="padding:7px 12px;font-size:0.8rem;">Add friend</button>`
                }
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;

    // Events
    container.querySelector('#sq-back-to-profile')?.addEventListener('click', () => {
      state.subtab = 'profile';
      paint();
    });
    container.querySelectorAll('.sq-ftab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.friendsTab = btn.getAttribute('data-ftab');
        paint();
      });
    });
    container.querySelector('#sq-friend-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      paint();
      const input = container.querySelector('#sq-friend-search');
      if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    });
    container.querySelector('#sq-contact-match-btn')?.addEventListener('click', () => {
      state.contactModalOpen = true;
      paint();
    });
    container.querySelector('#sq-contact-continue')?.addEventListener('click', () => {
      state.contactOptIn = true;
      localStorage.setItem(CONTACT_OPT_IN_KEY, 'true');
      state.contactModalOpen = false;
      paint();
    });
    container.querySelector('#sq-contact-not-now')?.addEventListener('click', () => {
      state.contactModalOpen = false;
      paint();
    });
    container.querySelectorAll('.sq-accept-req').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.requests = state.requests.filter((r) => r.id !== btn.getAttribute('data-id'));
        paint();
      });
    });
    container.querySelectorAll('.sq-decline-req').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.requests = state.requests.filter((r) => r.id !== btn.getAttribute('data-id'));
        paint();
      });
    });
    container.querySelectorAll('.sq-add-friend').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        state.discover = state.discover.map((d) => d.id === id ? { ...d, requested: true } : d);
        paint();
      });
    });
  }

  paint();
}