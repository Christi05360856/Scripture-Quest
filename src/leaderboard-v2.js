/**
 * ScriptureQuest v2 — Weekly Leaderboard
 *
 * Real data only: leaderboardWeekly/{week}/entries via leaderboard.service (live listener,
 * cache-first paint). Entry shape: { userId, displayName, points, level, streak }.
 * Layout: standing card → podium (top 3) → ranked list. (No prizes in v2.)
 */
import { getCurrentUser, getLeaderboardCache } from './state/store.js';
import { subscribeLeaderboard, unsubscribeLeaderboard } from './services/leaderboard.service.js';
import { LEADERBOARD_MAX_DISPLAY } from './utils/constants.js';
import { getNextWeekStart, ensureWeekEpochLoaded } from './utils/week.js';
import { isDemo, demoLeaderboard } from './demo-v2.js';
import { renderMascot } from './mascot.js';
import { avatarHTML } from './avatar-v2.js';
import { getMyAvatar } from './avatar-store-v2.js';
import { escapeHTML } from './shell.js';

const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const SWORDS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5L18 3h3v3l-3.5 3.5"/></svg>';
const MEDALS = ['🥇', '🥈', '🥉'];

/* ---------------------------------------------------------------- helpers */
/** When this week's board resets (admin-configurable epoch, via utils/week.js). */
export function getWeekEnd() {
  return getNextWeekStart().getTime();
}

