/**
 * ScriptureQuest v2 — Home
 *
 * Real data: userStats (streak, XP, level) from the store, today's quiz status via the
 * quiz data layer, weekly rank from the leaderboard cache, reading progress from the shell.
 * Paints immediately from what is available, then fills in async data without re-animating.
 */
import { renderMascot } from './mascot.js';
import {
  getReadingSummary, openNotifications, openStreakSheet, refreshBellDots, escapeHTML
} from './shell.js';
import { getCurrentUser, getUserProfile, getUserStats, subscribe, getLeaderboardCache } from './state/store.js';
import { fetchLeaderboard, getUserRank } from './services/leaderboard.service.js';
import { loadLobbyState } from './quiz-data-v2.js';
import { myAvatarHTML } from './avatar-store-v2.js';
import { MAX_QUIZZES_PER_DAY } from './utils/constants.js';
import { getWeekEnd } from './leaderboard-v2.js';
import { ensureWeekEpochLoaded } from './utils/week.js';
import { isDemo, demoLeaderboard } from './demo-v2.js';

const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const num = (n) => Number(n || 0).toLocaleString();

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function firstNameOf(user, profile) {
  const full = profile?.displayName || user?.displayName || '';
  return String(full).trim().split(/\s+/)[0] || '';
}

function untilReset(nextQuizTime) {
  if (nextQuizTime) {
    const target = nextQuizTime instanceof Date ? nextQuizTime.getTime() : new Date(nextQuizTime).getTime();
    if (Number.isFinite(target)) {
      const m = Math.max(1, Math.floor((target - Date.now()) / 60000));
      return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
    }
  }
  const n = new Date();
  const end = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  const m = Math.max(1, Math.floor((end - n) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

function weekLeft() {
  const m = Math.max(1, Math.floor((getWeekEnd() - Date.now()) / 60000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m % 60}m` : `${m}m`;
}

export function renderHomeDashboard(container, { navigate, offline = (typeof navigator !== 'undefined' ? !navigator.onLine : false) } = {}) {
  if (!container) return;

  const go = (screen, params) => {
    if (typeof navigate === 'function') navigate(screen, params);
    else if (typeof window.showScreen === 'function') window.showScreen(screen);
  };

  const S = { limit: null, resume: null, rank: null, entry: null, aboveGap: null, loaded: false, first: true };
  const alive = () => container.isConnected && container.querySelector('[data-sq-hm]');
  let unsub = null;

  /* ------------------------------------------------ offline */
  if (offline) {
    container.innerHTML = `
      <div class="sq-hm sq-hm-offline" data-sq-hm>
        <div class="sq-hm-off-card">
          ${renderMascot({ size: 110, mood: 'sleepy' })}
          <h1>You’re offline</h1>
          <p>You can still read your saved passage. Everything else syncs when you’re back online.</p>
          <button type="button" class="sq-btn-primary" id="sq-hm-read">Continue reading</button>
          <button type="button" class="sq-btn-secondary" id="sq-hm-retry">Try again</button>
        </div>
      </div>`;
    container.querySelector('#sq-hm-read')?.addEventListener('click', () => go('learn', { resume: true }));
    container.querySelector('#sq-hm-retry')?.addEventListener('click', () =>
      renderHomeDashboard(container, { navigate, offline: !navigator.onLine }));
    return;
  }

  /* ------------------------------------------------ pieces */
  function quizCard() {
    const { limit, resume, loaded } = S;
    const blocked = Boolean(limit?.blocked) && !resume;
    const left = limit ? (limit.blocked ? 0 : (limit.remaining ?? MAX_QUIZZES_PER_DAY)) : null;

    let title = 'Daily Quiz';
    let sub = loaded ? '' : 'Checking today’s attempts…';
    let cta = 'Start quiz';
    if (resume) { sub = `Question ${resume.index + 1} of ${resume.questions.length} — pick up where you left off`; cta = 'Resume quiz'; }
    else if (blocked) { sub = `Today’s quiz is done. Next one in ${untilReset(limit?.nextQuizTime)}.`; cta = 'See details'; title = 'All done for today'; }
    else if (left !== null) { sub = left > 0 ? '1 quiz left today · 15 questions' : 'Today’s quiz is done · 15 questions'; }

    const dots = left === null ? '' : `<span class="sq-hm-dots" aria-hidden="true">${
      Array.from({ length: MAX_QUIZZES_PER_DAY }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</span>`;

    // Completed state: soft 💤 / 😴 emerge from the card (overflow clips them to the card).
    const sleepFx = blocked
      ? `<span class="sq-hm-sleep" aria-hidden="true"><i>💤</i><i>💤</i><i>😴</i></span>`
      : '';

    return `
      <section class="sq-hm-quiz sq-hm-in ${blocked ? 'is-done' : ''}" style="--d:1" aria-label="Daily quiz">
        ${sleepFx}
        <div class="sq-hm-quiz-body">
          <div class="sq-hm-quiz-text">
            <small>${blocked ? 'Come back tomorrow' : 'Today’s challenge'}</small>
            <h2>${title}</h2>
            <p>${escapeHTML(sub)}</p>
            ${dots}
          </div>
          <div class="sq-hm-quiz-art" aria-hidden="true">${renderMascot({ size: 92, mood: blocked ? 'sleepy' : 'proud' })}</div>
        </div>
        <button type="button" class="sq-hm-quiz-cta" id="sq-hm-quiz">${cta}${CHEV}</button>
      </section>`;
  }

  function streakCard(stats) {
    const streak = Number(stats?.currentStreak || 0);
    const takenToday = S.limit ? (S.limit.blocked || (S.limit.remaining ?? MAX_QUIZZES_PER_DAY) < MAX_QUIZZES_PER_DAY) : false;
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, k) => {
      const i = 6 - k; // i = days ago; rightmost is today
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const filled = takenToday ? i < streak : (i >= 1 && i <= streak);
      const isToday = i === 0;
      return `<li class="${filled ? 'is-on' : ''} ${isToday ? 'is-today' : ''}" aria-label="${DAY_LETTERS[d.getDay()]}${filled ? ', completed' : ''}">
        <span>${filled ? '✓' : ''}</span><small>${DAY_LETTERS[d.getDay()]}</small></li>`;
    }).join('');

    const msg = streak === 0 ? 'Take a quiz today to start your streak.'
      : takenToday ? 'Today is done — your streak is safe.'
      : 'Finish a quiz today to keep it going.';

    // Animated fire border via CSS on .sq-hm-streak (thin moving glow).
    return `
      <button type="button" class="sq-hm-card sq-hm-streak sq-hm-in has-fire-edge" style="--d:2" id="sq-hm-streak-card" aria-label="Open streak details">
        <span class="sq-hm-fire-edge" aria-hidden="true"></span>
        <div class="sq-hm-streak-inner">
          <div class="sq-hm-streak-top">
            <span class="sq-hm-flame" aria-hidden="true">🔥</span>
            <div><strong>${streak}-day streak</strong><span>${msg}</span></div>
          </div>
          <ol class="sq-hm-week">${days}</ol>
        </div>
      </button>`;
  }

  function readingCard() {
    const r = getReadingSummary();
    const pct = Math.max(0, Math.min(100, Number(r.pct) || 0));
    // Oil-lamp marker sits at the current progress position along the bar.
    return `
      <section class="sq-hm-card sq-hm-read sq-hm-in" style="--d:3" aria-label="Continue reading">
        <div class="sq-hm-read-head">
          <div><small>Your reading</small><h3>${escapeHTML(r.book)}</h3></div>
          <span class="sq-hm-pct">${pct}%</span>
        </div>
        <div class="sq-hm-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
          <span class="sq-hm-prog-fill" style="width:${pct}%"></span>
          <span class="sq-hm-prog-marker" style="left:${pct}%" aria-hidden="true" title="Your place in the book">
            <span class="sq-hm-lamp">🪔</span>
          </span>
        </div>
        <p>Chapter ${r.day} of ${r.total}</p>
        <div class="sq-hm-read-actions">
          <button type="button" class="sq-btn-primary" id="sq-hm-read">Continue reading</button>
          <button type="button" class="sq-btn-secondary" id="sq-hm-review">Review</button>
        </div>
      </section>`;
  }

  function rankCard() {
    const { rank, entry, aboveGap } = S;
    let big; let line;
    if (!S.loaded) { big = '…'; line = 'Loading this week’s race'; }
    else if (rank) {
      big = `#${rank}`;
      line = rank === 1 ? 'You’re leading this week'
        : aboveGap ? `${num(aboveGap)} XP to move up` : 'Keep climbing';
    } else { big = '—'; line = 'Take a quiz to join this week’s race'; }
    return `
      <button type="button" class="sq-hm-card sq-hm-rank sq-hm-in" style="--d:4" id="sq-hm-rank" aria-label="Open leaderboard">
        <div class="sq-hm-rank-main">
          <small>Weekly rank</small>
          <div class="sq-hm-rank-row"><strong>${big}</strong><span>${entry ? `${num(entry.points)} XP this week` : ''}</span></div>
          <p>${line}</p>
        </div>
        <span class="sq-hm-rank-go" aria-hidden="true">${CHEV}</span>
      </button>`;
  }

  /* ------------------------------------------------ paint */
  function paint() {
    const user = getCurrentUser();
    const profile = getUserProfile();
    const stats = getUserStats();
    const name = firstNameOf(user, profile);
    const streak = Number(stats?.currentStreak || 0);
    const xp = Number(stats?.totalXp || 0);
    const level = Number(stats?.level || 1);

    container.innerHTML = `
      <div class="sq-hm ${S.first ? 'is-first' : ''}" data-sq-hm>
        <header class="sq-hm-top sq-hm-in">
          <button type="button" id="sq-hm-avatar" class="sq-hm-avatar" aria-label="Open profile">${myAvatarHTML({ size: 48 })}</button>
          <div class="sq-hm-hello">
            <small>${greeting()}</small>
            <h1>${name ? escapeHTML(name) : 'Welcome back'}</h1>
          </div>
          <button type="button" id="sq-hm-bell" class="sq-hm-bell" aria-label="Notifications">${BELL}<span class="sq-bell-dot sq-hidden" data-sq-bell-dot></span></button>
        </header>

        <ul class="sq-hm-chips sq-hm-in" style="--d:0" aria-label="Your stats">
          <li><button type="button" id="sq-hm-streak" aria-label="${streak} day streak">🔥 <b>${streak}</b> <span>day streak</span></button></li>
          <li><span>⭐ <b>${num(xp)}</b> <span>XP</span></span></li>
          <li><span>🎖️ <span>Level</span> <b>${level}</b></span></li>
        </ul>

        ${quizCard()}
        ${streakCard(stats)}
        ${readingCard()}
        ${rankCard()}
      </div>`;
    S.first = false;
    refreshBellDots();
    bind(streak);
  }

  function bind(streak) {
    const q = (s) => container.querySelector(s);
    q('#sq-hm-avatar')?.addEventListener('click', () => go('profile'));
    q('#sq-hm-bell')?.addEventListener('click', () => openNotifications());
    q('#sq-hm-streak')?.addEventListener('click', () => openStreakSheet(streak));
    q('#sq-hm-streak-card')?.addEventListener('click', () => openStreakSheet(streak));
    q('#sq-hm-quiz')?.addEventListener('click', () => go('quiz'));
    q('#sq-hm-read')?.addEventListener('click', () => go('learn', { resume: true }));
    q('#sq-hm-review')?.addEventListener('click', () => go('revisions'));
    q('#sq-hm-rank')?.addEventListener('click', () => go('ranks'));
  }

  /* ------------------------------------------------ data */
  async function load() {
    // Week id depends on the admin-configured epoch: load it before reading the board.
    if (!isDemo()) await Promise.resolve(ensureWeekEpochLoaded()).catch(() => {});
    const [lobby, entries] = await Promise.allSettled([loadLobbyState(), isDemo() ? Promise.resolve(demoLeaderboard()) : fetchLeaderboard()]);
    if (!alive()) return;
    if (lobby.status === 'fulfilled') { S.limit = lobby.value.limit; S.resume = lobby.value.resume; }
    const list = entries.status === 'fulfilled' ? entries.value : (getLeaderboardCache()?.entries || []);
    const uid = getCurrentUser()?.uid;
    const rank = uid ? getUserRank(list, uid) : null;
    S.rank = rank;
    S.entry = rank ? list[rank - 1] : null;
    S.aboveGap = rank && rank > 1 ? (list[rank - 2].points - S.entry.points + 1) : null;
    S.loaded = true;
    paint();
  }

  paint();
  load();

  // Stats arrive asynchronously after sign-in; refresh when they do.
  unsub = subscribe('auth', () => {
    if (!alive()) { unsub?.(); return; }
    paint();
  });
  const onAvatar = () => {
    if (!alive()) { window.removeEventListener('sq:avatar-changed', onAvatar); return; }
    paint();
  };
  window.addEventListener('sq:avatar-changed', onAvatar);
}
