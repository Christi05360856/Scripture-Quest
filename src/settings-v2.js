/**
 * ScriptureQuest v2 — Settings
 *
 * Grouped list (profile card · preferences · privacy · sign out) with an Edit Profile page.
 * Every change saves immediately and confirms with a toast — there is no Save button to forget.
 * Dependencies are injected by the shell so this file has no import cycle with it.
 */
import { doc, updateDoc } from 'firebase/firestore';
import { db, auth } from './firebase/config.js';
import { getCurrentUser } from './state/store.js';
import { openAvatarEditor } from './avatar-editor-v2.js';
import { getMyAvatar, myAvatarHTML, saveMyAvatar } from './avatar-store-v2.js';

import { cleanUsername, usernameError, cachedUsername, fetchUsername, isUsernameFree, claimUsername } from './services/username.service.js';

const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';

const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Auto' }
];

export const NAME_MIN = 2;
export const NAME_MAX = 40;

export function validateName(raw) {
  const name = String(raw || '').replace(/\s+/g, ' ').trim();
  if (name.length < NAME_MIN) return { ok: false, error: `Use at least ${NAME_MIN} characters.` };
  if (name.length > NAME_MAX) return { ok: false, error: `Keep it under ${NAME_MAX} characters.` };
  return { ok: true, name };
}