function fmtLeft(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${Math.max(1, m)}m`;
}

const num = (n) => Number(n || 0).toLocaleString();

function avatar(entry, cls = '') {
  const px = cls === 'xl' ? 74 : cls === 'lg' ? 58 : 44;
  const mine = entry.userId && entry.userId === getCurrentUser()?.uid;
  const who = mine ? getMyAvatar() : (entry.userId || entry.displayName || 'guest');
  return `<span class="sq-lb-av ${cls}" aria-hidden="true">${avatarHTML(who, { size: px, seed: entry.userId || '' })}</span>`;
}

/* ---------------------------------------------------------------- screen */
export function renderLeaderboardScreen(container, { navigate, onChallenge } = {}) {
  if (!container) return;

  const S = { entries: [], loading: true, timeoutHit: false, timer: null, firstPaint: true };
  const alive = () => container.isConnected && container.querySelector('[data-sq-lb]');
  const myId = () => getCurrentUser()?.uid || null;

  function stop() {
    clearInterval(S.timer);
    clearTimeout(S.guard);
    unsubscribeLeaderboard();
  }

  function standing(entries) {
    const uid = myId();
    const idx = uid ? entries.findIndex((e) => e.userId === uid) : -1;
    if (idx < 0) return null;
    const me = entries[idx];
    const above = idx > 0 ? entries[idx - 1] : null;
    const below = entries[idx + 1] || null;
    return { rank: idx + 1, me, above, below };
  }

  function standingCard(entries) {
    const st = standing(entries);
    if (!st) {
      return `
        <section class="sq-lb-stand is-empty sq-lb-in">
          <div>
            <strong>${myId() ? 'You’re not on the board yet' : 'Sign in to compete'}</strong>
            <span>${myId() ? 'Finish a quiz to earn XP and join this week’s race.' : 'Sign in, then take a quiz to join the race.'}</span>
          </div>
          <button type="button" class="sq-btn-primary sq-lb-cta" id="sq-lb-go-quiz">Take a quiz</button>
        </section>`;
    }
    const { rank, me, above, below } = st;
    let line;
    let pct = 100;
    if (rank === 1) {
      line = below
        ? `You’re leading by ${num(me.points - below.points)} XP`
        : 'You’re the only one on the board — keep going!';
    } else {
      const gap = above.points - me.points + 1;
      line = `${num(gap)} XP to pass ${escapeHTML(above.displayName || 'the next player')}`;
      pct = above.points > 0 ? Math.max(4, Math.min(100, Math.round((me.points / above.points) * 100))) : 4;
    }
    return `
      <section class="sq-lb-stand sq-lb-in">
        <div class="sq-lb-stand-top">
          <div class="sq-lb-stand-rank"><small>Your rank</small><strong>#${rank}</strong></div>
          <div class="sq-lb-stand-xp"><small>This week</small><strong>${num(me.points)} XP</strong></div>
        </div>
        <div class="sq-lb-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
        <p class="sq-lb-stand-line">${rank <= 3 ? `${MEDALS[rank - 1]} You’re on the podium. ` : ''}${line}</p>
      </section>`;
  }

  function podium(entries) {
    const slots = [1, 0, 2]; // visual order: 2nd · 1st · 3rd
    return `
      <ol class="sq-lb-podium sq-lb-in" style="--d:1" aria-label="Top three this week">
        ${slots.map((i) => {
          const e = entries[i];
          if (!e) {
            return `<li class="sq-lb-pod pos-${i + 1} is-open"><span class="sq-lb-av lg is-open" aria-hidden="true">?</span>
              <strong>Open spot</strong><span class="sq-lb-pts">Up for grabs</span><div class="sq-lb-block">${i + 1}</div></li>`;
          }
          const mine = e.userId === myId();
          return `<li class="sq-lb-pod pos-${i + 1} ${mine ? 'is-me' : ''}">
            <span class="sq-lb-medal" aria-hidden="true">${MEDALS[i]}</span>
            ${avatar(e, i === 0 ? 'xl' : 'lg')}
            <strong>${escapeHTML(e.displayName || 'Anonymous')}${mine ? ' <em class="sq-lb-you">You</em>' : ''}</strong>
            <span class="sq-lb-pts">${num(e.points)} XP</span>
            <div class="sq-lb-block">${i + 1}</div>
          </li>`;
        }).join('')}
      </ol>`;
  }

  function row(e, rank) {
    const mine = e.userId === myId();
    const bits = [];
    if (e.level) bits.push(`Level ${e.level}`);
    if (e.streak) bits.push(`🔥 ${e.streak}`);
    return `
      <li class="sq-lb-row ${mine ? 'is-me' : ''}" data-rank="${rank}">
        <span class="sq-lb-rank">${rank}</span>
        ${avatar(e)}
        <span class="sq-lb-who">
          <strong>${escapeHTML(e.displayName || 'Anonymous')}${mine ? ' <em class="sq-lb-you">You</em>' : ''}</strong>
          ${bits.length ? `<small>${bits.join(' · ')}</small>` : ''}
        </span>
        <span class="sq-lb-xp">${num(e.points)}<small>XP</small></span>
        ${mine ? '' : `<button type="button" class="sq-lb-chal" data-uid="${escapeHTML(e.userId)}" data-name="${escapeHTML(e.displayName || 'Player')}" aria-label="Challenge ${escapeHTML(e.displayName || 'player')}">${SWORDS}</button>`}
      </li>`;
  }

  function list(entries) {
    const rest = entries.slice(3, LEADERBOARD_MAX_DISPLAY);
    const uid = myId();
    const myIdx = uid ? entries.findIndex((e) => e.userId === uid) : -1;
    const outside = myIdx >= LEADERBOARD_MAX_DISPLAY ? entries[myIdx] : null;
    if (!rest.length && !outside) return '';
    return `
      <ol class="sq-lb-list sq-lb-in" style="--d:2" aria-label="Rankings from fourth place">
        ${rest.map((e, i) => row(e, i + 4)).join('')}
        ${outside ? `<li class="sq-lb-gap" aria-hidden="true">•••</li>${row(outside, myIdx + 1)}` : ''}
      </ol>`;
  }

  function paint() {
    if (!alive() && !S.firstPaint) return;
    const entries = S.entries;
    const end = getWeekEnd();
    const head = `
      <header class="sq-lb-head">
        <h1>Weekly Leaderboard</h1>
        <p>${CLOCK}<span>Resets in <b id="sq-lb-left">${fmtLeft(end - Date.now())}</b></span></p>
      </header>`;

    let body;
    if (S.loading && !entries.length) {
      body = `<div class="sq-lb-skel" aria-busy="true" aria-label="Loading leaderboard">
        <div class="sq-lb-sk h1"></div><div class="sq-lb-sk h2"></div>
        ${Array.from({ length: 5 }, () => '<div class="sq-lb-sk h3"></div>').join('')}</div>`;
    } else if (!entries.length) {
      body = `
        <section class="sq-lb-empty sq-lb-in">
          ${renderMascot({ size: 110, mood: 'sleepy' })}
          <h2>No scores yet this week</h2>
          <p>Be the first on the board — finish a quiz to claim the top spot.</p>
          <button type="button" class="sq-btn-primary" id="sq-lb-go-quiz">Take a quiz</button>
        </section>`;
    } else {
      body = standingCard(entries) + podium(entries) + list(entries);
    }

    container.innerHTML = `<div class="sq-lb ${S.firstPaint ? 'is-first' : ''}" data-sq-lb>${head}${body}</div>`;
    S.firstPaint = false;

    container.querySelectorAll('#sq-lb-go-quiz').forEach((b) =>
      b.addEventListener('click', () => (typeof navigate === 'function' ? navigate('quiz') : window.showScreen?.('quiz'))));
    container.querySelectorAll('.sq-lb-chal').forEach((b) =>
      b.addEventListener('click', () => {
        const payload = { uid: b.dataset.uid, name: b.dataset.name };
        if (typeof onChallenge === 'function') onChallenge(payload);
        else window.SQ?.challengeUser?.(payload.uid, payload.name);
      }));
  }

  function tickLeft() {
    if (!alive()) { stop(); return; }
    const el = container.querySelector('#sq-lb-left');
    if (el) el.textContent = fmtLeft(getWeekEnd() - Date.now());
  }

  /* boot: instant paint from cache, then live updates */
  const cached = getLeaderboardCache?.()?.entries;
  if (Array.isArray(cached) && cached.length) { S.entries = cached; S.loading = false; }
  paint();

  if (isDemo()) {
    S.entries = demoLeaderboard();
    S.loading = false;
    paint();
  } else
  // The week id depends on the admin-configured epoch, so load it BEFORE subscribing.
  Promise.resolve(ensureWeekEpochLoaded()).catch(() => {}).then(() => {
    if (!alive()) return;
    tickLeft();
    try {
      subscribeLeaderboard((entries) => {
        if (!alive()) { stop(); return; }
        S.entries = Array.isArray(entries) ? entries : [];
        S.loading = false;
        paint();
      });
    } catch (err) {
      console.error('[LeaderboardV2] subscribe failed', err);
      S.loading = false;
      paint();
    }
  });

  // Never leave the skeleton up forever (e.g. offline with no cache).
  S.guard = setTimeout(() => {
    if (alive() && S.loading) { S.loading = false; paint(); }
  }, 6000);

  S.timer = setInterval(tickLeft, 60000);

  const onAvatar = () => {
    if (!alive()) { window.removeEventListener('sq:avatar-changed', onAvatar); return; }
    paint();
  };
  window.addEventListener('sq:avatar-changed', onAvatar);
}
