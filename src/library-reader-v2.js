/**
 * Library reader (frontend preview). The text is original SAMPLE writing, not the real books.
 * Position and display settings are kept in memory only.
 */
import '../styles/library-reader-v2.css';
import { escapeHTML as esc } from './shell.js';

const SAMPLE = [
  { title: 'A Quiet Beginning', text: [
    'This is sample text, written to show how a chapter will look. The real book will appear here once its text and rights are ready.',
    'Morning came slowly over the town. Before the markets opened and the first buses called for passengers, there was a short space of quiet, and it was enough.',
    'Many of us wait for a large, empty hour before we begin to pray or read. That hour rarely arrives. A few honest minutes, kept every day, will carry a person further than a great plan that is never started.',
    'So begin where you are. Open the page. Read a little, and let what you read stay with you through the day.'] },
  { title: 'The Long Middle', text: [
    'Starting is exciting. Continuing is where the work is. After the first week the pages feel ordinary, and ordinary is easy to postpone.',
    'A farmer does not dig up the seed each evening to check on it. He waters, he waits and he returns the next morning.',
    'Faithfulness is often quiet. It looks like coming back after a missed day without spending an hour on regret.',
    'If you have been away, you have not lost the road. It is still under your feet.'] },
  { title: 'Carrying It With You', text: [
    'A chapter is finished when something from it goes with you into the next conversation, the next decision, the next difficult hour.',
    'Choose one line of thought from today and keep it close. Ask what it changes about how you will speak to the next person you meet.',
    'Then rest. Tomorrow there will be another page.'] }
];

const prefs = { size: 18, theme: 'light' };
const places = new Map(); // bookId -> { chapter, top }

export const readingPlace = (id) => places.get(id);

export function openReader(book, onClose, { chapters = null, onProgress = null } = {}) {
  if (document.getElementById('sq-reader')) return;
  const list = Array.isArray(chapters) && chapters.length ? chapters : SAMPLE;
  const isSample = list === SAMPLE;
  let finished = false;
  let { chapter = 0, top = 0 } = places.get(book.id) || {};
  if (chapter >= list.length) chapter = 0;

  const el = document.createElement('div');
  el.id = 'sq-reader';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Reading ${book.title}`);
  el.innerHTML = `
    <header>
      <button type="button" data-r="close" aria-label="Back to book">←</button>
      <div><strong>${esc(book.title)}</strong><small>${esc(book.author)}</small></div>
      <button type="button" data-r="aa" aria-label="Reading settings" aria-expanded="false">Aa</button>
      <span class="bar"><i></i></span>
    </header>
    <div class="sq-rd-panel" hidden>
      <div class="row"><button type="button" data-size="-1">A−</button><output></output><button type="button" data-size="1">A+</button></div>
      <div class="row">${['light', 'sepia', 'dark'].map((t) => `<button type="button" data-theme-pick="${t}" class="sw-${t}">${t}</button>`).join('')}</div>
      <select aria-label="Chapters">${list.map((c, i) => `<option value="${i}">${i + 1}. ${esc(c.title || `Chapter ${i + 1}`)}</option>`).join('')}</select>
    </div>
    <main tabindex="-1"></main>
    <footer><button type="button" data-r="prev">‹ Previous</button><span></span><button type="button" data-r="next"></button></footer>`;
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';

  const q = (s) => el.querySelector(s);
  const page = q('main');

  function progress() {
    const room = page.scrollHeight - page.clientHeight;
    const part = room > 0 ? page.scrollTop / room : 1;
    const pct = Math.round(((chapter + part) / list.length) * 100);
    q('.bar i').style.width = `${pct}%`;
    places.set(book.id, { chapter, top: page.scrollTop });
    onProgress?.({ chapter, pct, finished: false });
  }
  function look() {
    el.dataset.look = prefs.theme;
    page.style.fontSize = `${prefs.size}px`;
    q('output').textContent = `${prefs.size}px`;
    el.querySelectorAll('[data-theme-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themePick === prefs.theme)));
    progress();
  }
  function show(scroll = 0) {
    const c = list[chapter];
    const paragraphs = Array.isArray(c.text) ? c.text : String(c.text || '').split(/\n+/).filter(Boolean);
    page.innerHTML = `<article><small>Chapter ${chapter + 1}${isSample ? ' · Sample text' : ''}</small><h2>${esc(c.title || `Chapter ${chapter + 1}`)}</h2>${paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</article>`;
    page.scrollTop = scroll;
    q('[data-r="prev"]').disabled = chapter === 0;
    q('[data-r="next"]').textContent = chapter === list.length - 1 ? 'Finish ✓' : 'Next ›';
    q('footer span').textContent = `${chapter + 1} / ${list.length}`;
    q('select').value = String(chapter);
    look();
  }

  // The phone's back button closes the reader instead of leaving the app.
  history.pushState({ sqReader: true }, '');
  function remove() {
    window.removeEventListener('popstate', remove);
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
    el.remove();
    onClose?.(finished);
  }
  const close = () => history.back();
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  window.addEventListener('popstate', remove);
  document.addEventListener('keydown', onKey);

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { r, size, themePick } = b.dataset;
    if (r === 'close') close();
    else if (r === 'aa') { const p = q('.sq-rd-panel'); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); }
    else if (r === 'prev') { chapter -= 1; show(); }
    else if (r === 'next') {
      if (chapter === list.length - 1) {
        finished = true;
        page.removeEventListener('scroll', progress);
        places.delete(book.id);
        onProgress?.({ chapter, pct: 100, finished: true });
        close();
      }
      else { chapter += 1; show(); }
    } else if (size) { prefs.size = Math.min(26, Math.max(15, prefs.size + Number(size) * 1)); look(); }
    else if (themePick) { prefs.theme = themePick; look(); }
  });
  q('select').addEventListener('change', (e) => { chapter = Number(e.target.value); q('.sq-rd-panel').hidden = true; show(); });
  page.addEventListener('scroll', progress, { passive: true });

  show(top);
  page.focus({ preventScroll: true });
}