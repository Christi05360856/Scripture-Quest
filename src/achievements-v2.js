/**
 * ScriptureQuest v2 — Achievements
 *
 * PROVISIONAL catalogue: the 16 badges from v1, derived on the fly from real stats
 * (nothing is stored or awarded client-side). The final catalogue is an OPEN item in the
 * v2 spec; when it is decided only BADGES below needs to change.
 */
import { escapeHTML } from './shell.js';

export const TIERS = [
  { id: 'bronze',    label: 'Bronze' },
  { id: 'silver',    label: 'Silver' },
  { id: 'gold',      label: 'Gold' },
  { id: 'legendary', label: 'Legendary' }
];

// metric → stats field
const METRIC = {
  quizzes: 'quizzesTaken',
  streak: 'longestStreak',
  perfect: 'perfectScores',
  xp: 'totalXp',
  podium: 'topThreeFinishes'
};

export const BADGES = [
  { id: 'first_quiz', icon: '📖', tier: 'bronze',    name: 'First Steps',      req: 'Complete your first quiz', metric: 'quizzes', target: 1 },
  { id: 'streak3',    icon: '🔥', tier: 'bronze',    name: 'On Fire',          req: 'Reach a 3-day streak',     metric: 'streak',  target: 3 },
  { id: 'perfect1',   icon: '💯', tier: 'bronze',    name: 'Perfectionist',    req: 'Score 100% once',          metric: 'perfect', target: 1 },
  { id: 'xp500',      icon: '⭐', tier: 'bronze',    name: 'XP Rising',        req: 'Earn 500 XP',              metric: 'xp',      target: 500 },
  { id: 'quiz10',     icon: '📚', tier: 'silver',    name: 'Dedicated',        req: 'Complete 10 quizzes',      metric: 'quizzes', target: 10 },
  { id: 'streak7',    icon: '🌟', tier: 'silver',    name: 'Week Warrior',     req: 'Reach a 7-day streak',     metric: 'streak',  target: 7 },
  { id: 'perfect3',   icon: '🎯', tier: 'silver',    name: 'Sharp Mind',       req: 'Score 100% three times',   metric: 'perfect', target: 3 },
  { id: 'xp2000',     icon: '💫', tier: 'silver',    name: 'XP Grinder',       req: 'Earn 2,000 XP',            metric: 'xp',      target: 2000 },
  { id: 'quiz50',     icon: '🎓', tier: 'gold',      name: 'Bible Scholar',    req: 'Complete 50 quizzes',      metric: 'quizzes', target: 50 },
  { id: 'streak30',   icon: '🔆', tier: 'gold',      name: 'Monthly Champion', req: 'Reach a 30-day streak',    metric: 'streak',  target: 30 },
  { id: 'top3',       icon: '🏆', tier: 'gold',      name: 'Podium Finisher',  req: 'Finish top 3 in a week',   metric: 'podium',  target: 1 },
  { id: 'xp10000',    icon: '💎', tier: 'gold',      name: 'XP Master',        req: 'Earn 10,000 XP',           metric: 'xp',      target: 10000 },
  { id: 'quiz100',    icon: '👑', tier: 'legendary', name: 'Legend',           req: 'Complete 100 quizzes',     metric: 'quizzes', target: 100 },
  { id: 'streak100',  icon: '🚀', tier: 'legendary', name: 'Unstoppable',      req: 'Reach a 100-day streak',   metric: 'streak',  target: 100 },
  { id: 'perfect10',  icon: '🌠', tier: 'legendary', name: 'Flawless Master',  req: 'Score 100% ten times',     metric: 'perfect', target: 10 },
  { id: 'xp20000',    icon: '⚡', tier: 'legendary', name: 'XP Legend',        req: 'Earn 20,000 XP',           metric: 'xp',      target: 20000 }
];

