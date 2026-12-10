/**
 * ScriptureQuest Onboarding – Batch 1
 * Mobile-first. Emotion → data → payoff.
 */
import { renderMascot } from './mascot.js';

const NT_BOOKS = [
  { name: 'Matthew', chapters: 28, days: 28, pace: '1 chapter a day · 28 days', tag: '', summary: 'Jesus, the promised King.' },
  { name: 'Mark', chapters: 16, days: 16, pace: '~5 min a day · 16 days', tag: 'BEST FOR BEGINNERS', summary: 'Jesus in action — fast and vivid.' },
  { name: 'Luke', chapters: 24, days: 24, pace: '1 chapter a day · 24 days', tag: '', summary: 'The compassionate Saviour.' },
  { name: 'John', chapters: 21, days: 21, pace: '1 chapter a day · 21 days', tag: '', summary: 'Believe and have life.' },
  { name: 'Acts', chapters: 28, days: 28, pace: '1 chapter a day · 28 days', tag: '', summary: 'The Spirit-led church in motion.' },
  { name: 'Romans', chapters: 16, days: 16, pace: '1 chapter a day · 16 days', tag: '', summary: 'Grace, faith, and life in Christ.' },
  { name: '1 Corinthians', chapters: 16, days: 16, pace: '1 chapter a day · 16 days', tag: '', summary: 'Wisdom and love in community.' },
  { name: '2 Corinthians', chapters: 13, days: 13, pace: '1 chapter a day · 13 days', tag: '', summary: 'Strength in weakness and grace.' },
  { name: 'Galatians', chapters: 6, days: 6, pace: '1 chapter a day · 6 days', tag: '', summary: 'Freedom in the gospel of grace.' },
  { name: 'Ephesians', chapters: 6, days: 6, pace: '1 chapter a day · 6 days', tag: '', summary: 'Our identity and unity in Christ.' },
  { name: 'Philippians', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: '', summary: 'Joy and contentment in every season.' },
  { name: 'Colossians', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: '', summary: 'The supremacy of Christ.' },
  { name: '1 Thessalonians', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: '', summary: 'Hope, faith, and encouragement.' },
  { name: '2 Thessalonians', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'Steadfastness until He returns.' },
  { name: '1 Timothy', chapters: 6, days: 6, pace: '1 chapter a day · 6 days', tag: '', summary: 'Sound doctrine and faithful leadership.' },
  { name: '2 Timothy', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: '', summary: 'Guarding the truth with courage.' },
  { name: 'Titus', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'Good works rooted in grace.' },
  { name: 'Philemon', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Forgiveness and reconciliation.' },
  { name: 'Hebrews', chapters: 13, days: 13, pace: '1 chapter a day · 13 days', tag: '', summary: 'Jesus, our better high priest.' },
  { name: 'James', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: 'BEGINNER', summary: 'Faith that shows up.' },
  { name: '1 Peter', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: '', summary: 'Living hope through trials.' },
  { name: '2 Peter', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'Growing in grace and truth.' },
  { name: '1 John', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: '', summary: 'Walking in light and love.' },
  { name: '2 John', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Truth and love together.' },
  { name: '3 John', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Hospitality and walking in truth.' },
  { name: 'Jude', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Contending for the faith.' },
  { name: 'Revelation', chapters: 22, days: 22, pace: '1 chapter a day · 22 days', tag: '', summary: 'Christ’s victory and new creation.' }
];

const GOALS = [
  {
    id: 'habit',
    title: 'Build a daily habit',
    desc: 'A few minutes that become part of your life.',
    icon: '🔥'
  },
  {
    id: 'deep',
    title: 'Go deep in one book',
    desc: 'Really understand it, not just finish it.',
    icon: '📖'
  },
  {
    id: 'quiz',
    title: 'Remember what I read',
    desc: 'Quizzes and review that make Scripture stick.',
    icon: '🎯'
  },
  {
    id: 'community',
    title: 'Grow with others',
    desc: 'Accountability and shared insight.',
    icon: '🤝'
  }
];

const PROMISES = [
  { id: 'daily_verse', label: "I'll read a little each day" },
  { id: 'steady_study', label: "I'll show up for steady study" },
  { id: 'pray_reflect', label: "I'll pause to pray and reflect" }
];

const GOAL_LABELS = {
  habit: 'Daily habit',
  deep: 'Deep study',
  quiz: 'Remember more',
  community: 'Grow together'
};

export const ONBOARDING_KEY = 'sq_v2_onboarding_profile';

const CHECK_SVG = `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.5l2.8 2.8L10 3"/></svg>`;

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

  const existing = getOnboardingProfile();

  const state = {
    step: 0, // 0 = hook, 1 = goals, 2 = book, 3 = promises, 4 = payoff
    goals: new Set(existing.goals || ['habit']),
    monthlyBook: existing.monthlyBook || 'Mark',
    promises: new Set(existing.promises || ['daily_verse']),
    search: '',
    sortBy: 'bible' // 'bible' | 'short'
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

  function progressPct() {
    // step 0 has no bar, 1–3 show progress, 4 is final
    if (state.step === 0) return 0;
    if (state.step === 4) return 100;
    return (state.step / 3) * 100;
  }

  function progressBar() {
    if (state.step === 0 || state.step === 4) return '';
    return `
      <div class="sq-onb-progress">
        <button type="button" class="sq-onb-back" id="sq-onb-back" aria-label="Back">←</button>
        <div class="sq-onb-progress-track">
          <div class="sq-onb-progress-fill" style="width:${progressPct()}%"></div>
        </div>
        <button type="button" class="sq-onb-skip" id="sq-onb-skip">Skip</button>
      </div>
    `;
  }

  function paint() {
    container.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'sq-onb';
    container.appendChild(root);

    const inner = document.createElement('div');
    inner.className = 'sq-onb-inner sq-animate-in';
    root.appendChild(inner);

    // ---------- STEP 0: Hook ----------
    if (state.step === 0) {
      inner.innerHTML = `
        <div class="sq-onb-hero">
          <div class="sq-onb-hero-visual">
            ${renderMascot({ size: 140, mood: 'happy' })}
          </div>
          <h1>Build a Bible habit that actually sticks</h1>
          <p>A few minutes a day. Real understanding. No guilt, just progress.</p>
        </div>
        <div class="sq-onb-actions">
          <button type="button" class="sq-btn-primary" id="sq-onb-start">Let’s begin</button>
        </div>
      `;
      inner.querySelector('#sq-onb-start')?.addEventListener('click', () => {
        state.step = 1;
        paint();
      });
      return;
    }

    // ---------- STEP 1: Goals ----------
    if (state.step === 1) {
      inner.innerHTML = `
        ${progressBar()}
        <div class="sq-onb-header">
          <h2>What do you want most right now?</h2>
          <p>Pick one or more. You can change this later.</p>
        </div>
        <div class="sq-onb-goals">
          ${GOALS.map((g) => `
            <label class="sq-onb-goal ${state.goals.has(g.id) ? 'is-selected' : ''}" data-goal="${g.id}">
              <input type="checkbox" ${state.goals.has(g.id) ? 'checked' : ''} />
              <div class="sq-onb-goal-icon">${g.icon}</div>
              <div class="sq-onb-goal-body">
                <div class="sq-onb-goal-title">${g.title}</div>
                <div class="sq-onb-goal-desc">${g.desc}</div>
              </div>
              <div class="sq-onb-goal-check">${CHECK_SVG}</div>
            </label>
          `).join('')}
        </div>
        <div class="sq-onb-actions">
          <button type="button" class="sq-btn-primary" id="sq-onb-next">Continue</button>
        </div>
      `;

      inner.querySelectorAll('[data-goal]').forEach((row) => {
        row.addEventListener('click', (e) => {
          e.preventDefault();
          const id = row.getAttribute('data-goal');
          if (state.goals.has(id)) state.goals.delete(id);
          else state.goals.add(id);
          if (state.goals.size === 0) state.goals.add('habit');
          paint();
        });
      });

      inner.querySelector('#sq-onb-next')?.addEventListener('click', () => {
        state.step = 2;
        paint();
      });
      inner.querySelector('#sq-onb-back')?.addEventListener('click', () => {
        state.step = 0;
        paint();
      });
      inner.querySelector('#sq-onb-skip')?.addEventListener('click', () => {
        state.step = 2;
        paint();
      });
      return;
    }

    // ---------- STEP 2: Book ----------
    if (state.step === 2) {
      let list = NT_BOOKS.filter((b) =>
        b.name.toLowerCase().includes(state.search.toLowerCase()) ||
        b.summary.toLowerCase().includes(state.search.toLowerCase())
      );
      if (state.sortBy === 'short') {
        list = [...list].sort((a, b) => a.chapters - b.chapters);
      }

      inner.innerHTML = `
        ${progressBar()}
        <div class="sq-onb-header">
          <h2>Which book will you start with?</h2>
          <p>New Testament first. You can switch anytime.</p>
        </div>
        <div class="sq-onb-search-row">
          <input type="search" class="sq-onb-search" id="sq-onb-search" placeholder="Search books" value="${state.search}" autocomplete="off" />
          <button type="button" class="sq-onb-sort" id="sq-onb-sort">
            ${state.sortBy === 'bible' ? 'Bible order' : 'Shortest'}
          </button>
        </div>
        <div class="sq-onb-books" id="sq-onb-books">
          ${list.map((b) => `
            <div class="sq-onb-book ${state.monthlyBook === b.name ? 'is-selected' : ''}" data-book="${b.name}">
              <div class="sq-onb-book-main">
                <div class="sq-onb-book-name">
                  ${b.name}
                  ${b.tag ? `<span class="sq-onb-book-tag">${b.tag}</span>` : ''}
                </div>
                <div class="sq-onb-book-meta">${b.summary}</div>
                <div class="sq-onb-book-meta">${b.pace} · ${b.chapters} ch</div>
              </div>
              <div class="sq-onb-book-radio">${CHECK_SVG}</div>
            </div>
          `).join('')}
        </div>
        <div class="sq-onb-actions">
          <button type="button" class="sq-btn-primary" id="sq-onb-next">Continue</button>
          <button type="button" class="sq-btn-secondary" id="sq-onb-later">Choose later</button>
        </div>
      `;

      const searchEl = inner.querySelector('#sq-onb-search');
      searchEl?.addEventListener('input', (e) => {
        state.search = e.target.value;
        paint();
        requestAnimationFrame(() => {
          const input = container.querySelector('#sq-onb-search');
          if (input) {
            input.focus();
            input.setSelectionRange(input.value.length, input.value.length);
          }
        });
      });

      inner.querySelector('#sq-onb-sort')?.addEventListener('click', () => {
        state.sortBy = state.sortBy === 'bible' ? 'short' : 'bible';
        paint();
      });

      inner.querySelectorAll('[data-book]').forEach((row) => {
        row.addEventListener('click', () => {
          state.monthlyBook = row.getAttribute('data-book');
          paint();
        });
      });

      inner.querySelector('#sq-onb-next')?.addEventListener('click', () => {
        state.step = 3;
        paint();
      });
      inner.querySelector('#sq-onb-later')?.addEventListener('click', () => {
        state.monthlyBook = 'Mark';
        state.step = 3;
        paint();
      });
      inner.querySelector('#sq-onb-back')?.addEventListener('click', () => {
        state.step = 1;
        paint();
      });
      inner.querySelector('#sq-onb-skip')?.addEventListener('click', () => {
        state.step = 3;
        paint();
      });
      return;
    }

    // ---------- STEP 3: Promises ----------
    if (state.step === 3) {
      inner.innerHTML = `
        ${progressBar()}
        <div style="text-align:center;padding:8px 0 16px;">
          ${renderMascot({ size: 88, mood: 'proud' })}
        </div>
        <div class="sq-onb-header" style="text-align:center;">
          <h2>A quiet promise to yourself</h2>
          <p>Tick what feels right. No one else sees this.</p>
        </div>
        <div class="sq-onb-promises">
          ${PROMISES.map((p) => `
            <label class="sq-onb-promise ${state.promises.has(p.id) ? 'is-selected' : ''}" data-promise="${p.id}">
              <input type="checkbox" ${state.promises.has(p.id) ? 'checked' : ''} />
              <span class="sq-onb-promise-label">${p.label}</span>
              <div class="sq-onb-promise-check">${CHECK_SVG}</div>
            </label>
          `).join('')}
        </div>
        <p class="sq-onb-private">Private · only for you</p>
        <div class="sq-onb-actions">
          <button type="button" class="sq-btn-primary" id="sq-onb-next">See my plan</button>
        </div>
      `;

      inner.querySelectorAll('[data-promise]').forEach((row) => {
        row.addEventListener('click', (e) => {
          e.preventDefault();
          const id = row.getAttribute('data-promise');
          if (state.promises.has(id)) state.promises.delete(id);
          else state.promises.add(id);
          paint();
        });
      });

      inner.querySelector('#sq-onb-next')?.addEventListener('click', () => {
        state.step = 4;
        paint();
      });
      inner.querySelector('#sq-onb-back')?.addEventListener('click', () => {
        state.step = 2;
        paint();
      });
      inner.querySelector('#sq-onb-skip')?.addEventListener('click', () => {
        state.step = 4;
        paint();
      });
      return;
    }

    // ---------- STEP 4: Payoff ----------
    const book = NT_BOOKS.find((b) => b.name === state.monthlyBook) || NT_BOOKS[1];
    const goalChips = Array.from(state.goals)
      .map((id) => GOAL_LABELS[id] || id)
      .filter(Boolean);

    inner.innerHTML = `
      <div class="sq-onb-payoff">
        <div class="sq-onb-payoff-visual">
          ${renderMascot({ size: 100, mood: 'proud' })}
        </div>
        <h2>Your plan is ready</h2>
        <p>We’ve shaped the first days around what you chose.</p>

        <div class="sq-onb-plan-card">
          <div class="sq-onb-plan-label">This month</div>
          <div class="sq-onb-plan-book">${book.name}</div>
          <div class="sq-onb-plan-meta">${book.pace} · ${book.chapters} chapters</div>
          ${goalChips.length ? `
            <div class="sq-onb-plan-goals">
              ${goalChips.map((c) => `<span class="sq-onb-plan-chip">${c}</span>`).join('')}
            </div>
          ` : ''}
        </div>
      </div>
      <div class="sq-onb-actions">
        <button type="button" class="sq-btn-primary" id="sq-onb-finish">Start Day 1</button>
      </div>
    `;

    inner.querySelector('#sq-onb-finish')?.addEventListener('click', () => {
      saveAndFinish();
    });
  }

  paint();
}
