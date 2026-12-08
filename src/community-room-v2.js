import { renderMascot } from './mascot.js';

export function renderCommunitySpace(container, {
  community = { name: 'Gospel Readers', members: 412, role: 'Member', id: 'c1' },
  onBack
} = {}) {
  if (!container) return;

  const state = {
    tab: 'feed', // feed | reflection | session | members
    reflection: {
      readToday: 'Mark 4:1–20',
      understood: 'The seed is the Word, and the soil is how I receive it.',
      connectingScripture: '',
      stoodOut: '',
      prayerLine: ''
    },
    posts: [
      {
        id: 'p1',
        kind: 'HOST ANNOUNCEMENT',
        author: 'Daniel',
        role: 'Main Host',
        body: 'Sunday study moves to 7 PM. We’ll start Mark 5 together. Bring your questions!',
        hearts: 11,
        amens: 24,
        time: '2h'
      },
      {
        id: 'p2',
        kind: 'DAILY REFLECTION',
        author: 'Maria',
        role: 'Semi-Host',
        body: '1 · WHAT DID YOU READ TODAY?\nMark 4:1–20\n\n4 · WHAT STOOD OUT TO YOU?\nThe soil is my heart — I want it soft.',
        hearts: 9,
        amens: 18,
        time: '2h',
        replies: 6
      },
      {
        id: 'p3',
        kind: 'BIBLE QUESTION',
        author: 'Tunde',
        role: 'Member',
        body: 'Why was Jesus asleep during the storm in Mark 4:35–41?',
        hearts: 4,
        amens: 7,
        time: '5h',
        bestAnswer: 'It shows His complete peace and trust in the Father.'
      }
    ],
    newPostKind: 'DISCUSSION',
    newPostText: '',
    sessionMessages: [
      { sender: 'Daniel', role: 'Host', text: 'Welcome all! Which soil do you relate to most today?' },
      { sender: 'Maria', role: '', text: 'The thorny ground, honestly. Worries crowd things out. Matthew 6:25 helps.' },
      { sender: 'You', role: '', text: 'Same here. Good soil takes patience 🌱', mine: true }
    ],
    sessionInput: '',
    reportingPostId: null,
    reportReason: 'Inappropriate content',
    reportNotice: '',
    reflectionStep: 1
  };

  function paint() {
    const isHost = community.role === 'Main Host' || community.role === 'Semi-Host';

    // ===== REPORT MODAL =====
    if (state.reportingPostId) {
      const post = state.posts.find((p) => p.id === state.reportingPostId);
      container.innerHTML = `
        <div class="sq-animate-in" style="max-width:420px;margin:40px auto 0;">
          <div class="sq-card" style="padding:24px;">
            <h3 style="margin:0 0 8px;">Report this post</h3>
            <p class="sq-muted" style="margin-bottom:16px;">Your identity isn’t shown to the person you report.</p>
            ${['Spam or advertising', 'Harassment or unkind language', 'Inappropriate content', 'Off-topic or false teaching concerns', 'Something else'].map((r) => `
              <label class="sq-toggle-row ${state.reportReason === r ? 'is-selected' : ''}" style="margin:6px 0;">
                <input type="radio" name="report-reason" value="${r}" ${state.reportReason === r ? 'checked' : ''} />
                <span>${r}</span>
              </label>
            `).join('')}
            <div class="sq-field" style="margin-top:12px;">
              <textarea id="sq-report-details" rows="2" placeholder="Add details (optional)"></textarea>
            </div>
            <button type="button" id="sq-confirm-report" class="sq-btn-primary" style="width:100%;margin-top:12px;background:#EF4444;box-shadow:none;">
              Report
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
        state.reportNotice = 'Report submitted. Thank you for helping keep this space kind.';
        paint();
      });
      container.querySelector('#sq-cancel-report')?.addEventListener('click', () => {
        state.reportingPostId = null;
        paint();
      });
      return;
    }

    // ===== 5-PART REFLECTION =====
    if (state.tab === 'reflection') {
      const steps = [
        { key: 'readToday', label: '1 · What did you read today?', placeholder: 'e.g. Mark 4:1–20', max: 200 },
        { key: 'understood', label: '2 · What did you understand?', placeholder: 'The seed is the Word…', max: 400 },
        { key: 'connectingScripture', label: '3 · Which connecting scripture did you discover?', placeholder: 'Another verse that connects…', max: 200 },
        { key: 'stoodOut', label: '4 · What stood out to you?', placeholder: 'One thing that struck me…', max: 300 },
        { key: 'prayerLine', label: '5 · What prayer line or prayer point did you pray?', placeholder: 'Lord, help me…', max: 300 }
      ];

      container.innerHTML = `
        <div class="sq-animate-in" style="max-width:520px;margin:0 auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
            <button type="button" id="sq-ref-cancel" class="sq-btn-ghost">Cancel</button>
            <strong>Daily Reflection</strong>
            <button type="button" id="sq-ref-post" class="sq-btn-primary" style="padding:8px 16px;">Post</button>
          </div>

          <div class="sq-nudge-strip" style="margin-bottom:18px;">
            ${renderMascot({ size: 36 })}
            <span style="font-size:0.88rem;">Take your time — one honest line is enough.</span>
          </div>

          <div style="display:flex;gap:6px;justify-content:center;margin-bottom:20px;">
            ${steps.map((_, i) => `
              <div style="
                width:8px;height:8px;border-radius:50%;
                background:${i < state.reflectionStep ? 'var(--sq-primary)' : '#CBD5E1'};
              "></div>
            `).join('')}
          </div>

          ${steps.map((s, i) => `
            <div class="sq-field" style="margin-bottom:16px;">
              <label style="font-weight:600;font-size:0.92rem;">${s.label}</label>
              <textarea
                data-ref-key="${s.key}"
                rows="${i === 1 ? 3 : 2}"
                maxlength="${s.max}"
                placeholder="${s.placeholder}"
                style="resize:vertical;"
              >${state.reflection[s.key] || ''}</textarea>
              <div class="sq-muted" style="font-size:0.75rem;text-align:right;">
                ${(state.reflection[s.key] || '').length} / ${s.max}
              </div>
            </div>
          `).join('')}

          <p class="sq-muted" style="text-align:center;font-size:0.8rem;margin-top:8px;">
            You can skip any prompt. · Draft saved on this device
          </p>
        </div>
      `;

      container.querySelectorAll('[data-ref-key]').forEach((el) => {
        el.addEventListener('input', (e) => {
          const key = el.getAttribute('data-ref-key');
          state.reflection[key] = e.target.value;
        });
      });
      container.querySelector('#sq-ref-cancel')?.addEventListener('click', () => {
        state.tab = 'feed';
        paint();
      });
      container.querySelector('#sq-ref-post')?.addEventListener('click', () => {
        const body = [
          state.reflection.readToday && `1 · WHAT DID YOU READ TODAY?\n${state.reflection.readToday}`,
          state.reflection.understood && `2 · WHAT DID YOU UNDERSTAND?\n${state.reflection.understood}`,
          state.reflection.connectingScripture && `3 · CONNECTING SCRIPTURE\n${state.reflection.connectingScripture}`,
          state.reflection.stoodOut && `4 · WHAT STOOD OUT TO YOU?\n${state.reflection.stoodOut}`,
          state.reflection.prayerLine && `5 · PRAYER\n${state.reflection.prayerLine}`
        ].filter(Boolean).join('\n\n');

        if (!body.trim()) {
          state.reportNotice = 'Write at least one line before posting.';
          paint();
          return;
        }

        state.posts.unshift({
          id: 'p' + Date.now(),
          kind: 'DAILY REFLECTION',
          author: 'You',
          role: community.role || 'Member',
          body,
          hearts: 0,
          amens: 0,
          time: 'Just now',
          replies: 0
        });
        state.tab = 'feed';
        state.reportNotice = 'Reflection posted. Thank you for sharing.';
        paint();
      });
      return;
    }

    // ===== MAIN ROOM ==========
    container.innerHTML = `
      <div class="sq-animate-in">
        <!-- Header -->
        <div style="
          background:var(--sq-gradient-hero);
          color:#fff;
          margin:-12px -16px 0;
          padding:20px 16px 16px;
          border-radius:0 0 20px 20px;
        ">
          <div style="display:flex;align-items:center;gap:12px;">
            ${typeof onBack === 'function' ? `
              <button type="button" id="sq-comm-back" style="background:rgba(255,255,255,0.2);border:0;color:#fff;width:36px;height:36px;border-radius:50%;font-size:1.1rem;cursor:pointer;">←</button>
            ` : ''}
            <div style="
              width:44px;height:44px;border-radius:12px;
              background:rgba(255,255,255,0.25);
              display:flex;align-items:center;justify-content:center;
              font-weight:700;font-size:1.1rem;
            ">${community.name.charAt(0)}</div>
            <div style="flex:1;">
              <h2 style="margin:0;font-size:1.2rem;color:#fff;">${community.name}</h2>
              <p style="margin:2px 0 0;opacity:0.9;font-size:0.82rem;">
                ${community.members} members · <span style="background:rgba(255,255,255,0.2);padding:2px 8px;border-radius:999px;font-size:0.75rem;">${community.role || 'Member'}</span>
              </p>
            </div>
          </div>
        </div>

        <!-- Quiet banner -->
        <div class="sq-nudge-strip" style="margin:12px 0;background:#FFFBEB;border-color:#FDE68A;">
          <span>⏳</span>
          <span style="font-size:0.85rem;">This community has been quiet. Post something to keep it going.</span>
        </div>

        <!-- Tabs -->
        <div style="display:flex;gap:4px;border-bottom:1px solid var(--sq-border-subtle);margin-bottom:14px;">
          ${[
            { id: 'feed', label: 'Feed' },
            { id: 'session', label: 'Study Sessions' },
            { id: 'members', label: 'Members & Info' }
          ].map((t) => `
            <button type="button" class="sq-ctab ${state.tab === t.id ? 'is-active' : ''}" data-tab="${t.id}"
              style="
                flex:1;padding:12px 8px;border:0;background:transparent;cursor:pointer;
                font-weight:${state.tab === t.id ? '600' : '500'};
                color:${state.tab === t.id ? 'var(--sq-primary)' : 'var(--sq-text-muted)'};
                border-bottom:2px solid ${state.tab === t.id ? 'var(--sq-primary)' : 'transparent'};
                font-size:0.88rem;
              ">${t.label}</button>
          `).join('')}
        </div>

        ${state.reportNotice ? `
          <div class="sq-card" style="background:#ECFDF5;border-color:#A7F3D0;padding:12px 16px;margin-bottom:12px;" role="status">
            ${state.reportNotice}
          </div>
        ` : ''}

        <!-- FEED -->
        ${state.tab === 'feed' ? `
          <!-- Composer -->
          <div class="sq-card" style="padding:14px 16px;display:flex;align-items:center;gap:12px;cursor:pointer;" id="sq-open-composer">
            <div style="width:36px;height:36px;border-radius:50%;background:var(--sq-gradient-primary);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;">Y</div>
            <span class="sq-muted" style="flex:1;">Share with the community…</span>
            <span style="font-size:1.1rem;">✏️</span>
          </div>

          <div style="display:flex;gap:8px;margin:10px 0 14px;">
            <button type="button" id="sq-open-reflection" class="sq-btn-secondary" style="flex:1;padding:10px;font-size:0.85rem;">
              📝 Daily Reflection
            </button>
            ${isHost ? `
              <button type="button" id="sq-open-announce" class="sq-btn-secondary" style="flex:1;padding:10px;font-size:0.85rem;">
                📢 Announce
              </button>
            ` : ''}
          </div>

          <!-- Posts -->
          ${state.posts.map((p) => `
            <article class="sq-card" style="padding:16px;">
              ${p.kind === 'HOST ANNOUNCEMENT' ? `
                <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:12px 14px;margin-bottom:10px;">
                  <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
                    <span style="font-size:0.72rem;font-weight:700;letter-spacing:0.04em;color:#92400E;">HOST ANNOUNCEMENT</span>
                    <span style="margin-left:auto;font-size:0.9rem;">📌</span>
                  </div>
                  <div style="font-weight:600;margin-bottom:4px;">${p.body.split('.')[0]}.</div>
                  <div class="sq-muted" style="font-size:0.88rem;">${p.body}</div>
                </div>
              ` : ''}

              <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
                <div style="width:36px;height:36px;border-radius:50%;background:#EEF2FF;display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--sq-primary);">
                  ${p.author.charAt(0)}
                </div>
                <div style="flex:1;">
                  <div style="font-weight:600;font-size:0.92rem;">
                    ${p.author}
                    ${p.role && p.role !== 'Member' ? `<span class="sq-book-tag" style="background:#DBEAFE;color:#1E40AF;margin-left:4px;">${p.role}</span>` : ''}
                  </div>
                  <div class="sq-muted" style="font-size:0.75rem;">${p.kind} · ${p.time}</div>
                </div>
                <button type="button" class="sq-btn-ghost sq-report-btn" data-pid="${p.id}" style="font-size:1.1rem;padding:4px 8px;">⋯</button>
              </div>

              ${p.kind !== 'HOST ANNOUNCEMENT' ? `
                <div style="font-size:0.94rem;line-height:1.5;white-space:pre-wrap;margin-bottom:12px;">${p.body}</div>
              ` : ''}

              ${p.bestAnswer ? `
                <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:10px 12px;margin-bottom:10px;">
                  <div style="font-size:0.72rem;font-weight:700;color:#065F46;margin-bottom:4px;">BEST ANSWER</div>
                  <div style="font-size:0.9rem;">${p.bestAnswer}</div>
                </div>
              ` : ''}

              <div style="display:flex;align-items:center;gap:14px;font-size:0.85rem;">
                <button type="button" class="sq-btn-ghost" style="padding:4px 0;">🙏 Amen · ${p.amens || 0}</button>
                <button type="button" class="sq-btn-ghost" style="padding:4px 0;">💛 Encouraged · ${p.hearts || 0}</button>
                ${p.replies != null ? `<span class="sq-muted">💬 ${p.replies}</span>` : ''}
              </div>
            </article>
          `).join('')}
        ` : ''}

        <!-- STUDY SESSION -->
        ${state.tab === 'session' ? `
          <div class="sq-card" style="background:#FFFBEB;border-color:#FDE68A;padding:14px 16px;margin-bottom:12px;">
            <div style="font-size:0.72rem;font-weight:700;letter-spacing:0.04em;color:#92400E;margin-bottom:4px;">TODAY’S PASSAGE</div>
            <strong>Mark 4:1–20</strong>
            <p class="sq-muted" style="margin:4px 0 0;font-size:0.85rem;">“Listen! Behold, the farmer went out to sow…”</p>
          </div>

          <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
            <span style="width:8px;height:8px;border-radius:50%;background:var(--sq-emerald);"></span>
            <span class="sq-muted" style="font-size:0.82rem;">LIVE NOW · Text-only · 18 here</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;min-height:240px;margin-bottom:16px;">
            ${state.sessionMessages.map((m) => `
              <div style="
                align-self:${m.mine ? 'flex-end' : 'flex-start'};
                max-width:85%;
                background:${m.mine ? 'var(--sq-gradient-primary)' : 'var(--sq-bg-surface)'};
                color:${m.mine ? '#fff' : 'var(--sq-text-primary)'};
                border:1px solid ${m.mine ? 'transparent' : 'var(--sq-border-subtle)'};
                border-radius:16px;
                padding:10px 14px;
                font-size:0.9rem;
                line-height:1.4;
              ">
                ${!m.mine ? `<div style="font-weight:600;font-size:0.8rem;margin-bottom:3px;">${m.sender}${m.role ? ` · ${m.role}` : ''}</div>` : ''}
                ${m.text}
              </div>
            `).join('')}
          </div>

          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="sq-btn-secondary" style="padding:10px 12px;font-size:0.85rem;">📖 Verse</button>
            <input type="text" id="sq-session-input" placeholder="Write a message…" value="${state.sessionInput}"
              style="flex:1;padding:12px 14px;border:1px solid var(--sq-border-subtle);border-radius:var(--sq-radius-md);" />
            <button type="button" id="sq-session-send" class="sq-btn-primary" style="padding:12px 14px;">➤</button>
          </div>
        ` : ''}

        <!-- MEMBERS & INFO -->
        ${state.tab === 'members' ? `
          <div class="sq-card">
            <h3 style="margin:0 0 8px;">About this community</h3>
            <p class="sq-muted" style="font-size:0.9rem;line-height:1.5;">
              A thoughtful space to grow in the Gospels together. Text-only study sessions, daily reflections, and kind conversation.
            </p>
            <div style="margin-top:14px;display:grid;gap:8px;font-size:0.88rem;">
              <div style="display:flex;justify-content:space-between;"><span class="sq-muted">Members</span><strong>${community.members}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span class="sq-muted">Your role</span><strong>${community.role || 'Member'}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span class="sq-muted">Join style</span><strong>Approval required</strong></div>
              <div style="display:flex;justify-content:space-between;"><span class="sq-muted">Privacy</span><strong>Members only</strong></div>
            </div>
          </div>
          <button type="button" class="sq-btn-secondary" style="width:100%;margin-top:8px;color:#EF4444;border-color:#FECACA;">
            Leave community
          </button>
        ` : ''}
      </div>
    `;

    // Events
    container.querySelector('#sq-comm-back')?.addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
    });
    container.querySelectorAll('.sq-ctab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.getAttribute('data-tab');
        state.reportNotice = '';
        paint();
      });
    });
    container.querySelector('#sq-open-reflection')?.addEventListener('click', () => {
      state.tab = 'reflection';
      paint();
    });
    container.querySelector('#sq-open-composer')?.addEventListener('click', () => {
      state.tab = 'reflection';
      paint();
    });
    container.querySelectorAll('.sq-report-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.reportingPostId = btn.getAttribute('data-pid');
        paint();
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