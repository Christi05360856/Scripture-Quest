/**
 * ScriptureQuest v2 — Achievements
 *
 * Personal Records (top stats that update as you play) + Awards (badges).
 * Inspired by streak/award showcase patterns, but built for ScriptureQuest’s
 * own identity: warm surfaces, clear hierarchy, mobile-first.
 *
 * Longest streak is a personal record: it only rises when the current streak
 * exceeds it (i.e. the user keeps taking the daily quiz). If the streak breaks,
 * the longest value stays until beaten again.
 *
 * Catalogue is provisional and derived from live stats (client-side). Backend
 * award storage can replace computeBadges later without changing the UI shape.
 */
import { escapeHTML } from './shell.js';

export const TIERS = [
  { id: 'bronze',    label: 'Bronze' },
  { id: 'silver',    label: 'Silver' },
  { id: 'gold',      label: 'Gold' },
  { id: 'legendary', label: 'Legendary' }
];

const METRIC = {
  quizzes: 'quizzesTaken',
  streak: 'longestStreak',
  perfect: 'perfectScores',
  xp: 'totalXp',
  podium: 'topThreeFinishes'
};

/** Awards catalogue — progressive milestones. */
export const BADGES = [
  { id: 'first_quiz', icon: '📖', tier: 'bronze',    name: 'First Steps',      req: 'Complete your first quiz',        metric: 'quizzes', target: 1,     color: 'teal' },
  { id: 'streak3',    icon: '🔥', tier: 'bronze',    name: 'On Fire',          req: 'Reach a 3-day streak',           metric: 'streak',  target: 3,     color: 'orange' },
  { id: 'perfect1',   icon: '💯', tier: 'bronze',    name: 'Perfectionist',    req: 'Score 100% once',                metric: 'perfect', target: 1,     color: 'green' },
  { id: 'xp500',      icon: '⭐', tier: 'bronze',    name: 'XP Rising',        req: 'Earn 500 XP',                    metric: 'xp',      target: 500,   color: 'amber' },
  { id: 'quiz10',     icon: '📚', tier: 'silver',    name: 'Dedicated',        req: 'Complete 10 quizzes',            metric: 'quizzes', target: 10,    color: 'blue' },
  { id: 'streak7',    icon: '🌟', tier: 'silver',    name: 'Week Warrior',     req: 'Reach a 7-day streak',           metric: 'streak',  target: 7,     color: 'violet' },
  { id: 'perfect3',   icon: '🎯', tier: 'silver',    name: 'Sharp Mind',       req: 'Score 100% three times',         metric: 'perfect', target: 3,     color: 'cyan' },
  { id: 'xp2000',     icon: '💫', tier: 'silver',    name: 'XP Grinder',       req: 'Earn 2,000 XP',                  metric: 'xp',      target: 2000,  color: 'pink' },
  { id: 'quiz50',     icon: '🎓', tier: 'gold',      name: 'Bible Scholar',    req: 'Complete 50 quizzes',            metric: 'quizzes', target: 50,    color: 'indigo' },
  { id: 'streak30',   icon: '🔆', tier: 'gold',      name: 'Monthly Champion', req: 'Reach a 30-day streak',          metric: 'streak',  target: 30,    color: 'gold' },
  { id: 'top3',       icon: '🏆', tier: 'gold',      name: 'Podium Finisher',  req: 'Finish top 3 in a week',         metric: 'podium',  target: 1,     color: 'gold' },
  { id: 'xp10000',    icon: '💎', tier: 'gold',      name: 'XP Master',        req: 'Earn 10,000 XP',                 metric: 'xp',      target: 10000, color: 'sky' },
  { id: 'quiz100',    icon: '👑', tier: 'legendary', name: 'Legend',           req: 'Complete 100 quizzes',           metric: 'quizzes', target: 100,   color: 'purple' },
  { id: 'streak100',  icon: '🚀', tier: 'legendary', name: 'Unstoppable',      req: 'Reach a 100-day streak',         metric: 'streak',  target: 100,   color: 'red' },
  { id: 'perfect10',  icon: '🌠', tier: 'legendary', name: 'Flawless Master',  req: 'Score 100% ten times',           metric: 'perfect', target: 10,    color: 'lime' },
  { id: 'xp20000',    icon: '⚡', tier: 'legendary', name: 'XP Legend',        req: 'Earn 20,000 XP',                 metric: 'xp',      target: 20000, color: 'yellow' }
];

/** Pure: stats in, badge states out. */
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

