/**
 * Small typing helpers for the sign-in / sign-up page:
 * Enter moves to the next field (or submits), the focused field is kept in view above the keyboard,
 * and the heading follows the selected tab.
 */
const TEXT = {
  login: ['Welcome back', 'Sign in to continue your streak.'],
  register: ['Create your account', 'It takes less than a minute.']
};

export function initAuthUx() {
  const modal = document.getElementById('auth-modal');
  if (!modal || modal.dataset.ux) return;
  modal.dataset.ux = '1';

  const heading = (tab) => {
    modal.querySelector('#auth-modal-title').textContent = TEXT[tab][0];
    modal.querySelector('.sq-fd-auth-head p').textContent = TEXT[tab][1];
  };
  heading('login');
  modal.querySelectorAll('.auth-tab').forEach((t) => t.addEventListener('click', () => heading(t.id === 'tab-register' ? 'register' : 'login')));
  new MutationObserver(() => { if (!modal.classList.contains('hidden')) heading(modal.querySelector('#tab-register.active') ? 'register' : 'login'); })
    .observe(modal, { attributes: true, attributeFilter: ['class'] });

  modal.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches('input')) return;
    e.preventDefault();
    e.stopPropagation(); // the old Enter handler would submit too early
    const form = e.target.closest('.auth-form');
    const fields = [...form.querySelectorAll('input')].filter((i) => i.type !== 'hidden');
    const next = fields[fields.indexOf(e.target) + 1];
    if (next) next.focus();
    else form.querySelector('.btn-primary')?.click();
  }, true);

  // Wait for the keyboard to finish opening, then centre the field.
  modal.addEventListener('focusin', (e) => {
    if (e.target.matches('input')) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  });
}