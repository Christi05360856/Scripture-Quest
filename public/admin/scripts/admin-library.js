// ============================================
// admin-library.js — ScriptureQuest Admin Library & PDF Uploader
// 100% Spark-compatible: extracts PDF text client-side via PDF.js CDN
// and stores metadata in `libraryBooks/{id}` + chapters in `libraryContent/{id}`.
// ============================================

import { db, currentAdmin, esc, toast, showConfirm } from './admin-core.js';
import {
  collection, doc, getDocs, setDoc, deleteDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.67/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.67/pdf.worker.min.mjs';
const PAGES_PER_CHAPTER = 5;
const MAX_CONTENT_BYTES = 850_000; // stay safely under Firestore's 1 MB doc limit

let _pdfjs = null;
let _extractedChapters = [];

async function getPdfJs() {
  if (_pdfjs) return _pdfjs;
  const mod = await import(PDFJS_CDN);
  mod.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  _pdfjs = mod;
  return mod;
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || `book-${Date.now()}`;
}

function serializePreview(chapters) {
  return chapters
    .map((ch) => `=== ${ch.title} ===\n${(ch.text || []).join('\n\n')}`)
    .join('\n\n');
}

function parsePreviewToChapters(rawText) {
  const txt = String(rawText || '').trim();
  if (!txt) return [];
  const blocks = txt.split(/^===\s*(.+?)\s*===$/m);
  if (blocks.length <= 1) {
    const paras = txt.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    return paras.length ? [{ title: 'Chapter 1', text: paras }] : [];
  }
  const chapters = [];
  for (let i = 1; i < blocks.length; i += 2) {
    const title = (blocks[i] || `Chapter ${chapters.length + 1}`).trim();
    const body = (blocks[i + 1] || '').trim();
    const paras = body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    if (paras.length) chapters.push({ title, text: paras });
  }
  return chapters;
}

function buildParagraphsFromLines(items) {
  const lines = [];
  let cur = '';
  let lastY = null;
  for (const item of items) {
    const s = String(item.str || '');
    const y = item.transform?.[5];
    if (lastY !== null && typeof y === 'number' && Math.abs(y - lastY) > 6) {
      if (cur.trim()) lines.push(cur.trim());
      cur = s;
    } else {
      cur += (cur && s && !cur.endsWith(' ') && !s.startsWith(' ') ? ' ' : '') + s;
    }
    lastY = y;
  }
  if (cur.trim()) lines.push(cur.trim());

  const paras = [];
  let buf = '';
  for (const line of lines) {
    buf += (buf ? ' ' : '') + line;
    if (/[.!?]["'”’]?$/.test(line) && buf.length >= 140) {
      paras.push(buf.trim());
      buf = '';
    }
  }
  if (buf.trim()) paras.push(buf.trim());
  return paras;
}

export async function handlePdfSelected(event) {
  const file = event.target?.files?.[0];
  if (!file) return;

  const statusEl = document.getElementById('lib-pdf-status');
  const titleEl = document.getElementById('lib-title');
  const previewEl = document.getElementById('lib-chapters-preview');
  const countEl = document.getElementById('lib-ch-count');

  if (statusEl) statusEl.textContent = `Reading "${file.name}"…`;

  try {
    const pdfjs = await getPdfJs();
    const buf = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: buf }).promise;

    if (titleEl && !titleEl.value.trim()) {
      titleEl.value = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
    }

    const pageTexts = [];
    for (let p = 1; p <= pdf.numPages; p += 1) {
      if (statusEl) statusEl.textContent = `Extracting page ${p} of ${pdf.numPages}…`;
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const paras = buildParagraphsFromLines(tc.items || []);
      if (paras.length) pageTexts.push({ page: p, paras });
    }

    const chapters = [];
    for (let i = 0; i < pageTexts.length; i += PAGES_PER_CHAPTER) {
      const slice = pageTexts.slice(i, i + PAGES_PER_CHAPTER);
      const startP = slice[0].page;
      const endP = slice[slice.length - 1].page;
      chapters.push({
        title: startP === endP ? `Part ${chapters.length + 1} (Page ${startP})` : `Part ${chapters.length + 1} (Pages ${startP}–${endP})`,
        text: slice.flatMap((x) => x.paras)
      });
    }

    _extractedChapters = chapters;
    if (previewEl) previewEl.value = serializePreview(chapters);
    if (countEl) countEl.textContent = String(chapters.length);

    const bytes = new Blob([JSON.stringify({ chapters })]).size;
    if (statusEl) {
      statusEl.textContent = bytes > MAX_CONTENT_BYTES
        ? `⚠️ Extracted ${chapters.length} chapters (${Math.round(bytes / 1024)} KB) — exceeds 850 KB Firestore limit. Trim text or split into Part 1 / Part 2.`
        : `✓ Extracted ${pdf.numPages} pages into ${chapters.length} chapters (${Math.round(bytes / 1024)} KB). Ready to publish!`;
    }
  } catch (err) {
    console.error('[Admin Library] PDF parse error:', err);
    if (statusEl) statusEl.textContent = `❌ Could not read PDF: ${err.message}`;
    toast('Failed to parse PDF: ' + err.message, 'err');
  }
}