/** Personal records derived from live stats. */
export function computeRecords(stats) {
  const s = stats && typeof stats === 'object' ? stats : {};
  const longest = Math.max(0, Number(s.longestStreak) || 0);
  const current = Math.max(0, Number(s.currentStreak) || 0);
  const bestScore = Math.max(0, Number(s.bestScore) || 0);
  const totalXp = Math.max(0, Number(s.totalXp) || 0);
  const perfect = Math.max(0, Number(s.perfectScores) || 0);
  const quizzes = Math.max(0, Number(s.quizzesTaken) || 0);
  const league = s.highestLeague || s.leagueRank || null;

  return [
    {
      id: 'longest_streak',
      icon: '🔥',
      label: 'Longest Streak',
      value: longest,
      display: String(longest),
      unit: longest === 1 ? 'day' : 'days',
      note: current > 0 && current >= longest
        ? 'Active — keep the daily quiz going'
        : longest > 0
          ? 'Best run so far'
          : 'Take a quiz to start',
      color: 'orange',
      unlocked: longest > 0
    },
    {
      id: 'best_score',
      icon: '🎯',
      label: 'Best Score',
      value: bestScore,
      display: bestScore ? `${Math.round(bestScore)}%` : '—',
      unit: '',
      note: bestScore >= 100 ? 'Perfect quiz' : 'Highest quiz percentage',
      color: 'green',
      unlocked: bestScore > 0
    },
    {
      id: 'total_xp',
      icon: '⚡',
      label: 'Total XP',
      value: totalXp,
      display: totalXp.toLocaleString(),
      unit: 'XP',
      note: quizzes ? `Across ${quizzes.toLocaleString()} quiz${quizzes === 1 ? '' : 'zes'}` : 'Earn XP from quizzes',
      color: 'amber',
      unlocked: totalXp > 0
    },
    {
      id: 'perfect_scores',
      icon: '💯',
      label: 'Perfect Quizzes',
      value: perfect,
      display: String(perfect),
      unit: perfect === 1 ? 'time' : 'times',
      note: '100% finishes',
      color: 'teal',
      unlocked: perfect > 0
    },
    {
      id: 'highest_league',
      icon: '🏅',
      label: 'Highest League',
      value: league ? 1 : 0,
      display: league ? String(league) : '—',
      unit: '',
      note: league ? 'Best league finish' : 'Climb the weekly ranks',
      color: 'violet',
      unlocked: Boolean(league)
    }
  ];
}

/** Earned first (highest tier), then closest locked. */
export function previewBadges(badges, limit = 6) {
  const rank = (b) => TIERS.findIndex((t) => t.id === b.tier);
  const earned = badges.filter((b) => b.done).sort((a, b) => rank(b) - rank(a));
  const next = badges.filter((b) => !b.done).sort((a, b) => b.progress - a.progress);
  return [...earned, ...next].slice(0, limit);
}

export function medallionHTML(b, { size = 'md' } = {}) {
  const locked = !b.done;
  return `<span class="sq-medal sq-medal--${size} tier-${b.tier} color-${b.color || 'teal'} ${locked ? 'is-locked' : 'is-done'}" aria-hidden="true">
    <span class="sq-medal-face">${locked ? '' : b.icon}</span>
  </span>`;
}

export function recordTileHTML(r) {
  return `<span class="sq-rec-face color-${r.color} ${r.unlocked ? 'is-on' : 'is-off'}" aria-hidden="true">
    <span class="sq-rec-ico">${r.icon}</span>
    <strong class="sq-rec-num">${escapeHTML(r.display)}</strong>
  </span>`;
}

const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

function fmtDate(d = new Date()) {
  try {
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
  } catch (_) {
    return '';
  }
}

