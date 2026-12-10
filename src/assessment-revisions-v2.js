/**
 * ScriptureQuest Assessment + Spaced Revisions – Batch 4
 * Mobile-first retention loops.
 */
const PASS_THRESHOLD_PCT = 80;
const REVISIONS_KEY = 'sq_v2_spaced_revisions';

const DEFAULT_REVISIONS = [
  { id: 'rev-1', intervalDays: 1, label: '1-DAY REVIEW', topic: 'Mark 3', status: 'due', duration: '2 min' },
  { id: 'rev-7', intervalDays: 7, label: '7-DAY REVIEW', topic: 'Mark 1', status: 'due', duration: '2 min' },
  { id: 'rev-30', intervalDays: 30, label: '30-DAY REVIEW', topic: 'Luke 24', status: 'due', duration: '3 min' }
];

const ASSESSMENT_ITEMS = [
  { q: 'Why did Jesus teach in parables by the sea?', opts: ['To illustrate kingdom truths clearly', 'To avoid crowds permanently', 'To replace all Scripture'], ans: 0 },
  { q: 'What does an 80% score threshold mean in chapter checks?', opts: ['80% or higher passes', '50% passes', 'No retry is allowed'], ans: 0 },
  { q: 'Which spaced-revision intervals reinforce memory over time?', opts: ['1, 7, and 30 days', '2, 9, and 60 days', 'Only once a year'], ans: 0 },
  { q: 'What if your score is below 80% on a check?', opts: ['You can retry after reviewing', 'Your account locks', 'Progress resets to zero'], ans: 0 },
  { q: 'Which testament is prioritized first in Phase D?', opts: ['New Testament first', 'Old Testament only', 'Neither'], ans: 0 }
];

function loadRevisions() {
  try {
    const saved = JSON.parse(localStorage.getItem(REVISIONS_KEY) || 'null');
    return Array.isArray(saved) && saved.length ? saved : DEFAULT_REVISIONS.map((r) => ({ ...r }));
  } catch (_) {
    return DEFAULT_REVISIONS.map((r) => ({ ...r }));
  }
}

function saveRevisions(list) {
  localStorage.setItem(REVISIONS_KEY, JSON.stringify(list));
}

