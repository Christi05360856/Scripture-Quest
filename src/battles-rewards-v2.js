const LEADERBOARD_ONLINE_USERS = [
  { uid: 'u1', name: 'Daniel Park', handle: '@daniel_p', xp: 1890, rank: 1, online: true },
  { uid: 'u4', name: 'Hannah Mensah', handle: '@hannah_m', xp: 1620, rank: 4, online: true },
  { uid: 'u2', name: 'Maria Lopez', handle: '@maria_l', xp: 1410, rank: 8, online: false }
];

const BATTLE_HISTORY = [
  {
    id: 'b1',
    opponent: 'Daniel',
    date: '6 Dec',
    score: '12 - 10',
    outcome: 'WIN',
    questions: [
      'Q1 Who walked on water? — Peter',
      'Q2 First book of the New Testament? — Matthew',
      'Q3 How many disciples did Jesus choose? — 12'
    ]
  },
  {
    id: 'b2',
    opponent: 'Maria',
    date: '4 Dec',
    score: '9 - 11',
    outcome: 'LOSS',
    questions: ['Q1 Parable of the Sower setting? — Sea of Galilee']
  },
  {
    id: 'b3',
    opponent: 'Tunde',
    date: '1 Dec',
    score: '10 - 10',
    outcome: 'DRAW',
    questions: ['Q1 Light for my path verse? — Psalm 119:105']
  }
];

const BADGES = [
  { id: 'bg1', name: 'Week Warrior', earned: true, desc: '7 consecutive days in ScriptureQuest.' },
  { id: 'bg2', name: 'Gospel Explorer', earned: true, desc: 'Started a New Testament monthly book.' },
  { id: 'bg3', name: '80% Scholar', earned: false, desc: 'Pass a chapter check at 80% or higher.' }
];

export function renderBattlesAndRewards(container, { section = 'battles', onChallengeOnlineUser } = {}) {
  if (!container) return;
  const state = {
    section,
    filter: 'ALL',
    selectedMatchId: null
  };

  function paint() {
    const onlineOnly = LEADERBOARD_ONLINE_USERS.filter((u) => u.online === true);
    const filteredMatches = BATTLE_HISTORY.filter((m) => state.filter === 'ALL' || m.outcome === state.filter);
    const selectedMatch = BATTLE_HISTORY.find((m) => m.id === state.selectedMatchId) || null;

    container.innerHTML = `
      <section class="sq-card" aria-label="Battles, Leaderboard, Badges and Rewards">
        <div class="sq-settings-actions">
          <button type="button" id="sq-sec-battles" class="sq-btn-secondary">Battles & Online Leaderboard</button>
          <button type="button" id="sq-sec-rewards" class="sq-btn-secondary">Badges & Rewards</button>
        </div>

        ${state.section === 'battles' ? `
          <h3>Online Leaderboard Users (Eligible for Battle)</h3>
          <p class="sq-muted">Battles only target leaderboard users currently online. Challenge codes are removed.</p>
          ${onlineOnly.map((u) => `
            <div class="sq-card">
              <strong>#${u.rank} ${u.name}</strong> <span class="sq-muted">(${u.xp} XP · ● Online)</span>
              <button type="button" class="sq-btn-primary sq-challenge-online-btn" data-uid="${u.uid}" data-name="${u.name}">
                Challenge
              </button>
            </div>
          `).join('')}

          <h3>Battle History (14 Matches · 8 Wins · 2 Draws · 4 Losses)</h3>
          <div class="sq-settings-actions">
            <button type="button" class="sq-btn-secondary sq-bfilter" data-f="ALL">All</button>
            <button type="button" class="sq-btn-secondary sq-bfilter" data-f="WIN">Wins</button>
            <button type="button" class="sq-btn-secondary sq-bfilter" data-f="LOSS">Losses</button>
            <button type="button" class="sq-btn-secondary sq-bfilter" data-f="DRAW">Draws</button>
          </div>
          ${filteredMatches.map((m) => `
            <div class="sq-card">
              <strong>${m.opponent}</strong> <span class="sq-muted">${m.date}</span> — <strong>${m.score}</strong> (${m.outcome})
              <button type="button" class="sq-btn-secondary sq-review-match-btn" data-mid="${m.id}">Review Questions</button>
            </div>
          `).join('')}

          ${selectedMatch ? `
            <div class="sq-verse-box">
              <strong>Question Review: You vs ${selectedMatch.opponent} (${selectedMatch.score})</strong>
              <ul>
                ${selectedMatch.questions.map((qText) => `<li>${qText}</li>`).join('')}
              </ul>
            </div>
          ` : ''}
        ` : `
          <h3>Achievements & Badges</h3>
          ${BADGES.map((b) => `
            <div class="sq-card">
              <strong>${b.name}</strong> — <span>${b.earned ? 'Earned ✓' : 'In progress'}</span>
              <p class="sq-muted">${b.desc}</p>
            </div>
          `).join('')}

          <h3>Rewards</h3>
          <div class="sq-card">
            <p><strong>1,240 pts</strong> · 260 pts to next milestone</p>
            <p class="sq-muted">Keep reading daily and completing chapter checks to earn milestone rewards.</p>
          </div>
        `}
      </section>
    `;

    container.querySelector('#sq-sec-battles')?.addEventListener('click', () => { state.section = 'battles'; paint(); });
    container.querySelector('#sq-sec-rewards')?.addEventListener('click', () => { state.section = 'rewards'; paint(); });
    container.querySelectorAll('.sq-bfilter').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filter = btn.getAttribute('data-f') || 'ALL';
        paint();
      });
    });
    container.querySelectorAll('.sq-review-match-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedMatchId = btn.getAttribute('data-mid');
        paint();
      });
    });
    container.querySelectorAll('.sq-challenge-online-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetUid = btn.getAttribute('data-uid');
        const targetName = btn.getAttribute('data-name');
        if (typeof onChallengeOnlineUser === 'function') {
          onChallengeOnlineUser({ targetUid, targetName, online: true });
        }
      });
    });
  }

  paint();
}
