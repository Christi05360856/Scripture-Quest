import { renderMascot } from './mascot.js';

const CAPS = {
  maxHosted: 2,
  maxJoined: 3,
  minStreakToHost: 10,
  minMembersForActive: 2,
  inactivityDissolveDays: 30
};

const INITIAL_COMMUNITIES = [
  {
    id: 'c1',
    name: 'Gospel Readers',
    topic: 'Gospels',
    members: 412,
    trending: true,
    recommended: true,
    joined: true,
    role: 'Member',
    postsToday: 3,
    daysInactive: 1,
    description: 'One chapter at a time, with room for every question.'
  },
  {
    id: 'c2',
    name: 'Morning Prayer',
    topic: 'Prayer',
    members: 86,
    trending: false,
    recommended: true,
    joined: true,
    role: 'Semi-Host',
    postsToday: 8,
    daysInactive: 4,
    description: 'Daily prayer points drawn from the Psalms.'
  },
  {
    id: 'c3',
    name: 'New Believers Circle',
    topic: 'Beginners',
    members: 128,
    trending: false,
    recommended: true,
    joined: false,
    role: null,
    postsToday: 2,
    daysInactive: 2,
    description: 'A gentle place to ask questions and grow in the basics.'
  },
  {
    id: 'c4',
    name: 'Prophecy Unpacked',
    topic: 'Youth',
    members: 203,
    trending: true,
    recommended: false,
    joined: false,
    role: null,
    postsToday: 5,
    daysInactive: 12,
    description: 'Exploring prophecy with clarity and care.'
  },
  {
    id: 'c5',
    name: 'Psalms & Prayer',
    topic: 'Prayer',
    members: 96,
    trending: false,
    recommended: true,
    joined: false,
    role: null,
    postsToday: 4,
    daysInactive: 3,
    description: 'Daily prayer points drawn from the Psalms.'
  }
];

const TOPICS = ['ALL', 'Gospels', 'Prayer', 'Youth', 'Beginners'];

