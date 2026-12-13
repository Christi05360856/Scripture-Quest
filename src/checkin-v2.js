/**
 * "Have you read your Bible today?" — once a day, on the first visit to Learn.
 * Storage lives in reading-store-v2.js (getLearnCheckinToday / saveLearnCheckin).
 * Add ?checkin=1 to the address to preview the card again.
 */
import '../styles/checkin-v2.css';
import { getLearnCheckinToday, saveLearnCheckin } from './reading-store-v2.js';

const option = (value, label, note) => `<label class="sq-ci-opt"><input type="radio" name="sq-ci" value="${value}" />
  <i aria-hidden="true"></i><span><b>${label}</b><small>${note}</small></span></label>`;

export function maybeShowCheckin(host) {
  const preview = new URLSearchParams(window.location.search).get('checkin') === '1';
  if ((!preview && getLearnCheckinToday()) || document.getElementById('sq-ci')) return;
  if (!host.querySelector('[data-sq-learn]')) return;

  // Lives on <body> so no animated parent can trap or shift it.
  const wrap = document.createElement('div');
  wrap.id = 'sq-ci';
  wrap.innerHTML = `
    <div class="sq-ci-card" role="dialog" aria-modal="true" aria-labelledby="sq-ci-title">
      <div class="sq-ci-icon" aria-hidden="true">📖</div>
      <h2 id="sq-ci-title">Be honest, have you read your Bible today?</h2>
      <div class="sq-ci-options">${option('yes', 'Yes', 'I have')}${option('no', 'No', 'Not yet')}</div>
      <button type="button" class="sq-ci-go" disabled>Continue</button>
      <p class="sq-ci-wink">God is your witness. We won’t know whether you’re being honest.</p>
    </div>`;
  document.body.appendChild(wrap);

  const watch = new MutationObserver(() => { if (!host.querySelector('[data-sq-learn]')) close(); });
  watch.observe(host, { childList: true });
  function close() {
    watch.disconnect();
    wrap.classList.add('is-leaving');
    setTimeout(() => wrap.remove(), 350);
  }

  const go = wrap.querySelector('.sq-ci-go');
  wrap.addEventListener('change', () => { go.disabled = false; });
  go.addEventListener('click', () => {
    const answer = wrap.querySelector('input:checked').value;
    saveLearnCheckin(answer);
    if (answer === 'yes') return close();
    wrap.querySelector('.sq-ci-card').innerHTML = `
      <div class="sq-ci-icon" aria-hidden="true">🌱</div>
      <h2 role="status">Remember your commitment. Don’t give up on it.</h2>`;
    setTimeout(close, 2600);
  });
}
