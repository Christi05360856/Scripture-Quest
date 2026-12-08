import { renderMascot } from './mascot.js';

const LEADERBOARD = [
  { uid: 'u1', name: 'Daniel Park', handle: '@daniel_p', xp: 2480, rank: 1, online: true },
  { uid: 'u5', name: 'Miriam Joy', handle: '@miriam_j', xp: 2140, rank: 2, online: true },
  { uid: 'u6', name: 'James Lee', handle: '@james_l', xp: 1980, rank: 3, online: false },
  { uid: 'u4', name: 'Hannah Mensah', handle: '@hannah_m', xp: 1760, rank: 4, online: true },
  { uid: 'u2', name: 'Maria Lopez', handle: '@maria_l', xp: 1410, rank: 8, online: false },
  { uid: 'me', name: 'You', handle: '@grace_reads', xp: 1240, rank: 12, online: true, isYou: true }
];

const BATTLE_HISTORY = [
  {
    id: 'b1',
    opponent: 'Daniel',
    date: '6 Dec',
    score: '12 – 10',
    outcome: 'WIN',
    note: '',
    questions: [
      { q: 'Who walked on water?', you: true, them: true },
      { q: 'First book of the New Testament?', you: true, them: false },
      { q: 'How many disciples did Jesus choose?', you: false, them: true }
    ]
  },
  {
    id: 'b2',
    opponent: 'Maria',
    date: '4 Dec',
    score: '9 – 11',
    outcome: 'LOSS',
    note: 'Good match',
    questions: [
      { q: 'Parable of the Sower setting?', you: false, them: true }
    ]
  },
  {
    id: 'b3',
    opponent: 'Tunde',
    date: '1 Dec',
    score: '10 – 10',
    outcome: 'DRAW',
    note: '',
    questions: [
      { q: 'Light for my path verse?', you: true, them: true }
    ]
  }
];

const BADGES = [
  { id: 'bg1', name: '7-day streak', tier: 'Bronze', earned: true, icon: '🔥', category: 'streak',
    desc: 'Complete a Bible reading or quiz on 7 consecutive days. Small steps become a lasting habit.',
    how: 'Read or complete a quiz for 7 days in a row.',
    progress: 7, total: 7, earnedOn: 'December 6, 2026', next: '14-day streak · Gold' },
  { id: 'bg2', name: 'Week Warrior', tier: 'Silver', earned: true, icon: '🏆', category: 'streak',
    desc: 'Showed up every day for a full week.',
    how: 'Maintain a 7-day streak.',
    progress: 7, total: 7, earnedOn: 'December 6, 2026' },
  { id: 'bg3', name: 'First quiz', tier: 'Bronze', earned: true, icon: '⚡', category: 'quiz',
    desc: 'Completed your first Daily Quiz.',
    how: 'Finish one Daily Quiz.',
    progress: 1, total: 1, earnedOn: 'November 28, 2026' },
  { id: 'bg4', name: 'Mark explorer', tier: 'Bronze', earned: true, icon: '📖', category: 'reading',
    desc: 'Started and stayed with the Gospel of Mark.',
    how: 'Choose Mark as your monthly book and complete Day 1.',
    progress: 4, total: 16, earnedOn: 'December 1, 2026' },
  { id: 'bg5', name: '80% Scholar', tier: 'Silver', earned: false, icon: '🎯', category: 'quiz',
    desc: 'Pass a chapter check at 80% or higher.',
    how: 'Score 80%+ on any chapter assessment.',
    progress: 70, total: 80 },
  { id: 'bg6', name: '14-day streak', tier: 'Gold', earned: false, icon: '🌟', category: 'streak',
    desc: 'Two full weeks of showing up in the Word.',
    how: 'Maintain a 14-day reading or quiz streak.',
    progress: 7, total: 14 },
  { id: 'bg7', name: 'Good Friend', tier: 'Bronze', earned: true, icon: '🤝', category: 'social',
    desc: 'Added your first friend on ScriptureQuest.',
    how: 'Send or accept one friend request.',
    progress: 1, total: 1, earnedOn: 'December 2, 2026' },
  { id: 'bg8', name: 'Early bird', tier: 'Bronze', earned: false, icon: '🌅', category: 'habit',
    desc: 'Complete a reading before 8 AM five times.',
    how: 'Finish a chapter before 8:00 five times.',
    progress: 2, total: 5 },
  { id: 'bg9', name: 'Perfect ten', tier: 'Gold', earned: false, icon: '💯', category: 'quiz',
    desc: 'Score 10/10 on a Daily Quiz.',
    how: 'Get every question right in one quiz.',
    progress: 0, total: 1 },
  { id: 'bg10', name: 'Gospel guide', tier: 'Silver', earned: false, icon: '🗺️', category: 'reading',
    desc: 'Finish an entire Gospel book.',
    how: 'Complete all chapters of Matthew, Mark, Luke or John.',
    progress: 4, total: 16 }
];