export function renderCommunitiesDiscovery(container, { userStreak = 6, onOpenCommunity, navigate } = {}) {
  if (!container) return;

  const state = {
    list: INITIAL_COMMUNITIES.map((c) => ({ ...c })),
    search: '',
    topic: 'ALL',
    pendingRequests: new Set(),
    view: 'discovery', // discovery | create | hosting-locked
    newName: '',
    newTopic: 'Gospels',
    newDescription: '',
    statusMsg: ''
  };

  function paint() {
    const hostedCount = state.list.filter((c) => c.role === 'Main Host').length;
    const joinedCount = state.list.filter((c) => c.joined).length;
    const canHost = userStreak >= CAPS.minStreakToHost && hostedCount < CAPS.maxHosted;
    const streakGap = Math.max(0, CAPS.minStreakToHost - userStreak);
    const canJoinMore = joinedCount < CAPS.maxJoined;

    // ========== CREATE COMMUNITY ==========
    if (state.view === 'create') {
      container.innerHTML = `
        <div class="sq-animate-in" style="max-width:480px;margin:0 auto;">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
            <button type="button" id="sq-create-back" class="sq-btn-ghost">←</button>
            <h2 style="margin:0;font-size:1.25rem;">Host a community</h2>
          </div>

          ${!canHost ? `
            <div class="sq-card" style="text-align:center;padding:28px 20px;">
              ${renderMascot({ size: 80 })}
              <h3 style="margin:12px 0 6px;">A little more time in the Word</h3>
              <p class="sq-muted">Hosting unlocks with a ${CAPS.minStreakToHost}-day reading streak.</p>
              <div class="sq-progress" style="margin:16px 0 8px;">
                <span style="width:${Math.min(100, (userStreak / CAPS.minStreakToHost) * 100)}%"></span>
              </div>
              <p class="sq-muted" style="font-size:0.85rem;">Day ${userStreak} of ${CAPS.minStreakToHost} · ${streakGap} to go</p>
              <button type="button" id="sq-create-back-2" class="sq-btn-primary" style="margin-top:16px;width:100%;">
                Continue reading
              </button>
            </div>
          ` : hostedCount >= CAPS.maxHosted ? `
            <div class="sq-card" style="text-align:center;padding:28px 20px;">
              ${renderMascot({ size: 80, mood: 'sleepy' })}
              <h3 style="margin:12px 0 6px;">Your hosting circle is full</h3>
              <p class="sq-muted">You can host up to ${CAPS.maxHosted} communities at a time.</p>
              <div class="sq-stat-pill" style="margin:12px auto;display:inline-flex;">Hosting ${hostedCount} / ${CAPS.maxHosted}</div>
              <p class="sq-muted" style="font-size:0.85rem;margin-top:8px;">Leave or complete one before starting another.</p>
              <button type="button" id="sq-create-back-2" class="sq-btn-secondary" style="margin-top:16px;width:100%;">
                Back to communities
              </button>
            </div>
          ` : `
            <div class="sq-card">
              <div class="sq-field">
                <label style="font-weight:600;font-size:0.9rem;">Community name</label>
                <input type="text" id="sq-new-comm-name" placeholder="e.g. Walking through the Gospels" value="${state.newName}" maxlength="60" />
              </div>
              <div class="sq-field">
                <label style="font-weight:600;font-size:0.9rem;">Topic</label>
                <select id="sq-new-comm-topic">
                  ${['Gospels', 'Prayer', 'Youth', 'Beginners', 'Women', 'Men'].map((t) => `
                    <option value="${t}" ${state.newTopic === t ? 'selected' : ''}>${t}</option>
                  `).join('')}
                </select>
              </div>
              <div class="sq-field">
                <label style="font-weight:600;font-size:0.9rem;">Short description</label>
                <textarea id="sq-new-comm-desc" rows="3" placeholder="What will this circle focus on?" maxlength="160">${state.newDescription}</textarea>
              </div>
              <p class="sq-muted" style="font-size:0.8rem;">
                You’ll be the Main Host. Members join by request. Active at ≥2 members.
              </p>
              <button type="button" id="sq-create-comm-btn" class="sq-btn-primary" style="width:100%;margin-top:12px;padding:14px;">
                Create community
              </button>
            </div>
          `}
        </div>
      `;

      container.querySelector('#sq-create-back')?.addEventListener('click', () => { state.view = 'discovery'; paint(); });
      container.querySelector('#sq-create-back-2')?.addEventListener('click', () => { state.view = 'discovery'; paint(); });
      container.querySelector('#sq-new-comm-name')?.addEventListener('input', (e) => { state.newName = e.target.value; });
      container.querySelector('#sq-new-comm-topic')?.addEventListener('change', (e) => { state.newTopic = e.target.value; });
      container.querySelector('#sq-new-comm-desc')?.addEventListener('input', (e) => { state.newDescription = e.target.value; });
      container.querySelector('#sq-create-comm-btn')?.addEventListener('click', () => {
        if (!state.newName.trim()) {
          state.statusMsg = 'Please give your community a name.';
          paint();
          return;
        }
        const newComm = {
          id: 'c' + Date.now(),
          name: state.newName.trim(),
          topic: state.newTopic,
          members: 1,
          trending: false,
          recommended: false,
          joined: true,
          role: 'Main Host',
          postsToday: 0,
          daysInactive: 0,
          description: state.newDescription.trim() || 'A new circle for studying Scripture together.'
        };
        state.list.unshift(newComm);
        state.newName = '';
        state.newDescription = '';
        state.statusMsg = `"${newComm.name}" created. Invite friends to join.`;
        state.view = 'discovery';
        paint();
      });
      return;
    }

    // ========== DISCOVERY ==========
    const q = state.search.trim().toLowerCase();
    const visible = state.list.filter((c) => {
      const matchSearch = !q || c.name.toLowerCase().includes(q) || c.topic.toLowerCase().includes(q);
      const matchTopic = state.topic === 'ALL' || c.topic === state.topic;
      return matchSearch && matchTopic;
    });
    const myCommunities = state.list.filter((c) => c.joined);
    const recommended = visible.filter((c) => c.recommended && !c.joined);
    const trending = visible.filter((c) => c.trending);

    container.innerHTML = `
      <div class="sq-animate-in">
        <!-- Header -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px;">
          <div>
            <h2 style="margin:0;font-size:1.35rem;letter-spacing:-0.02em;">Communities</h2>
            <p class="sq-muted" style="margin:2px 0 0;font-size:0.85rem;">
              Hosting ${hostedCount}/${CAPS.maxHosted} · Joined ${joinedCount}/${CAPS.maxJoined}
            </p>
          </div>
          <button type="button" id="sq-open-create" class="sq-btn-primary" style="padding:9px 14px;font-size:0.85rem;">
            + Create
          </button>
        </div>

        <!-- Streak / host eligibility banner -->
        ${!canHost ? `
          <div class="sq-nudge-strip" style="margin:12px 0;background:linear-gradient(135deg,#EEF2FF,#E0E7FF);border-color:#C7D2FE;">
            <span style="font-size:1.1rem;">🔥</span>
            <span style="flex:1;font-size:0.85rem;">
              Host after a ${CAPS.minStreakToHost}-day streak · <strong>${streakGap} to go</strong>
            </span>
            <div class="sq-progress" style="width:60px;height:4px;margin:0;">
              <span style="width:${Math.min(100, (userStreak / CAPS.minStreakToHost) * 100)}%"></span>
            </div>
          </div>
        ` : ''}

        <!-- Search -->
        <div class="sq-field" style="margin:12px 0 10px;">
          <input type="search" id="sq-comm-search" placeholder="Search communities by name or topic" value="${state.search}" />
        </div>

        <!-- Topic chips -->
        <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:8px;margin-bottom:8px;">
          ${TOPICS.map((t) => `
            <button type="button" class="sq-btn-secondary sq-comm-topic ${state.topic === t ? 'is-active' : ''}"
              data-topic="${t}" style="white-space:nowrap;padding:7px 14px;font-size:0.82rem;border-radius:999px;">
              ${t === 'ALL' ? 'All' : t}
            </button>
          `).join('')}
        </div>

        ${state.statusMsg ? `
          <div class="sq-card" style="background:#ECFDF5;border-color:#A7F3D0;padding:12px 16px;margin-bottom:12px;" role="status">
            <span style="color:#065F46;font-size:0.9rem;">${state.statusMsg}</span>
          </div>
        ` : ''}

        <!-- My communities -->
        ${myCommunities.length ? `
          <section style="margin-bottom:18px;">
            <h3 style="margin:0 0 10px;font-size:0.95rem;">My communities</h3>
            <div style="display:flex;gap:10px;overflow-x:auto;padding-bottom:4px;">
              ${myCommunities.map((c) => `
                <button type="button" class="sq-card sq-open-comm" data-id="${c.id}" style="
                  min-width:110px;padding:14px 12px;text-align:center;cursor:pointer;
                  border:1.5px solid var(--sq-border-subtle);
                ">
                  <div style="
                    width:40px;height:40px;border-radius:12px;margin:0 auto 8px;
                    background:var(--sq-gradient-primary);color:#fff;
                    display:flex;align-items:center;justify-content:center;font-weight:700;font-size:1rem;
                  ">${c.name.charAt(0)}</div>
                  <div style="font-weight:600;font-size:0.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.name}</div>
                  <div class="sq-muted" style="font-size:0.72rem;">${c.role || 'Member'}</div>
                </button>
              `).join('')}
              <button type="button" id="sq-join-more" class="sq-card" style="
                min-width:90px;padding:14px 12px;text-align:center;cursor:pointer;
                border:1.5px dashed var(--sq-border-subtle);background:transparent;
              ">
                <div style="font-size:1.4rem;margin-bottom:6px;">+</div>
                <div class="sq-muted" style="font-size:0.75rem;">Join one</div>
              </button>
            </div>
          </section>
        ` : ''}

        <!-- Recommended -->
        ${recommended.length ? `
          <section style="margin-bottom:18px;">
            <h3 style="margin:0 0 10px;font-size:0.95rem;">Recommended for you</h3>
            <div style="display:grid;gap:10px;">
              ${recommended.map((c) => {
                const isReq = state.pendingRequests.has(c.id);
                return `
                  <div class="sq-card" style="padding:16px;">
                    <div style="display:flex;gap:12px;align-items:flex-start;">
                      <div style="
                        width:44px;height:44px;border-radius:12px;flex-shrink:0;
                        background:linear-gradient(135deg,#A5B4FC,#818CF8);color:#fff;
                        display:flex;align-items:center;justify-content:center;font-weight:700;
                      ">${c.name.charAt(0)}</div>
                      <div style="flex:1;min-width:0;">
                        <strong style="font-size:0.98rem;">${c.name}</strong>
                        <p class="sq-muted" style="margin:3px 0 6px;font-size:0.82rem;line-height:1.35;">${c.description}</p>
                        <div class="sq-muted" style="font-size:0.78rem;">👥 ${c.members} members</div>
                      </div>
                    </div>
                    <div style="margin-top:12px;">
                      ${isReq
                        ? `<button type="button" class="sq-btn-secondary" disabled style="width:100%;">Requested</button>`
                        : canJoinMore
                        ? `<button type="button" class="sq-btn-primary sq-request-join" data-id="${c.id}" style="width:100%;">Request to Join</button>`
                        : `<button type="button" class="sq-btn-secondary" disabled style="width:100%;">Join limit reached</button>`
                      }
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        ` : ''}

        <!-- Trending -->
        <section>
          <h3 style="margin:0 0 10px;font-size:0.95rem;">Trending this week</h3>
          <div class="sq-card" style="padding:0;overflow:hidden;">
            ${trending.length ? trending.map((c, i) => `
              <div style="
                display:flex;align-items:center;gap:12px;padding:14px 16px;
                border-bottom:${i < trending.length - 1 ? '1px solid var(--sq-border-subtle)' : 'none'};
              ">
                <div style="
                  width:40px;height:40px;border-radius:10px;flex-shrink:0;
                  background:var(--sq-gradient-soft);color:var(--sq-primary-indigo);
                  display:flex;align-items:center;justify-content:center;font-weight:700;
                ">${c.name.charAt(0)}</div>
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:600;">${c.name}</div>
                  <div class="sq-muted" style="font-size:0.78rem;">${c.members} members</div>
                </div>
                <button type="button" class="sq-btn-secondary sq-open-comm" data-id="${c.id}" style="padding:7px 12px;font-size:0.8rem;">
                  ${c.joined ? 'Open' : 'Join'}
                </button>
              </div>
            `).join('') : `
              <div style="padding:24px;text-align:center;" class="sq-muted">No trending communities right now.</div>
            `}
          </div>
        </section>
      </div>
    `;

    // Events
    container.querySelector('#sq-open-create')?.addEventListener('click', () => { state.view = 'create'; paint(); });
    container.querySelector('#sq-join-more')?.addEventListener('click', () => {
      container.querySelector('#sq-comm-search')?.focus();
    });
    container.querySelector('#sq-comm-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      paint();
      const input = container.querySelector('#sq-comm-search');
      if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    });
    container.querySelectorAll('.sq-comm-topic').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.topic = btn.getAttribute('data-topic');
        paint();
      });
    });
    container.querySelectorAll('.sq-request-join').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        state.pendingRequests.add(id);
        state.statusMsg = 'Request sent. The host will review it soon.';
        paint();
      });
    });
    container.querySelectorAll('.sq-open-comm').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const comm = state.list.find((c) => c.id === id);
        if (typeof onOpenCommunity === 'function') onOpenCommunity(comm);
        else if (typeof navigate === 'function') navigate('community-room');
      });
    });
  }

  paint();
}