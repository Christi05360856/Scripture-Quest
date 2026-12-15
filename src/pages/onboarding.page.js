// ============================================
// SCRIPTUREQUEST V2 — Onboarding (first-run) host
// Drop-in replacement for the v1 slide deck. Keeps the exact public API that
// app.js already calls, but renders the v2 wizard (goal → first book → promise)
// inside the existing #screen-onboarding-intro screen.
// ============================================

import { ONBOARDING_SEEN_KEY } from '../utils/constants.js';
import { renderOnboardingWizard, ONBOARDING_KEY } from '../onboarding-v2.js';

export function shouldShowOnboarding() {
  try {
    return localStorage.getItem(ONBOARDING_SEEN_KEY) !== 'true';
  } catch {
    return false;
  }
}

export function markOnboardingSeen() {
  try { localStorage.setItem(ONBOARDING_SEEN_KEY, 'true'); } catch { /* storage unavailable */ }
}

// Lets Settings → "Replay tutorial" / demo reset run the flow again.
export function clearOnboardingSeen() {
  try {
    localStorage.removeItem(ONBOARDING_SEEN_KEY);
    localStorage.removeItem(ONBOARDING_KEY);
  } catch { /* storage unavailable */ }
}

export function getOnboardingSeenKey() {
  return ONBOARDING_SEEN_KEY;
}

export function initOnboardingScreen(onDone) {
  const area = document.getElementById('onb-slide-area');
  if (!area) {
    // Never trap the user on a screen that cannot render.
    if (typeof onDone === 'function') onDone();
    return;
  }
  area.innerHTML = '';
  window.scrollTo?.(0, 0);
  renderOnboardingWizard(area, {
    onComplete: () => {
      markOnboardingSeen();
      if (typeof onDone === 'function') onDone();
    }
  });
}

export default {
  shouldShowOnboarding,
  markOnboardingSeen,
  clearOnboardingSeen,
  getOnboardingSeenKey,
  initOnboardingScreen
};
