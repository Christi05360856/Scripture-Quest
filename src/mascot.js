export const MASCOT_COPY = {
  loadingTitle: "Let's open the Word together",
  loadingSubtitle: 'Still getting things ready… thanks for your patience.',
  preLoginTitle: 'Have you read your Bible today?',
  preLoginSubtitle: 'No pressure, just a friendly nudge.',
  offlineTitle: "You're offline",
  offlineSubtitle: 'You can still read your saved passage.',
  rotatingNudges: [
    'A few verses a day add up. See you tomorrow?',
    'Small steps in Scripture build lasting peace.',
    'No streak guilt here — pick up right where you left off.',
    'One chapter or a few verses today still counts.',
    'Consistency compounds. Keep showing up.'
  ]
};

/**
 * Figma-style open book mascot with halo + soft wings.
 * size: pixel size of the SVG
 */
export function renderMascot({ size = 96, label = 'ScriptureQuest book mascot', mood = 'happy' } = {}) {
  const eyeY = mood === 'sleepy' ? 58 : 54;
  const mouth = mood === 'sleepy'
    ? `<path d="M48 72c4 3 20 3 24 0" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" opacity="0.9"/>`
    : mood === 'proud'
    ? `<path d="M50 70c3.5 6 16.5 6 20 0" fill="none" stroke="#FFFFFF" stroke-width="3.8" stroke-linecap="round"/>`
    : `<path d="M48 71c4 5.5 20 5.5 24 0" fill="none" stroke="#FFFFFF" stroke-width="3.8" stroke-linecap="round"/>`;

  return `
    <div class="sq-mascot-wrap" style="--sq-mascot-size:${size}px" role="img" aria-label="${label}">
      <svg class="sq-mascot-svg" viewBox="0 0 140 140" width="${size}" height="${size}" aria-hidden="true">
        <!-- soft glow circle -->
        <circle cx="70" cy="72" r="58" fill="#EEF2FF" opacity="0.7"/>

        <!-- halo -->
        <ellipse cx="70" cy="22" rx="28" ry="7" fill="none" stroke="#FBBF24" stroke-width="4.5" opacity="0.95"/>
        <ellipse cx="70" cy="22" rx="22" ry="4.5" fill="none" stroke="#FDE68A" stroke-width="2" opacity="0.8"/>

        <!-- left wing -->
        <path d="M28 58c-12-4-18 6-16 16 3 12 14 14 20 8 4-4 4-12-4-24z" fill="#A78BFA" opacity="0.85"/>
        <path d="M30 62c-8-2-12 5-10 12 2 8 10 10 14 5 3-3 2-9-4-17z" fill="#C4B5FD" opacity="0.9"/>

        <!-- right wing -->
        <path d="M112 58c12-4 18 6 16 16-3 12-14 14-20 8-4-4-4-12 4-24z" fill="#A78BFA" opacity="0.85"/>
        <path d="M110 62c8-2 12 5 10 12-2 8-10 10-14 5-3-3-2-9 4-17z" fill="#C4B5FD" opacity="0.9"/>

        <!-- book body (open) -->
        <path d="M38 40c0-6 5-12 14-12h18v68c-8 0-16-2-22-8-6-6-10-14-10-24V40z" fill="#4F46E5"/>
        <path d="M102 40c0-6-5-12-14-12H70v68c8 0 16-2 22-8 6-6 10-14 10-24V40z" fill="#6366F1"/>
        <path d="M70 28v68" stroke="#312E81" stroke-width="2.5" opacity="0.35"/>

        <!-- pages highlight -->
        <path d="M42 42c2-4 6-7 12-7h14v60c-7 0-13-3-18-9-4-5-7-12-8-20V42z" fill="#818CF8" opacity="0.55"/>
        <path d="M98 42c-2-4-6-7-12-7H72v60c7 0 13-3 18-9 4-5 7-12 8-20V42z" fill="#A5B4FC" opacity="0.45"/>

        <!-- bookmark ribbon -->
        <path d="M64 96h12l-2 16-4-4-4 4z" fill="#F59E0B"/>
        <path d="M66 96h8v8h-8z" fill="#FBBF24"/>

        <!-- face -->
        <circle cx="56" cy="${eyeY}" r="7" fill="#FFFFFF"/>
        <circle cx="58" cy="${eyeY + 0.8}" r="3.6" fill="#0F172A"/>
        <circle cx="84" cy="${eyeY}" r="7" fill="#FFFFFF"/>
        <circle cx="86" cy="${eyeY + 0.8}" r="3.6" fill="#0F172A"/>

        ${mouth}

        <!-- soft cheek blush -->
        <circle cx="48" cy="66" r="5" fill="#F9A8D4" opacity="0.35"/>
        <circle cx="92" cy="66" r="5" fill="#F9A8D4" opacity="0.35"/>
      </svg>
    </div>
  `;
}