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
        'Mark this reading complete when finished or continue through your daily plan.'
      ]
    };

    const chapters = Array.from({ length: state.totalChapters }, (_, idx) => idx + 1);

    // ========== READER MODE (bottom Aa removed per #5) ==========
    if (readerOpen) {
      container.innerHTML = `
        <div class="sq-animate-in" style="max-width:640px;margin:0 auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">
            <button type="button" id="sq-reader-back" class="sq-btn-ghost">← Back</button>
            <strong style="font-size:0.95rem;">${state.book} ${activeChapter}</strong>
            <span style="width:48px;"></span>
          </div>

          <article class="sq-card" style="
            font-size:17px;
            font-family:Georgia, 'Times New Roman', serif;
            line-height:1.7;
            min-height:50vh;
          ">
            <h2 style="margin:0 0 12px;font-size:1.25em;letter-spacing:-0.01em;">${passage.title}</h2>
            <p class="sq-muted" style="font-size:0.78em;margin-bottom:18px;">${passage.ref}</p>
            ${passage.verses.map((v, i) => `
              <p style="margin:0 0 1em;"><sup style="color:var(--sq-primary);font-weight:600;margin-right:4px;">${i + 1}</sup>${v}</p>
            `).join('')}
          </article>

          <div style="margin-top:16px;">
            <button type="button" id="sq-mark-complete" class="sq-btn-primary" style="width:100%;padding:14px;">
              ✓ Mark Today’s Reading Complete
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

    // ========== MAIN LEARN VIEW ==========
    container.innerHTML = `
      <div class="sq-animate-in">
        <!-- Header -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            ${typeof onBack === 'function' ? `<button type="button" id="sq-learn-back" class="sq-btn-ghost">←</button>` : ''}
            <div>
              <h2 style="margin:0;font-size:1.35rem;letter-spacing:-0.02em;">${state.book}</h2>
              <p class="sq-muted" style="margin:2px 0 0;">New Testament · ${state.totalChapters} chapters</p>
            </div>
          </div>
          <button type="button" id="sq-switch-book" class="sq-btn-secondary" style="padding:8px 12px;font-size:0.82rem;">
            Switch book
          </button>
        </div>

        ${bookPickerOpen ? `
          <div class="sq-card" style="margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <strong style="font-size:0.95rem;">Choose a book</strong>
              <button type="button" id="sq-close-book-picker" class="sq-btn-ghost" style="font-size:0.8rem;">Close</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:200px;overflow-y:auto;">
              ${allBooks.map((b) => `
                <button type="button" class="sq-btn-secondary sq-pick-book-btn ${b === state.book ? 'is-active' : ''}" data-book="${b}" style="padding:6px 10px;font-size:0.8rem;">
                  ${b} (${NT_CHAPTER_COUNTS[b]})
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Mode tabs -->
        <div style="display:flex;gap:8px;margin-bottom:16px;">
          <button type="button" class="sq-btn-secondary is-active" style="flex:1;">📖 My Bible</button>
          <button type="button" class="sq-btn-secondary" style="flex:1;" id="sq-open-reader-btn">📱 In-App Reader</button>
        </div>

        <!-- Progress ring card -->
        <section class="sq-card" style="display:flex;align-items:center;gap:18px;">
          <div style="
            width:64px;height:64px;border-radius:50%;
            background:conic-gradient(var(--sq-primary) ${pct * 3.6}deg, #E2E8F0 0deg);
            display:flex;align-items:center;justify-content:center;flex-shrink:0;
          ">
            <div style="width:50px;height:50px;border-radius:50%;background:var(--sq-bg-surface);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.95rem;">
              ${doneCount}
            </div>
          </div>
          <div style="flex:1;">
            <div style="font-weight:600;">Day ${state.currentChapter} of ${state.totalChapters}</div>
            <div class="sq-muted" style="font-size:0.85rem;">${pct}% read · ${doneCount} chapters done</div>
            <div class="sq-progress" style="margin-top:8px;height:5px;">
              <span style="width:${pct}%"></span>
            </div>
          </div>
        </section>

        <!-- Today's reading hero -->
        <section class="sq-card sq-daily-quiz-banner" style="margin-top:4px;">
          <small style="opacity:0.9;font-weight:600;letter-spacing:0.04em;">TODAY</small>
          <h3 style="margin:6px 0 4px;font-size:1.3rem;">Today: ${state.book} ${state.currentChapter}</h3>
          <p style="margin:0 0 16px;opacity:0.9;font-size:0.88rem;">About 5 minutes</p>
          <button type="button" id="sq-start-today" class="sq-btn-primary" style="width:100%;background:#fff;color:#4F46E5;">
            Start today’s reading
          </button>
        </section>

        <!-- Revisions due (#6) -->
        <button type="button" id="sq-open-revisions-btn" class="sq-card" style="
          display:flex;align-items:center;justify-content:space-between;
          background:linear-gradient(135deg,#FFFBEB,#FEF3C7);
          border-color:#FDE68A;cursor:pointer;width:100%;text-align:left;
        ">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:1.2rem;">🔄</span>
            <div>
              <strong style="font-size:0.95rem;">2 revisions due today</strong>
              <div class="sq-muted" style="font-size:0.8rem;">Keep what you’ve learned</div>
            </div>
          </div>
          <span style="opacity:0.75;font-weight:700;">→</span>
        </button>

        <!-- Daily plan -->
        <section style="margin-top:18px;">
          <h3 style="margin:0 0 12px;font-size:1rem;">Daily plan</h3>
          <div class="sq-card" style="padding:0;overflow:hidden;">
            ${chapters.slice(0, 8).map((ch) => {
              const done = state.completedChapters.has(ch);
              const isToday = ch === state.currentChapter;
              const isCatchUp = !done && ch < state.currentChapter;
              return `
                <div style="
                  display:flex;align-items:center;gap:12px;
                  padding:12px 16px;
                  border-bottom:1px solid var(--sq-border-subtle);
                  background:${isToday ? '#EFF6FF' : isCatchUp ? '#FFFBEB' : 'transparent'};
                ">
                  <div style="
                    width:28px;height:28px;border-radius:50%;
                    display:flex;align-items:center;justify-content:center;
                    font-size:0.8rem;font-weight:700;
                    background:${done ? 'var(--sq-emerald)' : isToday ? 'var(--sq-primary)' : '#E2E8F0'};
                    color:${done || isToday ? '#fff' : 'var(--sq-text-muted)'};
                  ">${done ? '✓' : ch}</div>
                  <div style="flex:1;">
                    <div style="font-weight:500;">${state.book} ${ch}</div>
                    ${isToday ? '<span class="sq-book-tag" style="background:#DBEAFE;color:#1E40AF;">TODAY</span>' : ''}
                    ${isCatchUp ? '<span class="sq-book-tag">CATCH UP</span>' : ''}
                  </div>
                  ${done
                    ? '<span style="color:var(--sq-emerald);font-size:1.1rem;">✓</span>'
                    : isToday
                    ? '<span style="width:10px;height:10px;border-radius:50%;background:var(--sq-primary);"></span>'
                    : '<span style="width:18px;height:18px;border-radius:50%;border:1.5px solid var(--sq-border-subtle);"></span>'}
                </div>
              `;
            }).join('')}
            ${state.totalChapters > 8 ? `
              <div style="padding:12px 16px;text-align:center;" class="sq-muted">
                + ${state.totalChapters - 8} more chapters
              </div>
            ` : ''}
          </div>
        </section>

        <p class="sq-muted" style="text-align:center;font-size:0.78rem;margin-top:16px;">
          In-app text: World English Bible, public domain.
        </p>
      </div>
    `;

    container.querySelector('#sq-learn-back')?.addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
      else if (typeof navigate === 'function') navigate('home');
    });
    container.querySelector('#sq-switch-book')?.addEventListener('click', () => {
      bookPickerOpen = !bookPickerOpen;
      paint();
    });
    container.querySelector('#sq-close-book-picker')?.addEventListener('click', () => {
      bookPickerOpen = false;
      paint();
    });
    container.querySelectorAll('.sq-pick-book-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-book');
        if (!chosen || !NT_CHAPTER_COUNTS[chosen]) return;
        bookName = chosen;
        persistMonthlyBook(chosen);
        state = loadReadingState(chosen);
        activeChapter = state.currentChapter;
        bookPickerOpen = false;
        paint();
      });
    });
    container.querySelector('#sq-start-today')?.addEventListener('click', () => {
      readerOpen = true;
      paint();
    });
    container.querySelector('#sq-open-reader-btn')?.addEventListener('click', () => {
      readerOpen = true;
      paint();
    });
    container.querySelector('#sq-open-revisions-btn')?.addEventListener('click', () => {
      if (typeof onOpenRevisions === 'function') onOpenRevisions();
      else if (typeof navigate === 'function') navigate('revisions');
    });
  }

  paint();
}