export function clearLibraryForm() {
  ['lib-pdf-input', 'lib-title', 'lib-author', 'lib-about', 'lib-chapters-preview'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  _extractedChapters = [];
  const countEl = document.getElementById('lib-ch-count');
  if (countEl) countEl.textContent = '0';
  const statusEl = document.getElementById('lib-pdf-status');
  if (statusEl) statusEl.textContent = 'Choose a PDF to extract chapters automatically, or enter chapters manually below.';
}

export async function saveLibraryBook() {
  const title = (document.getElementById('lib-title')?.value || '').trim();
  const author = (document.getElementById('lib-author')?.value || '').trim();
  const categories = (document.getElementById('lib-categories')?.value || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  const rightsStatus = document.getElementById('lib-rights')?.value || 'public_domain';
  const about = (document.getElementById('lib-about')?.value || '').trim();
  const isApproved = document.getElementById('lib-approved')?.checked === true;
  const bookOfWeek = document.getElementById('lib-botw')?.checked === true;
  const rawPreview = document.getElementById('lib-chapters-preview')?.value || '';

  if (!title || !author) {
    toast('Book Title and Author are required.', 'err');
    return;
  }

  const chapters = parsePreviewToChapters(rawPreview);
  if (!chapters.length) {
    toast('Please upload a PDF with selectable text or enter chapter text.', 'err');
    return;
  }

  const bytes = new Blob([JSON.stringify({ chapters })]).size;
  if (bytes > MAX_CONTENT_BYTES) {
    toast(`Book text is ${Math.round(bytes / 1024)} KB (max 850 KB per book). Split into two volumes.`, 'err');
    return;
  }

  const bookId = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
  const btn = document.getElementById('lib-save-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving…'; }

  try {
    await setDoc(doc(db, 'libraryBooks', bookId), {
      title,
      author,
      categories,
      rightsStatus,
      about,
      isApproved,
      bookOfWeek,
      chapterCount: chapters.length,
      tone: Math.floor(Math.random() * 5),
      isDemoPlaceholder: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      uploadedBy: currentAdmin?.uid || 'admin'
    });

    await setDoc(doc(db, 'libraryContent', bookId), {
      bookId,
      chapters,
      updatedAt: serverTimestamp()
    });

    toast(`Published "${title}" (${chapters.length} chapters)!`, 'ok');
    clearLibraryForm();
    await loadLibraryBooks();
  } catch (err) {
    toast('Failed to save book: ' + err.message, 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-upload"></i> Save & Publish Book'; }
  }
}

export async function loadLibraryBooks() {
  const tbody = document.getElementById('library-tbody');
  const countEl = document.getElementById('lib-total-count');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-2)">Loading…</td></tr>';

  try {
    const snap = await getDocs(collection(db, 'libraryBooks'));
    if (countEl) countEl.textContent = String(snap.size);

    if (snap.empty) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state">No books uploaded yet</div></td></tr>';
      return;
    }

    const rows = [];
    snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
    tbody.innerHTML = rows.map((b) => `
      <tr>
        <td><strong>${esc(b.title)}</strong>${b.bookOfWeek ? ' <span class="badge badge-amber">Book of Week</span>' : ''}</td>
        <td>${esc(b.author || 'Unknown')}</td>
        <td>${b.chapterCount || 0}</td>
        <td>${esc(b.rightsStatus || 'public_domain')}</td>
        <td><span class="badge ${b.isApproved ? 'badge-green' : 'badge-muted'}">${b.isApproved ? 'Published' : 'Draft'}</span></td>
        <td style="display:flex;gap:6px">
          <button type="button" class="btn btn-sm btn-ghost" data-lib-toggle="${esc(b.id)}" data-approved="${b.isApproved ? '1' : '0'}">${b.isApproved ? 'Unpublish' : 'Publish'}</button>
          <button type="button" class="btn btn-sm btn-danger" data-lib-del="${esc(b.id)}" data-title="${esc(b.title)}"><i class="fas fa-trash"></i></button>
        </td>
      </tr>`).join('');

    tbody.querySelectorAll('[data-lib-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.libToggle;
        const next = btn.dataset.approved !== '1';
        await setDoc(doc(db, 'libraryBooks', id), { isApproved: next, updatedAt: serverTimestamp() }, { merge: true });
        toast(next ? 'Book published' : 'Book unpublished', 'ok');
        await loadLibraryBooks();
      });
    });

    tbody.querySelectorAll('[data-lib-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.libDel;
        const title = btn.dataset.title;
        showConfirm('🗑️', 'Delete Book?', `Permanently delete "${title}" from Library Books and Content?`, async () => {
          await Promise.all([
            deleteDoc(doc(db, 'libraryBooks', id)),
            deleteDoc(doc(db, 'libraryContent', id))
          ]);
          toast('Book deleted', 'ok');
          await loadLibraryBooks();
        });
      });
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="color:var(--red);padding:18px">${esc(err.message)}</td></tr>`;
  }
}

export function wireLibraryAdminEvents() {
  document.getElementById('lib-pdf-input')?.addEventListener('change', handlePdfSelected);
  document.getElementById('lib-save-btn')?.addEventListener('click', saveLibraryBook);
  document.getElementById('lib-clear-btn')?.addEventListener('click', clearLibraryForm);
  document.getElementById('refresh-library-btn')?.addEventListener('click', loadLibraryBooks);
  document.getElementById('lib-chapters-preview')?.addEventListener('input', (e) => {
    const chs = parsePreviewToChapters(e.target.value);
    const countEl = document.getElementById('lib-ch-count');
    if (countEl) countEl.textContent = String(chs.length);
  });
}