export function renderBattlesAndRewards(container, {
  section = 'badges', // badges | battles | ranks
  onChallengeOnlineUser,
  onBack
} = {}) {
  if (!container) return;

  const state = {
    section,
    filter: 'ALL',
    selectedMatchId: null,
    selectedBadgeId: null,
    badgeFilter: 'All' // All | Earned | In progress | Locked
  };

  function paint() {
    // ========== BADGE DETAIL ==========
    if (state.selectedBadgeId) {
      const b = BADGES.find((x) => x.id === state.selectedBadgeId);
      if (!b) { state.selectedBadgeId = null; paint(); return; }

      const pct = Math.min(100, Math.round((b.progress / b.total) * 100));

      container.innerHTML = `
        <div class="sq-animate-in" style="max-width:420px;margin:0 auto;">
          <button type="button" id="sq-badge-back" class="sq-btn-ghost" style="margin-bottom:12px;">← Back to badges</button>

          <div class="sq-card" style="text-align:center;padding:28px 20px;">
            <div style="
              width:88px;height:88px;border-radius:24px;margin:0 auto 16px;
              background:${b.earned
                ? b.tier === 'Gold' ? 'linear-gradient(135deg,#FDE68A,#F59E0B)'
                : b.tier === 'Silver' ? 'linear-gradient(135deg,#E2E8F0,#94A3B8)'
                : 'linear-gradient(135deg,#FED7AA,#EA580C)'
                : '#F1F5F9'};
              display:flex;align-items:center;justify-content:center;
              font-size:2.4rem;
              box-shadow:var(--sq-shadow-md);
              ${!b.earned ? 'filter:grayscale(0.7);opacity:0.7;' : ''}
            ">${b.icon}</div>

            <div class="sq-book-tag" style="
              background:${b.earned ? '#ECFDF5' : '#F1F5F9'};
              color:${b.earned ? '#065F46' : '#64748B'};
              margin-bottom:8px;
            ">${b.tier.toUpperCase()} · ${b.earned ? 'EARNED' : 'IN PROGRESS'}</div>

            <h2 style="margin:0 0 8px;font-size:1.35rem;letter-spacing:-0.02em;">${b.name}</h2>
            <p class="sq-muted" style="font-size:0.92rem;line-height:1.5;">${b.desc}</p>
          </div>

          <div class="sq-card">
            <h3 style="margin:0 0 10px;font-size:0.95rem;">How to earn</h3>
            <p style="margin:0;font-size:0.9rem;line-height:1.45;">${b.how}</p>

            ${!b.earned ? `
              <div style="margin-top:16px;">
                <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:6px;">
                  <span class="sq-muted">Progress</span>
                  <strong>${b.progress} / ${b.total}</strong>
                </div>
                <div class="sq-progress" style="height:8px;">
                  <span style="width:${pct}%"></span>
                </div>
              </div>
            ` : `
              <p class="sq-muted" style="margin-top:12px;font-size:0.85rem;">
                Earned on ${b.earnedOn || '—'}
              </p>
            `}
          </div>

          ${b.next ? `
            <div class="sq-card" style="background:linear-gradient(135deg,#EEF2FF,#E0E7FF);border-color:#C7D2FE;">
              <div class="sq-muted" style="font-size:0.75rem;font-weight:600;letter-spacing:0.04em;">YOUR NEXT MILESTONE</div>
              <div style="font-weight:600;margin-top:4px;">${b.next}</div>
              <div class="sq-progress" style="margin-top:10px;height:5px;">
                <span style="width:${pct}%"></span>
              </div>
            </div>
          ` : ''}

          ${b.earned ? `
            <button type="button" class="sq-btn-primary" style="width:100%;margin-top:8px;">Share achievement</button>
          ` : ''}
        </div>
      `;

      container.querySelector('#sq-badge-back')?.addEventListener('click', () => {
        state.selectedBadgeId = null;
        paint();
      });
      return;
    }

    // ========== BADGES GALLERY ==========
    if (state.section === 'badges') {
      const earned = BADGES.filter((b) => b.earned);
      const inProgress = BADGES.filter((b) => !b.earned && b.progress > 0);
      const locked = BADGES.filter((b) => !b.earned && b.progress === 0);

      let list = BADGES;
      if (state.badgeFilter === 'Earned') list = earned;
      else if (state.badgeFilter === 'In progress') list = inProgress;
      else if (state.badgeFilter === 'Locked') list = locked;

      container.innerHTML = `
        <div class="sq-animate-in">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px;">
            ${typeof onBack === 'function' ? `<button type="button" id="sq-br-back" class="sq-btn-ghost">←</button>` : ''}
            <h2 style="margin:0;font-size:1.3rem;letter-spacing:-0.02em;">Your badges</h2>
          </div>
          <p class="sq-muted" style="margin:0 0 14px;">
            ${earned.length} / ${BADGES.length} earned · Little milestones. A meaningful study.
          </p>

          <!-- Progress summary -->
          <div class="sq-card" style="display:flex;gap:12px;align-items:center;padding:16px;">
            <div style="
              width:52px;height:52px;border-radius:14px;
              background:linear-gradient(135deg,#FDE68A,#F59E0B);
              display:flex;align-items:center;justify-content:center;font-size:1.5rem;
            ">🏅</div>
            <div style="flex:1;">
              <div style="font-weight:600;">${earned.length} earned</div>
              <div class="sq-progress" style="margin-top:6px;height:5px;">
                <span style="width:${Math.round((earned.length / BADGES.length) * 100)}%"></span>
              </div>
            </div>
            <div style="text-align:right;font-size:0.8rem;" class="sq-muted">
              <div>${inProgress.length} in progress</div>
              <div>${locked.length} locked</div>
            </div>
          </div>

          <!-- Filter chips -->
          <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:8px;margin:12px 0;">
            ${['All', 'Earned', 'In progress', 'Locked'].map((f) => `
              <button type="button" class="sq-btn-secondary sq-badge-filter ${state.badgeFilter === f ? 'is-active' : ''}"
                data-bf="${f}" style="white-space:nowrap;padding:7px 14px;font-size:0.82rem;border-radius:999px;">
                ${f}
              </button>
            `).join('')}
          </div>

          <!-- Badge grid -->
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">
            ${list.map((b) => `
              <button type="button" class="sq-badge-card" data-bid="${b.id}" style="
                background:var(--sq-bg-surface);
                border:1.5px solid var(--sq-border-subtle);
                border-radius:var(--sq-radius-lg);
                padding:16px 10px;
                text-align:center;
                cursor:pointer;
                transition:all 0.18s ease;
                ${!b.earned ? 'opacity:0.75;' : ''}
              ">
                <div style="
                  width:48px;height:48px;border-radius:14px;margin:0 auto 8px;
                  background:${b.earned
                    ? b.tier === 'Gold' ? 'linear-gradient(135deg,#FDE68A,#F59E0B)'
                    : b.tier === 'Silver' ? 'linear-gradient(135deg,#E2E8F0,#94A3B8)'
                    : 'linear-gradient(135deg,#FED7AA,#EA580C)'
                    : '#F1F5F9'};
                  display:flex;align-items:center;justify-content:center;
                  font-size:1.4rem;
                  ${!b.earned ? 'filter:grayscale(0.6);' : ''}
                ">${b.icon}</div>
                <div style="font-weight:600;font-size:0.78rem;line-height:1.25;">${b.name}</div>
                <div class="sq-muted" style="font-size:0.68rem;margin-top:3px;">
                  ${b.earned ? b.tier : `${b.progress}/${b.total}`}
                </div>
              </button>
            `).join('')}
          </div>
        </div>
      `;

      container.querySelector('#sq-br-back')?.addEventListener('click', () => {
        if (typeof onBack === 'function') onBack();
      });
      container.querySelectorAll('.sq-badge-filter').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.badgeFilter = btn.getAttribute('data-bf');
          paint();
        });
      });
      container.querySelectorAll('.sq-badge-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedBadgeId = btn.getAttribute('data-bid');
          paint();
        });
      });
      return;
    }

    // ========== BATTLES ==========
    if (state.section === 'battles') {
      const wins = BATTLE_HISTORY.filter((m) => m.outcome === 'WIN').length;
      const losses = BATTLE_HISTORY.filter((m) => m.outcome === 'LOSS').length;
      const draws = BATTLE_HISTORY.filter((m) => m.outcome === 'DRAW').length;
      const filtered = BATTLE_HISTORY.filter((m) => state.filter === 'ALL' || m.outcome === state.filter);
      const selected = BATTLE_HISTORY.find((m) => m.id === state.selectedMatchId);

      container.innerHTML = `
        <div class="sq-animate-in">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
            ${typeof onBack === 'function' ? `<button type="button" id="sq-br-back" class="sq-btn-ghost">←</button>` : ''}
            <h2 style="margin:0;font-size:1.3rem;">Battles</h2>
          </div>

          <!-- Record summary -->
          <div class="sq-card" style="display:flex;align-items:center;gap:18px;padding:18px;">
            <div style="
              width:72px;height:72px;border-radius:50%;
              background:conic-gradient(
                var(--sq-emerald) 0deg ${wins / (wins+losses+draws) * 360}deg,
                #E2E8F0 ${wins / (wins+losses+draws) * 360}deg 360deg
              );
              display:flex;align-items:center;justify-content:center;
            ">
              <div style="width:54px;height:54px;border-radius:50%;background:var(--sq-bg-surface);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:1.1rem;">
                ${wins + losses + draws}
              </div>
            </div>
            <div style="flex:1;font-size:0.9rem;">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                <span style="width:8px;height:8px;border-radius:50%;background:var(--sq-emerald);"></span>
                <span><strong>${wins}</strong> Wins</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#94A3B8;"></span>
                <span><strong>${draws}</strong> Draws</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:8px;height:8px;border-radius:50%;background:#F43F5E;"></span>
                <span><strong>${losses}</strong> Losses</span>
              </div>
            </div>
          </div>

          <!-- Filter -->
          <div style="display:flex;gap:8px;margin:12px 0;">
            ${['ALL', 'WIN', 'LOSS', 'DRAW'].map((f) => `
              <button type="button" class="sq-btn-secondary sq-bfilter ${state.filter === f ? 'is-active' : ''}"
                data-f="${f}" style="flex:1;padding:8px;font-size:0.82rem;border-radius:999px;">
                ${f === 'ALL' ? 'All' : f === 'WIN' ? 'Wins' : f === 'LOSS' ? 'Losses' : 'Draws'}
              </button>
            `).join('')}
          </div>

          <!-- History list -->
          <div class="sq-card" style="padding:0;overflow:hidden;">
            ${filtered.map((m, i) => `
              <button type="button" class="sq-review-match-btn" data-mid="${m.id}" style="
                display:flex;align-items:center;gap:12px;width:100%;
                padding:14px 16px;border:0;background:transparent;cursor:pointer;text-align:left;
                border-bottom:${i < filtered.length - 1 ? '1px solid var(--sq-border-subtle)' : 'none'};
              ">
                <div style="
                  width:40px;height:40px;border-radius:50%;background:#EEF2FF;
                  display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--sq-primary);
                ">${m.opponent.charAt(0)}</div>
                <div style="flex:1;">
                  <div style="font-weight:600;">${m.opponent}</div>
                  <div class="sq-muted" style="font-size:0.8rem;">${m.date}${m.note ? ` · ${m.note}` : ''}</div>
                </div>
                <div style="text-align:right;">
                  <div style="font-weight:700;">${m.score}</div>
                  <span class="sq-book-tag" style="
                    background:${m.outcome === 'WIN' ? '#ECFDF5' : m.outcome === 'LOSS' ? '#FEF2F2' : '#F1F5F9'};
                    color:${m.outcome === 'WIN' ? '#065F46' : m.outcome === 'LOSS' ? '#991B1B' : '#475569'};
                  ">${m.outcome}</span>
                </div>
              </button>
            `).join('') || `<div style="padding:24px;text-align:center;" class="sq-muted">No matches in this filter.</div>`}
          </div>

          <!-- Match detail sheet -->
          ${selected ? `
            <div class="sq-card" style="margin-top:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <strong>You vs ${selected.opponent} · ${selected.score}</strong>
                <button type="button" id="sq-close-match" class="sq-btn-ghost">✕</button>
              </div>
              ${selected.questions.map((q, i) => `
                <div style="
                  display:flex;align-items:center;gap:10px;
                  padding:10px 0;
                  border-bottom:${i < selected.questions.length - 1 ? '1px solid var(--sq-border-subtle)' : 'none'};
                  font-size:0.9rem;
                ">
                  <span class="sq-muted" style="min-width:24px;">Q${i + 1}</span>
                  <span style="flex:1;">${q.q}</span>
                  <span style="color:${q.you ? 'var(--sq-emerald)' : '#F43F5E'};">${q.you ? '✓' : '✗'}</span>
                  <span style="color:${q.them ? 'var(--sq-emerald)' : '#F43F5E'};">${q.them ? '✓' : '✗'}</span>
                </div>
              `).join('')}
              <button type="button" class="sq-btn-primary" style="width:100%;margin-top:14px;">
                ⚔️ Challenge again
              </button>
            </div>
          ` : ''}
        </div>
      `;

      container.querySelector('#sq-br-back')?.addEventListener('click', () => {
        if (typeof onBack === 'function') onBack();
      });
      container.querySelectorAll('.sq-bfilter').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.filter = btn.getAttribute('data-f');
          state.selectedMatchId = null;
          paint();
        });
      });
      container.querySelectorAll('.sq-review-match-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedMatchId = btn.getAttribute('data-mid');
          paint();
        });
      });
      container.querySelector('#sq-close-match')?.addEventListener('click', () => {
        state.selectedMatchId = null;
        paint();
      });
      return;
    }

    // ========== RANKS / LEADERBOARD ==========
    container.innerHTML = `
      <div class="sq-animate-in">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px;">
          ${typeof onBack === 'function' ? `<button type="button" id="sq-br-back" class="sq-btn-ghost">←</button>` : ''}
          <h2 style="margin:0;font-size:1.3rem;">Weekly ranks</h2>
        </div>
        <p class="sq-muted" style="margin:0 0 14px;">A little encouragement to keep growing. Ends in 3d 14h.</p>

        <!-- Top 3 -->
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;">
          ${LEADERBOARD.filter((u) => u.rank <= 3).sort((a, b) => a.rank - b.rank).map((u) => `
            <div class="sq-card" style="text-align:center;padding:16px 10px;${u.rank === 1 ? 'border-color:#F59E0B;background:linear-gradient(180deg,#FFFBEB,#FFFFFF);' : ''}">
              <div style="font-size:1.5rem;margin-bottom:6px;">${u.rank === 1 ? '🥇' : u.rank === 2 ? '🥈' : '🥉'}</div>
              <div style="
                width:44px;height:44px;border-radius:50%;margin:0 auto 8px;
                background:${u.rank === 1 ? 'linear-gradient(135deg,#FDE68A,#F59E0B)' : '#EEF2FF'};
                display:flex;align-items:center;justify-content:center;
                font-weight:700;color:${u.rank === 1 ? '#92400E' : 'var(--sq-primary)'};
              ">${u.name.charAt(0)}</div>
              <div style="font-weight:600;font-size:0.85rem;">${u.name.split(' ')[0]}</div>
              <div class="sq-muted" style="font-size:0.75rem;">${u.xp.toLocaleString()} XP</div>
            </div>
          `).join('')}
        </div>

        <!-- Rest of list -->
        <div class="sq-card" style="padding:0;overflow:hidden;">
          ${LEADERBOARD.filter((u) => u.rank > 3).map((u, i, arr) => `
            <div style="
              display:flex;align-items:center;gap:12px;padding:12px 16px;
              border-bottom:${i < arr.length - 1 ? '1px solid var(--sq-border-subtle)' : 'none'};
              background:${u.isYou ? '#EFF6FF' : 'transparent'};
            ">
              <div style="min-width:28px;font-weight:700;color:var(--sq-text-muted);">#${u.rank}</div>
              <div style="
                width:36px;height:36px;border-radius:50%;background:#EEF2FF;
                display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--sq-primary);
                position:relative;
              ">
                ${u.name.charAt(0)}
                ${u.online ? `<span style="position:absolute;bottom:0;right:0;width:10px;height:10px;background:var(--sq-emerald);border:2px solid #fff;border-radius:50%;"></span>` : ''}
              </div>
              <div style="flex:1;">
                <div style="font-weight:600;">${u.isYou ? 'You' : u.name}</div>
                <div class="sq-muted" style="font-size:0.78rem;">${u.handle}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:600;font-size:0.9rem;">${u.xp.toLocaleString()}</div>
                ${u.online && !u.isYou ? `
                  <button type="button" class="sq-btn-ghost sq-challenge-online-btn" data-uid="${u.uid}" data-name="${u.name}"
                    style="font-size:0.75rem;padding:2px 0;color:var(--sq-primary);">Challenge</button>
                ` : ''}
              </div>
            </div>
          `).join('')}
        </div>

        <p class="sq-muted" style="text-align:center;font-size:0.8rem;margin-top:14px;">
          Top 3 earn bonus XP at the end of the week.
        </p>
      </div>
    `;

    container.querySelector('#sq-br-back')?.addEventListener('click', () => {
      if (typeof onBack === 'function') onBack();
    });
    container.querySelectorAll('.sq-challenge-online-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.getAttribute('data-uid');
        const name = btn.getAttribute('data-name');
        if (typeof onChallengeOnlineUser === 'function') onChallengeOnlineUser({ uid, name });
        else alert(`Challenge sent to ${name} (online only)`);
      });
    });
  }

  paint();
}