/** Pure: stats in, badge states out. Missing or malformed stats count as zero. */
export function computeBadges(stats) {
  const s = stats && typeof stats === 'object' ? stats : {};
  return BADGES.map((b) => {
    const raw = Number(s[METRIC[b.metric]]);
    const value = Number.isFinite(raw) && raw > 0 ? raw : 0;
    const done = value >= b.target;
    return {
      ...b,
      value: Math.min(value, b.target),
      done,
      progress: done ? 100 : Math.round((value / b.target) * 100)
    };
  });
}

/** Earned badges first (highest tier first), then the closest locked ones. */
export function previewBadges(badges, limit = 6) {
  const rank = (b) => TIERS.findIndex((t) => t.id === b.tier);
  const earned = badges.filter((b) => b.done).sort((a, b) => rank(b) - rank(a));
  const next = badges.filter((b) => !b.done).sort((a, b) => b.progress - a.progress);
  return [...earned, ...next].slice(0, limit);
}

export function medallionHTML(b, { size = 'md' } = {}) {
  return `<span class="sq-medal sq-medal--${size} tier-${b.tier} ${b.done ? 'is-done' : 'is-locked'}" aria-hidden="true">
    <span class="sq-medal-face">${b.done ? b.icon : '🔒'}</span></span>`;
}

/* ---------------------------------------------------------------- full panel */
const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';

export function openAchievementsPanel(stats, { onClose } = {}) {
  document.getElementById('sq-ach-panel')?.remove();
  const badges = computeBadges(stats);
  const earned = badges.filter((b) => b.done).length;
  let filter = 'all';

  const panel = document.createElement('section');
  panel.id = 'sq-ach-panel';
  panel.className = 'sq-ach';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Achievements');
  document.body.appendChild(panel);
  document.body.classList.add('sq-sheet-open');

  const close = () => {
    document.removeEventListener('keydown', onKey);
    panel.remove();
    document.body.classList.remove('sq-sheet-open');
    if (typeof onClose === 'function') onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  function row(b) {
    return `
      <li class="sq-ach-row ${b.done ? 'is-done' : ''}">
        ${medallionHTML(b)}
        <div class="sq-ach-text">
          <strong>${escapeHTML(b.name)}</strong>
          <span>${escapeHTML(b.req)}</span>
          ${b.done
            ? '<em class="sq-ach-done">Unlocked</em>'
            : `<div class="sq-ach-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${b.target}" aria-valuenow="${b.value}"><span style="width:${b.progress}%"></span></div>
               <small>${b.value.toLocaleString()} / ${b.target.toLocaleString()}</small>`}
        </div>
      </li>`;
  }

  function paint() {
    const list = filter === 'all' ? badges : badges.filter((b) => b.tier === filter);
    panel.innerHTML = `
      <header class="sq-ach-head">
        <button type="button" class="sq-ach-back" id="sq-ach-close" aria-label="Close achievements">${BACK}</button>
        <div><h2>Achievements</h2><p>${earned} of ${badges.length} unlocked</p></div>
      </header>
      <div class="sq-ach-chips" role="tablist" aria-label="Filter by tier">
        ${[{ id: 'all', label: 'All' }, ...TIERS].map((t) => {
          const count = t.id === 'all' ? badges.length : badges.filter((b) => b.tier === t.id).length;
          const got = t.id === 'all' ? earned : badges.filter((b) => b.tier === t.id && b.done).length;
          return `<button type="button" role="tab" class="sq-ach-chip ${filter === t.id ? 'is-on' : ''}" aria-selected="${filter === t.id}" data-tier="${t.id}">${t.label} <b>${got}/${count}</b></button>`;
        }).join('')}
      </div>
      <ul class="sq-ach-list">${list.map(row).join('')}</ul>`;
    panel.querySelector('#sq-ach-close').addEventListener('click', close);
    panel.querySelectorAll('[data-tier]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.tier; paint(); }));
  }

  paint();
  panel.querySelector('#sq-ach-close')?.focus();
  return { close };
}