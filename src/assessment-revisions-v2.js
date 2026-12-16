/**
 * ScriptureQuest v2 — Revision
 *
 * Flow: hub → play → result.
 *  - hub:    what is due today, what is coming, free practice by book, and honest empty / loading / error states.
 *  - play:   one question at a time, pick an answer, check it, see the right answer and the KJV verse.
 *  - result: score, what happens next for each lesson, and a way back to the chapter for anything missed.
 *
 * Data comes only from revision-data-v2.js. The look is the daily quiz's own (quiz-v2.css) plus
 * revision-v2.css, so the two feel like one app. The quiz engine itself is not touched.
 * The router calls renderAssessmentAndRevisions(host, { book, onBack }); that name is kept on purpose.
 */
import { renderMascot } from './mascot.js';
import { escapeHTML, openSheet, closeSheet, toast } from './shell.js';
import { getOverview, buildSession, getVerse, recordResult, MIXED_MAX_UNITS } from './revision-data-v2.js';

/* ---------------------------------------------------------------- icons */
const ICON = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  cross: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>'
};

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const PRAISE = ['Correct!', 'Well done', 'Exactly right', 'Yes!'];
const RING_C = 2 * Math.PI * 52;
const HOUR = 3600000;
const DAY = 86400000;
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------- small helpers */
function buzz(ms = 8) {
  try { if (!reduceMotion()) navigator.vibrate?.(ms); } catch (_) { /* optional */ }
}

