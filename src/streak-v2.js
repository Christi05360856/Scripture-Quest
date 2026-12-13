/**
 * Streak visuals: the morphing flame celebration (after a quiz) and the panel in the streak sheet.
 */
import '../styles/streak-v2.css';

const OUTER = 'M52 6C60 29 83 42 87 69C92 102 74 123 50 123C26 123 9 104 11 78C12 63 19 53 28 45C28 55 32 61 38 63C34 41 40 21 52 6Z';
const CORE = 'M51 64C57 77 69 85 69 98C69 109 61 116 50 116C39 116 31 109 31 98C31 86 45 79 51 64Z';

const flame = (id) => `<svg class="sq-fl" viewBox="-12 -16 124 152" aria-hidden="true">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FF3D00"/><stop offset=".6" stop-color="#FF7A00"/><stop offset="1" stop-color="#FFC21A"/></linearGradient></defs>
  <path class="sq-fl-halo" d="${OUTER}" transform="translate(50 74) scale(1.17) translate(-50 -74)"/>
  <path class="sq-fl-body" d="${OUTER}" fill="url(#${id})"/>
  <path class="sq-fl-core" d="${CORE}"/></svg>`;

/** The last seven days, today on the right. Days inside the streak join into one warm track. */
function week(streak) {
  const len = Math.min(7, Math.max(0, streak));
  const start = 7 - len;
  const names = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const today = new Date().getDay();
  return `<div class="sq-wk" style="--start:${start};--len:${len}">
    <div class="sq-wk-days">${Array.from({ length: 7 }, (_, i) => `<span class="${i === 6 ? 'now' : ''}">${names[(today + i + 1) % 7]}</span>`).join('')}</div>
    <div class="sq-wk-track"><i class="sq-wk-fill"></i>${Array.from({ length: 7 }, (_, i) => `<b class="${len && i >= start ? 'on' : ''} ${i === 6 ? 'now' : ''}">${len && i >= start ? '✓' : ''}</b>`).join('')}</div></div>`;
}

