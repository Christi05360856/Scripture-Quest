import { renderMascot } from './mascot.js';
import {
  getProfile, getReadingSummary, openNotifications, openStreakSheet, refreshBellDots, escapeHTML
} from './shell.js';

const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function isOnline() {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

export function renderHomeDashboard(container, { navigate, streak = 7, xp = 1240, offline = !isOnline() } = {}) {
  if (!container) return;

  const go = (screen, params) => {
    if (typeof navigate === 'function') navigate(screen, params);
    else if (typeof window.showScreen === 'function') window.showScreen(screen);
  };

  const profile = getProfile();
  const firstName = profile.name.split(' ')[0] || 'Friend';

  // ===== OFFLINE =====
  if (offline) {
    container.innerHTML = `
      <div id="sq-home-v2" class="sq-home-v2 sq-animate-in">
        <div class="sq-offline-banner" style="margin:-12px -16px 16px;border-radius:0;">You're offline. Some features are limited.</div>
        <div class="sq-offline-home">
          ${renderMascot({ size: 110, mood: 'sleepy' })}
          <h2 style="margin:8px 0 6px;letter-spacing:-0.02em;">You're offline</h2>
          <p class="sq-muted" style="max-width:280px;margin:0 auto 20px;">You can still read your saved passage. Everything else will sync when you're back online.</p>
          <button type="button" id="sq-home-continue-reading" class="sq-btn-primary" style="min-width:200px;">Continue Reading</button>
          <button type="button" id="sq-home-try-reconnect" class="sq-btn-secondary" style="margin-top:10px;min-width:200px;">Try again</button>
        </div>
      </div>`;
    container.querySelector('#sq-home-continue-reading')?.addEventListener('click', () => go('learn'));
    container.querySelector('#sq-home-try-reconnect')?.addEventListener('click', () => {
      renderHomeDashboard(container, { navigate, streak, xp, offline: !navigator.onLine });
    });
    return;
  }

  // ===== ONLINE =====
  const reading = getReadingSummary();

  container.innerHTML = `
    <div id="sq-home-v2" class="sq-home-v2 sq-animate-in">
      <header class="sq-home-topbar">
        <button type="button" id="sq-home-avatar" class="sq-avatar-btn" aria-label="Open profile">${escapeHTML(firstName.charAt(0).toUpperCase())}</button>
        <div class="sq-home-greet">
          <h2>${getGreeting()}, ${escapeHTML(firstName)}</h2>
          <div class="sq-home-stats" style="margin-top:4px;">
            <button type="button" id="sq-home-streak" class="sq-stat-pill streak">🔥 ${streak} days</button>
            <span class="sq-stat-pill xp">⭐ ${xp.toLocaleString()} XP</span>
          </div>
        </div>
        <button type="button" id="sq-home-notifications" class="sq-bell-btn" aria-label="Notifications">
          ${BELL}<span class="sq-bell-dot sq-hidden" data-sq-bell-dot></span>
        </button>
      </header>

      <section class="sq-card sq-daily-quiz-banner" aria-label="Continue reading">
        <small style="opacity:0.9;font-weight:600;letter-spacing:0.04em;">THIS MONTH'S BOOK</small>
        <h3 style="margin:6px 0 2px;font-size:1.4rem;">${escapeHTML(reading.book)}</h3>
        <p style="margin:0;opacity:0.92;font-size:0.9rem;">Day ${reading.day} of ${reading.total} · ${reading.pct}% read</p>
        <div class="sq-progress" style="margin:12px 0 16px;background:rgba(255,255,255,0.3);"><span style="width:${reading.pct}%;background:#fff;"></span></div>
        <div style="display:flex;gap:10px;">
          <button type="button" id="sq-home-continue-reading" class="sq-btn-primary" style="flex:1;">Continue Reading</button>
          <button type="button" id="sq-home-review-now" class="sq-btn-onhero">Review (2)</button>
        </div>
      </section>

      <section aria-label="Highlights" style="margin-top:6px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;font-size:1rem;">Highlights</h3>
          <span class="sq-muted" style="font-size:0.8rem;">This week</span>
        </div>
        <div class="sq-highlights-grid">
          <button type="button" id="sq-home-rank" class="sq-highlight-card sq-rank-card" style="text-align:left;cursor:pointer;font:inherit;color:inherit;">
            <div class="label">Your rank</div>
            <div class="big">#12 <span style="font-size:0.78rem;color:var(--sq-emerald);font-weight:600;">▲ 3</span></div>
            <div class="sq-muted" style="font-size:0.75rem;margin-top:2px;">View leaderboard ›</div>
          </button>
          <button type="button" id="sq-home-community" class="sq-highlight-card sq-community-card" style="text-align:left;cursor:pointer;font:inherit;color:inherit;">
            <div>
              <div class="who">Gospel Readers · Grace</div>
              <div class="msg">Mark 4 reminded me to keep sowing, even when it feels slow.</div>
            </div>
          </button>
        </div>
      </section>
    </div>
  `;

  refreshBellDots();

  container.querySelector('#sq-home-avatar')?.addEventListener('click', () => go('profile'));
  container.querySelector('#sq-home-streak')?.addEventListener('click', () => openStreakSheet(streak));
  container.querySelector('#sq-home-notifications')?.addEventListener('click', () => openNotifications());
  container.querySelector('#sq-home-continue-reading')?.addEventListener('click', () => go('learn'));
  container.querySelector('#sq-home-review-now')?.addEventListener('click', () => go('revisions'));
  container.querySelector('#sq-home-rank')?.addEventListener('click', () => go('ranks'));
  container.querySelector('#sq-home-community')?.addEventListener('click', () => go('groups'));
}