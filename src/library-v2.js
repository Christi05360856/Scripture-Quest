/**
 * Christian Digital Library
 * - Demo mode: local preview catalogue (library-data-v2.js) with in-memory state.
 * - Authenticated production mode: rights-cleared catalogue & userLibrary/{uid}
 *   persisted via Cloud Functions (library.service.js). Never injects fake/sample books.
 */
import '../styles/library-v2.css';
import * as DEMO_LIB from './library-data-v2.js';
import { escapeHTML as esc, renderBackButton, toast } from './shell.js';
import { openReader, readingPlace } from './library-reader-v2.js';
import { isDemo } from './demo-v2.js';
import {
  isProductionLibraryMode,
  fetchLibraryCatalogue,
  fetchLibraryBookContent,
  fetchUserLibrary,
  mutateUserLibrary
} from './services/library.service.js';

const view = { tab: 'featured', query: '', category: null, topic: null, shelf: 'reading', editing: false };

const INTERESTS = ['Faith', 'Prayer', 'Holy Spirit', 'Relationships', 'Marriage', 'Self-growth', 'Christian living', 'Theology', 'Finance', 'Literature'];
const MY_SHELVES = {
  reading: ['Reading', '📖', 'Nothing on the go', 'Open a book and it will wait for you here.'],
  saved: ['Saved', '🔖', 'Nothing saved yet', 'Tap “Save for later” on any book.'],
  downloaded: ['Downloads', '⬇️', 'No downloads', 'Offline reading is coming later.'],
  completed: ['Finished', '🏁', 'No finished books yet', 'Your completed books will collect here.'],
  history: ['History', '🕘', 'No history yet', 'Books you open will be listed here.']
};

export const cover = (b) => `<span class="sq-cover tone-${b.tone || 0}" aria-hidden="true"><i>✦</i><b>${esc(b.title)}</b><small>${esc(b.author)}</small></span>`;

