/**
 * ScriptureQuest v2 — Profile
 *
 * Real data only: identity (name, avatar, joined date) + userStats (streak, XP, level,
 * quizzes) + achievements derived from those stats. Friends and Battles arrive in their own
 * batches; until then the Friends card offers a working "Invite" share instead of fake people.
 */
import { getCurrentUser, getUserStats, subscribe } from './state/store.js';
import { getProfile, openStreakSheet, toast, escapeHTML } from './shell.js';
import { myAvatarHTML, saveMyAvatar, getMyAvatar } from './avatar-store-v2.js';
import { openAvatarEditor } from './avatar-editor-v2.js';
import { computeBadges, previewBadges, medallionHTML, openAchievementsPanel, openBadge } from './achievements-v2.js';
import { renderMascot } from './mascot.js';
import { avatarHTML } from './avatar-v2.js';
import { getFriendsApi } from './friends-data-v2.js';
import { simulateDemoSignIn, enableDemoMode, resetDemoQuizAttempts } from './demo-v2.js';

import { cachedUsername, fetchUsername } from './services/username.service.js';

const GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
const PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
const SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';

const num = (n) => Number(n || 0).toLocaleString();

/** Level curve is defined by the server: required XP for a level = ceil(100 × level^1.5). */
export function levelProgress(stats) {
  const level = Math.max(1, Math.floor(Number(stats?.level)) || 1);
  const need = Math.ceil(100 * Math.pow(level, 1.5));
  const into = Math.max(0, Math.min(need, Number(stats?.currentLevelXp) || 0));
  return { level, need, into, pct: Math.round((into / need) * 100) };
}

export function formatJoined(user) {
  const raw = user?.metadata?.creationTime || user?.metadata?.createdAt;
  const d = raw ? new Date(Number.isFinite(Number(raw)) ? Number(raw) : raw) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return `Joined ${d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`;
}

async function invite() {
  const data = { title: 'ScriptureQuest', text: 'Join me on ScriptureQuest — read the Bible and take a daily quiz.', url: window.location.origin };
  try {
    if (navigator.share) { await navigator.share(data); return; }
    await navigator.clipboard.writeText(`${data.text} ${data.url}`);
    toast('Invite link copied', { type: 'success' });
  } catch (err) {
    if (err?.name !== 'AbortError') toast('Couldn’t share right now', { type: 'error' });
  }
}

