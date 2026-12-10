/**
 * ScriptureQuest Daily Quiz – Batch 4
 * Mobile-first. One question at a time, clear feedback.
 */
const DAILY_ATTEMPT_LIMIT = 2;
const ATTEMPT_STORAGE_KEY = 'sq_v2_daily_quiz_attempts';

const SAMPLE_QUESTIONS = [
  {
    id: 'q1',
    difficulty: 'MEDIUM',
    book: 'JOHN',
    prompt: 'According to John 3:16, what did God give because He loved the world?',
    options: [
      'A new commandment',
      'The Holy Spirit',
      'His only Son',
      'The law of Moses'
    ],
    answerIndex: 2,
    explanation: 'God’s love was shown by giving His Son so everyone who believes may have life (John 3:16).'
  },
  {
    id: 'q2',
    difficulty: 'EASY',
    book: 'MARK',
    prompt: 'Where did Jesus teach the crowd from a boat in Mark 4?',
    options: [
      'By the sea',
      'On a mountain top',
      'Inside the temple court',
      'In a synagogue'
    ],
    answerIndex: 0,
    explanation: 'Again He began to teach by the sea as a great crowd gathered to Him (Mark 4:1).'
  },
  {
    id: 'q3',
    difficulty: 'EASY',
    book: 'PSALMS',
    prompt: 'In Psalm 119:105, what is God’s word described as?',
    options: [
      'A shield and fortress',
      'A lamp to my feet and a light for my path',
      'A morning cloud',
      'A quiet river'
    ],
    answerIndex: 1,
    explanation: 'Your word is a lamp to my feet, and a light for my path (Psalm 119:105).'
  }
];