/* ---------------------------------------------------------------- detail modal (record or award) */
function openDetail(item, kind) {
  document.getElementById('sq-ach-detail')?.remove();
  const el = document.createElement('section');
  el.id = 'sq-ach-detail';
  el.className = `sq-ach-detail color-${item.color || 'teal'} ${item.done || item.unlocked ? 'is-unlocked' : 'is-locked'}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', item.name || item.label);

  const unlocked = kind === 'badge' ? item.done : item.unlocked;
  const title = kind === 'badge' ? item.name : item.label;
  const body = kind === 'badge'
    ? (unlocked
      ? `You unlocked <strong>${escapeHTML(item.name)}</strong> — ${escapeHTML(item.req)}.`
      : `Keep going to unlock <strong>${escapeHTML(item.name)}</strong>. ${escapeHTML(item.req)}.`)
    : (unlocked
      ? `${escapeHTML(item.note || '')}`
      : `${escapeHTML(item.note || 'Not earned yet')}`);

  const progress = kind === 'badge' && !unlocked
    ? `<div class="sq-ach-detail-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${item.target}" aria-valuenow="${item.value}">
         <span style="width:${item.progress}%"></span>
       </div>
       <p class="sq-ach-detail-progress">${item.value.toLocaleString()} / ${item.target.toLocaleString()}</p>`
    : '';

  const hero = kind === 'badge'
    ? medallionHTML(item, { size: 'xl' })
    : recordTileHTML({ ...item, unlocked: true });

  const valueLine = kind === 'record' && unlocked
    ? `<p class="sq-ach-detail-value">${escapeHTML(item.display)}${item.unit ? ` <small>${escapeHTML(item.unit)}</small>` : ''}</p>`
    : kind === 'badge' && unlocked
      ? `<p class="sq-ach-detail-value">${item.icon}</p>`
      : '';

  el.innerHTML = `
    <button type="button" class="sq-ach-detail-close" id="sq-ach-detail-x" aria-label="Close">${CLOSE}</button>
    <div class="sq-ach-detail-body">
      <div class="sq-ach-detail-hero">${hero}</div>
      ${unlocked ? `<span class="sq-ach-detail-date">${fmtDate()}</span>` : ''}
      <h2>${escapeHTML(title)}</h2>
      ${valueLine}
      <p class="sq-ach-detail-copy">${body}</p>
      ${progress}
      ${!unlocked && kind === 'badge' ? `<p class="sq-ach-detail-hint">${item.progress}% complete</p>` : ''}
    </div>`;

  document.body.appendChild(el);
  document.body.classList.add('sq-sheet-open');

  const close = () => {
    document.removeEventListener('keydown', onKey);
    el.remove();
    document.body.classList.remove('sq-sheet-open');
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  el.querySelector('#sq-ach-detail-x')?.addEventListener('click', close);
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  el.querySelector('#sq-ach-detail-x')?.focus();
  return { close };
}

/* ---------------------------------------------------------------- full panel */
export function openAchievementsPanel(stats, { onClose } = {}) {
  document.getElementById('sq-ach-panel')?.remove();
  const badges = computeBadges(stats);
  const records = computeRecords(stats);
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
    document.getElementById('sq-ach-detail')?.remove();
    panel.remove();
    document.body.classList.remove('sq-sheet-open');
    if (typeof onClose === 'function') onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape' && !document.getElementById('sq-ach-detail')) close(); };
  document.addEventListener('keydown', onKey);

  function paint() {
    const list = filter === 'all' ? badges : badges.filter((b) => b.tier === filter);

    panel.innerHTML = `
      <header class="sq-ach-head">
        <button type="button" class="sq-ach-back" id="sq-ach-close" aria-label="Close achievements">${BACK}</button>
        <div>
          <h2>Achievements</h2>
          <p>${earned} of ${badges.length} awards unlocked</p>
        </div>
      </header>

      <section class="sq-ach-section" aria-label="Personal records">
        <h3 class="sq-ach-sec-title">Personal Records</h3>
        <ul class="sq-ach-records">
          ${records.map((r) => `
            <li>
              <button type="button" class="sq-ach-rec ${r.unlocked ? 'is-on' : 'is-off'}" data-rec="${r.id}" aria-label="${escapeHTML(r.label)}: ${r.unlocked ? escapeHTML(r.display) : 'locked'}">
                ${recordTileHTML(r)}
                <span class="sq-ach-rec-label">${escapeHTML(r.label)}</span>
                <span class="sq-ach-rec-meta">${r.unlocked ? escapeHTML(r.note) : 'Locked'}</span>
              </button>
            </li>`).join('')}
        </ul>
      </section>

      <section class="sq-ach-section" aria-label="Awards">
        <div class="sq-ach-sec-row">
          <h3 class="sq-ach-sec-title">Awards</h3>
          <span class="sq-ach-sec-count">${earned}/${badges.length}</span>
        </div>
        <div class="sq-ach-chips" role="tablist" aria-label="Filter by tier">
          ${[{ id: 'all', label: 'All' }, ...TIERS].map((t) => {
            const count = t.id === 'all' ? badges.length : badges.filter((b) => b.tier === t.id).length;
            const got = t.id === 'all' ? earned : badges.filter((b) => b.tier === t.id && b.done).length;
            return `<button type="button" role="tab" class="sq-ach-chip ${filter === t.id ? 'is-on' : ''}" aria-selected="${filter === t.id}" data-tier="${t.id}">${t.label} <b>${got}/${count}</b></button>`;
          }).join('')}
        </div>
        <ul class="sq-ach-grid">
          ${list.map((b) => `
            <li>
              <button type="button" class="sq-ach-card ${b.done ? 'is-done' : 'is-locked'}" data-badge="${b.id}" aria-label="${escapeHTML(b.name)}: ${b.done ? 'unlocked' : `${b.progress}% complete`}">
                ${medallionHTML(b, { size: 'lg' })}
                <span class="sq-ach-card-name">${escapeHTML(b.name)}</span>
                <span class="sq-ach-card-meta">${b.done ? 'Unlocked' : `${b.progress}%`}</span>
              </button>
            </li>`).join('')}
        </ul>
      </section>`;

    panel.querySelector('#sq-ach-close').addEventListener('click', close);
    panel.querySelectorAll('[data-tier]').forEach((btn) => {
      btn.addEventListener('click', () => { filter = btn.dataset.tier; paint(); });
    });
    panel.querySelectorAll('[data-badge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = badges.find((x) => x.id === btn.dataset.badge);
        if (b) openDetail(b, 'badge');
      });
    });
    panel.querySelectorAll('[data-rec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = records.find((x) => x.id === btn.dataset.rec);
        if (r) openDetail(r, 'record');
      });
    });
  }

  paint();
  panel.querySelector('#sq-ach-close')?.focus();
  return { close };
}
