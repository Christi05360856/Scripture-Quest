/**
 * Achievements: Personal Records + Awards, drawn as original SVG emblems.
 * Locked awards stay grey. Tapping any item opens its own full screen.
 * A date is shown only when the stats carry one (stats.unlockedAt[id]); the backend will supply it.
 */
import '../styles/achievements-v2.css';
import { escapeHTML as esc } from './shell.js';

const METRIC = { quizzes: 'quizzesTaken', streak: 'longestStreak', perfect: 'perfectScores', xp: 'totalXp', podium: 'topThreeFinishes' };
const b = (id, metric, target, name, says) => ({ id, metric, target, name, says });
export const BADGES = [
  b('first_quiz', 'quizzes', 1, 'First Steps', 'completed the first quiz'),
  b('streak3', 'streak', 3, 'On Fire', 'reached a 3-day streak'),
  b('perfect1', 'perfect', 1, 'Perfectionist', 'scored 100% in a quiz'),
  b('xp500', 'xp', 500, 'XP Rising', 'earned 500 XP'),
  b('quiz10', 'quizzes', 10, 'Dedicated', 'completed 10 quizzes'),
  b('streak7', 'streak', 7, 'Week Warrior', 'reached a 7-day streak'),
  b('perfect3', 'perfect', 3, 'Sharp Mind', 'scored 100% three times'),
  b('xp2000', 'xp', 2000, 'XP Grinder', 'earned 2,000 XP'),
  b('quiz50', 'quizzes', 50, 'Bible Scholar', 'completed 50 quizzes'),
  b('streak30', 'streak', 30, 'Monthly Champion', 'reached a 30-day streak'),
  b('top3', 'podium', 1, 'Podium Finisher', 'finished in the top 3 for a week'),
  b('xp10000', 'xp', 10000, 'XP Master', 'earned 10,000 XP'),
  b('quiz100', 'quizzes', 100, 'Legend', 'completed 100 quizzes'),
  b('streak100', 'streak', 100, 'Unstoppable', 'reached a 100-day streak'),
  b('perfect10', 'perfect', 10, 'Flawless Master', 'scored 100% ten times'),
  b('xp20000', 'xp', 20000, 'XP Legend', 'earned 20,000 XP')
];

const num = (s, key) => Math.max(0, Number(s?.[key]) || 0);
const longest = (s) => Math.max(num(s, 'longestStreak'), num(s, 'currentStreak'));

export function computeBadges(stats) {
  return BADGES.map((x) => {
    const raw = x.metric === 'streak' ? longest(stats) : num(stats, METRIC[x.metric]);
    const done = raw >= x.target;
    return { ...x, kind: 'award', value: Math.min(raw, x.target), done, date: stats?.unlockedAt?.[x.id], progress: Math.floor((Math.min(raw, x.target) / x.target) * 100), label: x.target.toLocaleString() };
  });
}

function computeRecords(stats) {
  const r = (id, metric, name, value, label, says) => ({ id, metric, name, label, says, kind: 'record', done: value > 0, date: stats?.unlockedAt?.[id] });
  const streak = longest(stats);
  const best = Math.round(num(stats, 'bestScore'));
  const xp = num(stats, 'totalXp');
  const perfect = num(stats, 'perfectScores');
  return [
    r('longest_streak', 'streak', 'Longest Streak', streak, String(streak), `longest streak is ${streak} ${streak === 1 ? 'day' : 'days'}`),
    r('best_score', 'perfect', 'Best Score', best, `${best}%`, `best quiz score is ${best}%`),
    r('total_xp', 'xp', 'Total XP', xp, xp.toLocaleString(), `total is ${xp.toLocaleString()} XP`),
    r('perfect_quizzes', 'quizzes', 'Perfect Quizzes', perfect, String(perfect), `perfect quiz count is ${perfect}`)
  ];
}

export function previewBadges(badges, limit = 6) {
  return [...badges.filter((x) => x.done).reverse(), ...badges.filter((x) => !x.done).sort((a, c) => c.progress - a.progress)].slice(0, limit);
}

/* ---------------------------------------------------------------- emblem art */
// [frame light, frame dark, field]
const PALETTE = { streak: ['#FFC21A', '#F26A00', '#7A2A00'], quizzes: ['#5EEAD4', '#0D9488', '#064E46'], perfect: ['#86EFAC', '#16A34A', '#0C4A24'], xp: ['#C4B5FD', '#7C3AED', '#2E1065'], podium: ['#FDE68A', '#D97706', '#713F12'] };
const ART = {
  streak: '<path fill="#FF7A00" d="M52 20C58 36 74 40 74 58a24 24 0 0 1-48 0c0-11 6-16 11-21 0 7 3 11 8 11-3-11 0-19 7-28Z"/><path fill="#FFF4C2" d="M50 52c5 8 11 11 11 18a11 11 0 0 1-22 0c0-7 7-10 11-18Z"/>',
  quizzes: '<path fill="#FFF" d="M50 34c-8-7-18-7-27-4v40c9-3 19-3 27 4 8-7 18-7 27-4V30c-9-3-19-3-27 4Z"/><path stroke="#0D9488" stroke-width="3" fill="none" stroke-linecap="round" d="M50 34v40M30 41h12M30 50h12M58 41h12M58 50h12"/><path fill="#FBBF24" d="M62 25v24l6-5 6 5V27Z"/>',
  perfect: '<circle cx="50" cy="50" r="27" fill="#FFF"/><circle cx="50" cy="50" r="18" fill="#EF4444"/><circle cx="50" cy="50" r="9" fill="#FFF"/><path stroke="#FBBF24" stroke-width="6" stroke-linecap="round" d="M50 50 79 23M71 22h9v9"/>',
  xp: '<path fill="#FDE047" stroke="#FFF" stroke-width="3" stroke-linejoin="round" d="M57 16 27 56h18l-4 30 32-43H54Z"/><path fill="#FFF" d="m26 26 3 7 7 3-7 3-3 7-3-7-7-3 7-3Zm50 34 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>',
  podium: '<path fill="#FBBF24" d="M32 24h36v16c0 12-8 20-18 20s-18-8-18-20Z"/><path stroke="#FBBF24" stroke-width="5" fill="none" d="M32 30H22c0 12 6 16 13 17M68 30h10c0 12-6 16-13 17"/><path fill="#FDE68A" d="M45 59h10v10h9v7H36v-7h9Z"/><path fill="#FFF" d="m50 29 3 7h7l-6 5 2 7-6-4-6 4 2-7-6-5h7Z"/>'
};

