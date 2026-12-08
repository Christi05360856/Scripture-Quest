import { getOnboardingProfile } from './onboarding-v2.js';
import { renderMascot, MASCOT_COPY } from './mascot.js';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function isOnline() {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

export function renderHomeDashboard(
  container,
  { navigate, userName = 'Grace', streak = 7, xp = 1240, offline = !isOnline() } = {}
) {
  if (!container) return;

  const profile = getOnboardingProfile();
  const bookName = profile.monthlyBook || 'Mark';
  const bookChapters = bookName === 'Mark' ? 16 : 28;
  const day = 4;
  const progressPct = Math.round((day / bookChapters) * 100);
  const nudgeText =
    document.getElementById('sq-rotating-nudge-text')?.textContent ||
    MASCOT_COPY.rotatingNudges[0];

  const go = (screen) => {
    if (typeof navigate === 'function') navigate(screen);
    else if (typeof window.showScreen === 'function') window.showScreen(screen);
  };

  // ===== OFFLINE STATE =====
  if (offline) {
    container.innerHTML = `
      <div id="sq-home-v2" class="sq-home-v2 sq-animate-in">
        <div class="sq-offline-banner" style="margin:-12px -16px 16px;border-radius:0;">
          You’re offline — some features are limited
        </div>

        <div class="sq-offline-home">
          ${renderMascot({ size: 110, mood: 'sleepy' })}
          <h2 style="margin:8px 0 6px;letter-spacing:-0.02em;">You're offline</h2>
          <p class="sq-muted" style="max-width:280px;margin:0 auto 20px;">
            You can still read your saved passage. Everything else will sync when you’re back online.
          </p>
          <button type="button" id="sq-home-continue-reading" class="sq-btn-primary" style="min-width:200px;">
            Continue Reading
          </button>
          <button type="button" id="sq-home-try-reconnect" class="sq-btn-secondary" style="margin-top:10px;min-width:200px;">
            Try again
          </button>
        </div>
      </div>
    `;

    container.querySelector('#sq-home-continue-reading')?.addEventListener('click', () => go('learn'));
    container.querySelector('#sq-home-try-reconnect')?.addEventListener('click', () => {
      renderHomeDashboard(container, { navigate, userName, streak, xp, offline: !navigator.onLine });
    });
    return;
  }

  // ===== ONLINE HOME =====
  container.innerHTML = `
    <div id="sq-home-v2" class="sq-home-v2 sq-animate-in">
      <!-- Top bar -->
      <header class="sq-home-topbar">
        <div>
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:40px;height:40px;border-radius:50%;background:var(--sq-gradient-primary);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:1rem;">
              ${userName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 style="margin:0;font-size:1.15rem;letter-spacing:-0.01em;">${getGreeting()}, ${userName} 👋</h2>
              <div class="sq-home-stats" style="margin-top:4px;">
                <span class="sq-stat-pill streak">🔥 ${streak} days</span>
                <span class="sq-stat-pill xp">⭐ ${xp.toLocaleString()} XP</span>
              </div>
            </div>
          </div>
        </div>
        <button type="button" id="sq-home-notifications" class="sq-btn-secondary" style="padding:8px 10px;border-radius:50%;width:40px;height:40px;display:flex;align-items:center;justify-content:center;position:relative;" aria-label="Notifications">
          🔔
          <span style="position:absolute;top:6px;right:6px;width:8px;height:8px;background:#F43F5E;border-radius:50%;border:1.5px solid #fff;"></span>
        </button>
      </header>

      <!-- One-shot auto-dismissing nudge (#2) -->
      <div id="sq-home-once-nudge" class="sq-nudge-strip" style="margin:8px 0 14px;max-width:none;">
        ${renderMascot({ size: 32 })}
        <span style="flex:1;font-size:0.86rem;">${nudgeText}</span>
      </div>

      <!-- Daily Quiz hero -->
      <section class="sq-card sq-daily-quiz-banner" aria-label="Today's Daily Quiz">
        <small style="opacity:0.9;font-weight:600;letter-spacing:0.04em;">DAILY QUIZ</small>
        <h3 style="margin:6px 0 4px;font-size:1.35rem;">Today’s Daily Quiz</h3>
        <p style="margin:0 0 16px;opacity:0.92;font-size:0.9rem;">15 questions · about 5 minutes · 2 attempts today</p>
        <button type="button" id="sq-home-start-quiz" class="sq-btn-primary" style="width:100%;background:#fff;color:#4F46E5;">
          ⚡ Start Quiz
        </button>
      </section>

      <!-- Monthly book progress -->
      <section class="sq-card" aria-label="This Month's Book">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <div>
            <small style="font-size:0.72rem;font-weight:700;letter-spacing:0.05em;color:var(--sq-text-muted);">THIS MONTH’S BOOK</small>
            <h3 style="margin:4px 0 2px;font-size:1.2rem;">${bookName}</h3>
            <p class="sq-muted" style="margin:0;">Day ${day} of ${bookChapters} · ${bookName} ${day}</p>
          </div>
          <span class="sq-nudge-badge" style="background:linear-gradient(135deg,#F59E0B,#D97706);">2 REVISIONS DUE</span>
        </div>
        <div class="sq-progress" style="margin-top:14px;">
          <span style="width:${progressPct}%"></span>
        </div>
        <div class="sq-settings-actions" style="margin-top:14px;">
          <button type="button" id="sq-home-continue-reading" class="sq-btn-primary" style="flex:1;">Continue Reading</button>
          <button type="button" id="sq-home-review-now" class="sq-btn-secondary">Review now</button>
        </div>
      </section>

      <!-- Highlights (#7 & #9) -->
      <section aria-label="Highlights">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;font-size:1rem;">Highlights</h3>
          <span class="sq-muted" style="font-size:0.8rem;">This week</span>
        </div>
        <div class="sq-highlights-grid">
          <button type="button" id="sq-home-rank-card" class="sq-highlight-card">
            <div class="label">Your rank</div>
            <div class="value">#12 <span style="font-size:0.78rem;color:var(--sq-emerald);font-weight:600;">▲ 3 →</span></div>
          </button>
          <button type="button" id="sq-home-community-highlight" class="sq-highlight-card">
            <div class="label">Community</div>
            <div class="value" style="font-size:0.88rem;line-height:1.35;">Grace posted a reflection in Gospel Readers</div>
          </button>
        </div>
      </section>
    </div>
  `;

  // Auto-dismiss nudge once after 2.2s (#2)
  const onceNudge = container.querySelector('#sq-home-once-nudge');
  if (onceNudge) {
    setTimeout(() => {
      onceNudge.style.opacity = '0';
      setTimeout(() => onceNudge.remove(), 250);
    }, 2200);
  }

  container.querySelector('#sq-home-start-quiz')?.addEventListener('click', () => go('quiz'));
  container.querySelector('#sq-home-continue-reading')?.addEventListener('click', () => go('learn'));
  container.querySelector('#sq-home-review-now')?.addEventListener('click', () => go('revisions'));
  container.querySelector('#sq-home-rank-card')?.addEventListener('click', () => go('ranks'));
  container.querySelector('#sq-home-community-highlight')?.addEventListener('click', () => go('communities'));
  container.querySelector('#sq-home-notifications')?.addEventListener('click', () => go('notifications'));
}