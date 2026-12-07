import { getOnboardingProfile } from './onboarding-v2.js';

const READING_STATE_KEY = 'sq_v2_bible_reading_state';
const READER_PREFS_KEY = 'sq_v2_reader_prefs';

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

function loadReaderPrefs() {
  try {
    return JSON.parse(localStorage.getItem(READER_PREFS_KEY) || 'null') || {
      mode: 'light',
      fontSize: 17,
      serif: true
    };
  } catch (_) {
    return { mode: 'light', fontSize: 17, serif: true };
  }
}

function saveReaderPrefs(prefs) {
  localStorage.setItem(READER_PREFS_KEY, JSON.stringify(prefs));
}

export function renderBibleLearningView(container, { onOpenAssessment, onOpenRevisions } = {}) {
  if (!container) return;
  const profile = getOnboardingProfile();
  const bookName = NT_CHAPTER_COUNTS[profile.monthlyBook] ? profile.monthlyBook : 'Mark';
  const state = loadReadingState(bookName);
  const prefs = loadReaderPrefs();
  let readerOpen = false;
  let activeChapter = state.currentChapter;

  function paint() {
    const doneCount = state.completedChapters.size;
    const pct = Math.round((doneCount / state.totalChapters) * 100);
    const passageKey = `${state.book}:${activeChapter}`;
    const passage = SAMPLE_WEB_PASSAGES[passageKey] || {
      title: `${state.book} Chapter ${activeChapter}`,
      ref: `${state.book} ${activeChapter} (WEB — World English Bible, public domain)`,
      verses: [
        `Reading passage for ${state.book} chapter ${activeChapter} from the World English Bible (public domain).`,
        'Use the text controls below to adjust theme, font size, or typeface, or mark this reading complete if using a hardcopy Bible.'
      ]
    };

    const chapters = Array.from({ length: state.totalChapters }, (_, idx) => idx + 1);

    container.innerHTML = `
      <section class="sq-card" aria-label="Bible Book Learning">
        <small>NEW TESTAMENT · ${state.totalChapters} CHAPTERS</small>
        <h2>${state.book}</h2>
        <p class="sq-muted">Chapter ${activeChapter} of ${state.totalChapters} · ${pct}% read (${doneCount} chapters done)</p>
        <p class="sq-muted">Supports hardcopy Bible reading and in-app World English Bible (public domain) text with catch-up support.</p>
        <div class="sq-settings-actions">
          <button type="button" id="sq-open-reader-btn" class="sq-btn-primary">
            ${readerOpen ? 'Hide In-App WEB Reader' : "Start Today's Reading"}
          </button>
          <button type="button" id="sq-open-assessment-btn" class="sq-btn-secondary">
            Chapter Check (80% to pass)
          </button>
          <button type="button" id="sq-open-revisions-btn" class="sq-btn-secondary">
            1 / 7 / 30-Day Revisions
          </button>
        </div>
      </section>

      ${readerOpen ? `
        <section class="sq-card" id="sq-web-reader" style="font-size:${prefs.fontSize}px;font-family:${prefs.serif ? 'Georgia, serif' : 'system-ui, sans-serif'}">
          <div class="sq-settings-header">
            <h3>${passage.title}</h3>
            <small class="sq-muted">${passage.ref}</small>
          </div>
          <div class="sq-field">
            <label>
              <span>Reading Mode</span>
              <select id="sq-reader-mode">
                <option value="light" ${prefs.mode === 'light' ? 'selected' : ''}>Light</option>
                <option value="normal" ${prefs.mode === 'normal' ? 'selected' : ''}>Normal</option>
                <option value="sepia" ${prefs.mode === 'sepia' ? 'selected' : ''}>Sepia</option>
                <option value="relaxed" ${prefs.mode === 'relaxed' ? 'selected' : ''}>Relaxed</option>
                <option value="dark" ${prefs.mode === 'dark' ? 'selected' : ''}>Dark</option>
              </select>
            </label>
            <label>
              <span>Font Size (${prefs.fontSize}px)</span>
              <input type="range" id="sq-reader-size" min="14" max="24" value="${prefs.fontSize}" />
            </label>
            <label class="sq-toggle-row">
              <input type="checkbox" id="sq-reader-serif" ${prefs.serif ? 'checked' : ''} />
              <span>Serif font</span>
            </label>
          </div>
          <div class="sq-verse-box">
            ${passage.verses.map((v, i) => `<p><strong>${i + 1}</strong> ${v}</p>`).join('')}
          </div>
          <button type="button" id="sq-mark-reading-complete" class="sq-btn-primary">
            ✓ Mark Today's Reading Complete
          </button>
        </section>
      ` : ''}

      <section class="sq-card" aria-label="Daily Plan and Catch-Up">
        <h3>Daily Plan & Catch-Up</h3>
        <div class="sq-settings-actions">
          ${chapters.map((ch) => {
            const done = state.completedChapters.has(ch);
            const isToday = ch === state.currentChapter;
            const badge = done ? 'DONE' : (isToday ? 'TODAY' : (ch < state.currentChapter ? 'CATCH UP' : 'UPCOMING'));
            return `
              <button type="button" class="sq-btn-secondary sq-ch-btn" data-ch="${ch}">
                Chapter ${ch} — <strong>${badge}</strong>
              </button>
            `;
          }).join('')}
        </div>
      </section>
    `;

    container.querySelector('#sq-open-reader-btn')?.addEventListener('click', () => {
      readerOpen = !readerOpen;
      paint();
    });

    container.querySelectorAll('.sq-ch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeChapter = Number(btn.getAttribute('data-ch'));
        readerOpen = true;
        paint();
      });
    });

    container.querySelector('#sq-reader-mode')?.addEventListener('change', (e) => {
      prefs.mode = e.target.value;
      saveReaderPrefs(prefs);
      paint();
    });

    container.querySelector('#sq-reader-size')?.addEventListener('input', (e) => {
      prefs.fontSize = Number(e.target.value);
      saveReaderPrefs(prefs);
      paint();
    });

    container.querySelector('#sq-reader-serif')?.addEventListener('change', (e) => {
      prefs.serif = Boolean(e.target.checked);
      saveReaderPrefs(prefs);
      paint();
    });

    container.querySelector('#sq-mark-reading-complete')?.addEventListener('click', () => {
      state.completedChapters.add(activeChapter);
      if (activeChapter >= state.currentChapter && activeChapter < state.totalChapters) {
        state.currentChapter = activeChapter + 1;
      }
      saveReadingState(state);
      paint();
    });

    container.querySelector('#sq-open-assessment-btn')?.addEventListener('click', () => {
      if (typeof onOpenAssessment === 'function') onOpenAssessment({ book: state.book, chapter: activeChapter });
    });

    container.querySelector('#sq-open-revisions-btn')?.addEventListener('click', () => {
      if (typeof onOpenRevisions === 'function') onOpenRevisions({ book: state.book });
    });
  }

  paint();
}
