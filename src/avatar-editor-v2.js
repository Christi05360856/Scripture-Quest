/**
 * ScriptureQuest v2 — Avatar editor
 * Full-screen panel: big live preview, category tabs, visual option tiles, shuffle, save.
 */
import { AVATAR_OPTIONS, avatarHTML, avatarUri, normalizeAvatarConfig, defaultAvatarConfig } from './avatar-v2.js';

const CATEGORIES = [
  { id: 'skinColor',       label: 'Skin',     kind: 'swatch' },
  { id: 'top',             label: 'Hair',     kind: 'tile' },
  { id: 'hairColor',       label: 'Hair color', kind: 'swatch' },
  { id: 'eyes',            label: 'Eyes',     kind: 'tile' },
  { id: 'eyebrows',        label: 'Brows',    kind: 'tile' },
  { id: 'mouth',           label: 'Mouth',    kind: 'tile' },
  { id: 'facialHair',      label: 'Beard',    kind: 'tile' },
  { id: 'accessories',     label: 'Glasses',  kind: 'tile' },
  { id: 'clothing',        label: 'Outfit',   kind: 'tile' },
  { id: 'clothesColor',    label: 'Outfit color', kind: 'swatch' },
  { id: 'backgroundColor', label: 'Background', kind: 'swatch' }
];

const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const DICE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/></svg>';

/**
 * openAvatarEditor({ initial, seed, onSave })
 *  - initial: current config object, or a seed string for the generated default
 *  - onSave(config): async, resolves when persisted; the editor then closes
 */
export function openAvatarEditor({ initial, seed = '', onSave, onClose } = {}) {
  document.getElementById('sq-avatar-editor')?.remove();

  let cfg = typeof initial === 'object' && initial
    ? normalizeAvatarConfig(initial, seed)
    : defaultAvatarConfig(typeof initial === 'string' ? initial : seed || 'guest');
  const original = JSON.stringify(cfg);
  let tab = 'skinColor';

  const panel = document.createElement('section');
  panel.id = 'sq-avatar-editor';
  panel.className = 'sq-ae';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Edit avatar');
  document.body.appendChild(panel);
  document.body.classList.add('sq-sheet-open');

  const dirty = () => JSON.stringify(cfg) !== original;

  function close() {
    document.removeEventListener('keydown', onKey);
    panel.remove();
    document.body.classList.remove('sq-sheet-open');
    if (typeof onClose === 'function') onClose();
  }
  function requestClose() {
    if (dirty() && !window.confirm('Discard your changes?')) return;
    close();
  }
  function onKey(e) { if (e.key === 'Escape') requestClose(); }
  document.addEventListener('keydown', onKey);

  function optionLabel(id, v) {
    if (v === 'none') return 'None';
    return String(v).replace(/([A-Z0-9])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).trim();
  }

  function grid() {
    const cat = CATEGORIES.find((c) => c.id === tab);
    const values = AVATAR_OPTIONS[tab];
    if (cat.kind === 'swatch') {
      return `<div class="sq-ae-grid sq-ae-grid--swatch" role="radiogroup" aria-label="${cat.label}">
        ${values.map((v) => `
          <button type="button" class="sq-ae-swatch ${cfg[tab] === v ? 'is-on' : ''}" role="radio" aria-checked="${cfg[tab] === v}"
                  data-v="${v}" aria-label="${cat.label} ${v}" style="--c:#${v}"></button>`).join('')}
      </div>`;
    }
    return `<div class="sq-ae-grid" role="radiogroup" aria-label="${cat.label}">
      ${values.map((v) => {
        const preview = avatarUri({ ...cfg, [tab]: v }, { size: 120 });
        return `<button type="button" class="sq-ae-tile ${cfg[tab] === v ? 'is-on' : ''}" role="radio" aria-checked="${cfg[tab] === v}"
                  data-v="${v}" aria-label="${optionLabel(tab, v)}"><img src="${preview}" alt="" width="60" height="60" draggable="false"></button>`;
      }).join('')}
    </div>`;
  }

  function paint() {
    panel.innerHTML = `
      <header class="sq-ae-head">
        <button type="button" class="sq-ae-close" id="sq-ae-close" aria-label="Close">${CLOSE}</button>
        <h2>Edit avatar</h2>
        <button type="button" class="sq-ae-save" id="sq-ae-save" ${dirty() ? '' : 'disabled'}>Save</button>
      </header>
      <div class="sq-ae-stage">
        <div class="sq-ae-preview" id="sq-ae-preview">${avatarHTML(cfg, { size: 180, className: 'is-lg' })}</div>
        <button type="button" class="sq-ae-shuffle" id="sq-ae-shuffle">${DICE}<span>Surprise me</span></button>
      </div>
      <div class="sq-ae-tabs" role="tablist" aria-label="Avatar parts">
        ${CATEGORIES.map((c) => `<button type="button" role="tab" class="sq-ae-tab ${tab === c.id ? 'is-on' : ''}" aria-selected="${tab === c.id}" data-tab="${c.id}">${c.label}</button>`).join('')}
      </div>
      <div class="sq-ae-body" id="sq-ae-body">${grid()}</div>`;

    panel.querySelector('#sq-ae-close').addEventListener('click', requestClose);
    panel.querySelector('#sq-ae-save').addEventListener('click', save);
    panel.querySelector('#sq-ae-shuffle').addEventListener('click', () => {
      cfg = defaultAvatarConfig(`${Date.now()}-${Math.random()}`);
      paint();
    });
    panel.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; paint(); }));
    panel.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => {
      cfg = { ...cfg, [tab]: b.dataset.v };
      paint();
    }));
    // keep the active tab in view in the scroller
    panel.querySelector('.sq-ae-tab.is-on')?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }

  async function save() {
    const btn = panel.querySelector('#sq-ae-save');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Saving…';
    try {
      if (typeof onSave === 'function') await onSave(cfg);
      close();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Save';
    }
  }

  paint();
  panel.querySelector('#sq-ae-close')?.focus();
}