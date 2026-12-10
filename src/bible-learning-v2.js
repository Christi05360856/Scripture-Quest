/**
 * ScriptureQuest Learn / Reading – Batch 3
 * Mobile-first. Progress → today → chapters → reader.
 */
import { getOnboardingProfile, ONBOARDING_KEY } from './onboarding-v2.js';

const READING_STATE_KEY = 'sq_v2_bible_reading_state';

const NT_CHAPTER_COUNTS = {
  Matthew: 28, Mark: 16, Luke: 24, John: 21, Acts: 28, Romans: 16,
  '1 Corinthians': 16, '2 Corinthians': 13, Galatians: 6, Ephesians: 6,
  Philippians: 4, Colossians: 4, '1 Thessalonians': 5, '2 Thessalonians': 3,
  '1 Timothy': 6, '2 Timothy': 4, Titus: 3, Philemon: 1, Hebrews: 13,
  James: 5, '1 Peter': 5, '2 Peter': 3, '1 John': 5, '2 John': 1,
  '3 John': 1, Jude: 1, Revelation: 22
};

const SAMPLE_WEB_PASSAGES = {
  'Mark:4': {
    title: 'The Parable of the Sower',
    ref: 'Mark 4:1–20 (WEB)',
    verses: [
      'Again he began to teach by the sea. A great crowd was gathered to him, so that he entered into a boat in the sea, and sat down. All the multitude were on the land by the sea.',
      'He taught them many things in parables, and told them in his teaching,',
      '"Listen! Behold, the farmer went out to sow.',
      'As he sowed, some seed fell by the road, and the birds came and devoured it.',
      'Others fell on rocky ground, where it didn’t have much soil, and immediately it sprang up, because it had no depth of earth.'
    ]
  }
};

function loadReadingState(bookName) {
  const totalChapters = NT_CHAPTER_COUNTS[bookName] || 16;
  try {
    const raw = JSON.parse(localStorage.getItem(READING_STATE_KEY) || '{}');
    if (raw.book === bookName && Array.isArray(raw.completedChapters)) {
      return {
        book: bookName,
        totalChapters,
        completedChapters: new Set(raw.completedChapters),
        currentChapter: Number(raw.currentChapter || 1)
      };
    }
  } catch (_) {}
  return {
    book: bookName,
    totalChapters,
    completedChapters: new Set([1, 2, 3]),
    currentChapter: 4
  };
}

function saveReadingState(state) {
  localStorage.setItem(READING_STATE_KEY, JSON.stringify({
    book: state.book,
    completedChapters: Array.from(state.completedChapters),
    currentChapter: state.currentChapter
  }));
}

function persistMonthlyBook(bookName) {
  const current = getOnboardingProfile();
  localStorage.setItem(ONBOARDING_KEY, JSON.stringify({
    ...current,
    monthlyBook: bookName,
    completed: true
  }));
}

