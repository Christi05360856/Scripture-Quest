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
      <section class="sq-card">
        <h2>Daily Quiz limit reached for today</h2>
        <p class="sq-muted">You've used both of today's ${DAILY_ATTEMPT_LIMIT} attempts. Come back tomorrow or review a reading.</p>
      </section>
    `;
    return;
  }

  const deck = buildFifteenQuestions(questions);
  const state = {
    index: 0,
    selected: null,
    submitted: false,
    score: 0,
    active: true
  };

  window.__sqQuizActive = true;

  function paint() {
    if (state.index >= deck.length) {
      window.__sqQuizActive = false;
      recordDailyQuizAttempt();
      const pct = Math.round((state.score / deck.length) * 100);
      container.innerHTML = `
        <section class="sq-card" aria-label="Daily Quiz Result">
          <h2>Well done! Daily Quiz complete 🎉</h2>
          <p><strong>Score:</strong> ${state.score} / ${deck.length} (${pct}%)</p>
          <p class="sq-muted">Attempts remaining today: ${getRemainingDailyQuizAttempts()}</p>
          <button type="button" id="sq-quiz-done-btn" class="sq-btn-primary">Back to Home</button>
        </section>
      `;
      container.querySelector('#sq-quiz-done-btn')?.addEventListener('click', () => {
        if (typeof onFinish === 'function') onFinish({ score: state.score, total: deck.length, pct });
      });
      if (typeof window.sqFlushQueuedChallenges === 'function') {
        window.sqFlushQueuedChallenges();
      }
      return;
    }

    const q = deck[state.index];
    const letters = ['A', 'B', 'C', 'D'];
    container.innerHTML = `
      <section class="sq-card" aria-label="Daily Quiz Question">
        <div id="sq-quiz-challenge-toast" class="sq-nudge-strip sq-hidden" role="status" aria-live="polite"></div>
        <p class="sq-muted">Question ${q.number} of ${deck.length} · ${q.difficulty} · ${q.book}</p>
        <h3>${q.prompt}</h3>
        <div class="sq-settings-actions">
          ${q.options.map((opt, i) => `
            <button
              type="button"
              class="sq-btn-secondary sq-quiz-opt ${state.selected === i ? 'is-active' : ''}"
              data-opt="${i}"
              ${state.submitted ? 'disabled' : ''}
            >
              <strong>${letters[i]}</strong> ${opt}
            </button>
          `).join('')}
        </div>
        ${!state.submitted ? `
          <div class="sq-settings-actions">
            <button type="button" id="sq-quiz-check-btn" class="sq-btn-primary" ${state.selected === null ? 'disabled' : ''}>
              Check answer
            </button>
          </div>
        ` : `
          <div class="sq-verse-box">
            <strong>${state.selected === q.answerIndex ? 'Nice job!' : 'Good try. Here’s the answer.'}</strong>
            <p>${q.explanation}</p>
          </div>
          <div class="sq-settings-actions">
            <button type="button" id="sq-quiz-next-btn" class="sq-btn-primary">Continue</button>
          </div>
        `}
      </section>
    `;

    container.querySelectorAll('.sq-quiz-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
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
    });
  }

  paint();
}
