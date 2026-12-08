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

const FEATURED_BADGE_DETAILS = [
  {
    icon: '🏆',
    title: 'Week Warrior',
    tier: 'Silver · Earned',
    desc: 'Showed up every day for a full week of ScriptureQuest.',
    progress: '7 / 7 days'
  },
  {
    icon: '📖',
    title: 'Mark Explorer',
    tier: 'Bronze · Earned',
    desc: 'Started reading the Gospel of Mark and completed opening chapters.',
    progress: '4 / 16 chapters'
  },
  {
    icon: '⚡',
    title: 'First Quiz',
    tier: 'Bronze · Earned',
    desc: 'Completed your first Daily Quiz challenge.',
    progress: 'Completed'
  },
  {
    icon: '🔥',
    title: '7-Day Streak',
    tier: 'Bronze · Earned',
    desc: 'Kept a consistent 7-day reading or quiz habit.',
    progress: '7 / 7 days'
  }
];

export function renderProfileAndFriends(container, {
  onNavigate,
  onOpenSettings,
  userName: initialUserName = 'Grace Adeyemi',
  handle: initialHandle = '@grace_reads',
  level = 6,
  streak = 7,
  xp = 1240,
  best = '15/15'
} = {}) {
  if (!container) return;

  const state = {
    subtab: 'profile', // profile | friends
    profileTab: 'overview', // overview | badges | battles
    editingProfile: false,
    draftName: initialUserName,
    draftHandle: initialHandle,
    userName: initialUserName,
    handle: initialHandle,
    streakSheetOpen: false,
    activeBadge: null,
    friendsTab: 'friends', // friends | requests | find
    search: '',
    contactModalOpen: false,
    contactOptIn: localStorage.getItem(CONTACT_OPT_IN_KEY) === 'true',
    requests: REQUEST_LIST.map((r) => ({ ...r })),
    discover: DISCOVER_LIST.map((d) => ({ ...d }))
  };

  function go(target) {
    if (typeof onNavigate === 'function') onNavigate(target);
    else if (typeof window.navigate === 'function') window.navigate(target);
    else if (typeof window.showScreen === 'function') window.showScreen(target);
  }

  function paint() {
    // ========== PROFILE HOME ==========
    if (state.subtab === 'profile') {
      container.innerHTML = `
        <div class="sq-animate-in">
          <!-- Clean hero header (#28 — no overlap with stats row) -->
          <div style="
            background:var(--sq-gradient-hero);
            color:#fff;
            border-radius:var(--sq-radius-xl);
            padding:20px 18px 22px;
            margin-bottom:12px;
          ">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <button type="button" id="sq-profile-back-home" style="background:rgba(255,255,255,0.2);border:0;color:#fff;padding:6px 12px;border-radius:999px;font-size:0.8rem;font-weight:600;cursor:pointer;">← Home</button>
              <div style="display:flex;gap:8px;">
                <button type="button" id="sq-profile-share" aria-label="Share profile" style="background:rgba(255,255,255,0.2);border:0;color:#fff;width:36px;height:36px;border-radius:50%;cursor:pointer;">⤴</button>
                <button type="button" id="sq-profile-gear-v2" aria-label="Settings" style="background:rgba(255,255,255,0.2);border:0;color:#fff;width:36px;height:36px;border-radius:50%;cursor:pointer;">⚙</button>
              </div>
            </div>

            <div style="display:flex;align-items:center;gap:14px;">
              <div style="
                width:68px;height:68px;border-radius:50%;flex-shrink:0;
                background:rgba(255,255,255,0.25);
                border:3px solid rgba(255,255,255,0.5);
                display:flex;align-items:center;justify-content:center;
                font-size:1.7rem;font-weight:700;
              ">${state.userName.charAt(0).toUpperCase()}</div>
              <div style="min-width:0;flex:1;">
                <h2 style="margin:0;font-size:1.25rem;color:#fff;">${state.userName}</h2>
                <p style="margin:3px 0 0;opacity:0.92;font-size:0.86rem;">${state.handle} · Level ${level} ⭐</p>
                <button type="button" id="sq-edit-profile-btn" class="sq-btn-secondary" style="margin-top:10px;padding:6px 12px;font-size:0.78rem;background:rgba(255,255,255,0.22);border-color:rgba(255,255,255,0.35);color:#fff;">
                  Edit profile
                </button>
              </div>
            </div>
          </div>

          ${state.editingProfile ? `
            <div class="sq-card" style="margin-bottom:14px;">
              <h3 style="margin:0 0 10px;font-size:0.98rem;">Edit profile (#3)</h3>
              <div class="sq-field">
                <label style="font-size:0.82rem;font-weight:600;">Display name</label>
                <input type="text" id="sq-edit-name-input" value="${state.draftName}" />
              </div>
              <div class="sq-field">
                <label style="font-size:0.82rem;font-weight:600;">Handle</label>
                <input type="text" id="sq-edit-handle-input" value="${state.draftHandle}" />
              </div>
              <div style="display:flex;gap:8px;margin-top:12px;">
                <button type="button" id="sq-save-profile-btn" class="sq-btn-primary" style="flex:1;padding:10px;">Save changes</button>
                <button type="button" id="sq-cancel-profile-btn" class="sq-btn-secondary" style="padding:10px 14px;">Cancel</button>
              </div>
            </div>
          ` : ''}

          <!-- Uncovered Stats row (#28, #29) -->
          <div class="sq-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:0;padding:0;overflow:hidden;text-align:center;">
            <button type="button" id="sq-streak-card-btn" style="padding:16px 8px;border:0;border-right:1px solid var(--sq-border-subtle);background:transparent;cursor:pointer;">
              <div style="font-size:1.25rem;font-weight:700;color:#C2410C;">🔥 ${streak}</div>
              <div class="sq-muted" style="font-size:0.72rem;font-weight:700;letter-spacing:0.04em;">STREAK</div>
            </button>
            <div style="padding:16px 8px;border-right:1px solid var(--sq-border-subtle);">
              <div style="font-size:1.25rem;font-weight:700;color:#4338CA;">⭐ ${xp.toLocaleString()}</div>
              <div class="sq-muted" style="font-size:0.72rem;font-weight:700;letter-spacing:0.04em;">XP</div>
            </div>
            <div style="padding:16px 8px;">
              <div style="font-size:1.25rem;font-weight:700;color:var(--sq-emerald);">◎ ${best}</div>
              <div class="sq-muted" style="font-size:0.72rem;font-weight:700;letter-spacing:0.04em;">BEST</div>
            </div>
          </div>

          ${state.streakSheetOpen ? `
            <div class="sq-card" style="background:#FFFBEB;border-color:#FDE68A;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>🔥 ${streak}-day streak</strong>
                <button type="button" id="sq-close-streak-sheet" class="sq-btn-ghost" style="font-size:0.82rem;">Close</button>
              </div>
              <p class="sq-muted" style="margin:6px 0 10px;font-size:0.84rem;">
                Complete a daily reading, quiz, or battle each day to keep your streak alive.
              </p>
              <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;">
                ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => `
                  <div style="padding:8px 4px;border-radius:10px;background:${idx < streak ? '#FEF3C7' : '#FFFFFF'};border:1px solid #FDE68A;font-size:0.78rem;font-weight:700;">
                    <div>${d}</div>
                    <div style="margin-top:3px;">${idx < streak ? '🔥' : '·'}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <!-- Sub nav -->
          <div style="display:flex;gap:4px;margin:14px 0;border-bottom:1px solid var(--sq-border-subtle);">
            ${['overview', 'badges', 'battles'].map((tabKey) => {
              const label = tabKey.charAt(0).toUpperCase() + tabKey.slice(1);
              const isAct = state.profileTab === tabKey;
              return `
                <button type="button" data-profile-tab="${tabKey}" style="
                  flex:1;padding:12px 8px;border:0;background:transparent;cursor:pointer;
                  font-weight:${isAct ? '600' : '500'};
                  color:${isAct ? 'var(--sq-primary)' : 'var(--sq-text-muted)'};
                  border-bottom:2px solid ${isAct ? 'var(--sq-primary)' : 'transparent'};
                  font-size:0.88rem;
                ">${label}</button>
              `;
            }).join('')}
          </div>

          ${state.profileTab === 'badges' ? `
            <div class="sq-card">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <strong>Earned & milestone badges</strong>
                <button type="button" id="sq-open-full-badges" class="sq-btn-ghost" style="font-size:0.82rem;">Full gallery →</button>
              </div>
              <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
                ${FEATURED_BADGE_DETAILS.map((b, idx) => `
                  <button type="button" class="sq-card sq-badge-inspect-btn" data-bidx="${idx}" style="margin:0;padding:12px;text-align:left;cursor:pointer;">
                    <div style="font-size:1.3rem;">${b.icon}</div>
                    <div style="font-weight:600;font-size:0.88rem;margin-top:4px;">${b.title}</div>
                    <div class="sq-muted" style="font-size:0.75rem;">${b.tier}</div>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : state.profileTab === 'battles' ? `
            <div class="sq-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
              <div>
                <strong>Quiz Battles</strong>
                <div class="sq-muted" style="font-size:0.84rem;">View match history, scores, and challenges.</div>
              </div>
              <button type="button" id="sq-profile-go-battles" class="sq-btn-primary" style="padding:9px 14px;font-size:0.84rem;">Open Battles</button>
            </div>
          ` : `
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

            <!-- Featured badges (#21 — clickable) -->
            <div style="margin:16px 0 8px;display:flex;justify-content:space-between;align-items:center;">
              <h3 style="margin:0;font-size:0.95rem;">Featured badges</h3>
              <button type="button" id="sq-open-badges" class="sq-btn-ghost" style="font-size:0.85rem;">See all</button>
            </div>
            <div style="display:flex;gap:10px;margin-bottom:16px;">
              ${FEATURED_BADGE_DETAILS.map((b, i) => `
                <button type="button" class="sq-badge-inspect-btn" data-bidx="${i}" aria-label="${b.title}" style="
                  width:54px;height:54px;border-radius:14px;border:0;cursor:pointer;
                  background:${i === 0 ? 'linear-gradient(135deg,#FBBF24,#F59E0B)' : i === 1 ? '#E0E7FF' : i === 2 ? '#DBEAFE' : '#FEF3C7'};
                  display:flex;align-items:center;justify-content:center;font-size:1.4rem;
                  box-shadow:var(--sq-shadow-sm);
                ">${b.icon}</button>
              `).join('')}
            </div>
          `}

          ${state.activeBadge ? `
            <div class="sq-card" style="background:#EEF2FF;border-color:#C7D2FE;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${state.activeBadge.icon} ${state.activeBadge.title}</strong>
                <button type="button" id="sq-close-badge-detail" class="sq-btn-ghost" style="font-size:0.82rem;">Close</button>
              </div>
              <div style="font-size:0.78rem;font-weight:600;color:#4338CA;margin-top:2px;">${state.activeBadge.tier} · ${state.activeBadge.progress}</div>
              <p class="sq-muted" style="margin:6px 0 0;font-size:0.85rem;">${state.activeBadge.desc}</p>
            </div>
          ` : ''}

          <!-- Streamlined links (#9, #22, #24 — no duplicate Rewards or Account & Contact) -->
          <div class="sq-card" style="padding:0;overflow:hidden;">
            ${[
              { id: 'friends', icon: '👥', label: 'Friends', value: FRIENDS_LIST.length },
              { id: 'ranks', icon: '📊', label: 'Ranks & Leaderboard', value: '' },
              { id: 'battles', icon: '⚔️', label: 'Battles', value: '' }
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

      container.querySelector('#sq-profile-back-home')?.addEventListener('click', () => go('home'));
      container.querySelector('#sq-profile-share')?.addEventListener('click', () => {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(`${state.userName} (${state.handle}) on ScriptureQuest`).catch(() => {});
        }
      });
      container.querySelector('#sq-profile-gear-v2')?.addEventListener('click', () => {
        if (typeof onOpenSettings === 'function') onOpenSettings();
        else if (window.sqShell?.openSettings) window.sqShell.openSettings();
      });

      container.querySelector('#sq-edit-profile-btn')?.addEventListener('click', () => {
        state.draftName = state.userName;
        state.draftHandle = state.handle;
        state.editingProfile = !state.editingProfile;
        paint();
      });
      container.querySelector('#sq-save-profile-btn')?.addEventListener('click', () => {
        const nameEl = container.querySelector('#sq-edit-name-input');
        const handleEl = container.querySelector('#sq-edit-handle-input');
        state.userName = (nameEl?.value || '').trim() || state.userName;
        const rawHandle = (handleEl?.value || '').trim();
        if (rawHandle) {
          state.handle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
        }
        state.editingProfile = false;
        paint();
      });
      container.querySelector('#sq-cancel-profile-btn')?.addEventListener('click', () => {
        state.editingProfile = false;
        paint();
      });

      container.querySelector('#sq-streak-card-btn')?.addEventListener('click', () => {
        state.streakSheetOpen = !state.streakSheetOpen;
        paint();
      });
      container.querySelector('#sq-close-streak-sheet')?.addEventListener('click', () => {
        state.streakSheetOpen = false;
        paint();
      });

      container.querySelectorAll('[data-profile-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.profileTab = btn.getAttribute('data-profile-tab');
          state.activeBadge = null;
          paint();
        });
      });

      container.querySelectorAll('.sq-badge-inspect-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-bidx'));
          state.activeBadge = FEATURED_BADGE_DETAILS[idx] || null;
          paint();
        });
      });
      container.querySelector('#sq-close-badge-detail')?.addEventListener('click', () => {
        state.activeBadge = null;
        paint();
      });
      container.querySelector('#sq-open-full-badges')?.addEventListener('click', () => go('rewards'));
      container.querySelector('#sq-open-badges')?.addEventListener('click', () => go('rewards'));
      container.querySelector('#sq-profile-go-battles')?.addEventListener('click', () => go('battles'));
      container.querySelector('#sq-profile-book')?.addEventListener('click', () => go('learn'));

      container.querySelectorAll('.sq-profile-link').forEach((btn) => {
        btn.addEventListener('click', () => {
          const link = btn.getAttribute('data-link');
          if (link === 'friends') {
            state.subtab = 'friends';
            paint();
          } else {
            go(link);
          }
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
            { id: 'friends', label: 'Friends' },
            { id: 'requests', label: 'Requests', badge: state.requests.length },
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
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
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