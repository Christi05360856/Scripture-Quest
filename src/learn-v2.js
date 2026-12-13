/**
 * ScriptureQuest v2 — Learn (read the Bible, book by book)
 *
 * Views: books → chapters → reader → chapter complete (with key lessons).
 * KJV text and lessons load one book at a time; progress is stored on this device.
 */
import { GROUPS, getBook, booksIn, searchBooks, nextChapter, prevChapter } from './bible/books.js';
import { loadChapter, loadLessonsFor, isBookAvailable } from './bible-source-v2.js';
import {
  chaptersRead, isRead, readCount, markRead, setLast, getLast,
  getFontSize, setFontSize, FONT_SIZES, readingSummary,
  getLearnCheckinToday, saveLearnCheckin
} from './reading-store-v2.js';
import { renderMascot } from './mascot.js';
import { escapeHTML, openSheet, closeSheet, toast } from './shell.js';

const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

// Progress track with the same oil-lamp marker Home uses (styles in home-v2.css).
const progressBar = (pct, cls = '', attrs = 'aria-hidden="true"') =>
  `<span class="sq-ln-bar ${cls}" ${attrs}><i style="width:${pct}%"></i><span class="sq-hm-prog-marker" style="left:${pct}%" aria-hidden="true"><span class="sq-hm-lamp">🪔</span></span></span>`;

const SIZE_LABEL = { sm: 'Small', md: 'Medium', lg: 'Large', xl: 'Extra large' };
const TESTAMENT_TABS = [{ id: 'OT', label: 'Old Testament' }, { id: 'NT', label: 'New Testament' }];

