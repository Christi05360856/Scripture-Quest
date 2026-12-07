const NT_BOOKS = [
  { name: 'Matthew', chapters: 28, days: 28, pace: 'About 1 chapter a day', tag: '', summary: 'Jesus, the promised King.' },
  { name: 'Mark', chapters: 16, days: 16, pace: '16 days · about 5 minutes a day', tag: 'SUGGESTED FOR BEGINNERS', summary: 'Jesus in action, fast and vivid.' },
  { name: 'Luke', chapters: 24, days: 24, pace: 'About 1 chapter a day', tag: '', summary: 'The compassionate Saviour.' },
  { name: 'John', chapters: 21, days: 21, pace: 'About 1 chapter a day', tag: '', summary: 'Believe and have life.' },
  { name: 'Acts', chapters: 28, days: 28, pace: 'About 1 chapter a day', tag: '', summary: 'The Spirit-led church in motion.' },
  { name: 'Romans', chapters: 16, days: 16, pace: 'About 1 chapter a day', tag: '', summary: 'Grace, faith, and life in Christ.' },
  { name: '1 Corinthians', chapters: 16, days: 16, pace: 'About 1 chapter a day', tag: '', summary: 'Wisdom and love in community.' },
  { name: '2 Corinthians', chapters: 13, days: 13, pace: 'About 1 chapter a day', tag: '', summary: 'Strength in weakness and grace.' },
  { name: 'Galatians', chapters: 6, days: 6, pace: 'About 1 chapter a day', tag: '', summary: 'Freedom in the gospel of grace.' },
  { name: 'Ephesians', chapters: 6, days: 6, pace: 'About 1 chapter a day', tag: '', summary: 'Our identity and unity in Christ.' },
  { name: 'Philippians', chapters: 4, days: 4, pace: 'About 1 chapter a day', tag: '', summary: 'Joy and contentment in every season.' },
  { name: 'Colossians', chapters: 4, days: 4, pace: 'About 1 chapter a day', tag: '', summary: 'The supremacy of Christ.' },
  { name: '1 Thessalonians', chapters: 5, days: 5, pace: 'About 1 chapter a day', tag: '', summary: 'Hope, faith, and encouragement.' },
  { name: '2 Thessalonians', chapters: 3, days: 3, pace: 'About 1 chapter a day', tag: '', summary: 'Steadfastness until the Lord returns.' },
  { name: '1 Timothy', chapters: 6, days: 6, pace: 'About 1 chapter a day', tag: '', summary: 'Sound doctrine and faithful leadership.' },
  { name: '2 Timothy', chapters: 4, days: 4, pace: 'About 1 chapter a day', tag: '', summary: 'Guarding the truth with courage.' },
  { name: 'Titus', chapters: 3, days: 3, pace: 'About 1 chapter a day', tag: '', summary: 'Good works rooted in grace.' },
  { name: 'Philemon', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Forgiveness and reconciliation.' },
  { name: 'Hebrews', chapters: 13, days: 13, pace: 'About 1 chapter a day', tag: '', summary: 'Jesus, our better high priest.' },
  { name: 'James', chapters: 5, days: 5, pace: 'About 1 chapter a day', tag: 'BEGINNER', summary: 'Faith that shows up.' },
  { name: '1 Peter', chapters: 5, days: 5, pace: 'About 1 chapter a day', tag: '', summary: 'Living hope through trials.' },
  { name: '2 Peter', chapters: 3, days: 3, pace: 'About 1 chapter a day', tag: '', summary: 'Growing in grace and truth.' },
  { name: '1 John', chapters: 5, days: 5, pace: 'About 1 chapter a day', tag: '', summary: 'Walking in light and love.' },
  { name: '2 John', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Truth and love together.' },
  { name: '3 John', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Hospitality and walking in truth.' },
  { name: 'Jude', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Contending earnestly for the faith.' },
  { name: 'Revelation', chapters: 22, days: 22, pace: 'About 1 chapter a day', tag: '', summary: 'Christ’s victory and new creation.' }
];

const GOALS = [
  { id: 'habit', title: 'Build a daily Bible habit', desc: 'A few minutes, every single day.' },
  { id: 'deep', title: 'Study a Bible book deeply', desc: 'One book at a time, at your pace.' },
  { id: 'quiz', title: 'Test my Scripture knowledge', desc: 'Daily quizzes that make it stick.' },
  { id: 'community', title: 'Grow with a Bible community', desc: 'Share and learn alongside others.' }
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

  function paint() {
    if (state.step === 1) {
      container.innerHTML = `
        <section class="sq-card" aria-label="Onboarding Step 1: Goals">
          <h2>What are you here for?</h2>
          <p class="sq-muted">Pick as many as you like. You can change this anytime in Profile.</p>
          <div class="sq-goals-list">
            ${GOALS.map((g) => `
              <label class="sq-toggle-row sq-card">
                <input type="checkbox" data-goal="${g.id}" ${state.goals.has(g.id) ? 'checked' : ''} />
                <span><strong>${g.title}</strong><br /><small class="sq-muted">${g.desc}</small></span>
              </label>
            `).join('')}
          </div>
          <div class="sq-settings-actions">
            <button type="button" id="sq-onb-step1-next" class="sq-btn-primary">Continue</button>
            <button type="button" id="sq-onb-step1-skip" class="sq-btn-secondary">Skip</button>
          </div>
        </section>
      `;
      container.querySelectorAll('[data-goal]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const id = cb.getAttribute('data-goal');
          if (cb.checked) state.goals.add(id);
          else state.goals.delete(id);
        });
      });
      container.querySelector('#sq-onb-step1-next')?.addEventListener('click', () => { state.step = 2; paint(); });
      container.querySelector('#sq-onb-step1-skip')?.addEventListener('click', () => { state.step = 2; paint(); });
      return;
    }

    if (state.step === 2) {
      const filtered = NT_BOOKS.filter((b) =>
        b.name.toLowerCase().includes(state.search.toLowerCase()) ||
        b.summary.toLowerCase().includes(state.search.toLowerCase())
      );
      const list = state.sortBy === 'chapters'
        ? [...filtered].sort((a, b) => b.chapters - a.chapters)
        : filtered;

      container.innerHTML = `
        <section class="sq-card" aria-label="Onboarding Step 2: Monthly Book">
          <button type="button" id="sq-onb-back-1" class="sq-btn-secondary">← Back</button>
          <h2>Which book of the Bible would you like to study this month?</h2>
          <p class="sq-muted">Start with the New Testament. You can switch later.</p>
          <div class="sq-field">
            <input type="search" id="sq-nt-search" placeholder="Search 27 books" value="${state.search}" />
          </div>
          <div class="sq-settings-actions">
            <button type="button" id="sq-nt-sort-toggle" class="sq-btn-secondary">
              ${state.sortBy === 'bible' ? 'Bible order' : 'Chapter count'}
            </button>
          </div>
          <div class="sq-nt-list">
            ${list.map((b) => `
              <label class="sq-toggle-row sq-card">
                <input type="radio" name="sq-nt-book" value="${b.name}" ${state.monthlyBook === b.name ? 'checked' : ''} />
                <span>
                  <strong>${b.name}</strong> ${b.tag ? `<small>${b.tag}</small>` : ''}<br />
                  <small class="sq-muted">${b.summary} · ${b.pace} · ${b.chapters} CH</small>
                </span>
              </label>
            `).join('')}
          </div>
          <div class="sq-settings-actions">
            <button type="button" id="sq-onb-step2-next" class="sq-btn-primary">Continue</button>
            <button type="button" id="sq-onb-step2-later" class="sq-btn-secondary">Choose later</button>
          </div>
        </section>
      `;
      container.querySelector('#sq-onb-back-1')?.addEventListener('click', () => { state.step = 1; paint(); });
      container.querySelector('#sq-nt-search')?.addEventListener('input', (e) => { state.search = e.target.value; paint(); });
      container.querySelector('#sq-nt-sort-toggle')?.addEventListener('click', () => {
        state.sortBy = state.sortBy === 'bible' ? 'chapters' : 'bible';
        paint();
      });
      container.querySelectorAll('input[name="sq-nt-book"]').forEach((r) => {
        r.addEventListener('change', () => { state.monthlyBook = r.value; });
      });
      container.querySelector('#sq-onb-step2-next')?.addEventListener('click', () => { state.step = 3; paint(); });
      container.querySelector('#sq-onb-step2-later')?.addEventListener('click', () => { state.step = 3; paint(); });
      return;
    }

    container.innerHTML = `
      <section class="sq-card" aria-label="Onboarding Step 3: Commitment">
        <button type="button" id="sq-onb-back-2" class="sq-btn-secondary">← Back</button>
        <h2>Make it yours.</h2>
        <p class="sq-muted">A small promise to yourself. Tick what feels right. No one else sees this.</p>
        ${PROMISES.map((p) => `
          <label class="sq-toggle-row sq-card">
            <input type="checkbox" data-promise="${p.id}" ${state.promises.has(p.id) ? 'checked' : ''} />
            <span>${p.label}</span>
          </label>
        `).join('')}
        <div class="sq-settings-actions">
          <button type="button" id="sq-onb-finish" class="sq-btn-primary">I'm ready</button>
          <button type="button" id="sq-onb-skip" class="sq-btn-secondary">Skip</button>
        </div>
      </section>
    `;
    container.querySelector('#sq-onb-back-2')?.addEventListener('click', () => { state.step = 2; paint(); });
    container.querySelectorAll('[data-promise]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-promise');
        if (cb.checked) state.promises.add(id);
        else state.promises.delete(id);
      });
    });
    container.querySelector('#sq-onb-finish')?.addEventListener('click', saveAndFinish);
    container.querySelector('#sq-onb-skip')?.addEventListener('click', saveAndFinish);
  }

  paint();
}