function buildFifteenQuestions(customQuestions) {
  const pool = Array.isArray(customQuestions) && customQuestions.length ? customQuestions : SAMPLE_QUESTIONS;
  return Array.from({ length: 15 }, (_, idx) => {
    const base = pool[idx % pool.length];
    return {
      ...base,
      id: `${base.id}_${idx + 1}`,
      number: idx + 1
    };
  });
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function getRemainingDailyQuizAttempts() {
  try {
    const raw = JSON.parse(localStorage.getItem(ATTEMPT_STORAGE_KEY) || '{}');
    const used = raw.date === getTodayKey() ? Number(raw.used || 0) : 0;
    return Math.max(0, DAILY_ATTEMPT_LIMIT - used);
  } catch (_) {
    return DAILY_ATTEMPT_LIMIT;
  }
}

function recordDailyQuizAttempt() {
  const today = getTodayKey();
  let used = 0;
  try {
    const raw = JSON.parse(localStorage.getItem(ATTEMPT_STORAGE_KEY) || '{}');
    if (raw.date === today) used = Number(raw.used || 0);
  } catch (_) {}
  localStorage.setItem(ATTEMPT_STORAGE_KEY, JSON.stringify({ date: today, used: used + 1 }));
}

export function renderDailyQuizRunner(container, { questions, onFinish } = {}) {
  if (!container) return;

  const remaining = getRemainingDailyQuizAttempts();
  if (remaining <= 0) {
    container.innerHTML = `
      <div class="sq-quiz sq-quiz-empty sq-animate-in">
        <h2 style="margin:0 0 8px;font-size:1.25rem;letter-spacing:-0.02em;">That’s enough for today</h2>
        <p class="sq-muted" style="margin:0 0 24px;max-width:280px;margin-left:auto;margin-right:auto;">
          You’ve used both of today’s attempts. Come back tomorrow, or review a reading.
        </p>
        <button type="button" id="sq-quiz-done-btn" class="sq-btn-primary" style="max-width:240px;margin:0 auto;">
          Back to Home
        </button>
      </div>
    `;
    container.querySelector('#sq-quiz-done-btn')?.addEventListener('click', () => {
      if (typeof onFinish === 'function') onFinish({ score: 0, total: 0, pct: 0, limited: true });
    });
    return;
  }

  const deck = buildFifteenQuestions(questions);
  const state = {
    index: 0,
    selected: null,
    submitted: false,
    score: 0
  };

  window.__sqQuizActive = true;

  function paint() {
    // ---------- RESULT ----------
    if (state.index >= deck.length) {
      window.__sqQuizActive = false;
      recordDailyQuizAttempt();
      const pct = Math.round((state.score / deck.length) * 100);
      container.innerHTML = `
        <div class="sq-quiz sq-quiz-result sq-animate-in">
          <p class="sq-quiz-meta">Daily quiz</p>
          <h2 style="margin:0;font-size:1.25rem;letter-spacing:-0.02em;">Well done</h2>
          <div class="sq-quiz-result-score">${state.score}/${deck.length}</div>
          <p class="sq-quiz-result-sub">${pct}% · ${getRemainingDailyQuizAttempts()} attempt${getRemainingDailyQuizAttempts() === 1 ? '' : 's'} left today</p>
          <button type="button" id="sq-quiz-done-btn" class="sq-btn-primary" style="max-width:280px;margin:0 auto;">
            Back to Home
          </button>
        </div>
      `;
      container.querySelector('#sq-quiz-done-btn')?.addEventListener('click', () => {
        if (typeof onFinish === 'function') onFinish({ score: state.score, total: deck.length, pct });
      });
      if (typeof window.sqFlushQueuedChallenges === 'function') {
        window.sqFlushQueuedChallenges();
      }
      return;
    }

    // ---------- QUESTION ----------
    const q = deck[state.index];
    const letters = ['A', 'B', 'C', 'D'];
    const progressPct = (state.index / deck.length) * 100;
    const isCorrect = state.submitted && state.selected === q.answerIndex;

    container.innerHTML = `
      <div class="sq-quiz sq-animate-in">
        <div class="sq-quiz-top">
          <span class="sq-quiz-progress-label">Question ${q.number} of ${deck.length}</span>
          <span class="sq-quiz-progress-label">${q.difficulty} · ${q.book}</span>
        </div>
        <div class="sq-quiz-track"><span style="width:${progressPct}%"></span></div>

        <p class="sq-quiz-meta">${q.book}</p>
        <h2 class="sq-quiz-prompt">${q.prompt}</h2>

        <div class="sq-quiz-options">
          ${q.options.map((opt, i) => {
            let cls = 'sq-quiz-opt';
            if (state.selected === i) cls += ' is-selected';
            if (state.submitted) {
              if (i === q.answerIndex) cls += ' is-correct';
              else if (state.selected === i) cls += ' is-wrong';
            }
            return `
              <button type="button" class="${cls}" data-opt="${i}" ${state.submitted ? 'disabled' : ''}>
                <span class="sq-quiz-letter">${letters[i]}</span>
                <span class="sq-quiz-opt-text">${opt}</span>
              </button>
            `;
          }).join('')}
        </div>

        ${state.submitted ? `
          <div class="sq-quiz-feedback">
            <strong>${isCorrect ? 'Correct' : 'Not quite'}</strong>
            <p>${q.explanation}</p>
          </div>
          <div class="sq-quiz-actions">
            <button type="button" id="sq-quiz-next-btn" class="sq-btn-primary">Continue</button>
          </div>
        ` : `
          <div class="sq-quiz-actions">
            <button type="button" id="sq-quiz-check-btn" class="sq-btn-primary" ${state.selected === null ? 'disabled' : ''}>
              Check answer
            </button>
          </div>
        `}
      </div>
    `;

    container.querySelectorAll('.sq-quiz-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.submitted) return;
        state.selected = Number(btn.getAttribute('data-opt'));
        paint();
      });
    });

    container.querySelector('#sq-quiz-check-btn')?.addEventListener('click', () => {
      if (state.selected === null) return;
      state.submitted = true;
      if (state.selected === q.answerIndex) state.score += 1;
      paint();
    });

    container.querySelector('#sq-quiz-next-btn')?.addEventListener('click', () => {
      state.index += 1;
      state.selected = null;
      state.submitted = false;
      paint();
      window.scrollTo(0, 0);
    });
  }

  paint();
}
