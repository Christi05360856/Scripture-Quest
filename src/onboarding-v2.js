/**
 * ScriptureQuest Onboarding – Batch 1
 * Mobile-first. Emotion → data → payoff.
 */
import { renderMascot } from './mascot.js';

const NT_BOOKS = [
  { name: 'Matthew', chapters: 28, days: 28, pace: '1 chapter a day · 28 days', tag: '', summary: 'Jesus, the promised King.', testament: 'NT' },
  { name: 'Mark', chapters: 16, days: 16, pace: '~5 min a day · 16 days', tag: 'BEST FOR BEGINNERS', summary: 'Jesus in action — fast and vivid.', testament: 'NT' },
  { name: 'Luke', chapters: 24, days: 24, pace: '1 chapter a day · 24 days', tag: '', summary: 'The compassionate Saviour.', testament: 'NT' },
  { name: 'John', chapters: 21, days: 21, pace: '1 chapter a day · 21 days', tag: '', summary: 'Believe and have life.', testament: 'NT' },
  { name: 'Acts', chapters: 28, days: 28, pace: '1 chapter a day · 28 days', tag: '', summary: 'The Spirit-led church in motion.', testament: 'NT' },
  { name: 'Romans', chapters: 16, days: 16, pace: '1 chapter a day · 16 days', tag: '', summary: 'Grace, faith, and life in Christ.', testament: 'NT' },
  { name: '1 Corinthians', chapters: 16, days: 16, pace: '1 chapter a day · 16 days', tag: '', summary: 'Wisdom and love in community.', testament: 'NT' },
  { name: '2 Corinthians', chapters: 13, days: 13, pace: '1 chapter a day · 13 days', tag: '', summary: 'Strength in weakness and grace.', testament: 'NT' },
  { name: 'Galatians', chapters: 6, days: 6, pace: '1 chapter a day · 6 days', tag: '', summary: 'Freedom in the gospel of grace.', testament: 'NT' },
  { name: 'Ephesians', chapters: 6, days: 6, pace: '1 chapter a day · 6 days', tag: '', summary: 'Our identity and unity in Christ.', testament: 'NT' },
  { name: 'Philippians', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: '', summary: 'Joy and contentment in every season.', testament: 'NT' },
  { name: 'Colossians', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: '', summary: 'The supremacy of Christ.', testament: 'NT' },
  { name: '1 Thessalonians', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: '', summary: 'Hope, faith, and encouragement.', testament: 'NT' },
  { name: '2 Thessalonians', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'Steadfastness until He returns.', testament: 'NT' },
  { name: '1 Timothy', chapters: 6, days: 6, pace: '1 chapter a day · 6 days', tag: '', summary: 'Sound doctrine and faithful leadership.', testament: 'NT' },
  { name: '2 Timothy', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: '', summary: 'Guarding the truth with courage.', testament: 'NT' },
  { name: 'Titus', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'Good works rooted in grace.', testament: 'NT' },
  { name: 'Philemon', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Forgiveness and reconciliation.', testament: 'NT' },
  { name: 'Hebrews', chapters: 13, days: 13, pace: '1 chapter a day · 13 days', tag: '', summary: 'Jesus, our better high priest.', testament: 'NT' },
  { name: 'James', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: 'BEGINNER', summary: 'Faith that shows up.', testament: 'NT' },
  { name: '1 Peter', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: '', summary: 'Living hope through trials.', testament: 'NT' },
  { name: '2 Peter', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'Growing in grace and truth.', testament: 'NT' },
  { name: '1 John', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: '', summary: 'Walking in light and love.', testament: 'NT' },
  { name: '2 John', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Truth and love together.', testament: 'NT' },
  { name: '3 John', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Hospitality and walking in truth.', testament: 'NT' },
  { name: 'Jude', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Contending for the faith.', testament: 'NT' },
  { name: 'Revelation', chapters: 22, days: 22, pace: '1 chapter a day · 22 days', tag: '', summary: 'Christ’s victory and new creation.', testament: 'NT' }
];

const OT_BOOKS = [
  { name: 'Genesis', chapters: 50, days: 50, pace: '1 chapter a day · 50 days', tag: '', summary: 'Beginnings: creation, Abraham and promise.', testament: 'OT' },
  { name: 'Exodus', chapters: 40, days: 40, pace: '1 chapter a day · 40 days', tag: '', summary: 'Rescue from Egypt and the covenant.', testament: 'OT' },
  { name: 'Leviticus', chapters: 27, days: 27, pace: '1 chapter a day · 27 days', tag: '', summary: 'Holiness and how to live near God.', testament: 'OT' },
  { name: 'Numbers', chapters: 36, days: 36, pace: '1 chapter a day · 36 days', tag: '', summary: 'Wilderness journey and God’s faithfulness.', testament: 'OT' },
  { name: 'Deuteronomy', chapters: 34, days: 34, pace: '1 chapter a day · 34 days', tag: '', summary: 'Remember and obey: Moses’ final words.', testament: 'OT' },
  { name: 'Joshua', chapters: 24, days: 24, pace: '1 chapter a day · 24 days', tag: '', summary: 'Entering the promised land.', testament: 'OT' },
  { name: 'Judges', chapters: 21, days: 21, pace: '1 chapter a day · 21 days', tag: '', summary: 'Failure, rescue and the need for a king.', testament: 'OT' },
  { name: 'Ruth', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: 'SHORT & SWEET', summary: 'Loyalty and redemption. A short story.', testament: 'OT' },
  { name: '1 Samuel', chapters: 31, days: 31, pace: '1 chapter a day · 31 days', tag: '', summary: 'Samuel, Saul and young David.', testament: 'OT' },
  { name: '2 Samuel', chapters: 24, days: 24, pace: '1 chapter a day · 24 days', tag: '', summary: 'David’s reign, triumphs and failures.', testament: 'OT' },
  { name: '1 Kings', chapters: 22, days: 22, pace: '1 chapter a day · 22 days', tag: '', summary: 'Solomon’s glory and a divided kingdom.', testament: 'OT' },
  { name: '2 Kings', chapters: 25, days: 25, pace: '1 chapter a day · 25 days', tag: '', summary: 'Kings, prophets and exile.', testament: 'OT' },
  { name: '1 Chronicles', chapters: 29, days: 29, pace: '1 chapter a day · 29 days', tag: '', summary: 'David’s line and worship.', testament: 'OT' },
  { name: '2 Chronicles', chapters: 36, days: 36, pace: '1 chapter a day · 36 days', tag: '', summary: 'Temple, kings and revival.', testament: 'OT' },
  { name: 'Ezra', chapters: 10, days: 10, pace: '1 chapter a day · 10 days', tag: '', summary: 'Return from exile and rebuilding.', testament: 'OT' },
  { name: 'Nehemiah', chapters: 13, days: 13, pace: '1 chapter a day · 13 days', tag: '', summary: 'Rebuilding the wall with prayer.', testament: 'OT' },
  { name: 'Esther', chapters: 10, days: 10, pace: '1 chapter a day · 10 days', tag: '', summary: 'Courage for such a time as this.', testament: 'OT' },
  { name: 'Job', chapters: 42, days: 42, pace: '1 chapter a day · 42 days', tag: '', summary: 'Suffering, questions and trust.', testament: 'OT' },
  { name: 'Psalms', chapters: 150, days: 150, pace: '1 chapter a day · 150 days', tag: 'DAILY COMFORT', summary: 'Prayers and songs for every mood.', testament: 'OT' },
  { name: 'Proverbs', chapters: 31, days: 31, pace: '1 chapter a day · 31 days', tag: 'ONE A DAY', summary: 'Wisdom for everyday life.', testament: 'OT' },
  { name: 'Ecclesiastes', chapters: 12, days: 12, pace: '1 chapter a day · 12 days', tag: '', summary: 'Meaning beneath the sun.', testament: 'OT' },
  { name: 'Song of Solomon', chapters: 8, days: 8, pace: '1 chapter a day · 8 days', tag: '', summary: 'A poem of love.', testament: 'OT' },
  { name: 'Isaiah', chapters: 66, days: 66, pace: '1 chapter a day · 66 days', tag: '', summary: 'Judgment, comfort and the coming Servant.', testament: 'OT' },
  { name: 'Jeremiah', chapters: 52, days: 52, pace: '1 chapter a day · 52 days', tag: '', summary: 'The weeping prophet and a new covenant.', testament: 'OT' },
  { name: 'Lamentations', chapters: 5, days: 5, pace: '1 chapter a day · 5 days', tag: '', summary: 'Grief and hope in ruins.', testament: 'OT' },
  { name: 'Ezekiel', chapters: 48, days: 48, pace: '1 chapter a day · 48 days', tag: '', summary: 'Visions of glory and restoration.', testament: 'OT' },
  { name: 'Daniel', chapters: 12, days: 12, pace: '1 chapter a day · 12 days', tag: '', summary: 'Faithful in a foreign land.', testament: 'OT' },
  { name: 'Hosea', chapters: 14, days: 14, pace: '1 chapter a day · 14 days', tag: '', summary: 'God’s faithful love for his people.', testament: 'OT' },
  { name: 'Joel', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'A call to return and the Spirit poured out.', testament: 'OT' },
  { name: 'Amos', chapters: 9, days: 9, pace: '1 chapter a day · 9 days', tag: '', summary: 'Justice that rolls like a river.', testament: 'OT' },
  { name: 'Obadiah', chapters: 1, days: 1, pace: '1 day · short reading', tag: '', summary: 'Pride falls; God keeps his promises.', testament: 'OT' },
  { name: 'Jonah', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: 'SHORT READ', summary: 'A reluctant prophet and a merciful God.', testament: 'OT' },
  { name: 'Micah', chapters: 7, days: 7, pace: '1 chapter a day · 7 days', tag: '', summary: 'Justice, mercy and a ruler from Bethlehem.', testament: 'OT' },
  { name: 'Nahum', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'God’s justice against oppression.', testament: 'OT' },
  { name: 'Habakkuk', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'Honest questions and living by faith.', testament: 'OT' },
  { name: 'Zephaniah', chapters: 3, days: 3, pace: '1 chapter a day · 3 days', tag: '', summary: 'Judgment, then joyful restoration.', testament: 'OT' },
  { name: 'Haggai', chapters: 2, days: 2, pace: '1 chapter a day · 2 days', tag: '', summary: 'Put God first and rebuild.', testament: 'OT' },
  { name: 'Zechariah', chapters: 14, days: 14, pace: '1 chapter a day · 14 days', tag: '', summary: 'Visions of hope and the coming King.', testament: 'OT' },
  { name: 'Malachi', chapters: 4, days: 4, pace: '1 chapter a day · 4 days', tag: '', summary: 'A final call to faithfulness.', testament: 'OT' },
];

const ALL_BOOKS = [...OT_BOOKS, ...NT_BOOKS];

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
  quiz: 'Remember more'
};

const VALID_GOAL_IDS = new Set(GOALS.map((g) => g.id));

function sanitizeGoals(list) {
  const clean = (Array.isArray(list) ? list : []).filter((id) => VALID_GOAL_IDS.has(id));
  return clean.length ? clean : ['habit'];
}

export const ONBOARDING_KEY = 'sq_v2_onboarding_profile';

const CHECK_SVG = `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.5l2.8 2.8L10 3"/></svg>`;

export function getOnboardingProfile() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ONBOARDING_KEY) || 'null');
    if (parsed && typeof parsed === 'object') {
      return {
        ...parsed,
        goals: sanitizeGoals(parsed.goals),
        monthlyBook: parsed.monthlyBook || 'Mark',
        promises: Array.isArray(parsed.promises) ? parsed.promises : ['daily_verse'],
        completed: Boolean(parsed.completed)
      };
    }
  } catch (_) { /* ignore */ }
  return { goals: ['habit'], monthlyBook: 'Mark', promises: ['daily_verse'], completed: false };
}