export function streakPanel(streak = 0, best = 0) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const from = now.getDate() - streak + 1;
  const cells = Array.from({ length: days }, (_, i) => {
    const d = i + 1;
    const col = (first + i) % 7;
    const on = streak > 0 && d >= from && d <= now.getDate();
    const cls = [on ? 'on' : '', on && (d === from || d === 1 || col === 0) ? 'l' : '', on && (d === now.getDate() || col === 6) ? 'r' : '', d === now.getDate() ? 'now' : ''].join(' ');
    return `<span class="${cls}" ${d === 1 ? `style="grid-column-start:${first + 1}"` : ''}>${d}</span>`;
  }).join('');
  return `<div class="sq-sp">
    <div class="sq-sp-hero ${streak ? '' : 'is-cold'}">
      <div><strong>${streak}</strong><span>day streak</span><small>Best: ${best} ${best === 1 ? 'day' : 'days'}</small></div>
      <div class="sq-sp-flame">${flame('sq-fg-sheet')}</div>
    </div>
    ${week(streak)}
    <div class="sq-sp-month"><p>${now.toLocaleString('en', { month: 'long', year: 'numeric' })}</p>
      <div class="sq-sp-grid">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<em>${d}</em>`).join('')}${cells}</div></div>
    <button type="button" id="sq-streak-go" class="sq-btn-primary sq-sp-go">Take today’s quiz</button>
  </div>`;
}

export function renderStreakUnlockScreen(container, { streak = 0, earned = false, streakBroken = false, onContinue } = {}) {
  if (!container) return;
  const play = Boolean(earned) && !streakBroken && streak > 0;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shown = Math.max(0, streak);
  const message = !play ? (streakBroken ? 'A fresh start is waiting. Come back tomorrow.' : 'Finish a quiz to light your flame.')
    : shown >= 7 && shown % 7 === 0 ? 'A <b>perfect week</b>. Beautifully done!'
    : shown === 1 ? 'Your flame is lit. Come back tomorrow!' : 'You showed up again. Keep it burning!';

  container.innerHTML = `<div class="sq-sc ${play ? '' : 'is-cold'}">
    <div class="sq-sc-stage">
      <i class="sq-sc-ring"></i>
      <svg class="sq-sc-swirl" viewBox="0 0 200 200" aria-hidden="true">
        <path pathLength="100" d="M62 176C20 140 58 118 108 112S168 70 112 52"/>
        <path pathLength="100" d="M150 166C186 122 132 108 92 98S48 52 96 30"/>
        <path pathLength="100" d="M44 112C40 78 74 66 112 74S160 58 146 26"/></svg>
      <div class="sq-sc-flame">${flame('sq-fg-big')}</div>
      <i class="sq-sc-shadow"></i>
    </div>
    <div class="sq-sc-count"><div class="sq-sc-reel"><span>${play ? shown - 1 : shown}</span>${play ? `<span>${shown}</span>` : ''}</div></div>
    <p class="sq-sc-label">day streak</p>
    <div class="sq-sc-after">${week(shown)}<p class="sq-sc-msg">${message}</p></div>
    <button type="button" class="sq-btn-primary sq-sc-go" id="sq-su-continue">Continue</button>
  </div>`;

  const root = container.querySelector('.sq-sc');
  const go = root.querySelector('.sq-sc-go');
  go.addEventListener('click', () => (onContinue ? onContinue() : window.sqRouteV2?.('ranks')));
  if (!play) return;

  const $ = (s) => root.querySelector(s);
  const all = (s) => [...root.querySelectorAll(s)];
  const running = [];
  const move = (el, frames, delay, duration, easing = 'cubic-bezier(.3,.7,.3,1)', extra = {}) => {
    if (el) running.push(el.animate(frames, { delay, duration, easing, fill: 'both', ...extra }));
  };
  const scale = (x, y, lift = 0) => `translateY(${lift}px) scale(${x}, ${y})`;

  function sparks(count, spread) {
    const stage = $('.sq-sc-stage');
    for (let i = 0; i < count; i++) {
      const s = document.createElement('i');
      s.className = 'sq-sc-spark';
      stage.appendChild(s);
      const a = Math.PI + (Math.random() * Math.PI);
      const r = spread * (0.6 + Math.random() * 0.6);
      s.animate([
        { transform: `translate(0,0) rotate(${a + Math.PI / 2}rad)`, opacity: 1 },
        { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) rotate(${a + Math.PI / 2}rad) scale(.3)`, opacity: 0 }
      ], { duration: 550 + Math.random() * 300, easing: 'ease-out', fill: 'forwards' }).onfinish = () => s.remove();
    }
  }

  // One flame, one timeline: idle → squash → launch → slam → stretch → settle.
  const T = 3200;
  const at = (ms) => ms / T;
  move($('.sq-sc-flame'), [
    { offset: 0, transform: scale(0.4, 0.4), opacity: 0 },
    { offset: at(250), transform: scale(1.06, 0.96), opacity: 1 },
    { offset: at(420), transform: scale(1, 1) },
    { offset: at(750), transform: scale(0.96, 1.05) },
    { offset: at(950), transform: scale(1.4, 0.34) },
    { offset: at(1200), transform: scale(0.55, 0.8, -82) },
    { offset: at(1650), transform: scale(0.66, 0.9, -96) },
    { offset: at(1880), transform: scale(1.5, 0.36) },
    { offset: at(2150), transform: scale(0.74, 1.52) },
    { offset: at(2450), transform: scale(0.84, 1.3) },
    { offset: at(2680), transform: scale(1.28, 0.7) },
    { offset: at(2920), transform: scale(0.93, 1.09) },
    { offset: 1, transform: scale(1, 1), opacity: 1 }
  ].map((f) => ({ ...f, easing: 'ease-in-out' })), 0, T, 'linear');
  all('.sq-fl-body, .sq-fl-halo').forEach((p) => move(p, [{ filter: 'grayscale(1) brightness(1.5)', opacity: 0.55 }, { filter: 'none', opacity: 1 }], 850, 220));
  all('.sq-sc-swirl path').forEach((p, i) => move(p, [
    { strokeDashoffset: 30, opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.8 }, { strokeDashoffset: -100, opacity: 0 }
  ], 1000 + i * 120, 800, 'linear'));
  move($('.sq-sc-ring'), [{ transform: 'translateX(-50%) scale(.2)', opacity: 1 }, { transform: 'translateX(-50%) scale(1.5)', opacity: 0 }], 1880, 600, 'ease-out', { fill: 'forwards' });
  move($('.sq-sc-reel'), [{ transform: 'translateY(0)' }, { transform: 'translateY(-50%)' }], 1400, 520, 'cubic-bezier(.34,1.56,.64,1)');
  move($('.sq-sc-count'), [{ filter: 'grayscale(1)', opacity: 0.18 }, { filter: 'none', opacity: 1 }], 1400, 300);
  move($('.sq-sc-count'), [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 1880, 450, 'ease-out', { fill: 'none' });
  move($('.sq-sc-label'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 2700, 400);
  // Week bar appears, then today drops into place.
  const rise = [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }];
  move($('.sq-wk'), rise, 3100, 400);
  move($('.sq-sc-msg'), rise, 3250, 400);
  move($('.sq-wk-fill'), [{ width: 'calc((var(--len) - 1) * 100% / 7)' }, { width: 'calc(var(--len) * 100% / 7)' }], 3900, 350);
  move($('.sq-wk b.now'), [
    { opacity: 0, transform: 'translateY(-52px) scale(1.2)' }, { opacity: 1, offset: 0.55, transform: 'translateY(0) scale(1.35, .7)' }, { opacity: 1, transform: 'none' }
  ], 3600, 550, 'ease-in');
  move($('.sq-wk-track'), [{ boxShadow: '0 0 0 0 rgba(255,184,0,.9)' }, { boxShadow: '0 0 0 12px rgba(255,184,0,0)' }], 4150, 700, 'ease-out', { fill: 'none' });
  move(go, rise, 4200, 400);

  const timers = [
    setTimeout(() => root.isConnected && sparks(14, 90), 1900),
    setTimeout(() => root.isConnected && sparks(18, 120), 2700)
  ];
  // Tap anywhere to skip to the end.
  root.addEventListener('click', (e) => {
    if (e.target === go) return;
    timers.forEach(clearTimeout);
    running.forEach((a) => a.finish());
  });
}