export function renderLearnScreen(container, { navigate, params = {}, setImmersive } = {}) {
  if (!container) return;
  const alive = () => container.isConnected && container.querySelector('[data-sq-learn]');
  const immersive = (on) => { try { setImmersive?.(on); } catch (_) { /* optional */ } };

  const last = getLast();
  const S = {
    view: 'books',
    testament: getBook(last?.book)?.testament || 'NT',
    query: '',
    bookId: null,
    chapter: 1,
    first: true,
    token: 0 // guards against a slow chapter load finishing after the reader moved on
  };
  let onScroll = null;
  let onKey = null;

  function detach() {
    if (onScroll) { window.removeEventListener('scroll', onScroll); onScroll = null; }
    if (onKey) { document.removeEventListener('keydown', onKey); onKey = null; }
  }

  function mount(html, cls = '') {
    detach();
    container.innerHTML = `<div class="sq-ln ${cls} ${S.first ? 'is-first' : ''}" data-sq-learn>${html}</div>`;
    S.first = false;
    window.scrollTo?.(0, 0);
  }

  /* ============================================================ BOOKS */
  function showBooks() {
    S.view = 'books';
    immersive(false);
    const sum = readingSummary(getBook(params.fallbackBook)?.id);
    const resume = getLast();
    const q = S.query.trim();
    const list = q ? searchBooks(q) : booksIn(S.testament);
    const groups = [...new Set(list.map((b) => b.group))];

    const continueCard = `
      <button type="button" class="sq-ln-continue sq-ln-in" id="sq-ln-continue">
        <span class="sq-ln-continue-text">
          <small>${resume ? 'Continue reading' : 'Start reading'}</small>
          <strong>${escapeHTML(sum.book)} ${sum.day}</strong>
          ${progressBar(sum.pct)}
          <em>${sum.done} of ${sum.total} chapters read</em>
        </span>
        <span class="sq-ln-continue-go" aria-hidden="true">${CHEV}</span>
      </button>`;

    mount(`
      <header class="sq-ln-head sq-ln-in"><h1>Read</h1><p>The King James Bible, one chapter at a time.</p></header>
      ${continueCard}
      <label class="sq-ln-search sq-ln-in">${SEARCH}<input type="search" id="sq-ln-q" placeholder="Find a book" aria-label="Find a book" value="${escapeHTML(S.query)}" autocomplete="off" enterkeyhint="search" /></label>
      ${q ? '' : `<div class="sq-ln-tabs sq-ln-in" role="tablist" aria-label="Testament">
        ${TESTAMENT_TABS.map((t) => `<button type="button" role="tab" class="sq-ln-tab ${S.testament === t.id ? 'is-on' : ''}" aria-selected="${S.testament === t.id}" data-testament="${t.id}">${t.label}</button>`).join('')}
      </div>`}
      <div class="sq-ln-books">
        ${list.length ? groups.map((g) => `
          <h2 class="sq-ln-group">${escapeHTML(GROUPS[g] || g)}</h2>
          <ul class="sq-ln-list">
            ${list.filter((b) => b.group === g).map((b) => {
              const done = readCount(b.id);
              const pct = Math.round((done / b.chapters) * 100);
              const ready = isBookAvailable(b.id);
              return `<li><button type="button" class="sq-ln-book ${done === b.chapters ? 'is-done' : ''}" data-book="${b.id}" ${ready ? '' : 'aria-disabled="true"'}>
                <span class="sq-ln-book-main"><strong>${escapeHTML(b.name)}</strong>
                  <small>${b.chapters} ${b.chapters === 1 ? 'chapter' : 'chapters'}${done ? ` · ${done} read` : ''}${ready ? '' : ' · coming soon'}</small>
                  ${done ? progressBar(pct) : ''}</span>
                <span class="sq-ln-book-end" aria-hidden="true">${done === b.chapters ? CHECK : CHEV}</span>
              </button></li>`;
            }).join('')}
          </ul>`).join('') : `<div class="sq-ln-empty">${renderMascot({ size: 88, mood: 'sleepy' })}<h2>No book found</h2><p>Check the spelling — for example “John” or “1 Samuel”.</p></div>`}
      </div>`, 'sq-ln--books');

    const $ = (s) => container.querySelector(s);
    $('#sq-ln-continue').addEventListener('click', () => openChapter(sum.bookId, sum.day));
    container.querySelectorAll('[data-testament]').forEach((b) => b.addEventListener('click', () => { S.testament = b.dataset.testament; showBooks(); }));
    container.querySelectorAll('[data-book]').forEach((b) => b.addEventListener('click', () => {
      if (b.getAttribute('aria-disabled') === 'true') { toast('This book’s text is being added.', { type: 'info' }); return; }
      showBook(b.dataset.book);
    }));
    const input = $('#sq-ln-q');
    input.addEventListener('input', () => {
      S.query = input.value;
      const pos = input.selectionStart;
      showBooks();
      const again = container.querySelector('#sq-ln-q');
      again?.focus();
      try { again?.setSelectionRange(pos, pos); } catch (_) { /* ignore */ }
    });

    // First Learn visit of the day: soft honesty check-in (does not block if storage fails).
    maybeShowDailyCheckin();
  }

  /**
   * Glass check-in: "Have you read your Bible today?"
   * Once per local calendar day. Yes/No required before Continue.
   */
  function maybeShowDailyCheckin() {
    if (getLearnCheckinToday()) return;
    const root = container.querySelector('[data-sq-learn]');
    if (!root || root.querySelector('[data-sq-learn-checkin]')) return;

    const overlay = document.createElement('div');
    overlay.className = 'sq-ln-checkin';
    overlay.setAttribute('data-sq-learn-checkin', '1');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'sq-ln-ci-title');
    overlay.innerHTML = `
      <div class="sq-ln-checkin-backdrop" aria-hidden="true"></div>
      <div class="sq-ln-checkin-card">
        <div class="sq-ln-checkin-art" aria-hidden="true">${renderMascot({ size: 72, mood: 'happy' })}</div>
        <h2 id="sq-ln-ci-title">Be honest — have you read your Bible today?</h2>
        <p class="sq-ln-checkin-aside">This stays between you and the page. We never verify.</p>
        <div class="sq-ln-checkin-opts" role="radiogroup" aria-label="Have you read today?">
          <button type="button" class="sq-ln-checkin-opt" data-ans="yes" aria-pressed="false">
            <span class="sq-ln-checkin-tick" aria-hidden="true"></span>
            <span>Yes</span>
          </button>
          <button type="button" class="sq-ln-checkin-opt" data-ans="no" aria-pressed="false">
            <span class="sq-ln-checkin-tick" aria-hidden="true"></span>
            <span>No</span>
          </button>
        </div>
        <p class="sq-ln-checkin-msg" id="sq-ln-ci-msg" hidden></p>
        <button type="button" class="sq-btn-primary sq-ln-checkin-go" id="sq-ln-ci-go" disabled>Continue</button>
      </div>`;

    root.appendChild(overlay);

    let choice = null;
    const goBtn = overlay.querySelector('#sq-ln-ci-go');
    const msg = overlay.querySelector('#sq-ln-ci-msg');

    const setChoice = (ans) => {
      choice = ans;
      overlay.querySelectorAll('.sq-ln-checkin-opt').forEach((b) => {
        const on = b.dataset.ans === ans;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      goBtn.disabled = false;
      if (msg) { msg.hidden = true; msg.textContent = ''; }
    };

    overlay.querySelectorAll('.sq-ln-checkin-opt').forEach((b) => {
      b.addEventListener('click', () => setChoice(b.dataset.ans));
    });

    const dismiss = () => {
      overlay.classList.add('is-leaving');
      const remove = () => overlay.remove();
      overlay.addEventListener('animationend', remove, { once: true });
      setTimeout(remove, 320);
    };

    goBtn.addEventListener('click', () => {
      if (!choice) return;
      saveLearnCheckin(choice);
      if (choice === 'yes') {
        dismiss();
        return;
      }
      // Gentle encouragement — never judgmental — then release the page.
      if (msg) {
        msg.hidden = false;
        msg.textContent = 'Remember your commitment. Don’t give up on it.';
      }
      goBtn.disabled = true;
      goBtn.textContent = 'Keep going';
      setTimeout(dismiss, 1600);
    });
  }

  /* ============================================================ BOOK (chapter grid) */
  function showBook(bookId) {
    const book = getBook(bookId);
    if (!book) { showBooks(); return; }
    S.view = 'book'; S.bookId = bookId;
    immersive(false);
    const read = new Set(chaptersRead(bookId));
    const lastCh = getLast()?.book === bookId ? getLast().chapter : null;
    const nextUp = (() => { for (let c = 1; c <= book.chapters; c += 1) if (!read.has(c)) return c; return 1; })();
    const pct = Math.round((read.size / book.chapters) * 100);

    mount(`
      <header class="sq-ln-nav">
        <button type="button" class="sq-ln-back" id="sq-ln-back" aria-label="Back to all books">${BACK}</button>
        <div><h1>${escapeHTML(book.name)}</h1><p>${read.size} of ${book.chapters} chapters read</p></div>
      </header>
      ${progressBar(pct, 'sq-ln-bar--lg', `role="progressbar" aria-label="Chapters read" aria-valuemin="0" aria-valuemax="${book.chapters}" aria-valuenow="${read.size}"`)}
      <button type="button" class="sq-btn-primary sq-ln-cta" id="sq-ln-go">${read.size === 0 ? 'Start reading' : read.size === book.chapters ? 'Read again from chapter 1' : `Continue at chapter ${nextUp}`}</button>
      <h2 class="sq-ln-group">Chapters</h2>
      <ol class="sq-ln-grid" aria-label="Chapters of ${escapeHTML(book.name)}">
        ${Array.from({ length: book.chapters }, (_, i) => {
          const c = i + 1;
          return `<li><button type="button" class="sq-ln-ch ${read.has(c) ? 'is-read' : ''} ${lastCh === c ? 'is-last' : ''}" data-ch="${c}" aria-label="Chapter ${c}${read.has(c) ? ', read' : ''}">${read.has(c) ? CHECK : ''}<span>${c}</span></button></li>`;
        }).join('')}
      </ol>`, 'sq-ln--book');

    container.querySelector('#sq-ln-back').addEventListener('click', showBooks);
    container.querySelector('#sq-ln-go').addEventListener('click', () => openChapter(bookId, read.size === book.chapters ? 1 : nextUp));
    container.querySelectorAll('[data-ch]').forEach((b) => b.addEventListener('click', () => openChapter(bookId, Number(b.dataset.ch))));
  }

  /* ============================================================ READER */
  async function openChapter(bookId, chapter) {
    const book = getBook(bookId);
    if (!book) { showBooks(); return; }
    S.view = 'reader'; S.bookId = bookId; S.chapter = chapter;
    const token = ++S.token;
    immersive(true);
    setLast(bookId, chapter);

    mount(`
      <header class="sq-rd-bar">
        <button type="button" class="sq-ln-back" id="sq-rd-back" aria-label="Back to ${escapeHTML(book.name)}">${BACK}</button>
        <h1 class="sq-rd-title">${escapeHTML(book.name)} ${chapter}</h1>
        <button type="button" class="sq-rd-aa" id="sq-rd-aa" aria-label="Text size">Aa</button>
      </header>
      <div class="sq-rd-progress" aria-hidden="true"><i id="sq-rd-prog"></i></div>
      <main class="sq-rd-page"><div class="sq-rd-skel" aria-busy="true" aria-label="Loading chapter">${Array.from({ length: 9 }, (_, i) => `<span style="width:${70 + ((i * 17) % 30)}%"></span>`).join('')}</div></main>`, 'sq-rd');
    container.querySelector('#sq-rd-back').addEventListener('click', () => showBook(bookId));
    container.querySelector('#sq-rd-aa').addEventListener('click', openSizeSheet);

    let data = null;
    try { data = await loadChapter(bookId, chapter); } catch (_) { data = null; }
    if (token !== S.token || !alive()) return; // the reader moved on while this was loading

    const page = container.querySelector('.sq-rd-page');
    if (!data) {
      page.innerHTML = `<div class="sq-ln-empty">${renderMascot({ size: 96, mood: 'sleepy' })}<h2>Couldn’t load this chapter</h2><p>Check your connection and try again.</p>
        <button type="button" class="sq-btn-primary" id="sq-rd-retry">Try again</button></div>`;
      container.querySelector('#sq-rd-retry').addEventListener('click', () => openChapter(bookId, chapter));
      return;
    }

    const read = isRead(bookId, chapter);
    const prev = prevChapter(bookId, chapter);
    const next = nextChapter(bookId, chapter);
    page.innerHTML = `
      <article class="sq-rd-text sq-rd-size-${getFontSize()}" lang="en">
        <h2 class="sq-rd-chapter">${escapeHTML(book.name)} <span>${chapter}</span></h2>
        <p>${data.verses.map((v, i) => `<span class="sq-rd-v"><sup aria-label="verse ${i + 1}">${i + 1}</sup>${escapeHTML(v)} </span>`).join('')}</p>
        <p class="sq-rd-end">— End of chapter —</p>
      </article>
      <footer class="sq-rd-foot">
        <button type="button" class="sq-rd-step" id="sq-rd-prev" ${prev ? '' : 'disabled'} aria-label="Previous chapter">${BACK}</button>
        <button type="button" class="sq-btn-primary sq-rd-done ${read ? 'is-read' : ''}" id="sq-rd-done">${read ? `${CHECK}<span>Read · next chapter</span>` : 'Mark as read'}</button>
        <button type="button" class="sq-rd-step" id="sq-rd-next" ${next ? '' : 'disabled'} aria-label="Next chapter">${CHEV}</button>
      </footer>`;

    const go = (ref) => ref && openChapter(ref.book, ref.chapter);
    container.querySelector('#sq-rd-prev').addEventListener('click', () => go(prev));
    container.querySelector('#sq-rd-next').addEventListener('click', () => go(next));
    container.querySelector('#sq-rd-done').addEventListener('click', () => {
      if (read) { go(next) || showBook(bookId); return; }
      markRead(bookId, chapter);
      try { navigator.vibrate?.(12); } catch (_) { /* optional */ }
      showComplete(bookId, chapter);
    });

    const bar = container.querySelector('#sq-rd-prog');
    onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = `${max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 100)) : 100}%`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    onKey = (e) => {
      if (!alive()) { detach(); return; } // another screen has taken over the container
      if (e.target?.tagName === 'INPUT' || document.getElementById('sq-sheet-root')) return;
      if (e.key === 'ArrowRight') go(next);
      if (e.key === 'ArrowLeft') go(prev);
    };
    document.addEventListener('keydown', onKey);
  }

  function openSizeSheet() {
    const cur = getFontSize();
    openSheet(`
      <h3 class="sq-sheet-title">Text size</h3>
      <div class="sq-ln-sizes" role="radiogroup" aria-label="Text size">
        ${FONT_SIZES.map((s) => `<button type="button" role="radio" class="sq-ln-size sq-ln-size--${s} ${cur === s ? 'is-on' : ''}" aria-checked="${cur === s}" data-size="${s}"><span>Aa</span><small>${SIZE_LABEL[s]}</small></button>`).join('')}
      </div>`, {
      label: 'Text size',
      onMount: (sheet) => sheet.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => {
        setFontSize(b.dataset.size);
        const text = container.querySelector('.sq-rd-text');
        if (text) text.className = `sq-rd-text sq-rd-size-${b.dataset.size}`;
        closeSheet();
      }))
    });
  }

  /* ============================================================ COMPLETE */
  async function showComplete(bookId, chapter) {
    const book = getBook(bookId);
    S.view = 'done';
    immersive(true);
    const token = ++S.token;
    const done = readCount(bookId);
    const finishedBook = done >= book.chapters;
    const next = nextChapter(bookId, chapter);
    let lessons = [];
    try { lessons = await loadLessonsFor(bookId, chapter); } catch (_) { lessons = []; }
    if (token !== S.token || !alive()) return;

    mount(`
      <section class="sq-cd">
        <div class="sq-cd-badge" aria-hidden="true">${CHECK}</div>
        <h1>${finishedBook ? `You finished ${escapeHTML(book.name)}!` : `${escapeHTML(book.name)} ${chapter} complete`}</h1>
        <p class="sq-cd-sub">${done} of ${book.chapters} chapters read${finishedBook ? ' — what a milestone.' : '.'}</p>
        ${progressBar(Math.round((done / book.chapters) * 100), 'sq-ln-bar--lg')}
      </section>
      ${lessons.length ? `<h2 class="sq-ln-group">Key lessons</h2>
      <div class="sq-cd-lessons">${lessons.map(lessonCard).join('')}</div>` : ''}
      <div class="sq-cd-actions">
        ${next ? `<button type="button" class="sq-btn-primary" id="sq-cd-next">Read ${escapeHTML(getBook(next.book).name)} ${next.chapter}</button>` : ''}
        <button type="button" class="sq-btn-secondary" id="sq-cd-back">${finishedBook ? 'Choose another book' : `Back to ${escapeHTML(book.name)}`}</button>
      </div>`, 'sq-ln--done');

    container.querySelector('#sq-cd-next')?.addEventListener('click', () => openChapter(next.book, next.chapter));
    container.querySelector('#sq-cd-back').addEventListener('click', () => (finishedBook ? showBooks() : showBook(bookId)));
  }

  function lessonCard(l) {
    const kv = l.keyVerse;
    return `
      <article class="sq-cd-lesson">
        <small>${escapeHTML(l.ref || '')}</small>
        <h3>${escapeHTML(l.title)}</h3>
        ${l.hook ? `<p class="sq-cd-hook">${escapeHTML(l.hook)}</p>` : ''}
        ${l.takeaways?.length ? `<ul>${l.takeaways.map((t) => `<li>${escapeHTML(t)}</li>`).join('')}</ul>` : ''}
        ${kv?.ref ? `<blockquote><p>${kv.text ? `“${escapeHTML(kv.text)}”` : ''}</p><cite>${escapeHTML(kv.ref)}${kv.text ? ' (KJV)' : ''}</cite></blockquote>` : ''}
        ${l.memoryPrompt ? `<p class="sq-cd-mem"><b>Remember:</b> ${escapeHTML(l.memoryPrompt)}</p>` : ''}
      </article>`;
  }

  /* ============================================================ start */
  const wanted = getBook(params.book);
  if (params.resume) {
    const sum = readingSummary(getBook(params.fallbackBook)?.id);
    openChapter(sum.bookId, sum.day);
  } else if (wanted && Number.isInteger(Number(params.chapter)) && Number(params.chapter) >= 1) {
    openChapter(wanted.id, Math.min(Number(params.chapter), wanted.chapters));
  } else if (wanted) {
    showBook(wanted.id);
  } else {
    showBooks();
  }
}