/** "now", "in 5 hours", "tomorrow", "in 7 days" — relative to the moment it is shown. */
function fmtIn(ts, now = Date.now()) {
  const ms = ts - now;
  if (ms <= 0) return 'now';
  if (ms < HOUR) return 'in under an hour';
  if (ms < 22 * HOUR) { const h = Math.round(ms / HOUR); return `in ${h} ${h === 1 ? 'hour' : 'hours'}`; }
  const d = Math.max(1, Math.round(ms / DAY));
  return d === 1 ? 'tomorrow' : `in ${d} days`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const chapterFromRef = (ref) => { const m = /(\d+):\d+/.exec(String(ref || '')); return m ? Number(m[1]) : 1; };

/* ---------------------------------------------------------------- main */
export function renderAssessmentAndRevisions(container, { book = '', onBack, navigate } = {}) {
  if (!container) return;

  const S = {
    stage: 'loading',
    overview: null,
    session: null,
    index: 0,
    answers: {},
    selected: null,
    checked: false,
    result: null,
    busy: false
  };

  const go = (screen, params) => (navigate || window.sqRouteV2)?.(screen, params);
  const alive = () => container.isConnected && container.querySelector('[data-sq-rv]');

  function teardown() {
    document.removeEventListener('keydown', onKey);
    closeSheet();
  }

  function mount(html, stage) {
    S.stage = stage;
    container.innerHTML = `<div class="sq-quiz sq-rv sq-rv--${stage}${stage === 'play' ? ' sq-quiz--play' : ''}" data-sq-rv>${html}</div>`;
    window.scrollTo?.(0, 0);
  }

  /* ============================================================ HUB */
  async function showHub() {
    teardown();
    mount(`
      <header class="sq-rv-head">
        ${typeof onBack === 'function' ? `<button type="button" class="sq-q-close" id="sq-rv-hub-back-btn" aria-label="Back">${ICON.back}</button>` : ''}
        <div><h1>Revision</h1><p>Keep what you’ve read fresh</p></div>
      </header>
      <div class="sq-q-skel" aria-busy="true" aria-label="Loading your reviews">
        <div class="sq-skel sq-skel--hero"></div>
        <div class="sq-skel sq-skel--row"></div>
        <div class="sq-skel sq-skel--row"></div>
      </div>`, 'loading');
    container.querySelector('#sq-rv-hub-back-btn')?.addEventListener('click', onBack);

    try {
      const overview = await getOverview();
      if (!alive()) return;
      S.overview = overview;
      paintHub();
    } catch (err) {
      if (alive()) showError('We could not load your reviews. Please try again.', { retry: showHub });
    }
  }

  function heroHtml(o) {
    const dueCount = o.due.length;
    const hasAny = o.due.length + (o.incomplete?.length || 0) + o.upcoming.length + o.mastered.length > 0;

    if (dueCount) {
      const batch = o.due.slice(0, MIXED_MAX_UNITS);
      const mins = batch.reduce((n, u) => n + u.minutes, 0);
      return `
        <section class="sq-rv-hero sq-reveal" aria-label="Today’s review">
          <div class="sq-rv-hero-mascot">${renderMascot({ size: 84, mood: 'happy' })}</div>
          <p class="sq-rv-kicker">Today’s review</p>
          <h2>${plural(dueCount, 'lesson', 'lessons')} ready</h2>
          <p class="sq-rv-hero-sub">About ${mins} min${batch.length < dueCount ? ` · starting with the ${batch.length} most overdue` : ''}</p>
          <button type="button" class="sq-btn-primary" id="sq-rv-start">Start review</button>
        </section>`;
    }
    if (hasAny) {
      return `
        <section class="sq-rv-hero sq-rv-hero--calm sq-reveal" aria-label="All caught up">
          <div class="sq-rv-hero-mascot">${renderMascot({ size: 84, mood: 'proud' })}</div>
          <h2>You’re all caught up</h2>
          <p class="sq-rv-hero-sub">${o.nextDueAt ? `Your next review is ${fmtIn(o.nextDueAt)}.` : 'Every lesson you’ve read is mastered. Wonderful.'}</p>
        </section>`;
    }
    if (navigator.onLine === false) {
      return `
        <section class="sq-rv-empty sq-reveal">
          ${renderMascot({ size: 104, mood: 'sleepy' })}
          <h2>You’re offline</h2>
          <p>Connect to the internet to load your review questions.</p>
          <button type="button" class="sq-btn-primary" id="sq-rv-retry">Try again</button>
        </section>`;
    }
    if (o.hasReading) {
      return `
        <section class="sq-rv-empty sq-reveal">
          ${renderMascot({ size: 104, mood: 'sleepy' })}
          <h2>No review questions for these books yet</h2>
          <p>Keep reading — your Day 7 and Day 30 reviews will appear here once scheduled.</p>
          <button type="button" class="sq-btn-primary" id="sq-rv-open-learn">Keep reading</button>
        </section>`;
    }
    return `
      <section class="sq-rv-empty sq-reveal">
        ${renderMascot({ size: 104, mood: 'sleepy' })}
        <h2>Nothing to review yet</h2>
        <p>Start reading a book in Learn, and its Day 7 and Day 30 reviews will be scheduled here.</p>
        <button type="button" class="sq-btn-primary" id="sq-rv-open-learn">Open Learn</button>
      </section>`;
  }

  function paintHub() {
    const o = S.overview;
    const practice = [...o.practice].sort((a, b) => (b.name === book) - (a.name === book));
    const incomplete = o.incomplete || [];

    const dueList = o.due.length ? `
      <section class="sq-rv-section sq-reveal" style="--i:1">
        <h2>Due now <small>${o.due.length}</small></h2>
        <ul class="sq-rv-list">
          ${o.due.map((u) => `
            <li><button type="button" class="sq-rv-card" data-unit="${escapeHTML(u.id)}">
              <span class="sq-rv-card-main">
                <span class="sq-rv-card-top"><span class="sq-chip is-gold">${escapeHTML(u.label)}</span></span>
                <strong>${escapeHTML(u.ref)}</strong>
                <span class="sq-rv-card-title">${escapeHTML(u.title)}</span>
                <small>${u.minutes} min</small>
              </span>
              <span class="sq-rv-chev" aria-hidden="true">${ICON.chev}</span>
            </button></li>`).join('')}
        </ul>
      </section>` : '';

    const incompleteBlock = incomplete.length ? `
      <section class="sq-rv-section sq-reveal" style="--i:2">
        <h2>Incomplete · Needs Review <small>${incomplete.length}</small></h2>
        <p class="sq-rv-hint">Missed or unpassed checkpoints stay marked incomplete. Use Practice below to strengthen what you read.</p>
        <ul class="sq-rv-rows">
          ${incomplete.map((u) => `
            <li><span><strong>${escapeHTML(u.ref)}</strong><small>${escapeHTML(u.label)}</small></span><em>${u.dueAt ? fmtIn(u.dueAt) : 'Practice'}</em></li>`).join('')}
        </ul>
      </section>` : '';

    const practiceBlock = practice.length ? `
      <section class="sq-rv-section sq-reveal" style="--i:2">
        <h2>Practice</h2>
        <p class="sq-rv-hint">Pick a book for a quick round. It never changes your review schedule.</p>
        <div class="sq-rv-chips">
          ${practice.map((p) => `<button type="button" class="sq-rv-chip" data-book="${escapeHTML(p.bookId)}">${escapeHTML(p.name)}<span>${p.units}</span></button>`).join('')}
        </div>
      </section>` : '';

    const upcomingBlock = o.upcoming.length ? `
      <section class="sq-rv-section sq-reveal" style="--i:3">
        <h2>Coming up <small>${o.upcoming.length}</small></h2>
        <ul class="sq-rv-rows">
          ${o.upcoming.slice(0, 5).map((u) => `
            <li><span><strong>${escapeHTML(u.ref)}</strong><small>${escapeHTML(u.label)}</small></span><em>${fmtIn(u.dueAt)}</em></li>`).join('')}
        </ul>
        ${o.upcoming.length > 5 ? `<p class="sq-rv-hint">+ ${o.upcoming.length - 5} more later</p>` : ''}
      </section>` : '';

    const masteredBlock = o.mastered.length ? `
      <section class="sq-rv-section sq-reveal" style="--i:4">
        <h2>Mastered <small>${o.mastered.length}</small></h2>
        <ul class="sq-rv-rows">
          ${o.mastered.slice(0, 5).map((u) => `
            <li><span><strong>${escapeHTML(u.ref)}</strong><small>${escapeHTML(u.title)}</small></span><em class="is-done">${ICON.check}</em></li>`).join('')}
        </ul>
        ${o.mastered.length > 5 ? `<p class="sq-rv-hint">+ ${o.mastered.length - 5} more mastered</p>` : ''}
      </section>` : '';

    mount(`
      <header class="sq-rv-head">
        ${typeof onBack === 'function' ? `<button type="button" class="sq-q-close" id="sq-rv-hub-back-btn" aria-label="Back">${ICON.back}</button>` : ''}
        <div><h1>Revision</h1><p>Keep what you’ve read fresh</p></div>
      </header>
      ${heroHtml(o)}
      ${dueList}${incompleteBlock}${practiceBlock}${upcomingBlock}${masteredBlock}`, 'hub');

    const $ = (s) => container.querySelector(s);
    $('#sq-rv-hub-back-btn')?.addEventListener('click', onBack);
    $('#sq-rv-start')?.addEventListener('click', (e) => begin({ mode: 'due' }, e.currentTarget));
    $('#sq-rv-open-learn')?.addEventListener('click', () => go('learn'));
    $('#sq-rv-retry')?.addEventListener('click', showHub);
    container.querySelectorAll('[data-unit]').forEach((b) => b.addEventListener('click', () => begin({ mode: 'due', unitIds: [b.dataset.unit] }, b)));
    container.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', () => begin({ mode: 'practice', bookId: b.dataset.book }, b)));
  }

  function showError(message, { retry } = {}) {
    teardown();
    mount(`
      <div class="sq-lobby sq-reveal" role="alert">
        <div class="sq-lobby-mascot">${renderMascot({ size: 104, mood: 'sleepy' })}</div>
        <h1 class="sq-lobby-title">Hmm, that didn’t work</h1>
        <p class="sq-lobby-sub">${escapeHTML(message)}</p>
        <div class="sq-lobby-actions">
          ${retry ? '<button type="button" class="sq-btn-primary" id="sq-rv-err-retry">Try again</button>' : ''}
          ${typeof onBack === 'function' ? '<button type="button" class="sq-btn-ghost" id="sq-rv-err-back-btn">Back</button>' : ''}
        </div>
      </div>`, 'error');
    container.querySelector('#sq-rv-err-retry')?.addEventListener('click', retry);
    container.querySelector('#sq-rv-err-back-btn')?.addEventListener('click', onBack);
  }

  /* ============================================================ START */
  async function begin(opts, trigger) {
    if (S.busy) return;
    S.busy = true;
    trigger?.classList.add('is-loading');
    try {
      const session = await buildSession(opts);
      if (!alive()) return;
      if (!session) {
        toast('We couldn’t load those questions. Check your connection and try again.', { type: 'error' });
        return;
      }
      S.session = session;
      S.opts = opts;
      S.index = 0;
      S.answers = {};
      beginPlay();
    } catch (_) {
      toast('Something went wrong starting your review.', { type: 'error' });
    } finally {
      S.busy = false;
      trigger?.classList?.remove('is-loading');
    }
  }

  /* ============================================================ PLAY */
  function beginPlay() {
    const { session } = S;
    mount(`
      <header class="sq-q-head">
        <button type="button" class="sq-q-close" id="sq-rv-leave-back-btn" aria-label="Leave review">${ICON.close}</button>
        <div class="sq-q-steps" id="sq-rv-steps" role="progressbar" aria-label="Review progress"
             aria-valuemin="0" aria-valuemax="${session.items.length}"></div>
      </header>
      <main class="sq-q-stage" id="sq-rv-stage"></main>
      <footer class="sq-q-foot" id="sq-rv-foot"></footer>`, 'play');

    container.querySelector('#sq-rv-leave-back-btn').addEventListener('click', confirmLeave);
    document.addEventListener('keydown', onKey);
    paintQuestion();
  }

  function paintSteps() {
    const steps = container.querySelector('#sq-rv-steps');
    if (!steps) return;
    const done = Object.keys(S.answers).length;
    steps.setAttribute('aria-valuenow', String(done));
    steps.innerHTML = S.session.items.map((_, i) => {
      const cls = i === S.index ? 'is-current' : (S.answers[i] !== undefined ? 'is-done' : '');
      return `<i class="${cls}"></i>`;
    }).join('');
  }

  function paintQuestion() {
    const { session } = S;
    const item = session.items[S.index];
    const unit = session.units[item.lessonId];
    const stage = container.querySelector('#sq-rv-stage');
    if (!item || !stage) return;

    S.selected = null;
    S.checked = false;
    paintSteps();

    stage.innerHTML = `
      <section class="sq-q-card is-enter" aria-labelledby="sq-rv-q">
        <div class="sq-q-meta">
          <span class="sq-chip">${escapeHTML(unit.bookName)}</span>
          <span class="sq-chip is-gold">${session.mode === 'practice' ? 'Practice' : escapeHTML(unit.label)}</span>
        </div>
        <p class="sq-q-count">Question ${S.index + 1} <span>of ${session.items.length}</span></p>
        <h2 class="sq-q-text" id="sq-rv-q" tabindex="-1">${escapeHTML(item.question)}</h2>
        <p class="sq-q-ref">${escapeHTML(unit.ref)}</p>
        <div class="sq-q-options" role="radiogroup" aria-labelledby="sq-rv-q">
          ${item.options.map((opt, i) => `
            <button type="button" class="sq-opt" role="radio" aria-checked="false" data-opt="${i}">
              <span class="sq-opt-key">${LETTERS[i] || i + 1}</span>
              <span class="sq-opt-label">${escapeHTML(opt)}</span>
              <span class="sq-opt-mark" aria-hidden="true"></span>
            </button>`).join('')}
        </div>
        <div class="sq-rv-note" id="sq-rv-note" aria-live="polite"></div>
      </section>`;

    stage.querySelectorAll('.sq-opt').forEach((btn) => btn.addEventListener('click', () => select(Number(btn.dataset.opt))));
    paintFoot();
    stage.querySelector('#sq-rv-q')?.focus({ preventScroll: true });
  }

  function applySelection() {
    const item = S.session.items[S.index];
    container.querySelectorAll('.sq-opt').forEach((btn) => {
      const i = Number(btn.dataset.opt);
      const on = S.selected === i;
      btn.classList.toggle('is-selected', on && !S.checked);
      btn.setAttribute('aria-checked', String(on));
      btn.disabled = S.checked;
      btn.classList.toggle('is-correct', S.checked && i === item.answer);
      btn.classList.toggle('is-wrong', S.checked && on && i !== item.answer);
    });
  }

  function paintFoot() {
    const foot = container.querySelector('#sq-rv-foot');
    if (!foot) return;
    const last = S.index === S.session.items.length - 1;
    if (S.checked) {
      foot.innerHTML = `<button type="button" class="sq-btn-primary" id="sq-rv-next">${last ? 'See results' : 'Continue'}</button>`;
    } else {
      const has = S.selected !== null;
      foot.innerHTML = `<button type="button" class="sq-btn-primary" id="sq-rv-next" ${has ? '' : 'disabled'}>${has ? 'Check' : 'Choose an answer'}</button>`;
    }
    foot.querySelector('#sq-rv-next')?.addEventListener('click', onNext);
  }

  function select(i) {
    if (S.stage !== 'play' || S.checked) return;
    S.selected = i;
    buzz();
    applySelection();
    paintFoot();
  }

  function onNext() {
    if (S.stage !== 'play') return;
    if (!S.checked) { if (S.selected !== null) check(); return; }
    if (S.index >= S.session.items.length - 1) { finish(); return; }
    S.index += 1;
    paintQuestion();
  }

  function check() {
    const item = S.session.items[S.index];
    const at = S.index;
    S.checked = true;
    S.answers[at] = S.selected;
    const right = S.selected === item.answer;
    buzz(right ? 12 : 30);
    applySelection();
    paintSteps();

    const note = container.querySelector('#sq-rv-note');
    if (note) {
      note.innerHTML = `
        <div class="sq-feedback ${right ? 'is-right' : 'is-wrong'}" role="status">
          <div class="sq-feedback-head">
            <span class="sq-feedback-ico">${right ? ICON.check : ICON.cross}</span>
            <strong>${right ? PRAISE[at % PRAISE.length] : 'Not quite'}</strong>
          </div>
          ${right ? '' : `<p>The answer is <b>${escapeHTML(item.options[item.answer])}</b>.</p>`}
          <div class="sq-rv-verse" id="sq-rv-verse"><small>${escapeHTML(item.ref)}</small></div>
        </div>`;
      note.scrollIntoView?.({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' });
    }
    paintFoot();

    // The verse arrives a moment later; ignore it if the learner has already moved on.
    getVerse(item.bookId, item.ref).then((v) => {
      const box = container.querySelector('#sq-rv-verse');
      if (!v || !box || S.index !== at || S.stage !== 'play') return;
      box.innerHTML = `<blockquote>“${escapeHTML(v.text)}”</blockquote><small>${escapeHTML(v.ref)} · KJV</small>`;
    }).catch(() => { /* the reference alone is fine */ });
  }

  function onKey(e) {
    if (S.stage !== 'play' || document.getElementById('sq-sheet-root')) return;
    const k = e.key.toLowerCase();
    const letter = ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(k);
    const num = Number(k) - 1;
    const pick = letter >= 0 ? letter : (num >= 0 && num < 6 ? num : -1);
    const count = container.querySelectorAll('.sq-opt').length;
    if (pick >= 0 && pick < count) { select(pick); return; }
    if (k === 'enter' && e.target?.tagName !== 'BUTTON') onNext();
  }

  function confirmLeave() {
    openSheet(`
      <h3 class="sq-sheet-title">Leave this review?</h3>
      <p class="sq-sheet-text">Your answers so far won’t be saved, and the lesson will stay due so you can try again.</p>
      <div class="sq-sheet-actions">
        <button type="button" class="sq-btn-primary" id="sq-rv-stay">Keep going</button>
        <button type="button" class="sq-btn-ghost sq-btn-ghost--danger" id="sq-rv-leave">Leave review</button>
      </div>`, {
      label: 'Leave review?',
      onMount: (sheet) => {
        sheet.querySelector('#sq-rv-stay')?.addEventListener('click', closeSheet);
        sheet.querySelector('#sq-rv-leave')?.addEventListener('click', () => { closeSheet(); showHub(); });
      }
    });
  }

  /* ============================================================ RESULT */
  async function finish() {
    try {
      S.result = await recordResult(S.session, S.answers);
    } catch (_) {
      showError('We couldn’t save your result. Please try again.', { retry: showHub });
      return;
    }
    document.removeEventListener('keydown', onKey);
    paintResult();
  }

  function unitResultHtml(r, mode) {
    const missed = r.correct < r.total;
    let next = '';
    if (mode === 'due') {
      if (r.mastered) next = '<p class="sq-rv-res-next is-good">Completed! Both Day 7 and Day 30 milestones passed.</p>';
      else if (r.incompleteNeedsReview) next = `<p class="sq-rv-res-next">Incomplete / Needs Review.${r.nextDueAt ? ` Your Day 30 checkpoint stays scheduled ${fmtIn(r.nextDueAt)}.` : ' You can use unscheduled Practice any time.'}</p>`;
      else if (r.passed && r.nextDueAt) next = `<p class="sq-rv-res-next is-good">Next: ${escapeHTML(r.nextLabel)} ${fmtIn(r.nextDueAt)}</p>`;
    }
    const takeaways = (r.takeaways || []).slice(0, 3);
    const look = missed ? `
      <div class="sq-rv-look">
        <h4>Worth another look</h4>
        ${takeaways.length ? `<ul>${takeaways.map((t) => `<li>${escapeHTML(t)}</li>`).join('')}</ul>` : ''}
        <button type="button" class="sq-btn-secondary" data-reread="${escapeHTML(r.bookId)}" data-chapter="${chapterFromRef(r.ref)}">Reread ${escapeHTML(r.ref)}</button>
      </div>` : '';
    return `
      <article class="sq-rv-res">
        <div class="sq-rv-res-top">
          <div><strong>${escapeHTML(r.ref)}</strong><span>${escapeHTML(r.title)}</span></div>
          <b class="sq-rv-score ${r.passed ? 'is-pass' : 'is-miss'}">${r.correct}/${r.total}</b>
        </div>
        ${next}${look}
      </article>`;
  }

  function paintResult() {
    const r = S.result;
    const pct = r.pct;
    const tier = pct >= 80 ? { t: 'Well done', s: 'These lessons are staying with you.', m: 'proud' }
      : pct >= 60 ? { t: 'Good review', s: 'Most of it is sticking. A quick look at the rest will help.', m: 'happy' }
        : { t: 'Keep at it', s: 'Reviewing is how it sticks. There’s no hurry.', m: 'happy' };
    const more = S.session.remainingDue || 0;
    const practice = r.mode === 'practice';

    mount(`
      <div class="sq-result">
        <section class="sq-r-hero sq-reveal">
          <div class="sq-r-ring" role="img" aria-label="${r.correct} of ${r.total} correct">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle class="sq-r-ring-bg" cx="60" cy="60" r="52"/>
              <circle class="sq-r-ring-fg" id="sq-rv-ring" cx="60" cy="60" r="52" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}"/>
            </svg>
            <div class="sq-r-ring-center"><strong>${r.correct}</strong><small>of ${r.total}</small></div>
          </div>
          <h1 class="sq-r-title">${tier.t}</h1>
          <p class="sq-r-sub">${tier.s}</p>
        </section>

        <section class="sq-rv-results sq-reveal" style="--i:1">
          ${r.results.map((u) => unitResultHtml(u, r.mode)).join('')}
          ${practice ? '<p class="sq-rv-hint sq-rv-hint--center">Practice rounds don’t change your review schedule.</p>' : ''}
        </section>

        <div class="sq-r-actions sq-reveal" style="--i:2">
          ${practice
    ? '<button type="button" class="sq-btn-primary" id="sq-rv-again">Practice again</button><button type="button" class="sq-btn-ghost" id="sq-rv-back-to-revision-back-btn">Back to Revision</button>'
    : (more > 0
      ? `<button type="button" class="sq-btn-primary" id="sq-rv-again">Keep going · ${more} more due</button><button type="button" class="sq-btn-ghost" id="sq-rv-back-to-revision-back-btn">Back to Revision</button>`
      : '<button type="button" class="sq-btn-primary" id="sq-rv-back-to-revision-back-btn">Back to Revision</button>')}
        </div>
      </div>`, 'result');

    const ring = container.querySelector('#sq-rv-ring');
    if (ring) {
      const target = RING_C * (1 - pct / 100);
      if (reduceMotion()) ring.style.strokeDashoffset = String(target);
      else requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = String(target); }));
    }

    container.querySelector('#sq-rv-back-to-revision-back-btn')?.addEventListener('click', showHub);
    container.querySelector('#sq-rv-again')?.addEventListener('click', (e) => begin(practice ? S.opts : { mode: 'due' }, e.currentTarget));
    container.querySelectorAll('[data-reread]').forEach((b) => b.addEventListener('click', () => go('learn', { book: b.dataset.reread, chapter: Number(b.dataset.chapter) || 1 })));
  }

  showHub();
}