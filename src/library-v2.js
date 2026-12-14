/**
 * Christian Digital Library (frontend preview): Featured, Discover and Book Details.
 * Saved / liked are held in memory only and reset on reload.
 */
import '../styles/library-v2.css';
import { BOOKS, SHELVES, bookOfWeek, continueReading, CATEGORIES, COLLECTIONS, details } from './library-data-v2.js';
import { escapeHTML as esc, renderBackButton } from './shell.js';
import { openReader, readingPlace } from './library-reader-v2.js';

const saved = new Set();
const liked = new Set();
const view = { tab: 'featured', query: '', category: null, topic: null };

const byId = (id) => BOOKS.find((b) => b.id === id);
const inCategory = (b, c) => b.categories.some((t) => c.topics.includes(t));

/** A cover drawn in code, so no image files are needed. */
export const cover = (b) => `<span class="sq-cover tone-${b.tone}" aria-hidden="true"><i>✦</i><b>${esc(b.title)}</b><small>${esc(b.author)}</small></span>`;
const tile = (b) => `<li><button type="button" class="sq-lib-book" data-book="${b.id}">${cover(b)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></button></li>`;
const shelf = (title, books, note = '') => `<section><h2>${esc(title)}${note ? ` <small>${note}</small>` : ''}</h2><ul class="sq-lib-shelf">${books.map(tile).join('')}</ul></section>`;
const chips = (list, on, attr) => list.map((t) => `<button type="button" class="sq-lib-chip" data-${attr}="${esc(t)}" aria-pressed="${t === on}">${esc(t)}</button>`).join('');

/* ---------------------------------------------------------------- pages */
const featured = () => `
  <button type="button" class="sq-lib-hero" data-book="${bookOfWeek.id}">
    <span class="copy"><em>Book of the Week</em><strong>${esc(bookOfWeek.title)}</strong><small>${esc(bookOfWeek.author)}</small><span class="cta">View book</span></span>
    ${cover(bookOfWeek)}</button>
  <section><h2>Continue Reading</h2><ul class="sq-lib-continue">
    ${continueReading.map((b) => `<li><button type="button" data-book="${b.id}">${cover(b)}
      <span><strong>${esc(b.title)}</strong><small>${b.progress}% read</small><span class="bar"><i style="width:${b.progress}%"></i></span></span></button></li>`).join('')}
  </ul></section>
  ${SHELVES.map((s) => shelf(s.title, s.books, s.note)).join('')}`;

/** Search or category results, or the browsing home when neither is chosen. */
function results() {
  const q = view.query.trim().toLowerCase();
  const cat = CATEGORIES.find((c) => c.name === view.category);
  if (!q && !cat) {
    return `<section><h2>Categories</h2><ul class="sq-lib-cats">${CATEGORIES.map((c, i) => {
      const n = BOOKS.filter((b) => inCategory(b, c)).length;
      return `<li><button type="button" class="c${i}" data-category="${esc(c.name)}"><span>${c.icon}</span><strong>${esc(c.name)}</strong><small>${n} ${n === 1 ? 'book' : 'books'}</small></button></li>`;
    }).join('')}</ul></section>
    ${COLLECTIONS.map((c) => shelf(c.name, c.ids.map(byId))).join('')}`;
  }
  const found = BOOKS.filter((b) =>
    (!cat || inCategory(b, cat)) &&
    (!view.topic || b.categories.includes(view.topic)) &&
    (!q || [b.title, b.author, ...b.categories, ...CATEGORIES.filter((c) => inCategory(b, c)).map((c) => c.name)].join(' ').toLowerCase().includes(q)));
  return `${cat ? `<div class="sq-lib-filter"><button type="button" class="sq-lib-clear" data-clear>✕ ${esc(cat.name)}</button>
      <div class="sq-lib-chips">${chips(cat.topics, view.topic, 'topic')}</div></div>` : ''}
    <p class="sq-lib-count">${found.length} ${found.length === 1 ? 'book' : 'books'}</p>
    ${found.length ? `<ul class="sq-lib-grid">${found.map(tile).join('')}</ul>`
      : `<div class="sq-lib-empty"><span>🔎</span><strong>No books found</strong><p>Try another title, author or topic.</p>
          <button type="button" class="sq-btn-primary" data-clear>Clear search</button></div>`}`;
}

