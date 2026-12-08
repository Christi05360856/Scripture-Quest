import { getOnboardingProfile, renderOnboardingWizard } from './onboarding-v2.js';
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

export function renderHomeDashboard(container, { navigate, userName = 'Grace', streak = 7, xp = 1240, offline = !isOnline() } = {}) {
  if (!container) return;

  const profile = getOnboardingProfile();
  const bookName = profile.monthlyBook || 'Mark';
  const bookChapters = bookName === 'Mark' ? 16 : 28; // simple fallback
  const day = 4;
  const progressPct = Math.round((day / bookChapters) * 100);
  const nudgeText = document.getElementById('sq-rotating-nudge-text')?.textContent ||
    MASCOT_COPY.rotatingNudges[0];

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

    const go = (screen) => {
      if (typeof navigate === 'function') navigate(screen);
      else if (typeof window.showScreen === 'function') window.showScreen(screen);
    };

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

      <!-- Highlights -->
      <section aria-label="Highlights">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;font-size:1rem;">Highlights</h3>
          <span class="sq-muted" style="font-size:0.8rem;">This week</span>
        </div>
        <div class="sq-highlights-grid">
          <div class="sq-highlight-card">
            <div class="label">Your rank</div>
            <div class="value">#12 <span style="font-size:0.78rem;color:var(--sq-emerald);font-weight:600;">▲ 3</span></div>
          </div>
          <div class="sq-highlight-card">
            <div class="label">New badge</div>
            <div class="value" style="font-size:0.95rem;">Week Warrior ✨</div>
          </div>
        </div>
        <div class="sq-card" style="margin-top:10px;padding:14px 16px;display:flex;align-items:center;gap:12px;">
          <div style="width:36px;height:36px;border-radius:50%;background:#EEF2FF;display:flex;align-items:center;justify-content:center;font-size:1.1rem;">💬</div>
          <div style="flex:1;font-size:0.9rem;">
            <strong>Grace</strong> posted a reflection in <strong>Gospel Readers</strong>
          </div>
        </div>
      </section>

      <!-- Rewards -->
      <button type="button" id="sq-home-rewards-btn" class="sq-card sq-rewards-link" style="margin-top:4px;">
        <div>
          <strong style="font-size:0.95rem;">Rewards</strong>
          <div class="sq-muted" style="font-size:0.82rem;margin-top:2px;">${xp.toLocaleString()} pts · 260 to next milestone</div>
        </div>
        <span style="font-size:1.2rem;opacity:0.7;">→</span>
      </button>

      <!-- Nudge -->
      <div class="sq-nudge-strip" style="margin-top:14px;">
        ${renderMascot({ size: 36 })}
        <span style="flex:1;font-size:0.88rem;">${nudgeText}</span>
      </div>

      <div id="sq-home-onboarding-slot" class="sq-hidden"></div>
    </div>
  `;

  const go = (screen) => {
    if (typeof navigate === 'function') navigate(screen);
    else if (typeof window.showScreen === 'function') window.showScreen(screen);
  };

  container.querySelector('#sq-home-start-quiz')?.addEventListener('click', () => go('quiz'));
  container.querySelector('#sq-home-continue-reading')?.addEventListener('click', () => go('learn'));
  container.querySelector('#sq-home-review-now')?.addEventListener('click', () => go('learn'));
  container.querySelector('#sq-home-rewards-btn')?.addEventListener('click', () => go('profile'));
  container.querySelector('#sq-home-notifications')?.addEventListener('click', () => {
    // placeholder — can open a notifications drawer later
    alert('Notifications coming in next polish pass ✨');
  });
}