export function renderBibleLearningView(container, { onOpenRevisions, onBack, navigate } = {}) {
  if (!container) return;

  const initialProfile = getOnboardingProfile();
  let bookName = NT_CHAPTER_COUNTS[initialProfile.monthlyBook] ? initialProfile.monthlyBook : 'Mark';
  let state = loadReadingState(bookName);
  let readerOpen = false;
  let activeChapter = state.currentChapter;
  let bookPickerOpen = false;
  let showAllChapters = false;

  const allBooks = Object.keys(NT_CHAPTER_COUNTS);

  function paint() {
    const doneCount = state.completedChapters.size;
    const pct = Math.round((doneCount / state.totalChapters) * 100);
    const passageKey = `${state.book}:${activeChapter}`;
    const passage = SAMPLE_WEB_PASSAGES[passageKey] || {
      title: `${state.book} Chapter ${activeChapter}`,
      ref: `${state.book} ${activeChapter} (WEB — World English Bible, public domain)`,
      verses: [
        `Reading passage for ${state.book} chapter ${activeChapter} from the World English Bible (public domain).`,
        'Mark this reading complete when finished, or continue through your daily plan.'
      ]
    };

    // ---------- READER ----------
    if (readerOpen) {
      container.innerHTML = `
        <div class="sq-reader sq-animate-in">
          <div class="sq-reader-top">
            <button type="button" id="sq-reader-back" class="sq-back-btn" aria-label="Back">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
            </button>
            <strong>${state.book} ${activeChapter}</strong>
            <span style="width:40px;"></span>
          </div>

          <article class="sq-reader-article">
            <h2>${passage.title}</h2>
            <p class="sq-reader-ref">${passage.ref}</p>
            ${passage.verses.map((v, i) => `
              <p class="sq-reader-verse"><sup>${i + 1}</sup>${v}</p>
            `).join('')}
          </article>

          <div class="sq-reader-actions">
            <button type="button" id="sq-mark-complete" class="sq-btn-primary">
              Mark complete
            </button>
          </div>
        </div>
      `;

      container.querySelector('#sq-reader-back')?.addEventListener('click', () => {
        readerOpen = false;
        paint();
      });
      container.querySelector('#sq-mark-complete')?.addEventListener('click', () => {
        state.completedChapters.add(activeChapter);
        if (activeChapter < state.totalChapters) {
          state.currentChapter = activeChapter + 1;
          activeChapter = state.currentChapter;
        }
        saveReadingState(state);
        readerOpen = false;
        paint();
      });
      return;
    }

    // ---------- MAIN LEARN ----------
    const chapters = Array.from({ length: state.totalChapters }, (_, i) => i + 1);
    const visible = showAllChapters ? chapters : chapters.slice(0, 8);

    container.innerHTML = `
      <div class="sq-learn sq-animate-in">
        <header class="sq-learn-header">
          <div class="sq-learn-header-main">
            <h1>${state.book}</h1>
            <p>New Testament · ${state.totalChapters} chapters</p>
          </div>
          <button type="button" id="sq-switch-book" class="sq-learn-switch">Switch book</button>
        </header>

        ${bookPickerOpen ? `
          <div class="sq-learn-picker">
            <div class="sq-learn-picker-head">
              <strong>Choose a book</strong>
              <button type="button" id="sq-close-book-picker" class="sq-onb-skip">Close</button>
            </div>
            <div class="sq-learn-picker-grid">
              ${allBooks.map((b) => `
                <button type="button" class="sq-learn-pick ${b === state.book ? 'is-active' : ''}" data-book="${b}">
                  ${b}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <section class="sq-learn-progress" aria-label="Reading progress">
          <div class="sq-learn-ring" style="background:conic-gradient(var(--sq-primary) ${pct * 3.6}deg, var(--sq-border) 0deg);">
            <div class="sq-learn-ring-inner">${doneCount}</div>
          </div>
          <div class="sq-learn-progress-body">
            <p class="sq-learn-progress-title">Day ${state.currentChapter} of ${state.totalChapters}</p>
            <p class="sq-learn-progress-meta">${pct}% · ${doneCount} chapters done</p>
            <div class="sq-progress"><span style="width:${pct}%"></span></div>
          </div>
        </section>

        <section class="sq-learn-today" aria-label="Today's reading">
          <div class="sq-learn-today-label">Today</div>
          <h2>${state.book} ${state.currentChapter}</h2>
          <p>About 5 minutes</p>
          <button type="button" id="sq-start-today" class="sq-btn-primary">Start today’s reading</button>
        </section>

        <button type="button" id="sq-open-revisions-btn" class="sq-learn-revise">
          <span class="sq-learn-revise-icon">🔄</span>
          <span class="sq-learn-revise-body">
            <strong>2 revisions due</strong>
            <span>Keep what you’ve learned</span>
          </span>
          <span class="sq-learn-revise-chev">›</span>
        </button>

        <p class="sq-learn-chapters-label">Chapters</p>
        <div class="sq-learn-chapters">
          ${visible.map((ch) => {
            const done = state.completedChapters.has(ch);
            const isToday = ch === state.currentChapter;
            const isCatchUp = !done && ch < state.currentChapter;
            return `
              <button type="button" class="sq-learn-chapter ${done ? 'is-done' : ''} ${isToday ? 'is-today' : ''}" data-chapter="${ch}">
                <span class="sq-learn-chapter-num">${done ? '✓' : ch}</span>
                <span class="sq-learn-chapter-body">
                  <span class="sq-learn-chapter-title">
                    Chapter ${ch}
                    ${isToday ? '<span class="sq-learn-badge today">Today</span>' : ''}
                    ${isCatchUp ? '<span class="sq-learn-badge catchup">Catch up</span>' : ''}
                  </span>
                </span>
                <span class="sq-learn-chapter-status">${done ? '✓' : isToday ? '●' : ''}</span>
              </button>
            `;
          }).join('')}
          ${!showAllChapters && chapters.length > 8 ? `
            <button type="button" class="sq-learn-more" id="sq-show-all-chapters">
              Show all ${state.totalChapters} chapters
            </button>
          ` : ''}
        </div>

        <p class="sq-learn-foot">Text: World English Bible (public domain)</p>
      </div>
    `;

    container.querySelector('#sq-switch-book')?.addEventListener('click', () => {
      bookPickerOpen = !bookPickerOpen;
      paint();
    });
    container.querySelector('#sq-close-book-picker')?.addEventListener('click', () => {
      bookPickerOpen = false;
      paint();
    });
    container.querySelectorAll('[data-book]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-book');
        bookName = next;
        persistMonthlyBook(next);
        state = loadReadingState(next);
        activeChapter = state.currentChapter;
        bookPickerOpen = false;
        showAllChapters = false;
        paint();
      });
    });
    container.querySelector('#sq-start-today')?.addEventListener('click', () => {
      activeChapter = state.currentChapter;
      readerOpen = true;
      paint();
      window.scrollTo(0, 0);
    });
    container.querySelector('#sq-open-revisions-btn')?.addEventListener('click', () => {
      if (typeof onOpenRevisions === 'function') onOpenRevisions();
      else if (typeof navigate === 'function') navigate('revisions');
    });
    container.querySelectorAll('[data-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeChapter = Number(btn.getAttribute('data-chapter'));
        readerOpen = true;
        paint();
        window.scrollTo(0, 0);
      });
    });
    container.querySelector('#sq-show-all-chapters')?.addEventListener('click', () => {
      showAllChapters = true;
      paint();
    });
  }

  paint();
}