function bookPage(b) {
  const d = details(b);
  const related = BOOKS.filter((x) => x.id !== b.id)
    .map((x) => [x, x.categories.filter((c) => b.categories.includes(c)).length * 2 + (x.author === b.author ? 3 : 0)])
    .filter(([, n]) => n).sort((a, c) => c[1] - a[1]).slice(0, 6).map(([x]) => x);
  const toggle = (set, key, on, off) => `<button type="button" class="sq-lib-act" data-${key} aria-pressed="${set.has(b.id)}">${set.has(b.id) ? on : off}</button>`;
  return `<div class="sq-lib sq-lib-detail" data-sq-lib>
    <div class="sq-lib-top">${renderBackButton('sq-lib-back')}</div>
    <header class="sq-lib-head">${cover(b)}<h1>${esc(b.title)}</h1><p>${esc(b.author)}</p></header>
    <div class="sq-lib-actions">
      <button type="button" class="sq-btn-primary" data-read>${readingPlace(b.id) ? `Continue · Chapter ${readingPlace(b.id).chapter + 1}` : 'Read Book'}</button>
      <button type="button" class="sq-lib-act" disabled>⬇ Download · soon</button>
      ${toggle(saved, 'save', '🔖 Saved', '🔖 Save for later')}
      ${toggle(liked, 'like', '♥ Liked', '♡ Like')}
    </div>
    <section><h2>About this book</h2><p>${esc(b.about)}</p>
      <div class="sq-lib-chips wrap">${b.categories.map((c) => `<span class="sq-lib-chip">${esc(c)}</span>`).join('')}</div></section>
    <section><h2>About the author</h2><p>${esc(d.bio)}</p></section>
    <dl class="sq-lib-facts">${[['First published', d.published], ['Format', 'Chapters'], ['File size', 'Not available'], ['Reading', 'Sample preview'], ['Download', 'Not yet available']]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${related.length ? shelf('Related books', related) : ''}
  </div>`;
}

/* ---------------------------------------------------------------- screen */
export function renderLibraryScreen(container) {
  if (!container) return;
  let open = null; // book id when a details page is showing
  let listScroll = 0;

  function paint() {
    if (open) { container.innerHTML = bookPage(byId(open)); return; }
    container.innerHTML = `<div class="sq-lib" data-sq-lib>
      <header><h1>Library</h1><p>Books to grow your faith and your life.</p></header>
      <div class="sq-lib-tabs" role="tablist">${[['featured', 'Featured'], ['discover', 'Discover']]
        .map(([id, label]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${view.tab === id}">${label}</button>`).join('')}</div>
      ${view.tab === 'featured' ? featured() : `
        <input type="search" class="sq-lib-search" placeholder="Search title, author or topic" aria-label="Search books" value="${esc(view.query)}" />
        <div class="sq-lib-results">${results()}</div>`}
    </div>`;
  }
  // Only the results are repainted while typing, so the keyboard stays open.
  const refresh = () => { container.querySelector('.sq-lib-results').innerHTML = results(); };

  // One listener per host, replaced if the screen is opened again.
  container.sqLibAbort?.abort();
  container.sqLibAbort = new AbortController();
  const { signal } = container.sqLibAbort;

  container.addEventListener('input', (e) => {
    if (!e.target.matches('.sq-lib-search')) return;
    view.query = e.target.value;
    refresh();
  }, { signal });

  container.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el || !el.closest('[data-sq-lib]')) return;
    const d = el.dataset;
    if (d.book) {
      if (!open) listScroll = window.scrollY;
      open = d.book; paint(); window.scrollTo(0, 0);
    } else if (el.id === 'sq-lib-back') {
      open = null; paint(); window.scrollTo(0, listScroll);
    } else if ('read' in d) {
      openReader(byId(open), () => { if (container.querySelector('[data-sq-lib]')) paint(); });
    } else if (d.tab) {
      view.tab = d.tab; paint();
    } else if (d.category) {
      view.category = d.category; view.topic = null; refresh(); window.scrollTo(0, 0);
    } else if (d.topic) {
      view.topic = view.topic === d.topic ? null : d.topic; refresh();
    } else if ('clear' in d) {
      Object.assign(view, { query: '', category: null, topic: null }); paint();
    } else if ('save' in d || 'like' in d) {
      const set = 'save' in d ? saved : liked;
      if (!set.delete(open)) set.add(open);
      const y = window.scrollY; paint(); window.scrollTo(0, y);
    }
  }, { signal });

  paint();
}