export function renderLibraryScreen(container) {
  if (!container) return;
  const demoMode = isDemo();

  const state = {
    books: demoMode ? DEMO_LIB.BOOKS : [],
    saved: new Set(),
    liked: new Set(),
    completed: new Set(demoMode ? ['grace'] : []),
    downloaded: new Set(demoMode ? ['pilgrim', 'presence'] : []),
    history: demoMode ? [{ id: 'presence', when: 'Yesterday' }, { id: 'harmattan', when: '3 days ago' }, { id: 'grace', when: 'Last week' }] : [],
    progress: {},
    interests: new Set(demoMode ? ['Faith', 'Prayer'] : [])
  };

  let open = null;
  let listScroll = 0;
  let status = 'loading';
  let last = '';

  const byId = (id) => state.books.find((b) => b.id === id);
  const inCategory = (b, c) => (b.categories || []).some((t) => c.topics.includes(t));
  const tile = (b) => `<li><button type="button" class="sq-lib-book" data-book="${esc(b.id)}">${cover(b)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></button></li>`;
  const shelf = (title, books, note = '') => books.length
    ? `<section><h2>${esc(title)}${note ? ` <small>${esc(note)}</small>` : ''}</h2><ul class="sq-lib-shelf">${books.map(tile).join('')}</ul></section>`
    : '';
  const chips = (list, on, attr) => list.map((t) => `<button type="button" class="sq-lib-chip" data-${attr}="${esc(t)}" aria-pressed="${t === on}">${esc(t)}</button>`).join('');

  function applyUserLib(u) {
    if (!u) return;
    state.saved = new Set(u.savedIds || []);
    state.liked = new Set(u.likedIds || []);
    state.completed = new Set(u.completedIds || []);
    state.progress = u.progress || {};
    state.interests = new Set(u.interests || []);
    state.history = (u.history || []).map((h) => ({
      id: h.id,
      when: h.atMs ? new Date(h.atMs).toLocaleDateString() : 'Recently'
    }));
  }

  function featured() {
    if (!state.books.length) {
      return `<div class="sq-lib-empty"><span>📚</span><strong>Library catalogue coming soon</strong>
        <p>Verified, rights-cleared Christian books will appear here once published.</p></div>`;
    }
    if (demoMode) {
      return `
        <button type="button" class="sq-lib-hero" data-book="${DEMO_LIB.bookOfWeek.id}">
          <span class="copy"><em>Book of the Week</em><strong>${esc(DEMO_LIB.bookOfWeek.title)}</strong><small>${esc(DEMO_LIB.bookOfWeek.author)}</small><span class="cta">View book</span></span>
          ${cover(DEMO_LIB.bookOfWeek)}</button>
        <section><h2>Continue Reading</h2><ul class="sq-lib-continue">
          ${DEMO_LIB.continueReading.map((b) => `<li><button type="button" data-book="${b.id}">${cover(b)}
            <span><strong>${esc(b.title)}</strong><small>${b.progress}% read</small><span class="bar"><i style="width:${b.progress}%"></i></span></span></button></li>`).join('')}
        </ul></section>
        ${DEMO_LIB.SHELVES.map((s) => shelf(s.title, s.books, s.note)).join('')}`;
    }

    const botw = state.books.find((b) => b.bookOfWeek) || state.books[0];
    const inProgress = Object.entries(state.progress)
      .filter(([id, p]) => byId(id) && p && p.pct > 0 && !state.completed.has(id))
      .map(([id, p]) => ({ ...byId(id), progress: p.pct }));
    const intl = state.books.filter((b) => b.origin !== 'ng');
    const ng = state.books.filter((b) => b.origin === 'ng');

    return `
      <button type="button" class="sq-lib-hero" data-book="${esc(botw.id)}">
        <span class="copy"><em>Featured Book</em><strong>${esc(botw.title)}</strong><small>${esc(botw.author)}</small><span class="cta">View book</span></span>
        ${cover(botw)}</button>
      ${inProgress.length ? `<section><h2>Continue Reading</h2><ul class="sq-lib-continue">
        ${inProgress.map((b) => `<li><button type="button" data-book="${esc(b.id)}">${cover(b)}
          <span><strong>${esc(b.title)}</strong><small>${b.progress}% read</small><span class="bar"><i style="width:${b.progress}%"></i></span></span></button></li>`).join('')}
      </ul></section>` : ''}
      ${shelf('All Approved Books', state.books)}
      ${shelf('Nigerian Authors', ng)}
      ${shelf('International Authors', intl)}`;
  }

  function results() {
    const q = view.query.trim().toLowerCase();
    const cat = DEMO_LIB.CATEGORIES.find((c) => c.name === view.category);
    if (!q && !cat) {
      return `<section><h2>Categories</h2><ul class="sq-lib-cats">${DEMO_LIB.CATEGORIES.map((c, i) => {
        const n = state.books.filter((b) => inCategory(b, c)).length;
        return `<li><button type="button" class="c${i}" data-category="${esc(c.name)}"><span>${c.icon}</span><strong>${esc(c.name)}</strong><small>${n} ${n === 1 ? 'book' : 'books'}</small></button></li>`;
      }).join('')}</ul></section>
      ${demoMode ? DEMO_LIB.COLLECTIONS.map((c) => shelf(c.name, c.ids.map(byId).filter(Boolean))).join('') : ''}`;
    }
    const found = state.books.filter((b) =>
      (!cat || inCategory(b, cat)) &&
      (!view.topic || (b.categories || []).includes(view.topic)) &&
      (!q || [b.title, b.author, ...(b.categories || []), ...DEMO_LIB.CATEGORIES.filter((c) => inCategory(b, c)).map((c) => c.name)].join(' ').toLowerCase().includes(q)));
    return `${cat ? `<div class="sq-lib-filter"><button type="button" class="sq-lib-clear" data-clear>✕ ${esc(cat.name)}</button>
        <div class="sq-lib-chips">${chips(cat.topics, view.topic, 'topic')}</div></div>` : ''}
      <p class="sq-lib-count">${found.length} ${found.length === 1 ? 'book' : 'books'}</p>
      ${found.length ? `<ul class="sq-lib-grid">${found.map(tile).join('')}</ul>`
        : `<div class="sq-lib-empty"><span>🔎</span><strong>No books found</strong><p>Try another title, author or topic.</p>
            <button type="button" class="sq-btn-primary" data-clear>Clear search</button></div>`}`;
  }

  function bookPage(b) {
    if (!b) return `<div class="sq-lib" data-sq-lib><div class="sq-lib-top">${renderBackButton('sq-lib-back')}</div><p>Book not found.</p></div>`;
    const d = demoMode ? DEMO_LIB.details(b) : { published: b.publishedYear || 'Not available', bio: b.bio || 'Verified catalogue entry.' };
    const related = state.books.filter((x) => x.id !== b.id)
      .map((x) => [x, (x.categories || []).filter((c) => (b.categories || []).includes(c)).length * 2 + (x.author === b.author ? 3 : 0)])
      .filter(([, n]) => n).sort((a, c) => c[1] - a[1]).slice(0, 6).map(([x]) => x);
    const toggle = (set, key, on, off) => `<button type="button" class="sq-lib-act" data-${key} aria-pressed="${set.has(b.id)}">${set.has(b.id) ? on : off}</button>`;
    const localPlace = readingPlace(b.id);
    const remoteProg = state.progress[b.id];
    const resumeChapter = localPlace ? localPlace.chapter + 1 : (remoteProg?.chapter ? remoteProg.chapter + 1 : null);

    return `<div class="sq-lib sq-lib-detail" data-sq-lib>
      <div class="sq-lib-top">${renderBackButton('sq-lib-back')}</div>
      <header class="sq-lib-head">${cover(b)}<h1>${esc(b.title)}</h1><p>${esc(b.author)}</p></header>
      <div class="sq-lib-actions">
        <button type="button" class="sq-btn-primary" data-read>${resumeChapter ? `Continue · Chapter ${resumeChapter}` : 'Read Book'}</button>
        <button type="button" class="sq-lib-act" disabled>⬇ Download · soon</button>
        ${toggle(state.saved, 'save', '🔖 Saved', '🔖 Save for later')}
        ${toggle(state.liked, 'like', '♥ Liked', '♡ Like')}
      </div>
      <section><h2>About this book</h2><p>${esc(b.about)}</p>
        <div class="sq-lib-chips wrap">${(b.categories || []).map((c) => `<span class="sq-lib-chip">${esc(c)}</span>`).join('')}</div></section>
      <section><h2>About the author</h2><p>${esc(d.bio)}</p></section>
      <dl class="sq-lib-facts">${[
        ['First published', d.published],
        ['Edition', b.edition || 'Standard'],
        ['Rights', b.rightsStatus === 'public_domain' ? 'Public Domain' : b.rightsStatus === 'licensed' ? 'Licensed' : 'Preview'],
        ['Reading', demoMode ? 'Sample preview' : 'Licensed reader'],
        ['Download', 'Not yet available']
      ].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${related.length ? shelf('Related books', related) : ''}
    </div>`;
  }

  function myRows() {
    if (view.shelf === 'history') return state.history.map((h) => [byId(h.id), h.when, null]).filter(([b]) => b);
    if (view.shelf === 'saved') return [...state.saved].map((id) => byId(id)).filter(Boolean).map((b) => [b, b.author, null]);
    if (view.shelf === 'downloaded') return [...state.downloaded].map((id) => byId(id)).filter(Boolean).map((b) => [b, 'Sample download', null]);
    if (view.shelf === 'completed') return [...state.completed].map((id) => byId(id)).filter(Boolean).map((b) => [b, 'Finished ✓', null]);

    const openMap = new Map(demoMode ? DEMO_LIB.continueReading.map((b) => [b.id, b.progress]) : []);
    for (const [id, p] of Object.entries(state.progress)) {
      if (byId(id) && p?.pct > 0) openMap.set(id, p.pct);
    }
    state.books.forEach((b) => {
      const p = readingPlace(b.id);
      if (p) openMap.set(b.id, Math.max(1, Math.round(((p.chapter + 1) / Math.max(1, b.chapterCount || 3)) * 100)));
    });
    state.completed.forEach((id) => openMap.delete(id));
    return [...openMap].map(([id, pct]) => [byId(id), `${pct}% read`, pct]).filter(([b]) => b);
  }

  function mine() {
    if (view.editing) {
      return `<section class="sq-lib-prefs"><h2>What do you like to read?</h2><p>Pick as many as you like. You can change them any time.</p>
        <div class="sq-lib-chips wrap">${INTERESTS.map((t) => `<button type="button" class="sq-lib-chip big" data-interest="${t}" aria-pressed="${state.interests.has(t)}">${t}</button>`).join('')}</div>
        <button type="button" class="sq-btn-primary" data-prefs="done">Done · ${state.interests.size} selected</button></section>`;
    }
    const rows = myRows();
    const [, icon, title, hint] = MY_SHELVES[view.shelf];
    return `<button type="button" class="sq-lib-interests" data-prefs="edit"><span>🎯</span>
        <span><strong>Your reading interests</strong><small>${state.interests.size ? esc([...state.interests].join(', ')) : 'Choose what you enjoy'}</small></span><b>›</b></button>
      <div class="sq-lib-chips">${Object.entries(MY_SHELVES).map(([k, v]) => `<button type="button" class="sq-lib-chip big" data-shelf="${k}" aria-pressed="${view.shelf === k}">${v[0]}</button>`).join('')}</div>
      ${rows.length ? `<ul class="sq-lib-continue">${rows.map(([b, line, pct]) => `<li><button type="button" data-book="${esc(b.id)}">${cover(b)}
          <span><strong>${esc(b.title)}</strong><small>${esc(line)}</small>${pct === null ? '' : `<span class="bar"><i style="width:${pct}%"></i></span>`}</span></button></li>`).join('')}</ul>`
        : `<div class="sq-lib-empty"><span>${icon}</span><strong>${title}</strong><p>${hint}</p>
            <button type="button" class="sq-btn-primary" data-tab="discover">Find a book</button></div>`}`;
  }

  function waiting(s) {
    return `<div class="sq-lib" data-sq-lib><header><h1>Library</h1></header>${s === 'error'
      ? `<div class="sq-lib-empty"><span>📡</span><strong>Couldn’t load the Library</strong><p>Check your connection and try again.</p>
          <button type="button" class="sq-btn-primary" data-retry>Try again</button></div>`
      : `<div class="sq-lib-skel" aria-busy="true" aria-label="Loading books"><i class="wide"></i><i></i><i></i><i></i><i></i><i></i><i></i></div>`}</div>`;
  }

  function paint() {
    const key = status + (open || view.tab);
    const enter = key === last ? '' : 'enter';
    last = key;
    if (status !== 'ready') { container.innerHTML = waiting(status); return; }
    if (open) {
      container.innerHTML = bookPage(byId(open));
      container.firstElementChild.classList.toggle('sq-lib-detail', Boolean(enter));
      return;
    }
    container.innerHTML = `<div class="sq-lib ${enter}" data-sq-lib>
      <header><h1>Library</h1><p>Books to grow your faith and your life.</p></header>
      <div class="sq-lib-tabs" role="tablist">${[['featured', 'Featured'], ['discover', 'Discover'], ['mine', 'My Library']]
        .map(([id, label]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${view.tab === id}">${label}</button>`).join('')}</div>
      ${view.tab === 'featured' ? featured() : view.tab === 'mine' ? mine() : `
        <input type="search" class="sq-lib-search" placeholder="Search title, author or topic" aria-label="Search books" value="${esc(view.query)}" />
        <div class="sq-lib-results">${results()}</div>`}
    </div>`;
  }

  const refresh = () => {
    const el = container.querySelector('.sq-lib-results');
    if (el) el.innerHTML = results();
  };

  container.sqLibAbort?.abort();
  container.sqLibAbort = new AbortController();
  const { signal } = container.sqLibAbort;

  container.addEventListener('input', (e) => {
    if (!e.target.matches('.sq-lib-search')) return;
    view.query = e.target.value;
    refresh();
  }, { signal });

  container.addEventListener('click', async (e) => {
    const el = e.target.closest('button');
    if (!el || !el.closest('[data-sq-lib]')) return;
    const d = el.dataset;
    if ('retry' in d) {
      load();
    } else if (d.book) {
      showBook(d.book);
    } else if (el.id === 'sq-lib-back') {
      window.history.back();
    } else if ('read' in d) {
      const id = open;
      const book = byId(id);
      if (!book) return;
      const at = state.history.findIndex((h) => h.id === id);
      if (at > -1) state.history.splice(at, 1);
      state.history.unshift({ id, when: 'Just now' });

      let chapters = null;
      if (isProductionLibraryMode()) {
        mutateUserLibrary({ action: 'record_open', bookId: id }).catch(() => {});
        try {
          const content = await fetchLibraryBookContent(id);
          chapters = content?.chapters || null;
        } catch (err) {
          toast(err?.message || 'Book content is not available yet.', { type: 'error' });
          return;
        }
        if (!chapters || !chapters.length) {
          toast('Book content is not available yet.', { type: 'info' });
          return;
        }
      }

      let lastSentPct = -1;
      openReader(book, (finished) => {
        if (finished) state.completed.add(id);
        if (isProductionLibraryMode()) {
          mutateUserLibrary({
            action: 'update_progress',
            bookId: id,
            chapter: readingPlace(id)?.chapter || 0,
            pct: finished ? 100 : Math.max(0, lastSentPct),
            finished: Boolean(finished)
          }).then(applyUserLib).catch(() => {});
        }
        if (container.querySelector('[data-sq-lib]')) paint();
      }, {
        chapters,
        onProgress: ({ pct }) => { lastSentPct = pct; }
      });
    } else if (d.tab) {
      view.tab = d.tab; view.editing = false; paint();
    } else if (d.shelf) {
      view.shelf = d.shelf; paint();
    } else if (d.prefs) {
      view.editing = d.prefs === 'edit';
      if (d.prefs === 'done' && isProductionLibraryMode()) {
        mutateUserLibrary({ action: 'update_prefs', interests: [...state.interests] }).catch(() => {});
      }
      paint();
    } else if (d.interest) {
      if (!state.interests.delete(d.interest)) state.interests.add(d.interest);
      paint();
    } else if (d.category) {
      view.category = d.category; view.topic = null; refresh(); window.scrollTo(0, 0);
    } else if (d.topic) {
      view.topic = view.topic === d.topic ? null : d.topic; refresh();
    } else if ('clear' in d) {
      Object.assign(view, { query: '', category: null, topic: null }); paint();
    } else if ('save' in d || 'like' in d) {
      const isSave = 'save' in d;
      const set = isSave ? state.saved : state.liked;
      if (!set.delete(open)) set.add(open);
      const y = window.scrollY; paint(); window.scrollTo(0, y);
      if (isProductionLibraryMode()) {
        mutateUserLibrary({ action: isSave ? 'toggle_save' : 'toggle_like', bookId: open })
          .then(applyUserLib)
          .catch(() => toast('Could not save change. Please try again.', { type: 'error' }));
      }
    }
  }, { signal });

  function showBook(id) {
    if (!open) listScroll = window.scrollY;
    window.history.pushState({ sqBook: id }, '');
    open = id; paint(); window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', (e) => {
    if (e.state?.sqReader || !container.querySelector('[data-sq-lib]')) return;
    const id = byId(e.state?.sqBook)?.id || null;
    if (id === open) return;
    open = id; paint(); window.scrollTo(0, id ? 0 : listScroll);
  }, { signal });

  async function load() {
    status = 'loading'; paint();
    if (demoMode) {
      const preview = new URLSearchParams(window.location.search).get('library');
      setTimeout(() => {
        if (signal.aborted || !container.querySelector('[data-sq-lib]')) return;
        status = preview === 'error' ? 'error' : 'ready';
        paint();
      }, 250);
      return;
    }

    try {
      const [catRes, userRes] = await Promise.all([
        fetchLibraryCatalogue(),
        fetchUserLibrary().catch(() => null)
      ]);
      if (signal.aborted || !container.querySelector('[data-sq-lib]')) return;
      state.books = Array.isArray(catRes?.books) ? catRes.books : [];
      if (userRes) applyUserLib(userRes);
      status = 'ready';
      paint();
    } catch (_) {
      if (signal.aborted || !container.querySelector('[data-sq-lib]')) return;
      status = 'error';
      paint();
    }
  }

  load();
}
