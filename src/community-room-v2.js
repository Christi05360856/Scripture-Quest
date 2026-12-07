export function renderCommunitySpace(container, { community = { name: 'Gospel Readers', members: 412, role: 'Member' }, onBack } = {}) {
  if (!container) return;
  const state = {
    tab: 'feed',
    reflection: {
      readToday: 'Mark 4:1–20',
      understood: 'The seed is the Word, and the soil is how I receive it.',
      connectingScripture: '',
      stoodOut: '',
      prayerLine: ''
    },
    posts: [
      { id: 'p1', kind: 'HOST ANNOUNCEMENT', author: 'Daniel (Main Host)', body: 'Sunday text study moves to 7 PM. Bring your thoughts on Mark 4.' },
      { id: 'p2', kind: 'DAILY REFLECTION', author: 'Maria (Semi-Host)', body: 'Read Mark 4:1–20 — The soil is my heart, and I want it soft.' },
      { id: 'p3', kind: 'BIBLE QUESTION', author: 'Tunde', body: 'Why was Jesus asleep during the storm in Mark 4:35–41?' },
      { id: 'p4', kind: 'DISCUSSION', author: 'Grace', body: 'How do daily worries crowd out Scripture, and what helps keep focus?' }
    ],
    newPostKind: 'DISCUSSION',
    newPostText: '',
    sessionMessages: [
      { sender: 'Daniel (Main Host)', text: 'Welcome to the text-only study session on Mark 4:1–20.' },
      { sender: 'Maria (Semi-Host)', text: 'Thorny ground stood out to me—worries can crowd things out fast.' }
    ],
    sessionInput: '',
    reportingPostId: null,
    reportReason: 'Spam or advertising',
    reportNotice: ''
  };

  function paint() {
    const reportingPost = state.posts.find((p) => p.id === state.reportingPostId) || null;

    container.innerHTML = `
      <section class="sq-card" aria-label="Community Space">
        <div class="sq-settings-header">
          <div>
            <h2>${community.name}</h2>
            <p class="sq-muted">${community.members} members · Private membership · Role: ${community.role || 'Member'}</p>
          </div>
          ${typeof onBack === 'function' ? '<button type="button" id="sq-comm-back" class="sq-btn-secondary">← Communities</button>' : ''}
        </div>
        <p class="sq-muted">Text-only study sessions (no live audio/video). Only ScriptureQuest Admin can remove Main Host after a validated report.</p>

        <div class="sq-settings-actions">
          <button type="button" id="sq-ctab-feed" class="sq-btn-secondary">Feed</button>
          <button type="button" id="sq-ctab-reflection" class="sq-btn-secondary">5-Part Daily Reflection</button>
          <button type="button" id="sq-ctab-session" class="sq-btn-secondary">Text Study Session</button>
        </div>

        ${state.reportNotice ? `<p class="sq-status-msg" role="status">${state.reportNotice}</p>` : ''}

        ${state.tab === 'feed' ? `
          <div class="sq-card">
            <h3>New Community Post</h3>
            <select id="sq-post-kind">
              <option value="DISCUSSION" ${state.newPostKind === 'DISCUSSION' ? 'selected' : ''}>Scripture Discussion</option>
              <option value="BIBLE QUESTION" ${state.newPostKind === 'BIBLE QUESTION' ? 'selected' : ''}>Bible Question</option>
              <option value="HOST ANNOUNCEMENT" ${state.newPostKind === 'HOST ANNOUNCEMENT' ? 'selected' : ''}>Host Announcement</option>
            </select>
            <textarea id="sq-post-body" rows="2" placeholder="Share with the community...">${state.newPostText}</textarea>
            <button type="button" id="sq-publish-post" class="sq-btn-primary">Post</button>
          </div>

          ${state.posts.map((p) => `
            <div class="sq-card">
              <small>${p.kind} · ${p.author}</small>
              <p>${p.body}</p>
              <button type="button" class="sq-btn-secondary sq-report-btn" data-pid="${p.id}">Report</button>
            </div>
          `).join('')}

          ${reportingPost ? `
            <div class="sq-verse-box" role="dialog" aria-label="Report post">
              <strong>Report post by ${reportingPost.author}</strong>
              <p class="sq-muted">Your identity is not shown to the person you report.</p>
              <select id="sq-report-reason">
                <option value="Spam or advertising">Spam or advertising</option>
                <option value="Harassment or unkind language">Harassment or unkind language</option>
                <option value="Inappropriate content">Inappropriate content</option>
                <option value="Off-topic or false teaching concerns">Off-topic or false teaching concerns</option>
              </select>
              <div class="sq-settings-actions">
                <button type="button" id="sq-confirm-report" class="sq-btn-primary">Submit Report</button>
                <button type="button" id="sq-cancel-report" class="sq-btn-secondary">Cancel</button>
              </div>
            </div>
          ` : ''}
        ` : ''}

        ${state.tab === 'reflection' ? `
          <div class="sq-card">
            <h3>5-Part Daily Reflection</h3>
            <p class="sq-muted">You can skip any prompt. One honest line is enough.</p>
            <label class="sq-field"><span>1. What did you read today?</span><input id="sq-ref-1" value="${state.reflection.readToday}" /></label>
            <label class="sq-field"><span>2. What did you understand?</span><input id="sq-ref-2" value="${state.reflection.understood}" /></label>
            <label class="sq-field"><span>3. Which connecting scripture did you discover?</span><input id="sq-ref-3" value="${state.reflection.connectingScripture}" /></label>
            <label class="sq-field"><span>4. What stood out to you?</span><input id="sq-ref-4" value="${state.reflection.stoodOut}" /></label>
            <label class="sq-field"><span>5. What prayer line or prayer point did you pray from that chapter?</span><input id="sq-ref-5" value="${state.reflection.prayerLine}" /></label>
            <button type="button" id="sq-post-reflection" class="sq-btn-primary">Post Reflection</button>
          </div>
        ` : ''}

        ${state.tab === 'session' ? `
          <div class="sq-card">
            <h3>Text-Only Study Session</h3>
            ${state.sessionMessages.map((m) => `<p><strong>${m.sender}:</strong> ${m.text}</p>`).join('')}
            <div class="sq-field">
              <input type="text" id="sq-session-input" placeholder="Write a message..." value="${state.sessionInput}" />
              <button type="button" id="sq-send-session-msg" class="sq-btn-primary">Send</button>
            </div>
          </div>
        ` : ''}
      </section>
    `;

    container.querySelector('#sq-comm-back')?.addEventListener('click', onBack);
    container.querySelector('#sq-ctab-feed')?.addEventListener('click', () => { state.tab = 'feed'; paint(); });
    container.querySelector('#sq-ctab-reflection')?.addEventListener('click', () => { state.tab = 'reflection'; paint(); });
    container.querySelector('#sq-ctab-session')?.addEventListener('click', () => { state.tab = 'session'; paint(); });

    container.querySelector('#sq-post-kind')?.addEventListener('change', (e) => { state.newPostKind = e.target.value; });
    container.querySelector('#sq-post-body')?.addEventListener('input', (e) => { state.newPostText = e.target.value; });
    container.querySelector('#sq-publish-post')?.addEventListener('click', () => {
      const text = state.newPostText.trim();
      if (!text) return;
      state.posts.unshift({ id: `p_${Date.now()}`, kind: state.newPostKind, author: 'Grace', body: text });
      state.newPostText = '';
      paint();
    });

    container.querySelectorAll('.sq-report-btn').forEach((btn) => {
      btn.addEventListener('click', () => { state.reportingPostId = btn.getAttribute('data-pid'); paint(); });
    });
    container.querySelector('#sq-report-reason')?.addEventListener('change', (e) => { state.reportReason = e.target.value; });
    container.querySelector('#sq-confirm-report')?.addEventListener('click', () => {
      state.reportingPostId = null;
      state.reportNotice = `Report submitted (${state.reportReason}). Your identity stays private.`;
      paint();
    });
    container.querySelector('#sq-cancel-report')?.addEventListener('click', () => { state.reportingPostId = null; paint(); });

    ['1', '2', '3', '4', '5'].forEach((n) => {
      const map = { '1': 'readToday', '2': 'understood', '3': 'connectingScripture', '4': 'stoodOut', '5': 'prayerLine' };
      container.querySelector(`#sq-ref-${n}`)?.addEventListener('input', (e) => { state.reflection[map[n]] = e.target.value; });
    });
    container.querySelector('#sq-post-reflection')?.addEventListener('click', () => {
      const summary = state.reflection.readToday || state.reflection.stoodOut || state.reflection.understood || 'Shared daily reflection.';
      state.posts.unshift({ id: `p_${Date.now()}`, kind: 'DAILY REFLECTION', author: 'Grace', body: summary });
      state.tab = 'feed';
      state.reportNotice = 'Daily reflection posted to feed.';
      paint();
    });

    container.querySelector('#sq-session-input')?.addEventListener('input', (e) => { state.sessionInput = e.target.value; });
    container.querySelector('#sq-send-session-msg')?.addEventListener('click', () => {
      const msg = state.sessionInput.trim();
      if (!msg) return;
      state.sessionMessages.push({ sender: 'Grace', text: msg });
      state.sessionInput = '';
      paint();
    });
  }

  paint();
}