export function renderProfileScreen(container, { navigate, onOpenSettings, openAchievements = false } = {}) {
  if (!container) return;

  const alive = () => container.isConnected && container.querySelector('[data-sq-pf]');
  const S = { first: true, friends: null };
  const friendsApi = getFriendsApi();
  const openSettings = (opts) => (typeof onOpenSettings === 'function' ? onOpenSettings(opts) : window.sqShell?.openSettings?.(opts));

  function friendsSection() {
    if (!friendsApi.available) {
      return `
        <section class="sq-pf-friends sq-pf-in" style="--d:4" aria-label="Friends">
          <div class="sq-pf-friends-art" aria-hidden="true">${renderMascot({ size: 72, mood: 'happy' })}</div>
          <div class="sq-pf-friends-body">
            <h2>Read it together</h2>
            <p>Friends are on the way. Invite someone now and you’ll be first to connect.</p>
          </div>
          <button type="button" class="sq-btn-primary" id="sq-pf-invite-2">${SHARE}<span>Invite friends</span></button>
        </section>`;
    }
    const f = S.friends;
    const stack = f && f.friends.length
      ? `<div class="sq-pf-stack" aria-hidden="true">${f.friends.slice(0, 4).map((x) => `<span>${avatarHTML(x.id, { size: 40, seed: x.id })}</span>`).join('')}</div>`
      : '<div class="sq-pf-stack is-empty" aria-hidden="true"><span></span><span></span><span></span></div>';
    const count = f ? f.friends.length : 0;
    const reqs = f ? f.incoming.length : 0;
    return `
      <button type="button" class="sq-pf-friends sq-pf-friends--live sq-pf-in" style="--d:4" id="sq-pf-friends-open" aria-label="Open friends${reqs ? `, ${reqs} new requests` : ''}">
        ${stack}
        <span class="sq-pf-friends-body">
          <h2>Friends</h2>
          <p>${f ? (count ? `${count} ${count === 1 ? 'friend' : 'friends'}` : 'Add people you read with') : 'Loading…'}${reqs ? ` · <b class="sq-pf-req">${reqs} new</b>` : ''}</p>
        </span>
        <span class="sq-pf-chev" aria-hidden="true">${CHEV}</span>
      </button>`;
  }

  function paint() {
    const user = getCurrentUser();
    const stats = getUserStats() || {};
    const profile = getProfile();
    const lvl = levelProgress(stats);
    const badges = computeBadges(stats);
    const earned = badges.filter((b) => b.done).length;
    const preview = previewBadges(badges, 6);

    if (!user) {
      container.innerHTML = `
        <div class="sq-pf sq-pf-signedout" data-sq-pf>
          ${renderMascot({ size: 110, mood: 'happy' })}
          <h1>Your profile lives here</h1>
          <p>Sign in to see your streak, XP and achievements.</p>
          <button type="button" class="sq-btn-primary" id="sq-pf-signin">Sign in</button>
        </div>`;
      // Frontend testing: Sign in simulates a demo session (no Firebase required).
      container.querySelector('#sq-pf-signin')?.addEventListener('click', async () => {
        enableDemoMode();
        resetDemoQuizAttempts();
        await simulateDemoSignIn(() => {
          // Re-render with demo user now in the store.
          if (container.isConnected) paint();
        });
      });
      return;
    }

    const tiles = [
      { icon: '🔥', value: num(stats.currentStreak), label: 'Day streak', id: 'streak' },
      { icon: '⚡', value: num(stats.totalXp), label: 'Total XP' },
      { icon: '📚', value: num(stats.quizzesTaken), label: 'Quizzes' },
      { icon: '🏅', value: num(stats.longestStreak), label: 'Best streak' }
    ];

    container.innerHTML = `
      <div class="sq-pf ${S.first ? 'is-first' : ''}" data-sq-pf>
        <section class="sq-pf-hero sq-pf-in" style="--d:0">
          <div class="sq-pf-banner">
            <button type="button" class="sq-pf-gear" id="sq-pf-gear" aria-label="Settings">${GEAR}</button>
          </div>
          <div class="sq-pf-id">
            <button type="button" class="sq-pf-av" id="sq-pf-av" aria-label="Change avatar">
              ${myAvatarHTML({ size: 112 })}<span class="sq-pf-pen" aria-hidden="true">${PEN}</span>
            </button>
            <h1>${escapeHTML(profile.name)}</h1>
            <button type="button" class="sq-pf-user" id="sq-pf-user">${cachedUsername() ? `@${escapeHTML(cachedUsername())}` : 'Choose a username'}</button>
            ${formatJoined(user) ? `<p>${escapeHTML(formatJoined(user))}</p>` : ''}
            <div class="sq-pf-actions">
              <button type="button" class="sq-btn-secondary" id="sq-pf-edit">Edit profile</button>
              <button type="button" class="sq-btn-secondary" id="sq-pf-invite">${SHARE}<span>Invite</span></button>
            </div>
          </div>
        </section>

        <section class="sq-pf-level sq-pf-in" style="--d:1" aria-label="Level progress">
          <span class="sq-pf-lvl" aria-hidden="true">${lvl.level}</span>
          <div class="sq-pf-lvl-body">
            <div class="sq-pf-lvl-top"><strong>Level ${lvl.level}</strong><span>${num(lvl.into)} / ${num(lvl.need)} XP</span></div>
            <div class="sq-pf-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${lvl.need}" aria-valuenow="${lvl.into}"><span style="width:${lvl.pct}%"></span></div>
            <small>${num(lvl.need - lvl.into)} XP to level ${lvl.level + 1}</small>
          </div>
        </section>

        <h2 class="sq-pf-h sq-pf-in" style="--d:2">Overview</h2>
        <ul class="sq-pf-tiles sq-pf-in" style="--d:2">
          ${tiles.map((t) => `
            <li>${t.id === 'streak'
              ? `<button type="button" class="sq-pf-tile" id="sq-pf-streak"><span class="ico" aria-hidden="true">${t.icon}</span><strong>${t.value}</strong><small>${t.label}</small></button>`
              : `<div class="sq-pf-tile"><span class="ico" aria-hidden="true">${t.icon}</span><strong>${t.value}</strong><small>${t.label}</small></div>`}
            </li>`).join('')}
        </ul>

        <section class="sq-pf-ach sq-pf-in" style="--d:3" aria-label="Achievements">
          <div class="sq-pf-ach-head">
            <h2 class="sq-pf-h">Achievements <span>${earned}/${badges.length}</span></h2>
            <button type="button" class="sq-fd-link" id="sq-pf-ach-all">See all</button>
          </div>
          <ul class="sq-pf-ach-row">
            ${preview.map((b) => `
              <li><button type="button" class="sq-pf-badge ${b.done ? 'is-done' : ''}" data-ach="${b.id}" aria-label="${escapeHTML(b.name)}: ${b.done ? 'unlocked' : `${b.progress}% complete`}">
                ${medallionHTML(b)}
                <span class="name">${escapeHTML(b.name)}</span>
                <span class="meta">${b.done ? 'Unlocked' : `${b.progress}%`}</span>
              </button></li>`).join('')}
          </ul>
        </section>

        ${friendsSection()}
      </div>`;
    S.first = false;
    bind(stats);
  }

  function bind(stats) {
    const q = (s) => container.querySelector(s);
    q('#sq-pf-user')?.addEventListener('click', () => openSettings({ view: 'profile' }));
    q('#sq-pf-gear')?.addEventListener('click', () => openSettings());
    q('#sq-pf-edit')?.addEventListener('click', () => openSettings({ view: 'profile' }));
    q('#sq-pf-invite')?.addEventListener('click', invite);
    q('#sq-pf-invite-2')?.addEventListener('click', invite);
    q('#sq-pf-friends-open')?.addEventListener('click', () => (typeof navigate === 'function' ? navigate('friends') : window.showScreen?.('friends')));
    q('#sq-pf-streak')?.addEventListener('click', () => openStreakSheet(Number(stats.currentStreak) || 0));
    q('#sq-pf-av')?.addEventListener('click', () => openAvatarEditor({
      initial: getMyAvatar(),
      seed: getCurrentUser()?.uid || '',
      onSave: async (cfg) => {
        const { synced } = await saveMyAvatar(cfg);
        toast(synced ? 'Avatar saved' : 'Avatar saved on this device', { type: 'success' });
      }
    }));
    // Own profile: omit name so achievements speak directly to the user ("You" / "Your")
    const openAll = () => openAchievementsPanel(getUserStats() || {});
    q('#sq-pf-ach-all')?.addEventListener('click', openAll);
    container.querySelectorAll('[data-ach]').forEach((b) => b.addEventListener('click', () => openBadge(getUserStats() || {}, b.dataset.ach)));
  }

  paint();
  const shown = cachedUsername();
  fetchUsername().then((n) => { if (n !== shown && alive()) paint(); }).catch(() => {});
  const onUsername = () => {
    if (!container.isConnected) { window.removeEventListener('sq:username-changed', onUsername); return; }
    paint();
  };
  window.addEventListener('sq:username-changed', onUsername);
  if (friendsApi.available) {
    friendsApi.snapshot().then((snap) => { S.friends = snap; if (alive()) paint(); }).catch(() => {});
  }
  if (openAchievements) openAchievementsPanel(getUserStats() || {});

  const unsub = subscribe('auth', () => {
    if (!alive()) { unsub?.(); return; }
    paint();
  });
  const onAvatar = () => {
    if (!container.isConnected) { window.removeEventListener('sq:avatar-changed', onAvatar); return; }
    paint();
  };
  window.addEventListener('sq:avatar-changed', onAvatar);
}