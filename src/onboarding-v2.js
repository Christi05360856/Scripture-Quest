import { renderMascot } from './mascot.js';

const NT_BOOKS = [
  { name: 'Matthew', chapters: 28, days: 28, pace: 'About 1 chapter a day · 28 days', tag: '', summary: 'Jesus, the promised King.' },
  { name: 'Mark', chapters: 16, days: 16, pace: '16 days · about 5 minutes a day', tag: 'SUGGESTED FOR BEGINNERS', summary: 'Jesus in action, fast and vivid.' },
  { name: 'Luke', chapters: 24, days: 24, pace: 'About 1 chapter a day · 24 days', tag: '', summary: 'The compassionate Saviour.' },
  { name: 'John', chapters: 21, days: 21, pace: 'About 1 chapter a day · 21 days', tag: '', summary: 'Believe and have life.' },
  { name: 'Acts', chapters: 28, days: 28, pace: 'About 1 chapter a day · 28 days', tag: '', summary: 'The Spirit-led church in motion.' },
  { name: 'Romans', chapters: 16, days: 16, pace: 'About 1 chapter a day · 16 days', tag: '', summary: 'Grace, faith, and life in Christ.' },
  { name: '1 Corinthians', chapters: 16, days: 16, pace: 'About 1 chapter a day · 16 days', tag: '', summary: 'Wisdom and love in community.' },
  { name: '2 Corinthians', chapters: 13, days: 13, pace: 'About 1 chapter a day · 13 days', tag: '', summary: 'Strength in weakness and grace.' },
  { name: 'Galatians', chapters: 6, days: 6, pace: 'About 1 chapter a day · 6 days', tag: '', summary: 'Freedom in the gospel of grace.' },
  { name: 'Ephesians', chapters: 6, days: 6, pace: 'About 1 chapter a day · 6 days', tag: '', summary: 'Our identity and unity in Christ.' },
  { name: 'Philippians', chapters: 4, days: 4, pace: 'About 1 chapter a day · 4 days', tag: '', summary: 'Joy and contentment in every season.' },
  { name: 'Colossians', chapters: 4, days: 4, pace: 'About 1 chapter a day · 4 days', tag: '', summary: 'The supremacy of Christ.' },
  { name: '1 Thessalonians', chapters: 5, days: 5, pace: 'About 1 chapter a day · 5 days', tag: '', summary: 'Hope, faith, and encouragement.' },
  { name: '2 Thessalonians', chapters: 3, days: 3, pace: 'About 1 chapter a day · 3 days', tag: '', summary: 'Steadfastness until the Lord returns.' },
  { name: '1 Timothy', chapters: 6, days: 6, pace: 'About 1 chapter a day · 6 days', tag: '', summary: 'Sound doctrine and faithful leadership.' },
  { name: '2 Timothy', chapters: 4, days: 4, pace: 'About 1 chapter a day · 4 days', tag: '', summary: 'Guarding the truth with courage.' },
  { name: 'Titus', chapters: 3, days: 3, pace: 'About 1 chapter a day · 3 days', tag: '', summary: 'Good works rooted in grace.' },
  { name: 'Philemon', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Forgiveness and reconciliation.' },
  { name: 'Hebrews', chapters: 13, days: 13, pace: 'About 1 chapter a day · 13 days', tag: '', summary: 'Jesus, our better high priest.' },
  { name: 'James', chapters: 5, days: 5, pace: 'About 1 chapter a day · 5 days', tag: 'BEGINNER', summary: 'Faith that shows up.' },
  { name: '1 Peter', chapters: 5, days: 5, pace: 'About 1 chapter a day · 5 days', tag: '', summary: 'Living hope through trials.' },
  { name: '2 Peter', chapters: 3, days: 3, pace: 'About 1 chapter a day · 3 days', tag: '', summary: 'Growing in grace and truth.' },
  { name: '1 John', chapters: 5, days: 5, pace: 'About 1 chapter a day · 5 days', tag: '', summary: 'Walking in light and love.' },
  { name: '2 John', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Truth and love together.' },
  { name: '3 John', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Hospitality and walking in truth.' },
  { name: 'Jude', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Contending earnestly for the faith.' },
  { name: 'Revelation', chapters: 22, days: 22, pace: 'About 1 chapter a day · 22 days', tag: '', summary: 'Christ’s victory and new creation.' }
];

const GOALS = [
  { id: 'habit', title: 'Build a daily Bible habit', desc: 'A few minutes, every single day.', icon: '🔥' },
  { id: 'deep', title: 'Study a Bible book deeply', desc: 'One book at a time, at your pace.', icon: '📖' },
  { id: 'quiz', title: 'Test my Scripture knowledge', desc: 'Daily quizzes that make it stick.', icon: '🎯' },
  { id: 'community', title: 'Grow with a Bible community', desc: 'Share and learn alongside others.', icon: '🤝' }
];

const PROMISES = [
  { id: 'daily_verse', label: "I'll read my Bible a little each day" },
  { id: 'steady_study', label: "I'll show up for steady study on ScriptureQuest" },
  { id: 'pray_reflect', label: "I'll take time to pray and reflect on what I read" }
];

export const ONBOARDING_KEY = 'sq_v2_onboarding_profile';

export function getOnboardingProfile() {
  try {
    return JSON.parse(localStorage.getItem(ONBOARDING_KEY) || 'null') || {
      goals: ['habit'],
      monthlyBook: 'Mark',
      promises: ['daily_verse'],
      completed: false
    };
  } catch (_) {
    return { goals: ['habit'], monthlyBook: 'Mark', promises: ['daily_verse'], completed: false };
  }
}

export function renderOnboardingWizard(container, { onComplete } = {}) {
  if (!container) return;

  const state = {
    step: 1,
    goals: new Set(getOnboardingProfile().goals || ['habit']),
    monthlyBook: getOnboardingProfile().monthlyBook || 'Mark',
    promises: new Set(getOnboardingProfile().promises || ['daily_verse']),
    search: '',
    sortBy: 'bible'
  };

  function saveAndFinish() {
    const profile = {
      goals: Array.from(state.goals),
      monthlyBook: state.monthlyBook,
      promises: Array.from(state.promises),
      completed: true
    };
    localStorage.setItem(ONBOARDING_KEY, JSON.stringify(profile));
    if (typeof onComplete === 'function') onComplete(profile);
  }

  function progressBar(step) {
    const pct = (step / 3) * 100;
    return `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">
        <button type="button" class="sq-btn-ghost" id="sq-onb-back" style="${step === 1 ? 'visibility:hidden' : ''}">←</button>
        <div class="sq-progress" style="flex:1;height:5px;">
          <span style="width:${pct}%"></span>
        </div>
        <button type="button" class="sq-btn-ghost" id="sq-onb-skip" style="font-size:0.82rem;color:var(--sq-text-muted);">Skip</button>
      </div>
    `;
  }

  function paint() {
    // ===== STEP 1: Goals =====
    if (state.step === 1) {
      container.innerHTML = `
        <div class="sq-animate-in" style="max-width:480px;margin:0 auto;padding:8px 4px 40px;">
          ${progressBar(1)}
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
            ${renderMascot({ size: 56 })}
            <span class="sq-muted" style="font-size:0.85rem;">Pick as many as you like.</span>
          </div>
          <h2 style="font-size:1.45rem;margin:4px 0 6px;letter-spacing:-0.02em;">What are you here for?</h2>
          <p class="sq-muted" style="margin-bottom:18px;">You can change this anytime in Profile.</p>

          <div class="sq-goals-list">
            ${GOALS.map((g) => `
              <label class="sq-toggle-row ${state.goals.has(g.id) ? 'is-selected' : ''}" data-goal-row="${g.id}">
                <input type="checkbox" data-goal="${g.id}" ${state.goals.has(g.id) ? 'checked' : ''} />
                <span style="flex:1;">
                  <strong style="display:flex;align-items:center;gap:8px;">
                    <span style="font-size:1.1rem;">${g.icon}</span> ${g.title}
                  </strong>
                  <small class="sq-muted" style="display:block;margin-top:3px;">${g.desc}</small>
                </span>
              </label>
            `).join('')}
          </div>

          <div class="sq-settings-actions" style="margin-top:24px;">
            <button type="button" id="sq-onb-step1-next" class="sq-btn-primary" style="width:100%;padding:14px;">Continue</button>
          </div>
        </div>
      `;

      container.querySelectorAll('[data-goal]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const id = cb.getAttribute('data-goal');
          if (cb.checked) state.goals.add(id);
          else state.goals.delete(id);
          paint();
        });
      });
      container.querySelector('#sq-onb-step1-next')?.addEventListener('click', () => { state.step = 2; paint(); });
      container.querySelector('#sq-onb-skip')?.addEventListener('click', () => { state.step = 2; paint(); });
      return;
    }

    // ===== STEP 2: Choose a book =====
    if (state.step === 2) {
      const filtered = NT_BOOKS.filter((b) =>
        b.name.toLowerCase().includes(state.search.toLowerCase()) ||
        b.summary.toLowerCase().includes(state.search.toLowerCase())
      );
      const list = state.sortBy === 'chapters'
        ? [...filtered].sort((a, b) => a.chapters - b.chapters)
        : filtered;

      container.innerHTML = `
        <div class="sq-animate-in" style="max-width:520px;margin:0 auto;padding:8px 4px 40px;">
          ${progressBar(2)}
          <h2 style="font-size:1.35rem;margin:4px 0 6px;letter-spacing:-0.02em;">Which book of the Bible would you like to study this month?</h2>
          <p class="sq-muted" style="margin-bottom:16px;">Start with the New Testament. You can switch later.</p>

          <div style="display:flex;gap:10px;margin-bottom:14px;align-items:center;">
            <div class="sq-field" style="flex:1;margin:0;">
              <input type="search" id="sq-nt-search" placeholder="Search 27 books" value="${state.search}" />
            </div>
            <button type="button" id="sq-nt-sort-toggle" class="sq-btn-secondary" style="white-space:nowrap;padding:11px 14px;">
              ${state.sortBy === 'bible' ? 'Bible order' : 'Shortest first'}
            </button>
          </div>

          <div class="sq-nt-list">
            ${list.map((b) => `
              <label class="sq-book-card ${state.monthlyBook === b.name ? 'is-selected' : ''}" data-book="${b.name}">
                <div style="flex:1;">
                  <div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px;">
                    <strong style="font-size:1.05rem;">${b.name}</strong>
                    ${b.tag ? `<span class="sq-book-tag">${b.tag}</span>` : ''}
                  </div>
                  <div class="sq-book-meta">${b.summary}</div>
                  <div class="sq-book-meta" style="margin-top:2px;">${b.pace} · ${b.chapters} CH</div>
                </div>
                <div style="min-width:22px;text-align:center;padding-top:2px;">
                  ${state.monthlyBook === b.name
                    ? `<span style="display:inline-flex;width:22px;height:22px;border-radius:50%;background:var(--sq-gradient-primary);color:#fff;align-items:center;justify-content:center;font-size:0.75rem;">✓</span>`
                    : `<span style="display:inline-block;width:20px;height:20px;border-radius:50%;border:1.5px solid var(--sq-border-subtle);"></span>`}
                </div>
              </label>
            `).join('')}
          </div>

          <div class="sq-settings-actions" style="margin-top:22px;flex-direction:column;">
            <button type="button" id="sq-onb-step2-next" class="sq-btn-primary" style="width:100%;padding:14px;">Continue</button>
            <button type="button" id="sq-onb-step2-later" class="sq-btn-secondary" style="width:100%;">Choose later</button>
          </div>
        </div>
      `;

      container.querySelector('#sq-onb-back')?.addEventListener('click', () => { state.step = 1; paint(); });
      container.querySelector('#sq-onb-skip')?.addEventListener('click', () => { state.step = 3; paint(); });
      container.querySelector('#sq-nt-search')?.addEventListener('input', (e) => {
        state.search = e.target.value;
        paint();
        // restore focus + cursor
        const input = container.querySelector('#sq-nt-search');
        if (input) {
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        }
      });
      container.querySelector('#sq-nt-sort-toggle')?.addEventListener('click', () => {
        state.sortBy = state.sortBy === 'bible' ? 'chapters' : 'bible';
        paint();
      });
      container.querySelectorAll('[data-book]').forEach((row) => {
        row.addEventListener('click', () => {
          state.monthlyBook = row.getAttribute('data-book');
          paint();
        });
      });
      container.querySelector('#sq-onb-step2-next')?.addEventListener('click', () => { state.step = 3; paint(); });
      container.querySelector('#sq-onb-step2-later')?.addEventListener('click', () => { state.step = 3; paint(); });
      return;
    }

    // ===== STEP 3: Promises =====
    container.innerHTML = `
      <div class="sq-animate-in" style="max-width:480px;margin:0 auto;padding:8px 4px 40px;">
        ${progressBar(3)}
        <div style="text-align:center;margin:12px 0 20px;">
          ${renderMascot({ size: 88, mood: 'proud' })}
        </div>
        <h2 style="font-size:1.4rem;text-align:center;margin:4px 0 6px;letter-spacing:-0.02em;">Make it yours.</h2>
        <p class="sq-muted" style="text-align:center;margin-bottom:22px;">A small promise to yourself. Tick what feels right.</p>

        <div>
          ${PROMISES.map((p) => `
            <label class="sq-toggle-row ${state.promises.has(p.id) ? 'is-selected' : ''}">
              <input type="checkbox" data-promise="${p.id}" ${state.promises.has(p.id) ? 'checked' : ''} />
              <span style="flex:1;font-weight:500;">${p.label}</span>
            </label>
          `).join('')}
        </div>

        <p class="sq-muted" style="text-align:center;font-size:0.8rem;margin-top:16px;">
          🔒 No one else sees this.
        </p>

        <div class="sq-settings-actions" style="margin-top:24px;">
          <button type="button" id="sq-onb-finish" class="sq-btn-primary" style="width:100%;padding:14px;">I'm ready 🙌</button>
        </div>
      </div>
    `;

    container.querySelector('#sq-onb-back')?.addEventListener('click', () => { state.step = 2; paint(); });
    container.querySelector('#sq-onb-skip')?.addEventListener('click', () => saveAndFinish());
    container.querySelectorAll('[data-promise]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-promise');
        if (cb.checked) state.promises.add(id);
        else state.promises.delete(id);
        paint();
      });
    });
    container.querySelector('#sq-onb-finish')?.addEventListener('click', () => saveAndFinish());
  }

  paint();
}