export function openSettingsV2(ctx, { view: startView = 'main' } = {}) {
  const {
    escapeHTML, toast, STORAGE_KEYS, getProfile, saveProfilePatch,
    getThemeChoice, applyTheme, signOut
  } = ctx;

  document.getElementById('sq-v2-settings-view')?.remove();
  const panel = document.createElement('section');
  panel.id = 'sq-v2-settings-view';
  panel.className = 'sq-settings-panel';
  panel.setAttribute('aria-label', 'Settings');
  document.body.appendChild(panel);
  document.body.classList.add('sq-sheet-open');

  const email = () => getCurrentUser()?.email || auth?.currentUser?.email || '';
  const close = () => {
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('sq:avatar-changed', onAvatar);
    panel.remove();
    document.body.classList.remove('sq-sheet-open');
  };
  const onKey = (e) => { if (e.key === 'Escape' && !document.getElementById('sq-avatar-editor')) close(); };
  const onAvatar = () => paint(view);
  document.addEventListener('keydown', onKey);
  window.addEventListener('sq:avatar-changed', onAvatar);

  let view = 'main';

  /* ------------------------------------------------ main list */
  function mainView() {
    const p = getProfile();
    const theme = getThemeChoice();
    const reminders = localStorage.getItem(STORAGE_KEYS.notifications) !== 'false';
    const discovery = localStorage.getItem(STORAGE_KEYS.contactDiscovery) === 'true';
    return `
      <header class="sq-set-head">
        <button type="button" class="sq-set-back" id="sq-set-close" aria-label="Close settings">${BACK}</button>
        <h2>Settings</h2>
      </header>

      <button type="button" class="sq-set-profile" id="sq-set-open-profile">
        <span class="sq-set-av">${myAvatarHTML({ size: 60 })}</span>
        <span class="sq-set-who"><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(email() || 'Signed out')}</small></span>
        <span class="sq-set-chev" aria-hidden="true">${CHEV}</span>
      </button>

      <h3 class="sq-set-label">Preferences</h3>
      <div class="sq-set-group">
        <div class="sq-set-row is-stack">
          <span class="sq-set-title">Appearance</span>
          <div class="sq-seg" role="radiogroup" aria-label="Appearance">
            ${THEMES.map((t) => `<button type="button" role="radio" class="sq-seg-btn ${theme === t.id ? 'is-on' : ''}" aria-checked="${theme === t.id}" data-theme-choice="${t.id}">${t.label}</button>`).join('')}
          </div>
        </div>
        <label class="sq-set-row sq-toggle-row">
          <input type="checkbox" id="sq-set-reminders" ${reminders ? 'checked' : ''} />
          <span><span class="sq-set-title">Daily reminders</span><small>A nudge to keep your streak alive.</small></span>
        </label>
      </div>

      <h3 class="sq-set-label">Privacy</h3>
      <div class="sq-set-group">
        <label class="sq-set-row sq-toggle-row">
          <input type="checkbox" id="sq-set-discovery" ${discovery ? 'checked' : ''} />
          <span><span class="sq-set-title">Let friends find me</span><small>Allow matching through phone contacts. Off by default; takes effect when Friends launches.</small></span>
        </label>
      </div>

      <h3 class="sq-set-label">Help</h3>
      <div class="sq-set-group">
        <button type="button" class="sq-set-row sq-set-link" id="sq-set-replay">
          <span><span class="sq-set-title">Replay welcome tour</span><small>See the notification prompt and getting-started steps again.</small></span>
          <span class="sq-set-chev" aria-hidden="true">${CHEV}</span>
        </button>
      </div>

      <div class="sq-settings-actions">
        <button type="button" id="sq-sign-out-btn" class="sq-btn-danger">Sign out</button>
      </div>
      <p class="sq-set-foot">ScriptureQuest 2.0</p>`;
  }

  /* ------------------------------------------------ edit profile */
  function profileView() {
    const p = getProfile();
    return `
      <header class="sq-set-head">
        <button type="button" class="sq-set-back" id="sq-set-back" aria-label="Back to settings">${BACK}</button>
        <h2>Edit profile</h2>
      </header>

      <div class="sq-set-hero">
        <button type="button" class="sq-set-av lg" id="sq-set-edit-avatar" aria-label="Change avatar">${myAvatarHTML({ size: 120 })}</button>
        <button type="button" class="sq-fd-link" id="sq-set-edit-avatar-2">Change avatar</button>
      </div>

      <div class="sq-set-group sq-set-form">
        <label class="sq-field">
          <span>Display name</span>
          <input type="text" id="sq-set-name" value="${escapeHTML(p.name)}" maxlength="${NAME_MAX + 10}" autocomplete="name" />
          <small class="sq-set-hint" id="sq-set-name-hint" role="alert"></small>
        </label>
        <div class="sq-field">
          <label for="sq-set-user">Username</label>
          <div class="sq-user-row">
            <input type="text" id="sq-set-user" value="${escapeHTML(cachedUsername())}" placeholder="e.g. grace_reads" maxlength="21" autocomplete="off" autocapitalize="none" spellcheck="false" />
            <button type="button" class="sq-btn-primary sq-user-save" id="sq-set-user-save" disabled>Save</button>
          </div>
          <small class="sq-set-hint sq-user-hint" id="sq-set-user-hint" aria-live="polite">Letters, numbers and _.</small>
        </div>
        <label class="sq-field">
          <span>Email</span>
          <input type="email" id="sq-set-email" value="${escapeHTML(email())}" readonly aria-readonly="true" />
          <small class="sq-set-hint">Your email can’t be changed here.</small>
        </label>
      </div>`;
  }

  /* ------------------------------------------------ wiring */
  function paint(next) {
    view = next || view;
    panel.innerHTML = view === 'profile' ? profileView() : mainView();
    panel.scrollTop = 0;
    const $ = (s) => panel.querySelector(s);

    if (view === 'main') {
      $('#sq-set-close').addEventListener('click', close);
      $('#sq-set-open-profile').addEventListener('click', () => paint('profile'));
      panel.querySelectorAll('[data-theme-choice]').forEach((b) => b.addEventListener('click', () => {
        applyTheme(b.dataset.themeChoice);
        panel.querySelectorAll('[data-theme-choice]').forEach((x) => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-checked', String(on));
        });
        toast('Appearance updated', { type: 'success', duration: 1400 });
      }));
      $('#sq-set-reminders').addEventListener('change', (e) => {
        localStorage.setItem(STORAGE_KEYS.notifications, String(e.target.checked));
        toast(e.target.checked ? 'Reminders on' : 'Reminders off', { type: 'success', duration: 1400 });
      });
      $('#sq-set-discovery').addEventListener('change', (e) => {
        localStorage.setItem(STORAGE_KEYS.contactDiscovery, String(e.target.checked));
        toast('Privacy updated', { type: 'success', duration: 1400 });
      });
      $('#sq-sign-out-btn').addEventListener('click', () => { close(); signOut(); });
      $('#sq-set-replay').addEventListener('click', () => {
        ['sq_onboarding_seen_v1', 'sq_notif_gate_seen_v1'].forEach((k) => { try { localStorage.removeItem(k); } catch (_) { /* ignore */ } });
        toast('Restarting the welcome tour…', { type: 'success', duration: 1200 });
        setTimeout(() => window.location.reload(), 600);
      });
      return;
    }

    $('#sq-set-back').addEventListener('click', () => paint('main'));
    const edit = () => openAvatarEditor({
      initial: getMyAvatar(),
      seed: getCurrentUser()?.uid || '',
      onSave: async (cfg) => {
        const { synced } = await saveMyAvatar(cfg);
        toast(synced ? 'Avatar saved' : 'Avatar saved on this device', { type: 'success' });
      }
    });
    $('#sq-set-edit-avatar').addEventListener('click', edit);
    $('#sq-set-edit-avatar-2').addEventListener('click', edit);

    const userInput = $('#sq-set-user');
    const userSave = $('#sq-set-user-save');
    const userHint = $('#sq-set-user-hint');
    let current = cachedUsername();
    let timer;
    const say = (text, state = '') => { userHint.textContent = text; userHint.dataset.state = state; };
    fetchUsername().then((n) => { current = n; if (!userInput.value) userInput.value = n; }).catch(() => {});

    // Checks while typing (waits for a short pause so we don't query every key).
    userInput.addEventListener('input', () => {
      clearTimeout(timer);
      userSave.disabled = true;
      const name = cleanUsername(userInput.value);
      if (name === current) return say('This is your username.');
      const error = usernameError(name);
      if (error) return say(error, 'bad');
      say('Checking…');
      timer = setTimeout(async () => {
        try {
          const free = await isUsernameFree(name);
          if (cleanUsername(userInput.value) !== name) return; // they kept typing
          say(free ? `@${name} is available` : 'Username not available', free ? 'good' : 'bad');
          userSave.disabled = !free;
        } catch (_) { say('Couldn’t check right now. Try again.', 'bad'); }
      }, 400);
    });
    userSave.addEventListener('click', async () => {
      const name = cleanUsername(userInput.value);
      userSave.disabled = true;
      try {
        await claimUsername(name);
        current = name;
        userInput.value = name;
        say(`You’re now @${name}`, 'good');
        toast('Username saved', { type: 'success', duration: 1600 });
      } catch (err) {
        say(/not available|permission/i.test(`${err?.message} ${err?.code}`) ? 'Username not available' : 'Couldn’t save. Try again.', 'bad');
      }
    });

    const nameInput = $('#sq-set-name');
    const hint = $('#sq-set-name-hint');
    const commitName = async () => {
      const res = validateName(nameInput.value);
      if (!res.ok) { hint.textContent = res.error; nameInput.setAttribute('aria-invalid', 'true'); return; }
      hint.textContent = '';
      nameInput.removeAttribute('aria-invalid');
      if (res.name === getProfile().name) { nameInput.value = res.name; return; }
      saveProfilePatch({ name: res.name });
      nameInput.value = res.name;
      const id = getCurrentUser()?.uid || auth?.currentUser?.uid;
      if (id) {
        try { await updateDoc(doc(db, 'users', id), { displayName: res.name }); } catch (err) { console.warn('[Settings] name sync skipped:', err?.code); }
      }
      toast('Name updated', { type: 'success', duration: 1600 });
    };
    nameInput.addEventListener('blur', commitName);
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nameInput.blur(); } });
  }

  paint(startView === 'profile' ? 'profile' : 'main');
  return { close };
}