export function renderAssessmentAndRevisions(container, { book = 'Mark', onBack } = {}) {
  if (!container) return;

  const state = {
    view: 'revisions', // default to revisions (what Learn links to)
    answers: {},
    submittedResult: null,
    revisions: loadRevisions(),
    revFilter: 'due'
  };

  function paint() {
    // ---------- ASSESSMENT ----------
    if (state.view === 'assessment') {
      const answeredCount = Object.keys(state.answers).length;
      const result = state.submittedResult;

      container.innerHTML = `
        <div class="sq-ass sq-animate-in">
          <header class="sq-ass-header">
            <h1>${book} check</h1>
            <p>Score at least ${PASS_THRESHOLD_PCT}% to pass. You can retry anytime.</p>
          </header>

          ${ASSESSMENT_ITEMS.map((item, idx) => `
            <div class="sq-ass-q">
              <p>${idx + 1}. ${item.q}</p>
              ${item.opts.map((opt, optIdx) => `
                <label class="sq-ass-opt">
                  <input type="radio" name="sq-ass-q-${idx}" value="${optIdx}" ${Number(state.answers[idx]) === optIdx ? 'checked' : ''} />
                  <span>${opt}</span>
                </label>
              `).join('')}
            </div>
          `).join('')}

          ${result ? `
            <div class="sq-ass-result ${result.passed ? 'is-pass' : 'is-fail'}">
              <strong>${result.passed ? 'Passed' : 'Almost — try again'}</strong>
              <p style="margin:6px 0 0;font-size:0.9rem;">${result.correct}/${result.total} (${result.pct}%). Goal: ${PASS_THRESHOLD_PCT}%.</p>
            </div>
          ` : ''}

          <div class="sq-ass-actions">
            <button type="button" id="sq-submit-assessment" class="sq-btn-primary" ${answeredCount < ASSESSMENT_ITEMS.length ? 'disabled' : ''}>
              Submit (${answeredCount}/${ASSESSMENT_ITEMS.length})
            </button>
            <button type="button" id="sq-retry-assessment" class="sq-btn-secondary">Reset</button>
            <button type="button" id="sq-go-revisions" class="sq-btn-secondary">View revisions</button>
            ${typeof onBack === 'function' ? '<button type="button" id="sq-ass-back" class="sq-btn-secondary">Back</button>' : ''}
          </div>
        </div>
      `;

      container.querySelectorAll('input[type="radio"]').forEach((radio) => {
        radio.addEventListener('change', (e) => {
          const qIdx = Number((e.target.getAttribute('name') || '').replace('sq-ass-q-', ''));
          state.answers[qIdx] = Number(e.target.value);
          paint();
        });
      });

      container.querySelector('#sq-submit-assessment')?.addEventListener('click', () => {
        let correct = 0;
        ASSESSMENT_ITEMS.forEach((item, idx) => {
          if (Number(state.answers[idx]) === item.ans) correct += 1;
        });
        const pct = Math.round((correct / ASSESSMENT_ITEMS.length) * 100);
        state.submittedResult = {
          correct,
          total: ASSESSMENT_ITEMS.length,
          pct,
          passed: pct >= PASS_THRESHOLD_PCT
        };
        paint();
      });

      container.querySelector('#sq-retry-assessment')?.addEventListener('click', () => {
        state.answers = {};
        state.submittedResult = null;
        paint();
      });
      container.querySelector('#sq-go-revisions')?.addEventListener('click', () => {
        state.view = 'revisions';
        paint();
      });
      container.querySelector('#sq-ass-back')?.addEventListener('click', onBack);
      return;
    }

    // ---------- REVISIONS ----------
    const dueItems = state.revisions.filter((r) => r.status === 'due');
    const doneItems = state.revisions.filter((r) => r.status === 'done');
    const shown = state.revFilter === 'done' ? doneItems : dueItems;

    container.innerHTML = `
      <div class="sq-rev sq-animate-in">
        <header class="sq-rev-header">
          <h1>Revisions</h1>
          <p>${dueItems.length} due · ${doneItems.length} done · 1 / 7 / 30-day cycle</p>
        </header>

        <div class="sq-rev-tabs">
          <button type="button" id="sq-rev-tab-due" class="sq-rev-tab ${state.revFilter === 'due' ? 'is-active' : ''}">
            Due (${dueItems.length})
          </button>
          <button type="button" id="sq-rev-tab-done" class="sq-rev-tab ${state.revFilter === 'done' ? 'is-active' : ''}">
            Done (${doneItems.length})
          </button>
        </div>

        <div class="sq-rev-list">
          ${shown.length ? shown.map((item) => `
            <div class="sq-rev-card">
              <div class="sq-rev-card-meta">${item.label} · ${item.duration}</div>
              <h3>${item.topic}</h3>
              ${item.status === 'due'
                ? `<button type="button" class="sq-btn-primary sq-complete-rev" data-rev-id="${item.id}">Complete review</button>`
                : `<span class="sq-rev-done-label">Completed ✓</span>`
              }
            </div>
          `).join('') : `
            <p class="sq-muted" style="text-align:center;padding:24px 0;">Nothing here right now.</p>
          `}
        </div>

        <div class="sq-ass-actions">
          <button type="button" id="sq-back-to-check" class="sq-btn-secondary">Chapter check</button>
          ${typeof onBack === 'function' ? '<button type="button" id="sq-rev-back" class="sq-btn-secondary">Back</button>' : ''}
        </div>
      </div>
    `;

    container.querySelector('#sq-rev-tab-due')?.addEventListener('click', () => {
      state.revFilter = 'due';
      paint();
    });
    container.querySelector('#sq-rev-tab-done')?.addEventListener('click', () => {
      state.revFilter = 'done';
      paint();
    });
    container.querySelectorAll('.sq-complete-rev').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-rev-id');
        state.revisions = state.revisions.map((r) => (r.id === id ? { ...r, status: 'done' } : r));
        saveRevisions(state.revisions);
        paint();
      });
    });
    container.querySelector('#sq-back-to-check')?.addEventListener('click', () => {
      state.view = 'assessment';
      paint();
    });
    container.querySelector('#sq-rev-back')?.addEventListener('click', onBack);
  }

  paint();
}
