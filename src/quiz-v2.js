/**
 * ScriptureQuest v2 — Daily Quiz
 *
 * Flow: lobby → play → submitting → result.
 * Data comes only from quiz-data-v2.js (server-authoritative sessions, daily limit, resume).
 * Mobile-first: one question per screen, big touch targets, sticky action bar.
 */
import { renderMascot } from './mascot.js';
import { escapeHTML, openSheet, closeSheet, toast, renderStreakUnlockScreen } from './shell.js';
import {
  TOTAL_QUESTIONS, QUIZ_DURATION_SECS, MAX_QUIZZES_PER_DAY,
  INSTANT_FEEDBACK_AVAILABLE, revealAnswer,
  loadLobbyState, startSession, persistProgress, submitAnswers,
  discardSession, getAttemptsLeft
} from './quiz-data-v2.js';

/* ---------------------------------------------------------------- icons */
const ICON = {
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  cross: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>'
};

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const RING_C = 2 * Math.PI * 52;
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------- utils */
function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function prettyLabel(v = '') {
  return String(v).replace(/_/g, ' ').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

function diffClass(d = '') {
  const k = String(d).toLowerCase();
  if (k === 'easy') return 'is-easy';
  if (k === 'medium') return 'is-mid';
  return 'is-hard';
}

function buzz(ms = 8) {
  try { if (!reduceMotion()) navigator.vibrate?.(ms); } catch (_) { /* optional */ }
}

function countUp(el, to, { duration = 900, suffix = '', prefix = '' } = {}) {
  if (!el) return;
  const fmt = (n) => `${prefix}${Math.round(n).toLocaleString()}${suffix}`;
  if (reduceMotion() || !to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------------------------------------------------------------- main */
export function renderDailyQuizRunner(container, { onFinish } = {}) {
  if (!container) return;

  const S = {
    stage: 'loading',
    session: null,
    selected: null,
    revealed: null,
    limit: null,
    resume: null,
    error: '',
    result: null,
    timerId: null,
    busy: false
  };

  const done = (payload = {}) => {
    teardown();
    if (typeof onFinish === 'function') onFinish(payload);
  };

  const alive = () => container.isConnected && container.querySelector('[data-sq-quiz]');

  function teardown() {
    clearInterval(S.timerId);
    S.timerId = null;
    document.removeEventListener('keydown', onKey);
    window.__sqQuizActive = false;
    closeSheet();
  }

  function mount(html, stage) {
    S.stage = stage;
    container.innerHTML = `<div class="sq-quiz sq-quiz--${stage}" data-sq-quiz>${html}</div>`;
    window.scrollTo(0, 0);
  }

  /* ============================================================ LOBBY */
  async function showLobby() {
    teardown();
    mount(`
      <div class="sq-q-skel" aria-busy="true" aria-label="Loading quiz">
        <div class="sq-skel sq-skel--hero"></div>
        <div class="sq-skel sq-skel--row"></div>
        <div class="sq-skel sq-skel--btn"></div>
      </div>`, 'loading');

    if (navigator.onLine === false) {
      showError('You appear to be offline. Connect to the internet to take the daily quiz.', { retry: showLobby, lobby: true });
      return;
    }

    try {
      const { limit, resume } = await loadLobbyState();
      if (!alive()) return;
      S.limit = limit;
      S.resume = resume;
      paintLobby();
    } catch (err) {
      if (alive()) showError(err?.message || 'We could not load your quiz. Please try again.', { retry: showLobby, lobby: true });
    }
  }

  function attemptsDots(left) {
    return Array.from({ length: MAX_QUIZZES_PER_DAY }, (_, i) =>
      `<span class="sq-dot ${i < left ? 'is-on' : ''}"></span>`).join('');
  }

  function paintLobby() {
    const { limit, resume } = S;
    const left = limit?.blocked ? 0 : (limit?.remaining ?? MAX_QUIZZES_PER_DAY);

    if (limit?.blocked && !resume) {
      mount(`
        <div class="sq-lobby sq-reveal">
          <div class="sq-lobby-mascot">${renderMascot({ size: 120, mood: 'sleepy' })}</div>
          <h1 class="sq-lobby-title">You’re all done for today</h1>
          <p class="sq-lobby-sub">Today’s quiz is complete. Rest well — your next one unlocks at midnight.</p>
          <div class="sq-countdown" role="timer" aria-label="Time until next quiz">
            <span class="sq-countdown-label">Next quiz in</span>
            <span class="sq-countdown-time" id="sq-lobby-countdown">--:--:--</span>
          </div>
          <div class="sq-lobby-actions">
            <button type="button" class="sq-btn-primary" id="sq-quiz-home">Back to home</button>
          </div>
        </div>`, 'lobby');
      const target = limit.nextQuizTime ? new Date(limit.nextQuizTime).getTime() : 0;
      const el = container.querySelector('#sq-lobby-countdown');
      const tick = () => {
        if (!alive() || !el) { clearInterval(S.timerId); return; }
        const ms = target - Date.now();
        el.textContent = ms > 0 ? fmtCountdown(ms) : 'Ready now';
        if (ms <= 0) { clearInterval(S.timerId); showLobby(); }
      };
      tick();
      S.timerId = setInterval(tick, 1000);
      container.querySelector('#sq-quiz-home')?.addEventListener('click', () => done({ limited: true }));
      return;
    }

    const resumeBlock = resume ? `
      <div class="sq-resume sq-reveal" style="--i:2">
        <div class="sq-resume-text">
          <strong>Quiz in progress</strong>
          <span>Question ${resume.index + 1} of ${resume.questions.length} · <span id="sq-resume-time">${fmtClock(resume.deadline - Date.now())}</span> left</span>
        </div>
      </div>` : '';

    mount(`
      <div class="sq-lobby">
        <div class="sq-lobby-mascot sq-reveal">${renderMascot({ size: 120, mood: 'happy' })}</div>
        <h1 class="sq-lobby-title sq-reveal" style="--i:1">Daily Quiz</h1>
        <p class="sq-lobby-sub sq-reveal" style="--i:1">Test what you’ve read. Earn XP and keep your streak alive.</p>

        <ul class="sq-facts sq-reveal" style="--i:2" aria-label="Quiz details">
          <li><span class="sq-fact-ico">${ICON.list}</span><strong>${TOTAL_QUESTIONS}</strong><small>Questions</small></li>
          <li><span class="sq-fact-ico">${ICON.clock}</span><strong>${fmtClock(QUIZ_DURATION_SECS * 1000)}</strong><small>Minutes</small></li>
          <li><span class="sq-fact-ico">${ICON.bolt}</span><strong>XP</strong><small>Per correct</small></li>
        </ul>

        ${resumeBlock}

        <div class="sq-attempts sq-reveal" style="--i:3">
          <div class="sq-dots" aria-hidden="true">${attemptsDots(left)}</div>
          <span>${left > 0 ? '1 quiz available today' : 'No quiz left today'}</span>
        </div>

        <div class="sq-lobby-actions sq-reveal" style="--i:3">
          <button type="button" class="sq-btn-primary" id="sq-quiz-start">${resume ? 'Resume quiz' : 'Start quiz'}</button>
          <button type="button" class="sq-q-ghost" id="sq-quiz-home">Not now</button>
        </div>
        <p class="sq-inline-error sq-hidden" id="sq-lobby-error" role="alert"></p>
      </div>`, 'lobby');

    container.querySelector('#sq-quiz-home')?.addEventListener('click', () => done({ left: true }));
    container.querySelector('#sq-quiz-start')?.addEventListener('click', onStart);
  }

  async function onStart(e) {
    if (S.busy) return;
    const btn = e.currentTarget;
    const errEl = container.querySelector('#sq-lobby-error');
    errEl?.classList.add('sq-hidden');

    if (S.resume) {
      S.session = S.resume;
      beginPlay();
      return;
    }

    S.busy = true;
    btn.disabled = true;
    btn.classList.add('is-loading');
    btn.textContent = 'Getting your questions…';
    try {
      S.session = await startSession();
      if (!alive()) return;
      beginPlay();
    } catch (err) {
      btn.disabled = false;
      btn.classList.remove('is-loading');
      btn.textContent = 'Start quiz';
      if (errEl) { errEl.textContent = err?.message || 'Could not start the quiz. Please try again.'; errEl.classList.remove('sq-hidden'); }
    } finally {
      S.busy = false;
    }
  }

  /* ============================================================ PLAY */
  function beginPlay() {
    clearInterval(S.timerId);
    window.__sqQuizActive = true;
    const { session } = S;
    S.selected = session.answers[session.index] ?? null;
    S.revealed = null;

    mount(`
      <header class="sq-q-head">
        <button type="button" class="sq-q-close" id="sq-quiz-back-btn" aria-label="Leave quiz">${ICON.close}</button>
        <div class="sq-q-steps" id="sq-q-steps" role="progressbar" aria-label="Quiz progress"
             aria-valuemin="0" aria-valuemax="${session.questions.length}"></div>
        <div class="sq-q-timer" id="sq-q-timer" role="timer">${ICON.clock}<span id="sq-q-time">--:--</span></div>
      </header>
      <main class="sq-q-stage" id="sq-q-stage"></main>
      <footer class="sq-q-foot" id="sq-q-foot"></footer>`, 'play');

    container.querySelector('#sq-quiz-back-btn').addEventListener('click', confirmLeave);
    document.addEventListener('keydown', onKey);
    paintQuestion('in');
    tick();
    S.timerId = setInterval(tick, 250);
  }

  function tick() {
    if (!alive()) { teardown(); return; }
    if (S.stage !== 'play' || S.finishing) return;
    const ms = S.session.deadline - Date.now();
    const timer = container.querySelector('#sq-q-timer');
    const label = container.querySelector('#sq-q-time');
    if (label) label.textContent = fmtClock(Math.max(0, ms));
    timer?.classList.toggle('is-warn', ms <= 30000 && ms > 10000);
    timer?.classList.toggle('is-danger', ms <= 10000);
    if (ms <= 0) {
      toast('Time’s up — scoring your answers');
      finish({ timedOut: true });
    }
  }

  function paintSteps() {
    const { session } = S;
    const steps = container.querySelector('#sq-q-steps');
    if (!steps) return;
    steps.setAttribute('aria-valuenow', String(Object.keys(session.answers).length));
    steps.innerHTML = session.questions.map((_, i) => {
      const cls = i === session.index ? 'is-current' : (session.answers[i] !== undefined ? 'is-done' : '');
      return `<i class="${cls}"></i>`;
    }).join('');
  }

  function paintQuestion(dir = 'in') {
    const { session } = S;
    const q = session.questions[session.index];
    const stage = container.querySelector('#sq-q-stage');
    if (!q || !stage) return;

    paintSteps();
    const options = Array.isArray(q.options) ? q.options : [];

    stage.innerHTML = `
      <section class="sq-q-card ${dir === 'in' ? 'is-enter' : ''}" aria-labelledby="sq-q-text">
        <div class="sq-q-meta">
          ${q.category ? `<span class="sq-chip">${escapeHTML(prettyLabel(q.category))}</span>` : ''}
          ${q.difficulty ? `<span class="sq-chip ${diffClass(q.difficulty)}">${escapeHTML(prettyLabel(q.difficulty))}</span>` : ''}
        </div>
        <p class="sq-q-count">Question ${session.index + 1} <span>of ${session.questions.length}</span></p>
        <h2 class="sq-q-text" id="sq-q-text" tabindex="-1">${escapeHTML(q.question || '')}</h2>
        ${q.verseReference ? `<p class="sq-q-ref">${escapeHTML(q.verseReference)}</p>` : ''}
        <div class="sq-q-options" role="radiogroup" aria-labelledby="sq-q-text">
          ${options.map((opt, i) => `
            <button type="button" class="sq-opt" role="radio" aria-checked="false" data-opt="${i}">
              <span class="sq-opt-key">${LETTERS[i] || i + 1}</span>
              <span class="sq-opt-label">${escapeHTML(opt)}</span>
              <span class="sq-opt-mark" aria-hidden="true"></span>
            </button>`).join('')}
        </div>
      </section>`;

    stage.querySelectorAll('.sq-opt').forEach((btn) => {
      btn.addEventListener('click', () => select(Number(btn.dataset.opt)));
    });
    applySelection();
    paintFoot();
    stage.querySelector('#sq-q-text')?.focus({ preventScroll: true });
  }

  function applySelection() {
    container.querySelectorAll('.sq-opt').forEach((btn) => {
      const i = Number(btn.dataset.opt);
      const on = S.selected === i;
      btn.classList.toggle('is-selected', on);
      btn.setAttribute('aria-checked', String(on));
      btn.disabled = Boolean(S.revealed);
      const r = S.revealed;
      btn.classList.toggle('is-correct', Boolean(r) && i === r.correctIndex);
      btn.classList.toggle('is-wrong', Boolean(r) && on && !r.correct);
    });
  }

  function paintFoot() {
    const foot = container.querySelector('#sq-q-foot');
    if (!foot) return;
    const { session } = S;
    const last = session.index === session.questions.length - 1;
    const r = S.revealed;

    if (r) {
      foot.innerHTML = `
        <div class="sq-feedback ${r.correct ? 'is-right' : 'is-wrong'}" role="status" aria-live="polite">
          <div class="sq-feedback-head">
            <span class="sq-feedback-ico">${r.correct ? ICON.check : ICON.cross}</span>
            <strong>${r.correct ? 'Correct!' : 'Not quite'}</strong>
          </div>
          ${r.explanation ? `<p>${escapeHTML(r.explanation)}</p>` : ''}
          ${r.verse ? `<small>${escapeHTML(r.verse)}</small>` : ''}
          <button type="button" class="sq-btn-primary" id="sq-q-next">${last ? 'Finish quiz' : 'Continue'}</button>
        </div>`;
    } else {
      const has = S.selected !== null;
      const label = INSTANT_FEEDBACK_AVAILABLE ? 'Check answer' : (last ? 'Finish quiz' : 'Next');
      const canBack = session.index > 0;
      foot.innerHTML = `
        <button type="button" class="sq-btn-primary" id="sq-q-next" ${has ? '' : 'disabled'}>${has ? label : 'Choose an answer'}</button>
        ${canBack ? '<button type="button" class="sq-q-ghost" id="sq-q-back">Back</button>' : ''}`;
    }
    foot.querySelector('#sq-q-next')?.addEventListener('click', onNext);
    foot.querySelector('#sq-q-back')?.addEventListener('click', onBack);
  }

  function select(i) {
    if (S.finishing || S.stage !== 'play' || S.revealed) return;
    S.selected = i;
    S.session.answers[S.session.index] = i;
    persistProgress(S.session);
    buzz();
    applySelection();
    paintSteps();
    paintFoot();

    // If the user picked an answer at the exact 00:00 instant, keep the pick and auto-submit immediately
    if (S.session.deadline - Date.now() <= 0) {
      toast('Time’s up — scoring your answers');
      finish({ timedOut: true });
    }
  }

  async function onNext() {
    if (S.busy || S.stage !== 'play') return;
    const { session } = S;
    const last = session.index === session.questions.length - 1;

    if (S.revealed) { S.revealed = null; return last ? finish() : advance(); }
    if (S.selected === null) return;

    if (INSTANT_FEEDBACK_AVAILABLE) {
      S.busy = true;
      try {
        const r = await revealAnswer(session, session.index, S.selected);
        if (r) {
          S.revealed = r;
          buzz(r.correct ? 12 : 30);
          applySelection();
          paintFoot();
          return;
        }
      } catch (_) { /* fall through: feedback is optional, never block the quiz */ }
      finally { S.busy = false; }
    }
    last ? finish() : advance();
  }

  function onBack() {
    if (S.stage !== 'play' || S.revealed) return;
    const { session } = S;
    if (session.index <= 0) return;
    session.index -= 1;
    S.selected = session.answers[session.index] ?? null;
    S.revealed = null;
    persistProgress(session);
    paintQuestion('in');
  }

  function advance() {
    const { session } = S;
    session.index += 1;
    S.selected = session.answers[session.index] ?? null;
    S.revealed = null;
    persistProgress(session);
    paintQuestion('in');
  }

  function onKey(e) {
    if (S.stage !== 'play' || document.getElementById('sq-sheet-root')) return;
    const k = e.key.toLowerCase();
    const idx = ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(k);
    const num = Number(k) - 1;
    const pick = idx >= 0 ? idx : (num >= 0 && num < 6 ? num : -1);
    const count = container.querySelectorAll('.sq-opt').length;
    if (pick >= 0 && pick < count) { select(pick); return; }
    if (k === 'enter' && e.target?.tagName !== 'BUTTON') onNext();
  }

  function confirmLeave() {
    openSheet(`
      <h3 class="sq-sheet-title">Leave the quiz?</h3>
      <p class="sq-sheet-text">Your answers are saved, but the clock keeps running. You can resume from the quiz tab until time runs out.</p>
      <div class="sq-q-sheet-actions">
        <button type="button" class="sq-btn-primary" id="sq-leave-stay">Keep going</button>
        <button type="button" class="sq-q-ghost sq-q-ghost--danger" id="sq-leave-go">Leave quiz</button>
      </div>`, {
      onMount: (sheet) => {
        sheet.querySelector('#sq-leave-stay')?.addEventListener('click', closeSheet);
        sheet.querySelector('#sq-leave-go')?.addEventListener('click', () => {
          persistProgress(S.session);
          done({ left: true });
        });
      }
    });
  }

  /* ============================================================ SUBMIT */
  async function finish({ timedOut = false } = {}) {
    if (S.finishing || S.stage === 'submitting' || S.stage === 'result') return;
    S.finishing = true;
    clearInterval(S.timerId);
    closeSheet();
    const answersSnapshot = { ...S.session.answers };
    mount(`
      <div class="sq-submitting" role="status" aria-live="polite">
        <div class="sq-spinner" aria-hidden="true"></div>
        <h2>Scoring your answers…</h2>
        <p>This only takes a moment.</p>
      </div>`, 'submitting');

    try {
      S.result = await submitAnswers({ ...S.session, answers: answersSnapshot }, { timedOut });
      if (!alive()) return;
      window.__sqQuizActive = false;
      document.removeEventListener('keydown', onKey);
      paintResult();
    } catch (err) {
      S.finishing = false;
      const msg = err?.message || 'Something went wrong while submitting.';
      const final = /already|not found|expired/i.test(msg);
      if (final) discardSession();
      showError(msg, final ? { lobby: true } : { retry: () => finish({ timedOut }) });
    }
  }

  function showError(message, { retry = null, lobby = false } = {}) {
    teardown();
    mount(`
      <div class="sq-lobby sq-reveal" role="alert">
        <div class="sq-lobby-mascot">${renderMascot({ size: 104, mood: 'sleepy' })}</div>
        <h1 class="sq-lobby-title">Hmm, that didn’t work</h1>
        <p class="sq-lobby-sub">${escapeHTML(message)}</p>
        <div class="sq-lobby-actions">
          ${retry ? '<button type="button" class="sq-btn-primary" id="sq-err-retry">Try again</button>' : ''}
          <button type="button" class="sq-q-ghost" id="sq-err-home">Back to home</button>
        </div>
      </div>`, 'error');
    container.querySelector('#sq-err-retry')?.addEventListener('click', retry || (() => {}));
    container.querySelector('#sq-err-home')?.addEventListener('click', () => done({ left: true }));
  }

  /* ============================================================ RESULT */
  function paintResult() {
    const r = S.result || {};
    const total = r.totalQuestions || S.session.questions.length;
    const score = r.score ?? 0;
    const pct = Math.round(r.percentage ?? (total ? (score / total) * 100 : 0));
    const xp = r.xpEarned ?? 0;

    const tier = pct >= 90 ? { t: 'Outstanding!', s: 'You know this inside out.', m: 'proud' }
      : pct >= 70 ? { t: 'Great work!', s: 'Your reading is clearly paying off.', m: 'happy' }
      : pct >= 50 ? { t: 'Good effort', s: 'Solid progress — each quiz builds on the last.', m: 'happy' }
      : { t: 'Keep going', s: 'Every attempt makes the Word stick a little more.', m: 'happy' };

    const bd = r.xpBreakdown || {};
    const rows = [
      ['Correct answers', bd.base], ['Accuracy bonus', bd.accuracy],
      ['Completion bonus', bd.completion], ['Streak bonus', bd.streak]
    ].filter(([, v]) => Number(v) > 0);

    const unlocks = [...(r.achievementUnlocks || []), ...(r.badgeUnlocks || [])];
    const confetti = pct >= 90 && !reduceMotion()
      ? Array.from({ length: 18 }, (_, i) =>
        `<i style="--x:${(i * 37) % 100}%;--d:${(i % 6) * 0.12}s;--c:${i % 4}"></i>`).join('')
      : '';

    mount(`
      <div class="sq-result">
        <section class="sq-r-hero sq-reveal">
          <div class="sq-confetti" aria-hidden="true">${confetti}</div>
          <div class="sq-r-ring" role="img" aria-label="Score ${score} out of ${total}">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle class="sq-r-ring-bg" cx="60" cy="60" r="52"/>
              <circle class="sq-r-ring-fg" id="sq-r-ring" cx="60" cy="60" r="52"
                      stroke-dasharray="${RING_C.toFixed(1)}" stroke-dashoffset="${RING_C.toFixed(1)}"/>
            </svg>
            <div class="sq-r-ring-center">
              <strong><span id="sq-r-score">0</span><small>/${total}</small></strong>
              <span>${pct}%</span>
            </div>
          </div>
          <h1 class="sq-r-title">${tier.t}</h1>
          <p class="sq-r-sub">${tier.s}</p>
        </section>

        <section class="sq-r-card sq-reveal" style="--i:1" aria-label="XP earned">
          <div class="sq-r-xp">
            <span class="sq-r-xp-label">XP earned</span>
            <strong class="sq-r-xp-value">+<span id="sq-r-xp">0</span></strong>
          </div>
          ${rows.length ? `<ul class="sq-r-break">${rows.map(([l, v]) =>
            `<li><span>${l}</span><b>+${Number(v).toLocaleString()}</b></li>`).join('')}</ul>` : ''}
          ${r.totalXp ? `<p class="sq-r-total">Total ${Number(r.totalXp).toLocaleString()} XP</p>` : ''}
        </section>

        ${r.leveledUp ? `
        <section class="sq-r-level sq-reveal" style="--i:2" role="status">
          <span class="sq-r-level-badge">${r.newLevel ?? ''}</span>
          <div><strong>Level up!</strong><span>You reached level ${r.newLevel ?? ''}</span></div>
        </section>` : ''}

        ${r.streak ? `
        <section class="sq-r-card sq-r-streak sq-reveal" style="--i:2">
          <span class="sq-r-flame" aria-hidden="true">🔥</span>
          <div>
            <strong>${r.streak}-day streak</strong>
            <span>${r.streakBroken ? 'A fresh start — keep it going tomorrow.' : 'Come back tomorrow to keep it alive.'}</span>
          </div>
        </section>` : ''}

        ${unlocks.length ? `
        <section class="sq-r-card sq-reveal" style="--i:3">
          <h2 class="sq-r-h">Unlocked</h2>
          <div class="sq-r-chips">${unlocks.map((u) => `<span class="sq-chip is-gold">${escapeHTML(u)}</span>`).join('')}</div>
        </section>` : ''}

        <p class="sq-r-attempts sq-reveal" style="--i:3" id="sq-r-attempts"></p>

        <div class="sq-r-actions sq-reveal" style="--i:4">
          <button type="button" class="sq-btn-primary" id="sq-r-continue">Continue</button>
        </div>
      </div>`, 'result');

    requestAnimationFrame(() => {
      const ring = container.querySelector('#sq-r-ring');
      if (ring) ring.style.strokeDashoffset = String(RING_C * (1 - Math.min(1, pct / 100)));
      countUp(container.querySelector('#sq-r-score'), score, { duration: 800 });
      countUp(container.querySelector('#sq-r-xp'), xp, { duration: 1000 });
    });

    // Result → streak unlock transition → leaderboard (issue #10).
    // Animation only plays when the submit result says a streak was earned.
    container.querySelector('#sq-r-continue')?.addEventListener('click', () => {
      showStreakUnlock({ score, total, pct, xp });
    });

    if (typeof window.sqFlushQueuedChallenges === 'function') window.sqFlushQueuedChallenges();

    getAttemptsLeft().then((left) => {
      const el = container.querySelector('#sq-r-attempts');
      if (!el || left === null) return;
      el.textContent = left > 0
        ? `${left} quiz attempt${left === 1 ? '' : 's'} left today`
        : 'That was your last quiz today — see you tomorrow!';
    });
  }

  function showStreakUnlock(payload = {}) {
    const r = S.result || {};
    const streak = Number(r.streak) || 0;
    const streakBroken = Boolean(r.streakBroken);
    // Earned only when the server/demo result reports a positive, unbroken streak.
    const earned = streak > 0 && !streakBroken;

    teardown();
    S.stage = 'streak-unlock';
    container.innerHTML = `<div class="sq-quiz sq-quiz--streak-unlock" data-sq-quiz></div>`;
    const host = container.querySelector('[data-sq-quiz]');
    renderStreakUnlockScreen(host, {
      streak,
      earned,
      streakBroken,
      onContinue: () => {
        // Prefer leaderboard; fall back to home via onFinish.
        if (typeof window.sqRouteV2 === 'function') {
          teardown();
          window.sqRouteV2('ranks', { xpGained: Number(payload.xp) || 0 });
          return; // calling done() here would jump back to home
        }
        done({ ...payload, streak, streakBroken });
      }
    });
  }

  showLobby();
}
