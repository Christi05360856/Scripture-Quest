import { getOnboardingProfile, renderOnboardingWizard } from './onboarding-v2.js';

export function renderHomeDashboard(container, { navigate } = {}) {
  if (!container) return;
  const profile = getOnboardingProfile();
  const bookName = profile.monthlyBook || 'Mark';
  const nudgeText = document.getElementById('sq-rotating-nudge-text')?.textContent ||
    'A few verses a day add up. See you tomorrow?';

  container.innerHTML = `
    <div id="sq-home-v2" class="sq-home-v2">
      <header class="sq-card sq-home-topbar">
        <div>
          <h2>Good morning, Grace 👋</h2>
          <p class="sq-muted">Streak: 7 days · 1,240 XP</p>
        </div>
        <div class="sq-home-actions">
          <button type="button" id="sq-home-open-onboarding" class="sq-btn-secondary">Onboarding</button>
        </div>
      </header>

      <section class="sq-card sq-daily-quiz-banner" aria-label="Today's Daily Quiz">
        <small>DAILY QUIZ</small>
        <h3>Today's Daily Quiz</h3>
        <p>15 questions · about 5 minutes · 2 attempts today</p>
        <button type="button" id="sq-home-start-quiz" class="sq-btn-primary">⚡ Start Quiz</button>
      </section>

      <section class="sq-card" aria-label="This Month's Book">
        <div class="sq-book-row">
          <div>
            <small>THIS MONTH'S BOOK</small>
            <h3>${bookName}</h3>
            <p class="sq-muted">Day 4 of 16 · ${bookName} 4</p>
          </div>
          <span class="sq-nudge-badge">2 REVISIONS DUE</span>
        </div>
        <div class="sq-settings-actions">
          <button type="button" id="sq-home-continue-reading" class="sq-btn-primary">Continue Reading</button>
          <button type="button" id="sq-home-review-now" class="sq-btn-secondary">Review now</button>
        </div>
      </section>

      <section class="sq-card" aria-label="Highlights">
        <h3>Highlights</h3>
        <ul>
          <li>You're #12 this week (▲ 3 places)</li>
          <li>Week Warrior — New badge ✨</li>
          <li>Grace posted a reflection in Gospel Readers</li>
        </ul>
      </section>

      <button type="button" id="sq-home-rewards-btn" class="sq-card sq-rewards-link">
        <strong>Rewards</strong> — 1,240 pts · 260 to next milestone →
      </button>

      <div class="sq-nudge-strip">
        <span class="sq-nudge-badge">Nudge</span>
        <span>${nudgeText}</span>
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
  container.querySelector('#sq-home-open-onboarding')?.addEventListener('click', () => {
    const slot = container.querySelector('#sq-home-onboarding-slot');
    if (!slot) return;
    slot.classList.remove('sq-hidden');
    renderOnboardingWizard(slot, {
      onComplete: () => {
        slot.classList.add('sq-hidden');
        renderHomeDashboard(container, { navigate });
      }
    });
  });
}