export function renderOnboardingWizard(container, { onComplete } = {}) {
  if (!container) return;

  const existing = getOnboardingProfile();

  const state = {
    step: 0, // 0 = hook, 1 = goals, 2 = book, 3 = promises, 4 = payoff
    goals: new Set(sanitizeGoals(existing.goals)),
    monthlyBook: existing.monthlyBook || 'Mark',
    promises: new Set(existing.promises || ['daily_verse']),
    search: '',
    sortBy: 'bible', // 'bible' | 'short'
    testament: 'NT' // 'NT' | 'OT'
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
      // Typing only redraws the list below, never the search box, so the keyboard stays steady.
      const listHtml = () => {
        const term = state.search.trim().toLowerCase();
        let list = ALL_BOOKS.filter((b) => (term
          ? b.name.toLowerCase().includes(term) || b.summary.toLowerCase().includes(term)
          : b.testament === state.testament));
        if (state.sortBy === 'short') list = [...list].sort((a, b) => a.chapters - b.chapters);
        if (!list.length) return '<p class="sq-onb-none">No books match. Try another name.</p>';
        return list.map((b) => `
            <div class="sq-onb-book ${state.monthlyBook === b.name ? 'is-selected' : ''}" data-book="${b.name}" role="button" tabindex="0">
              <div class="sq-onb-book-main">
                <div class="sq-onb-book-name">
                  ${b.name}
                  ${b.tag ? `<span class="sq-onb-book-tag">${b.tag}</span>` : ''}
                </div>
                <div class="sq-onb-book-meta">${b.summary}</div>
                <div class="sq-onb-book-meta">${b.pace} · ${b.chapters} ch</div>
              </div>
              <div class="sq-onb-book-radio">${CHECK_SVG}</div>
            </div>`).join('');
      };

      inner.innerHTML = `
        ${progressBar()}
        <div class="sq-onb-header">
          <h2>Which book will you start with?</h2>
          <p>Start anywhere. You can switch anytime.</p>
        </div>
        <div class="sq-onb-testaments" role="tablist">
          <button type="button" role="tab" data-testament="NT" aria-selected="${state.testament === 'NT'}">New Testament</button>
          <button type="button" role="tab" data-testament="OT" aria-selected="${state.testament === 'OT'}">Old Testament</button>
        </div>
        <div class="sq-onb-search-row">
          <input type="search" class="sq-onb-search" id="sq-onb-search" placeholder="Search all 66 books" value="${state.search}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" />
          <button type="button" class="sq-onb-sort" id="sq-onb-sort">
            ${state.sortBy === 'bible' ? 'Bible order' : 'Shortest'}
          </button>
        </div>
        <div class="sq-onb-books" id="sq-onb-books">${listHtml()}</div>
        <div class="sq-onb-actions">
          <button type="button" class="sq-btn-primary" id="sq-onb-next">Continue</button>
          <button type="button" class="sq-btn-secondary" id="sq-onb-later">Choose later</button>
        </div>
      `;

      const booksEl = inner.querySelector('#sq-onb-books');
      inner.querySelector('#sq-onb-search')?.addEventListener('input', (e) => {
        state.search = e.target.value;
        booksEl.innerHTML = listHtml();
      });
      inner.querySelector('#sq-onb-search')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') e.target.blur(); // closes the keyboard so Continue is visible
      });
      inner.querySelectorAll('[data-testament]').forEach((tab) => tab.addEventListener('click', () => {
        state.testament = tab.dataset.testament;
        state.search = '';
        paint();
      }));
      const pickBook = (row) => {
        state.monthlyBook = row.getAttribute('data-book');
        booksEl.querySelectorAll('.sq-onb-book').forEach((r) => r.classList.toggle('is-selected', r === row));
      };
      booksEl.addEventListener('click', (e) => { const row = e.target.closest('[data-book]'); if (row) pickBook(row); });
      booksEl.addEventListener('keydown', (e) => {
        const row = e.target.closest('[data-book]');
        if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickBook(row); }
      });

      inner.querySelector('#sq-onb-sort')?.addEventListener('click', () => {
        state.sortBy = state.sortBy === 'bible' ? 'short' : 'bible';
        paint();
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
    const book = ALL_BOOKS.find((b) => b.name === state.monthlyBook) || NT_BOOKS[1];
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