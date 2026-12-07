const queuedChallenges = [];

export function isQuizCurrentlyActive() {
  return Boolean(window.__sqQuizActive);
}

export function enqueueIncomingChallenge(challenge, { onReview } = {}) {
  if (!challenge || !challenge.challengerId) return;
  queuedChallenges.push(challenge);

  if (isQuizCurrentlyActive()) {
    const notice = document.getElementById('sq-quiz-challenge-toast');
    if (notice) {
      notice.classList.remove('sq-hidden');
      notice.innerHTML = `
        <span class="sq-nudge-badge">Queued</span>
        <span>Challenge received — queued until you finish</span>
      `;
    }
    return;
  }

  renderQueuedChallengeBanner({ onReview });
}

export function renderQueuedChallengeBanner({ onReview } = {}) {
  const host = document.getElementById('sq-v2-shell-root') || document.body;
  let banner = document.getElementById('sq-queued-challenges-banner');
  if (!queuedChallenges.length) {
    banner?.remove();
    return;
  }
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'sq-queued-challenges-banner';
    banner.className = 'sq-nudge-strip';
    host.appendChild(banner);
  }
  const latest = queuedChallenges[queuedChallenges.length - 1];
  const challengerName = latest.challengerName || latest.challengerId;
  banner.innerHTML = `
    <span class="sq-nudge-badge">${queuedChallenges.length} Queued</span>
    <span>Incoming battle from <strong>${challengerName}</strong></span>
    <button type="button" id="sq-open-queued-challenge" class="sq-btn-primary">View</button>
  `;
  banner.querySelector('#sq-open-queued-challenge')?.addEventListener('click', () => {
    const next = queuedChallenges.shift();
    renderQueuedChallengeBanner({ onReview });
    if (typeof onReview === 'function') onReview(next);
  });
}

window.sqEnqueueChallenge = (payload) => enqueueIncomingChallenge(payload);
window.sqFlushQueuedChallenges = () => renderQueuedChallengeBanner();
