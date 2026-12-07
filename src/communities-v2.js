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
    topic: 'All Gospels',
    members: 412,
    trending: true,
    recommended: true,
    joined: true,
    role: 'Member',
    daysInactive: 1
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
    daysInactive: 4
  },
  {
    id: 'c3',
    name: 'New Believers Circle',
    topic: 'All Gospels',
    members: 128,
    trending: false,
    recommended: true,
    joined: false,
    role: null,
    daysInactive: 2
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
    daysInactive: 12
  }
];

export function renderCommunitiesDiscovery(container, { userStreak = 6, onOpenCommunity } = {}) {
  if (!container) return;
  const state = {
    list: INITIAL_COMMUNITIES.map((c) => ({ ...c })),
    search: '',
    topic: 'ALL',
    pendingRequests: new Set(),
    newName: '',
    newTopic: 'All Gospels',
    statusMsg: ''
  };

  function paint() {
    const hostedCount = state.list.filter((c) => c.role === 'Main Host').length;
    const joinedCount = state.list.filter((c) => c.joined).length;
    const canHost = userStreak >= CAPS.minStreakToHost && hostedCount < CAPS.maxHosted;
    const streakGap = Math.max(0, CAPS.minStreakToHost - userStreak);

    const q = state.search.trim().toLowerCase();
    const visible = state.list.filter((c) => {
      const matchSearch = !q || c.name.toLowerCase().includes(q) || c.topic.toLowerCase().includes(q);
      const matchTopic = state.topic === 'ALL' || c.topic === state.topic;
      return matchSearch && matchTopic;
    });

    container.innerHTML = `
      <section class="sq-card" aria-label="Bible Communities">
        <h2>Communities</h2>
        <p class="sq-muted">
          Hosting ${hostedCount} of ${CAPS.maxHosted} · Joined ${joinedCount} of ${CAPS.maxJoined} ·
          ${canHost ? 'Eligible to host' : `Host after a ${CAPS.minStreakToHost}-day streak (${streakGap} to go)`}
        </p>
        <p class="sq-muted">Private membership visibility by default · Approval-based joins · Active at ≥2 members · Auto-dissolves after 30 days of inactivity.</p>

        <div class="sq-field">
          <input type="search" id="sq-comm-search" placeholder="Search communities by name" value="${state.search}" />
        </div>

        <div class="sq-settings-actions">
          ${['ALL', 'All Gospels', 'Prayer', 'Youth'].map((t) => `
            <button type="button" class="sq-btn-secondary sq-comm-topic" data-topic="${t}">
              ${t === 'ALL' ? 'All topics' : t}
            </button>
          `).join('')}
        </div>

        ${state.statusMsg ? `<p class="sq-status-msg" role="status">${state.statusMsg}</p>` : ''}

        <h3>Create Community (10-day streak required)</h3>
        <div class="sq-field">
          <input type="text" id="sq-new-comm-name" placeholder="Community name" value="${state.newName}" />
          <select id="sq-new-comm-topic">
            <option value="All Gospels" ${state.newTopic === 'All Gospels' ? 'selected' : ''}>All Gospels</option>
            <option value="Prayer" ${state.newTopic === 'Prayer' ? 'selected' : ''}>Prayer</option>
            <option value="Youth" ${state.newTopic === 'Youth' ? 'selected' : ''}>Youth</option>
          </select>
          <button type="button" id="sq-create-comm-btn" class="sq-btn-primary" ${!canHost ? 'disabled' : ''}>
            Create Community
          </button>
        </div>

        <h3>Discovery</h3>
        ${visible.map((c) => {
          const isReq = state.pendingRequests.has(c.id);
          const activeLabel = c.members >= CAPS.minMembersForActive ? 'Active' : 'Pending activation';
          return `
            <div class="sq-card">
              <small>${c.topic} · ${activeLabel}${c.trending ? ' · Trending' : ''}${c.recommended ? ' · Recommended' : ''}</small>
              <h4>${c.name}</h4>
              <p class="sq-muted">${c.members} members · ${c.joined ? `Joined (${c.role || 'Member'})` : 'Private (approval required)'}</p>
              <div class="sq-settings-actions">
                ${c.joined
                  ? `<button type="button" class="sq-btn-primary sq-open-comm-btn" data-cid="${c.id}">Open</button>`
                  : `<button type="button" class="sq-btn-secondary sq-req-join-btn" data-cid="${c.id}" ${isReq || joinedCount >= CAPS.maxJoined ? 'disabled' : ''}>
                      ${isReq ? 'Requested' : (joinedCount >= CAPS.maxJoined ? 'Join cap reached (3/3)' : 'Request to Join')}
                    </button>`
                }
              </div>
            </div>
          `;
        }).join('')}
      </section>
    `;

    container.querySelector('#sq-comm-search')?.addEventListener('input', (e) => { state.search = e.target.value; paint(); });
    container.querySelectorAll('.sq-comm-topic').forEach((btn) => {
      btn.addEventListener('click', () => { state.topic = btn.getAttribute('data-topic') || 'ALL'; paint(); });
    });
    container.querySelector('#sq-new-comm-name')?.addEventListener('input', (e) => { state.newName = e.target.value; });
    container.querySelector('#sq-new-comm-topic')?.addEventListener('change', (e) => { state.newTopic = e.target.value; });

    container.querySelector('#sq-create-comm-btn')?.addEventListener('click', () => {
      if (!canHost) {
        state.statusMsg = `Requires a ${CAPS.minStreakToHost}-day streak and fewer than ${CAPS.maxHosted} hosted communities.`;
        paint();
        return;
      }
      const title = state.newName.trim();
      if (!title) return;
      state.list.unshift({
        id: `c_${Date.now()}`,
        name: title,
        topic: state.newTopic,
        members: 1,
        trending: false,
        recommended: true,
        joined: true,
        role: 'Main Host',
        daysInactive: 0
      });
      state.newName = '';
      state.statusMsg = `Created "${title}" (needs ≥2 members to become active).`;
      paint();
    });

    container.querySelectorAll('.sq-req-join-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (joinedCount >= CAPS.maxJoined) return;
        const cid = btn.getAttribute('data-cid');
        state.pendingRequests.add(cid);
        state.statusMsg = 'Join request sent for host approval.';
        paint();
      });
    });

    container.querySelectorAll('.sq-open-comm-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.getAttribute('data-cid');
        const comm = state.list.find((item) => item.id === cid);
        if (comm && typeof onOpenCommunity === 'function') onOpenCommunity(comm);
      });
    });
  }

  paint();
}