const PRIMARY_EMOJIS = ['❤️', '🙏', '😌', '🙌', '🔥'];
const EXTRA_EMOJIS = [
  '🤭', '🤔', '👏', '😱', '✍️', '👌',
  '👍', '🗣️', '🙇‍♂️', '💃', '🧎‍♂️', '🧘‍♂️'
];

export function renderCommunitySpace(container, {
  community = { name: 'Gospel Readers', members: 412, role: 'Member', id: 'c1' },
  onBack
} = {}) {
  if (!container) return;

  const state = {
    tab: 'feed', // feed | session | members
    pinnedAnnouncement: 'Sunday study moves to 7 PM. We’ll start Mark 5 together — bring your questions.',
    pinnedExpanded: false,
    composerOpen: false,
    composerType: 'Community', // Community | Reflection
    composerText: '',
    posts: [
      {
        id: 'p1',
        author: 'Maria',
        role: 'Semi-Host',
        kind: 'Reflection',
        time: '2h',
        body: 'Read Mark 4:1–20 today. The soil is my heart — I want it soft and attentive.',
        reactions: { '❤️': 9, '🙏': 6 },
        replies: 6
      },
      {
        id: 'p2',
        author: 'Tunde',
        role: 'Member',
        kind: 'Community',
        time: '5h',
        body: 'Why was Jesus asleep during the storm in Mark 4:35–41? It shows His complete peace and trust.',
        reactions: { '🙌': 7, '🔥': 4 },
        replies: 3
      }
    ],
    expandedEmojiPostId: null,
    openMenuPostId: null,
    sessionMessages: [
      { sender: 'Daniel', role: 'Host', text: 'Welcome all! Which soil do you relate to most today?' },
      { sender: 'Maria', role: '', text: 'The thorny ground, honestly. Worries crowd things out. Matthew 6:25 helps.' },
      { sender: 'You', role: '', text: 'Same here. Good soil takes patience 🌱', mine: true }
    ],
    sessionInput: '',
    reportingPostId: null,
    reportReason: 'Inappropriate content',
    reportNotice: ''
  };

  function toggleReaction(postId, emoji) {
    state.posts = state.posts.map((p) => {
      if (p.id !== postId) return p;
      const next = { ...(p.reactions || {}) };
      next[emoji] = next[emoji] ? next[emoji] - 1 : 1;
      if (next[emoji] <= 0) delete next[emoji];
      return { ...p, reactions: next };
    });
    paint();
  }

  function paint() {
    // ===== REPORT SHEET (reached only via post ⋯ menu per #19) =====
    if (state.reportingPostId) {
      container.innerHTML = `
        <div class="sq-animate-in" style="max-width:420px;margin:24px auto 0;">
          <div class="sq-card" style="padding:22px;">
            <h3 style="margin:0 0 6px;">Report message</h3>
            <p class="sq-muted" style="margin-bottom:14px;">Your identity isn’t shown to the sender.</p>
            ${['Spam or advertising', 'Harassment or unkind language', 'Inappropriate content', 'Off-topic concerns', 'Something else'].map((r) => `
              <label class="sq-toggle-row ${state.reportReason === r ? 'is-selected' : ''}" style="margin:6px 0;">
                <input type="radio" name="report-reason" value="${r}" ${state.reportReason === r ? 'checked' : ''} />
                <span>${r}</span>
              </label>
            `).join('')}
            <button type="button" id="sq-confirm-report" class="sq-btn-primary" style="width:100%;margin-top:12px;background:#EF4444;box-shadow:none;">
              Submit report
            </button>
            <button type="button" id="sq-cancel-report" class="sq-btn-secondary" style="width:100%;margin-top:8px;">
              Cancel
            </button>
          </div>
        </div>
      `;
      container.querySelectorAll('input[name="report-reason"]').forEach((r) => {
        r.addEventListener('change', () => { state.reportReason = r.value; paint(); });
      });
      container.querySelector('#sq-confirm-report')?.addEventListener('click', () => {
        state.posts = state.posts.filter((p) => p.id !== state.reportingPostId);
        state.reportingPostId = null;
        state.reportNotice = 'Message reported.';
        paint();
      });
      container.querySelector('#sq-cancel-report')?.addEventListener('click', () => {
        state.reportingPostId = null;
        paint();
      });
      return;
    }

    // ===== MAIN WHATSAPP-STYLE GROUP ROOM =====
    container.innerHTML = `
      <div class="sq-animate-in">
        <!-- Room Header + Return Arrow (#4) -->
        <div style="
          background:var(--sq-gradient-hero);
          color:#fff;
          border-radius:var(--sq-radius-xl);
          padding:16px 18px;
          margin-bottom:10px;
        ">
          <div style="display:flex;align-items:center;gap:12px;">
            ${typeof onBack === 'function' ? `
              <button type="button" id="sq-comm-back" aria-label="Go back" style="background:rgba(255,255,255,0.22);border:0;color:#fff;width:36px;height:36px;border-radius:50%;font-size:1.1rem;cursor:pointer;flex-shrink:0;">←</button>
            ` : ''}
            <div style="
              width:42px;height:42px;border-radius:12px;flex-shrink:0;
              background:rgba(255,255,255,0.25);
              display:flex;align-items:center;justify-content:center;
              font-weight:700;font-size:1.05rem;
            ">${community.name.charAt(0)}</div>
            <div style="min-width:0;flex:1;">
              <h2 style="margin:0;font-size:1.15rem;color:#fff;">${community.name}</h2>
              <p style="margin:2px 0 0;opacity:0.92;font-size:0.8rem;">
                ${community.members} members · ${community.role || 'Member'}
              </p>
            </div>
          </div>
        </div>

        <!-- WhatsApp-style Pinned Announcement Bar (#20) -->
        ${state.pinnedAnnouncement ? `
          <button type="button" id="sq-toggle-pin" style="
            width:100%;text-align:left;
            background:var(--sq-bg-surface);
            border:1px solid var(--sq-border-subtle);
            border-left:4px solid var(--sq-primary);
            border-radius:var(--sq-radius-md);
            padding:10px 14px;
            margin-bottom:10px;
            cursor:pointer;
          ">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.75rem;font-weight:700;color:var(--sq-primary);">
              <span>📌 Pinned announcement</span>
              <span style="color:var(--sq-text-muted);">${state.pinnedExpanded ? 'Hide' : 'Expand'}</span>
            </div>
            <div style="
              font-size:0.86rem;color:var(--sq-text-primary);margin-top:4px;
              white-space:${state.pinnedExpanded ? 'normal' : 'nowrap'};
              overflow:hidden;text-overflow:${state.pinnedExpanded ? 'clip' : 'ellipsis'};
            ">${state.pinnedAnnouncement}</div>
          </button>
        ` : ''}

        <!-- Tabs -->
        <div style="display:flex;gap:4px;border-bottom:1px solid var(--sq-border-subtle);margin-bottom:12px;">
          ${[
            { id: 'feed', label: 'Group Chat' },
            { id: 'session', label: 'Study Session' },
            { id: 'members', label: 'Info' }
          ].map((t) => `
            <button type="button" class="sq-ctab ${state.tab === t.id ? 'is-active' : ''}" data-tab="${t.id}"
              style="
                flex:1;padding:11px 8px;border:0;background:transparent;cursor:pointer;
                font-weight:${state.tab === t.id ? '600' : '500'};
                color:${state.tab === t.id ? 'var(--sq-primary)' : 'var(--sq-text-muted)'};
                border-bottom:2px solid ${state.tab === t.id ? 'var(--sq-primary)' : 'transparent'};
                font-size:0.86rem;
              ">${t.label}</button>
          `).join('')}
        </div>

        ${state.reportNotice ? `
          <div class="sq-card" style="background:#ECFDF5;border-color:#A7F3D0;padding:10px 14px;margin-bottom:12px;" role="status">
            ${state.reportNotice}
          </div>
        ` : ''}

        <!-- GROUP CHAT / FEED (#15, #16, #17, #18, #19) -->
        ${state.tab === 'feed' ? `
          <!-- Single unified composer (#16) -->
          <div class="sq-card" style="padding:12px 14px;margin-bottom:12px;">
            ${!state.composerOpen ? `
              <button type="button" id="sq-open-single-composer" style="
                width:100%;display:flex;align-items:center;justify-content:space-between;
                border:0;background:transparent;cursor:pointer;padding:4px 0;color:var(--sq-text-muted);font-size:0.9rem;
              ">
                <span>Write a message or reflection…</span>
                <span>✏️</span>
              </button>
            ` : `
              <div style="display:flex;gap:8px;margin-bottom:8px;">
                ${['Community', 'Reflection'].map((kind) => `
                  <button type="button" class="sq-btn-secondary sq-comp-kind ${state.composerType === kind ? 'is-active' : ''}"
                    data-kind="${kind}" style="padding:5px 12px;font-size:0.78rem;border-radius:999px;">
                    ${kind}
                  </button>
                `).join('')}
              </div>
              <textarea id="sq-single-composer-input" rows="3" placeholder="Share with the group or write a reflection…">${state.composerText}</textarea>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
                <button type="button" id="sq-cancel-composer" class="sq-btn-secondary" style="padding:8px 12px;font-size:0.82rem;">Cancel</button>
                <button type="button" id="sq-send-composer" class="sq-btn-primary" style="padding:8px 16px;font-size:0.82rem;">Send</button>
              </div>
            `}
          </div>

          ${state.posts.map((p) => {
            const entries = Object.entries(p.reactions || {});
            const isExtraOpen = state.expandedEmojiPostId === p.id;
            const isMenuOpen = state.openMenuPostId === p.id;

            return `
              <article class="sq-card" style="position:relative;padding:14px 16px;">
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                  <div style="width:34px;height:34px;border-radius:50%;background:#EEF2FF;display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--sq-primary);font-size:0.88rem;">
                    ${p.author.charAt(0)}
                  </div>
                  <div style="flex:1;min-width:0;">
                    <div style="font-weight:600;font-size:0.9rem;">${p.author}</div>
                    <div class="sq-muted" style="font-size:0.74rem;margin:0;">${p.kind} · ${p.time}</div>
                  </div>
                  <button type="button" class="sq-btn-ghost sq-post-menu-btn" data-pid="${p.id}" aria-label="More options" style="padding:4px 8px;font-size:1.1rem;">⋯</button>
                </div>

                ${isMenuOpen ? `
                  <div style="
                    position:absolute;top:44px;right:16px;z-index:15;
                    background:var(--sq-bg-surface);border:1px solid var(--sq-border-subtle);
                    border-radius:12px;padding:4px;box-shadow:var(--sq-shadow-md);
                  ">
                    <button type="button" class="sq-report-from-menu" data-pid="${p.id}" style="
                      display:block;width:100%;text-align:left;padding:8px 14px;
                      border:0;background:transparent;color:#EF4444;font-size:0.84rem;font-weight:600;cursor:pointer;border-radius:8px;
                    ">Report</button>
                  </div>
                ` : ''}

                <div style="font-size:0.93rem;line-height:1.5;white-space:pre-wrap;margin-bottom:10px;">${p.body}</div>

                <!-- Emoji-only reaction pills (#17 — no word labels) -->
                ${entries.length ? `
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
                    ${entries.map(([emoji, count]) => `
                      <button type="button" class="sq-react-btn" data-pid="${p.id}" data-emoji="${emoji}" style="
                        display:inline-flex;align-items:center;gap:4px;
                        padding:3px 9px;border-radius:999px;
                        border:1px solid var(--sq-primary);background:#EFF6FF;
                        font-size:0.82rem;font-weight:600;cursor:pointer;
                      ">
                        <span>${emoji}</span><span>${count}</span>
                      </button>
                    `).join('')}
                  </div>
                ` : ''}

                <!-- 5 core emojis + "+" drawer (#18) -->
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  ${PRIMARY_EMOJIS.map((emoji) => `
                    <button type="button" class="sq-react-btn" data-pid="${p.id}" data-emoji="${emoji}" aria-label="${emoji}" style="
                      width:32px;height:32px;border-radius:50%;
                      border:1px solid var(--sq-border-subtle);background:var(--sq-bg-canvas);
                      font-size:0.95rem;cursor:pointer;
                    ">${emoji}</button>
                  `).join('')}

                  <button type="button" class="sq-more-emoji-btn" data-pid="${p.id}" aria-label="More reactions" style="
                    height:32px;padding:0 10px;border-radius:999px;
                    border:1px solid var(--sq-border-subtle);
                    background:${isExtraOpen ? '#EFF6FF' : 'var(--sq-bg-surface)'};
                    color:var(--sq-text-primary);font-weight:700;font-size:0.88rem;cursor:pointer;
                  ">${isExtraOpen ? '−' : '+'}</button>
                </div>

                ${isExtraOpen ? `
                  <div style="margin-top:8px;padding:8px;border-radius:12px;background:var(--sq-bg-canvas);display:flex;flex-wrap:wrap;gap:6px;">
                    ${EXTRA_EMOJIS.map((emoji) => `
                      <button type="button" class="sq-react-btn" data-pid="${p.id}" data-emoji="${emoji}" aria-label="${emoji}" style="
                        width:34px;height:34px;border-radius:50%;
                        border:1px solid var(--sq-border-subtle);background:var(--sq-bg-surface);
                        font-size:1rem;cursor:pointer;
                      ">${emoji}</button>
                    `).join('')}
                  </div>
                ` : ''}
              </article>
            `;
          }).join('')}
        ` : ''}

        <!-- STUDY SESSION -->
        ${state.tab === 'session' ? `
          <div style="display:flex;flex-direction:column;gap:10px;min-height:220px;margin-bottom:14px;">
            ${state.sessionMessages.map((m) => `
              <div style="
                align-self:${m.mine ? 'flex-end' : 'flex-start'};
                max-width:85%;
                background:${m.mine ? 'var(--sq-gradient-primary)' : 'var(--sq-bg-surface)'};
                color:${m.mine ? '#fff' : 'var(--sq-text-primary)'};
                border:1px solid ${m.mine ? 'transparent' : 'var(--sq-border-subtle)'};
                border-radius:16px;padding:10px 14px;font-size:0.9rem;line-height:1.4;
              ">
                ${!m.mine ? `<div style="font-weight:600;font-size:0.78rem;margin-bottom:2px;">${m.sender}</div>` : ''}
                ${m.text}
              </div>
            `).join('')}
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="text" id="sq-session-input" placeholder="Write a message…" value="${state.sessionInput}"
              style="flex:1;padding:12px 14px;border:1px solid var(--sq-border-subtle);border-radius:var(--sq-radius-md);" />
            <button type="button" id="sq-session-send" class="sq-btn-primary" style="padding:12px 16px;">Send</button>
          </div>
        ` : ''}

        <!-- MEMBERS & INFO -->
        ${state.tab === 'members' ? `
          <div class="sq-card">
            <h3 style="margin:0 0 8px;">About ${community.name}</h3>
            <p class="sq-muted" style="font-size:0.9rem;">
              Group study and reflections for ${community.members} members.
            </p>
          </div>
        ` : ''}
      </div>
    `;

    container.querySelector('#sq-comm-back')?.addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
    });
    container.querySelector('#sq-toggle-pin')?.addEventListener('click', () => {
      state.pinnedExpanded = !state.pinnedExpanded;
      paint();
    });
    container.querySelectorAll('.sq-ctab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.getAttribute('data-tab');
        state.openMenuPostId = null;
        paint();
      });
    });

    container.querySelector('#sq-open-single-composer')?.addEventListener('click', () => {
      state.composerOpen = true;
      paint();
    });
    container.querySelectorAll('.sq-comp-kind').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.composerType = btn.getAttribute('data-kind');
        paint();
      });
    });
    container.querySelector('#sq-single-composer-input')?.addEventListener('input', (e) => {
      state.composerText = e.target.value;
    });
    container.querySelector('#sq-cancel-composer')?.addEventListener('click', () => {
      state.composerOpen = false;
      state.composerText = '';
      paint();
    });
    container.querySelector('#sq-send-composer')?.addEventListener('click', () => {
      const text = state.composerText.trim();
      if (!text) return;
      state.posts.unshift({
        id: 'p' + Date.now(),
        author: 'You',
        role: community.role || 'Member',
        kind: state.composerType,
        time: 'Just now',
        body: text,
        reactions: {},
        replies: 0
      });
      state.composerText = '';
      state.composerOpen = false;
      paint();
    });

    container.querySelectorAll('.sq-post-menu-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.getAttribute('data-pid');
        state.openMenuPostId = state.openMenuPostId === pid ? null : pid;
        paint();
      });
    });
    container.querySelectorAll('.sq-report-from-menu').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.openMenuPostId = null;
        state.reportingPostId = btn.getAttribute('data-pid');
        paint();
      });
    });
    container.querySelectorAll('.sq-more-emoji-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-pid');
        state.expandedEmojiPostId = state.expandedEmojiPostId === pid ? null : pid;
        paint();
      });
    });
    container.querySelectorAll('.sq-react-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-pid');
        const emoji = btn.getAttribute('data-emoji');
        toggleReaction(pid, emoji);
      });
    });

    container.querySelector('#sq-session-send')?.addEventListener('click', () => {
      const input = container.querySelector('#sq-session-input');
      const text = (input?.value || '').trim();
      if (!text) return;
      state.sessionMessages.push({ sender: 'You', text, mine: true });
      state.sessionInput = '';
      paint();
    });
    container.querySelector('#sq-session-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') container.querySelector('#sq-session-send')?.click();
    });
  }

  paint();
}