export function medallionHTML(item, { size = 'md' } = {}) {
  const [light, dark, field] = PALETTE[item.metric];
  const text = item.kind === 'record' ? item.label : (item.label || String(item.target));
  return `<span class="sq-aw-art is-${size} ${item.done ? '' : 'is-locked'}" aria-hidden="true"><svg viewBox="0 0 100 116">
    <path fill="${dark}" d="M50 8 92 28v42L50 104 8 70V28Z"/><path fill="${light}" d="M50 4 92 24v42L50 100 8 66V24Z"/>
    <path fill="${field}" d="M50 14 83 30v32L50 89 17 62V30Z"/>${ART[item.metric]}
    <text x="50" y="108" text-anchor="middle" font-size="${text.length > 4 ? 22 : 28}" font-weight="900" fill="#FFF" stroke="${dark}" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${esc(text)}</text>
  </svg></span>`;
}

/* ---------------------------------------------------------------- screens */
const stack = [];
window.addEventListener('popstate', () => {
  stack.pop()?.remove();
  if (!stack.length) document.body.style.overflow = '';
});

/** Full-screen layer that the phone's back button can close. */
function layer(cls, label, html) {
  const el = document.createElement('section');
  el.className = cls;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', label);
  el.innerHTML = html;
  window.history.pushState({ sqAward: stack.length + 1 }, '');
  stack.push(el);
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
  el.querySelector('[data-close]').addEventListener('click', () => window.history.back());
  el.querySelector('[data-close]').focus();
  return el;
}

export function formatAchievementMessage(item, name = '') {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (!item.done) {
    return item.kind === 'record'
      ? 'Take a quiz to set this record.'
      : `Not unlocked yet: ${item.value.toLocaleString()} of ${item.target.toLocaleString()}`;
  }
  if (item.kind === 'record') {
    const who = cleanName ? `${esc(cleanName)}’s` : 'Your';
    return `${who} ${item.says}!`;
  }
  return `${cleanName ? esc(cleanName) : 'You'} ${item.says}!`;
}

function detail(item, name) {
  const line = formatAchievementMessage(item, name);
  const date = item.done && item.date ? new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const [light, , field] = PALETTE[item.metric];
  const el = layer(`sq-aw-detail ${item.kind} ${item.done ? '' : 'is-locked'}`, item.name, `
    <button type="button" class="sq-aw-x" data-close aria-label="Close">✕</button>
    ${medallionHTML(item, { size: 'xl' })}
    <span class="sq-aw-date">${date || (item.done ? 'Unlocked' : 'Locked')}</span>
    <h2>${line}</h2><p>${esc(item.name)}</p>
    ${item.kind === 'award' && !item.done ? `<div class="sq-aw-bar"><i style="width:${item.progress}%"></i></div>` : ''}`);
  el.style.setProperty('--light', light);
  el.style.setProperty('--field', field);
}

const card = (x, meta) => `<li><button type="button" class="sq-aw-item" data-id="${x.id}" aria-label="${esc(x.name)}, ${x.done ? 'unlocked' : 'locked'}">
  ${medallionHTML(x)}<strong>${esc(x.name)}</strong><small>${meta}</small></button></li>`;

export function openBadge(stats, id, { name } = {}) {
  const item = [...computeBadges(stats), ...computeRecords(stats)].find((x) => x.id === id);
  if (item) detail(item, name);
}

export function openAchievementsPanel(stats, { name } = {}) {
  const badges = computeBadges(stats);
  const records = computeRecords(stats);
  const el = layer('sq-aw-screen', 'Achievements', `
    <header><button type="button" data-close aria-label="Back">←</button><h2>Achievements</h2></header>
    <h3>Personal Records</h3>
    <ul class="sq-aw-records">${records.map((r) => card(r, r.done ? (r.date ? new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Personal best') : 'Locked')).join('')}</ul>
    <h3>Awards <span>${badges.filter((x) => x.done).length} of ${badges.length}</span></h3>
    <ul class="sq-aw-grid">${badges.map((x) => card(x, x.done ? 'Unlocked' : `${x.value.toLocaleString()} of ${x.target.toLocaleString()}`)).join('')}</ul>`);
  el.addEventListener('click', (e) => {
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (id) openBadge(stats, id, { name });
  });
}