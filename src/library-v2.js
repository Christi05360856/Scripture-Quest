/**
 * Christian Digital Library — Featured page (frontend preview).
 */
import '../styles/library-v2.css';
import { BOOKS, SHELVES, bookOfWeek, continueReading } from './library-data-v2.js';
import { escapeHTML as esc, openSheet } from './shell.js';

/** A cover drawn in code, so no image files are needed. */
export const cover = (b) => `<span class="sq-cover tone-${b.tone}" aria-hidden="true"><i>✦</i><b>${esc(b.title)}</b><small>${esc(b.author)}</small></span>`;

const tile = (b) => `<li><button type="button" class="sq-lib-book" data-book="${b.id}">
  ${cover(b)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></button></li>`;

export function renderLibraryScreen(container) {
  if (!container) return;
  container.innerHTML = `<div class="sq-lib">
    <header><h1>Library</h1><p>Books to grow your faith and your life.</p></header>

    <button type="button" class="sq-lib-hero" data-book="${bookOfWeek.id}">
      <span class="copy"><em>Book of the Week</em><strong>${esc(bookOfWeek.title)}</strong>
        <small>${esc(bookOfWeek.author)}</small><span class="cta">View book</span></span>
      ${cover(bookOfWeek)}
    </button>

    <section><h2>Continue Reading</h2><ul class="sq-lib-continue">
      ${continueReading.map((b) => `<li><button type="button" data-book="${b.id}">${cover(b)}
        <span><strong>${esc(b.title)}</strong><small>${b.progress}% read</small>
        <span class="bar"><i style="width:${b.progress}%"></i></span></span></button></li>`).join('')}
    </ul></section>

    ${SHELVES.map((s) => `<section><h2>${s.title}${s.note ? ` <small>${s.note}</small>` : ''}</h2>
      <ul class="sq-lib-shelf">${s.books.map(tile).join('')}</ul></section>`).join('')}
  </div>`;

  // Quick preview for now; the full details page comes in the next batch.
  container.querySelector('.sq-lib').addEventListener('click', (e) => {
    const id = e.target.closest('[data-book]')?.dataset.book;
    const b = BOOKS.find((x) => x.id === id);
    if (!b) return;
    openSheet(`<div class="sq-lib-peek">${cover(b)}<h2>${esc(b.title)}</h2><p><strong>${esc(b.author)}</strong></p>
      <p>${esc(b.about)}</p><ul>${b.categories.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <p class="soon">Reading is coming soon.</p></div>`, { label: b.title });
  });
}