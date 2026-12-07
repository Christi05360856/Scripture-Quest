export const MASCOT_COPY = {
  loadingTitle: "Let's open the Word together…",
  loadingSubtitle: 'Still getting things ready… thanks for your patience.',
  preLoginTitle: 'Have you read your Bible today?',
  preLoginSubtitle: 'No pressure, just a friendly nudge.',
  rotatingNudges: [
    'A few verses a day add up. See you tomorrow?',
    'Small steps in Scripture build lasting peace.',
    'No streak guilt here—pick up right where you left off.',
    'One chapter or a few verses today still counts.'
  ]
};

export function renderMascot({ size = 84, label = 'ScriptureQuest book mascot' } = {}) {
  return `
    <div class="sq-mascot-wrap" style="--sq-mascot-size:${size}px" role="img" aria-label="${label}">
      <svg class="sq-mascot-svg" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="#EFE7D6" />
        <path d="M18 62c0-9 5-15 11-15 3 0 5 2 5 5v24c0 3-2 5-5 5-6 0-11-6-11-19z" fill="#7C5DFA" />
        <path d="M102 62c0-9-5-15-11-15-3 0-5 2-5 5v24c0 3 2 5 5 5 6 0 11-6 11-19z" fill="#7C5DFA" />
        <rect x="28" y="24" width="64" height="72" rx="22" fill="#7C5DFA" />
        <rect x="31" y="24" width="58" height="66" rx="20" fill="#2F6DF6" />
        <line x1="60" y1="26" x2="60" y2="88" stroke="#4F46E5" stroke-width="2.5" opacity="0.55" />
        <path d="M54 94h12l-2 15-4-4-4 4z" fill="#F59E0B" />
        <circle cx="48" cy="56" r="7.5" fill="#FFFFFF" />
        <circle cx="50" cy="56.5" r="3.8" fill="#0F172A" />
        <circle cx="72" cy="56" r="7.5" fill="#FFFFFF" />
        <circle cx="74" cy="56.5" r="3.8" fill="#0F172A" />
        <path d="M48 71c3.5 5 20.5 5 24 0" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" />
      </svg>
    </div>
  `;
}
