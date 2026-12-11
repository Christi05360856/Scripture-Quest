/**
 * ScriptureQuest v2 — Friends
 * Tabs: Friends · Requests · Find (search, contacts with consent, suggestions).
 * Optimistic updates: every action responds instantly and rolls back with a message on failure.
 */
import { renderMascot } from './mascot.js';
import { avatarHTML } from './avatar-v2.js';
import { escapeHTML, openSheet, closeSheet, toast } from './shell.js';
import { getFriendsApi } from './friends-data-v2.js';

const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const CONTACTS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>';
const LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>';

const num = (n) => Number(n || 0).toLocaleString();

export function renderFriendsScreen(container, { navigate } = {}) {
  if (!container) return;
  const api = getFriendsApi();
  const alive = () => container.isConnected && container.querySelector('[data-sq-fr]');
  const S = {
    tab: 'friends', loading: true, error: false,
    data: { friends: [], incoming: [], outgoing: [], suggestions: [] },
    query: '', results: null, searching: false, contacts: null, contactsLoading: false,
    pending: new Set(), first: true
  };
  let searchTimer = null;
  let searchSeq = 0;

  const go = (s) => (typeof navigate === 'function' ? navigate(s) : window.showScreen?.(s));
  const av = (p, size = 48) => avatarHTML(p.id, { size, seed: p.id });
  const sub = (p) => `🔥 ${num(p.streak)} · Level ${num(p.level)}`;

  /* ------------------------------------------------ unavailable (no backend yet) */
  if (!api.available) {
    container.innerHTML = `
      <div class="sq-fr sq-fr-soon" data-sq-fr>
        <button type="button" class="sq-fr-back" id="sq-fr-back-btn" aria-label="Back">${BACK}</button>
        ${renderMascot({ size: 120, mood: 'happy' })}
        <h1>Friends are almost here</h1>
        <p>Soon you’ll be able to add friends, compare streaks and read together. Invite someone now so you’re connected on day one.</p>
        <button type="button" class="sq-btn-primary" id="sq-fr-invite">Invite friends</button>
      </div>`;
    container.querySelector('#sq-fr-back-btn').addEventListener('click', () => go('profile'));
    container.querySelector('#sq-fr-invite').addEventListener('click', invite);
    return;
  }

  /* ------------------------------------------------ helpers */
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

  const move = (id, from, to, extra = {}) => {
    const p = [...S.data.friends, ...S.data.incoming, ...S.data.outgoing, ...S.data.suggestions, ...(S.results || []), ...(S.contacts || [])]
      .find((x) => x.id === id);
    ['friends', 'incoming', 'outgoing', 'suggestions'].forEach((k) => { S.data[k] = S.data[k].filter((x) => x.id !== id); });
    if (p && to) { p.status = extra.status || p.status; S.data[to].unshift(p); }
    [S.results, S.contacts].forEach((list) => list?.forEach((x) => { if (x.id === id && extra.status) x.status = extra.status; }));
  };

  /** Runs an action optimistically; restores the previous state if it fails. */
  async function act(id, optimistic, call, failMsg) {
    if (S.pending.has(id)) return;
    S.pending.add(id);
    const snapshot = JSON.stringify([S.data, S.results, S.contacts]);
    optimistic();
    paint();
    try {
      const ok = await call();
      if (!ok) throw new Error('rejected');
    } catch (_) {
      [S.data, S.results, S.contacts] = JSON.parse(snapshot);
      toast(failMsg, { type: 'error' });
    } finally {
      S.pending.delete(id);
      if (alive()) paint();
    }
  }

  const request = (p) => act(p.id, () => move(p.id, null, 'outgoing', { status: 'outgoing' }), () => api.request(p.id), 'Couldn’t send the request. Try again.');
  const cancel = (p) => act(p.id, () => move(p.id, null, null, { status: 'none' }), () => api.cancel(p.id), 'Couldn’t cancel. Try again.');
  const accept = (p) => act(p.id, () => move(p.id, null, 'friends', { status: 'friend' }), () => api.accept(p.id), 'Couldn’t accept. Try again.');
  const decline = (p) => act(p.id, () => move(p.id, null, null, { status: 'none' }), () => api.decline(p.id), 'Couldn’t decline. Try again.');
  const removeFriend = (p) => act(p.id, () => move(p.id, null, null, { status: 'none' }), () => api.remove(p.id), 'Couldn’t remove. Try again.');

  const find = (id) => [...S.data.friends, ...S.data.incoming, ...S.data.outgoing, ...S.data.suggestions, ...(S.results || []), ...(S.contacts || [])].find((p) => p.id === id);

  /* ------------------------------------------------ rows */
  function actionButton(p) {
    const busy = S.pending.has(p.id) ? 'disabled' : '';
    switch (p.status) {
      case 'friend':   return '<span class="sq-fr-tag is-ok">Friends</span>';
      case 'outgoing': return `<button type="button" class="sq-fr-btn is-muted" data-act="cancel" data-id="${p.id}" ${busy}>Requested</button>`;
      case 'incoming': return `<button type="button" class="sq-fr-btn" data-act="accept" data-id="${p.id}" ${busy}>Accept</button>`;
      default:         return `<button type="button" class="sq-fr-btn" data-act="add" data-id="${p.id}" ${busy}>Add</button>`;
    }
  }

  const personRow = (p, right) => `
    <li class="sq-fr-row">
      <span class="sq-fr-av">${av(p)}</span>
      <span class="sq-fr-who"><strong>${escapeHTML(p.name)}</strong><small>${sub(p)}</small></span>
      ${right}
    </li>`;

  const skeleton = `<ul class="sq-fr-list" aria-busy="true" aria-label="Loading">${Array.from({ length: 4 }, () => '<li class="sq-fr-sk"></li>').join('')}</ul>`;

  function friendsTab() {
    if (S.loading) return skeleton;
    if (!S.data.friends.length) {
      return `<div class="sq-fr-empty">${renderMascot({ size: 96, mood: 'happy' })}<h2>No friends yet</h2><p>Add people you read with and cheer each other on.</p>
        <button type="button" class="sq-btn-primary" id="sq-fr-go-find">Find friends</button></div>`;
    }
    return `<ul class="sq-fr-list">${S.data.friends.map((p) => `
      <li class="sq-fr-row is-tap" data-open="${p.id}" tabindex="0" role="button" aria-label="${escapeHTML(p.name)}, open">
        <span class="sq-fr-av">${av(p)}</span>
        <span class="sq-fr-who"><strong>${escapeHTML(p.name)}</strong><small>${sub(p)}</small></span>
        <span class="sq-fr-chev" aria-hidden="true">${CHEV}</span>
      </li>`).join('')}</ul>`;
  }

  function requestsTab() {
    if (S.loading) return skeleton;
    const { incoming, outgoing } = S.data;
    if (!incoming.length && !outgoing.length) {
      return `<div class="sq-fr-empty">${renderMascot({ size: 96, mood: 'sleepy' })}<h2>No pending requests</h2><p>New friend requests will show up here.</p></div>`;
    }
    return `
      ${incoming.length ? `<h3 class="sq-fr-h">Wants to be friends</h3><ul class="sq-fr-list">${incoming.map((p) => personRow(p, `
        <span class="sq-fr-pair"><button type="button" class="sq-fr-btn" data-act="accept" data-id="${p.id}" ${S.pending.has(p.id) ? 'disabled' : ''}>Accept</button>
        <button type="button" class="sq-fr-btn is-ghost" data-act="decline" data-id="${p.id}" ${S.pending.has(p.id) ? 'disabled' : ''} aria-label="Decline ${escapeHTML(p.name)}">Decline</button></span>`)).join('')}</ul>` : ''}
      ${outgoing.length ? `<h3 class="sq-fr-h">Sent by you</h3><ul class="sq-fr-list">${outgoing.map((p) => personRow(p, `<button type="button" class="sq-fr-btn is-muted" data-act="cancel" data-id="${p.id}" ${S.pending.has(p.id) ? 'disabled' : ''}>Cancel</button>`)).join('')}</ul>` : ''}`;
  }

  function findTab() {
    const q = S.query.trim();
    let results = '';
    if (q.length >= 2) {
      if (S.searching && !S.results) results = skeleton;
      else if (S.results && !S.results.length) results = `<div class="sq-fr-empty is-compact"><h2>No one found</h2><p>Check the spelling, or invite them with a link.</p></div>`;
      else if (S.results) results = `<ul class="sq-fr-list">${S.results.map((p) => personRow(p, actionButton(p))).join('')}</ul>`;
    }
    const contacts = S.contactsLoading
      ? skeleton
      : S.contacts
        ? (S.contacts.length
          ? `<h3 class="sq-fr-h">From your contacts</h3><ul class="sq-fr-list">${S.contacts.map((p) => personRow(p, actionButton(p))).join('')}</ul>`
          : '<p class="sq-fr-note">None of your contacts are on ScriptureQuest yet.</p>')
        : '';
    return `
      <label class="sq-fr-search">${SEARCH}<input type="search" id="sq-fr-q" placeholder="Search by name" aria-label="Search people by name" value="${escapeHTML(S.query)}" autocomplete="off" enterkeyhint="search" /></label>
      ${q.length >= 2 ? results : `
        <div class="sq-fr-cards">
          <button type="button" class="sq-fr-card" id="sq-fr-contacts"><span class="ico">${CONTACTS}</span><span><strong>Find from contacts</strong><small>See which of your contacts already use ScriptureQuest</small></span><span class="sq-fr-chev">${CHEV}</span></button>
          <button type="button" class="sq-fr-card" id="sq-fr-link"><span class="ico">${LINK}</span><span><strong>Share invite link</strong><small>Send it by message or social</small></span><span class="sq-fr-chev">${CHEV}</span></button>
        </div>
        ${contacts}
        ${!S.loading && S.data.suggestions.length ? `<h3 class="sq-fr-h">People you may know</h3><ul class="sq-fr-list">${S.data.suggestions.map((p) => personRow(p, actionButton(p))).join('')}</ul>` : ''}
        ${S.loading ? skeleton : ''}`}`;
  }

  /* ------------------------------------------------ paint */
  function paint() {
    if (!container.isConnected) return;
    const focusSearch = document.activeElement?.id === 'sq-fr-q';
    const caret = focusSearch ? document.activeElement.selectionStart : 0;
    const nReq = S.data.incoming.length;
    const body = S.tab === 'friends' ? friendsTab() : S.tab === 'requests' ? requestsTab() : findTab();

    container.innerHTML = `
      <div class="sq-fr ${S.first ? 'is-first' : ''}" data-sq-fr>
        <header class="sq-fr-head">
          <button type="button" class="sq-fr-back" id="sq-fr-back-btn" aria-label="Back to profile">${BACK}</button>
          <div><h1>Friends</h1><p>${S.loading ? 'Loading…' : `${S.data.friends.length} ${S.data.friends.length === 1 ? 'friend' : 'friends'}`}</p></div>
        </header>
        <div class="sq-fr-tabs" role="tablist" aria-label="Friends sections">
          ${[['friends', 'Friends'], ['requests', 'Requests'], ['find', 'Find']].map(([id, label]) => `
            <button type="button" role="tab" class="sq-fr-tab ${S.tab === id ? 'is-on' : ''}" aria-selected="${S.tab === id}" data-tab="${id}">${label}${id === 'requests' && nReq ? `<b class="sq-fr-badge" aria-label="${nReq} new">${nReq}</b>` : ''}</button>`).join('')}
        </div>
        <div class="sq-fr-body">${S.error ? errorBlock() : body}</div>
      </div>`;
    S.first = false;
    bind();
    if (focusSearch) { const i = container.querySelector('#sq-fr-q'); i?.focus(); try { i?.setSelectionRange(caret, caret); } catch (_) { /* ignore */ } }
  }

  const errorBlock = () => `<div class="sq-fr-empty">${renderMascot({ size: 96, mood: 'sleepy' })}<h2>Couldn’t load friends</h2><p>Check your connection and try again.</p><button type="button" class="sq-btn-primary" id="sq-fr-retry">Try again</button></div>`;

  function bind() {
    const q = (s) => container.querySelector(s);
    q('#sq-fr-back-btn')?.addEventListener('click', () => go('profile'));
    q('#sq-fr-retry')?.addEventListener('click', load);
    q('#sq-fr-go-find')?.addEventListener('click', () => { S.tab = 'find'; paint(); });
    container.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { S.tab = b.dataset.tab; paint(); }));
    container.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const p = find(b.dataset.id);
      if (!p) return;
      ({ add: request, cancel, accept, decline })[b.dataset.act]?.(p);
    }));
    container.querySelectorAll('[data-open]').forEach((r) => {
      const open = () => openFriend(find(r.dataset.open));
      r.addEventListener('click', open);
      r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    q('#sq-fr-link')?.addEventListener('click', invite);
    q('#sq-fr-contacts')?.addEventListener('click', openContactsConsent);
    const input = q('#sq-fr-q');
    input?.addEventListener('input', () => {
      S.query = input.value;
      S.results = null;
      clearTimeout(searchTimer);
      if (S.query.trim().length < 2) { S.searching = false; paint(); return; }
      S.searching = true;
      paint();
      const seq = ++searchSeq;
      searchTimer = setTimeout(async () => {
        try {
          const r = await api.search(S.query);
          if (seq !== searchSeq || !alive()) return; // a newer search replaced this one
          S.results = r; S.searching = false; paint();
        } catch (_) {
          if (seq !== searchSeq || !alive()) return;
          S.results = []; S.searching = false; paint();
          toast('Search failed. Try again.', { type: 'error' });
        }
      }, 280);
    });
  }

  /* ------------------------------------------------ sheets */
  function openFriend(p) {
    if (!p) return;
    openSheet(`
      <div class="sq-fr-sheet">
        <span class="sq-fr-av xl">${avatarHTML(p.id, { size: 96, seed: p.id })}</span>
        <h3 class="sq-sheet-title">${escapeHTML(p.name)}</h3>
        <ul class="sq-fr-stats">
          <li><strong>${num(p.streak)}</strong><small>Day streak</small></li>
          <li><strong>${num(p.level)}</strong><small>Level</small></li>
          <li><strong>${num(p.xp)}</strong><small>XP this week</small></li>
        </ul>
        <button type="button" class="sq-btn-danger" id="sq-fr-remove">Remove friend</button>
        <button type="button" class="sq-q-ghost" id="sq-fr-close">Close</button>
      </div>`, {
      label: `${p.name}, friend`,
      onMount: (sheet) => {
        sheet.querySelector('#sq-fr-close').addEventListener('click', closeSheet);
        sheet.querySelector('#sq-fr-remove').addEventListener('click', () => {
          const btn = sheet.querySelector('#sq-fr-remove');
          if (btn.dataset.confirm !== '1') { btn.dataset.confirm = '1'; btn.textContent = `Yes, remove ${p.name.split(' ')[0]}`; return; }
          closeSheet();
          removeFriend(p);
        });
      }
    });
  }

  function openContactsConsent() {
    openSheet(`
      <div class="sq-fr-sheet">
        <span class="sq-fr-sheet-ico" aria-hidden="true">${CONTACTS}</span>
        <h3 class="sq-sheet-title">Find friends from your contacts?</h3>
        <p class="sq-sheet-text">You choose which contacts to share. They’re used only to find people who already use ScriptureQuest, and nothing is shown to other users. You can say no and still add friends by name or link.</p>
        <button type="button" class="sq-btn-primary" id="sq-fr-allow">Choose contacts</button>
        <button type="button" class="sq-q-ghost" id="sq-fr-deny">Not now</button>
      </div>`, {
      label: 'Find friends from contacts',
      onMount: (sheet) => {
        sheet.querySelector('#sq-fr-deny').addEventListener('click', closeSheet);
        sheet.querySelector('#sq-fr-allow').addEventListener('click', async () => {
          closeSheet();
          let picked = [];
          try {
            if (navigator.contacts?.select) picked = await navigator.contacts.select(['name', 'tel'], { multiple: true });
          } catch (_) { toast('Contacts weren’t shared', { type: 'info' }); return; }
          S.contactsLoading = true; paint();
          try { S.contacts = await api.matchContacts(picked); } catch (_) { S.contacts = []; toast('Couldn’t check contacts. Try again.', { type: 'error' }); }
          S.contactsLoading = false;
          if (alive()) paint();
        });
      }
    });
  }

  /* ------------------------------------------------ data */
  async function load() {
    S.loading = true; S.error = false; paint();
    try {
      const snap = await api.snapshot();
      if (!alive()) return;
      S.data = snap;
      S.loading = false;
      if (S.tab === 'friends' && !snap.friends.length && snap.incoming.length) S.tab = 'requests';
    } catch (_) {
      if (!alive()) return;
      S.loading = false; S.error = true;
    }
    paint();
  }

  load();
}