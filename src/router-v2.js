import { renderHomeDashboard } from './home-v2.js';
import { renderBibleLearningView } from './bible-learning-v2.js';
import { renderAssessmentAndRevisions } from './assessment-revisions-v2.js';
import { renderDailyQuizRunner } from './quiz-v2.js';
import { enqueueIncomingChallenge } from './challenge-queue-v2.js';
import { renderProfileScreen } from './profile-v2.js';
import { renderFriendsScreen } from './friends-v2.js';
import { renderBattlesAndRewards } from './battles-rewards-v2.js';
import { renderLeaderboardScreen } from './leaderboard-v2.js';
import { renderCommunitiesDiscovery } from './communities-v2.js';
import { renderCommunitySpace } from './community-room-v2.js';
import { getOnboardingProfile } from './onboarding-v2.js';
import { syncPhaseAShellState, renderBackButton, setImmersive, renderNotificationsPage } from './shell.js';

const MAIN_SCREENS = ['home', 'learn', 'groups', 'profile'];
const PARENT = { battles: 'profile', badges: 'profile', friends: 'profile', revisions: 'home', notifications: 'home' };
const ALIASES = { path: 'learn', journey: 'learn', rewards: 'badges', leaderboard: 'ranks' };

let activeRoute = null;
let lastMain = 'home';
let enterTimer = null;
let backObserver = null;

function getOrCreateV2Viewport() {
  let host = document.getElementById('sq-v2-viewport');
  if (!host) {
    host = document.createElement('main');
    host.id = 'sq-v2-viewport';
    host.setAttribute('role', 'main');
    const shellRoot = document.getElementById('sq-v2-shell-root');
    if (shellRoot && shellRoot.parentNode) {
      shellRoot.parentNode.insertBefore(host, shellRoot.nextSibling);
    } else {
      document.body.appendChild(host);
    }
  }
  return host;
}

function hideLegacyAppViewsWhenV2Active() {
  const legacySelectors = ['#app', '#main-app', '[data-legacy-shell]', '.legacy-home', '.legacy-nav'];
  document.querySelectorAll(legacySelectors.join(',')).forEach((el) => {
    if (!el.contains(document.getElementById('sq-v2-viewport')) && !el.querySelector('#sq-v2-viewport')) {
      el.classList.add('sq-hidden');
    }
  });
}

function markEnter(host) {
  host.classList.add('sq-route-enter');
  clearTimeout(enterTimer);
  enterTimer = setTimeout(() => host.classList.remove('sq-route-enter'), 350);
}

function getFloatingBack() {
  let btn = document.getElementById('sq-floating-back');
  if (!btn) {
    const wrap = document.createElement('div');
    wrap.innerHTML = renderBackButton('sq-floating-back');
    btn = wrap.firstElementChild;
    btn.classList.add('sq-floating-back', 'sq-hidden');
    document.body.appendChild(btn);
  }
  return btn;
}

// Shows a back arrow on every sub-page. If the page already draws its own, ours stays hidden.
function setupBack(host, onBack) {
  const btn = getFloatingBack();
  if (backObserver) backObserver.disconnect();
  btn.onclick = onBack || null;
  if (!onBack) {
    btn.classList.add('sq-hidden');
    host.classList.remove('sq-has-floating-back');
    return;
  }
  const update = () => {
    const ownBack = host.querySelector('.sq-back-btn, [id*="back" i]');
    btn.classList.toggle('sq-hidden', Boolean(ownBack));
    host.classList.toggle('sq-has-floating-back', !ownBack);
  };
  update();
  backObserver = new MutationObserver(update);
  backObserver.observe(host, { childList: true, subtree: true });
}

export function routeV2Screen(screenName = 'home', params = {}) {
  const clean = ALIASES[screenName] || screenName;
  const host = getOrCreateV2Viewport();
  hideLegacyAppViewsWhenV2Active();
  syncPhaseAShellState(clean, { immersive: clean === 'quiz' });

  activeRoute = `${clean}:${JSON.stringify(params || {})}`;
  if (MAIN_SCREENS.includes(clean)) lastMain = clean;
  markEnter(host);
  window.scrollTo(0, 0);

  const goBack = () => routeV2Screen(PARENT[clean] || lastMain || 'home');
  setupBack(host, MAIN_SCREENS.includes(clean) ? null : goBack);

  if (clean === 'home') {
    renderHomeDashboard(host, { navigate: routeV2Screen, user: window.sqCurrentUser || null });
    return;
  }

  if (clean === 'learn') {
    const backToLearn = () => routeV2Screen('learn');
    renderBibleLearningView(host, {
      user: window.sqCurrentUser || null,
      navigate: routeV2Screen,
      onOpenAssessment: ({ book, chapter } = {}) => {
        setImmersive(true);
        setupBack(host, backToLearn);
        renderAssessmentAndRevisions(host, {
          book: book || getOnboardingProfile().monthlyBook || 'Mark',
          chapter,
          onBack: backToLearn
        });
      },
      onOpenRevisions: ({ book } = {}) => {
        setImmersive(true);
        setupBack(host, backToLearn);
        renderAssessmentAndRevisions(host, {
          book: book || getOnboardingProfile().monthlyBook || 'Mark',
          onBack: backToLearn
        });
      }
    });
    return;
  }

  if (clean === 'revisions') {
    setImmersive(true);
    renderAssessmentAndRevisions(host, {
      book: getOnboardingProfile().monthlyBook || 'Mark',
      onBack: goBack
    });
    return;
  }

  if (clean === 'quiz') {
    renderDailyQuizRunner(host, {
      user: window.sqCurrentUser || null,
      onFinish: () => routeV2Screen('home')
    });
    return;
  }

  if (clean === 'groups') {
    const backToGroups = () => routeV2Screen('groups');
    renderCommunitiesDiscovery(host, {
      user: window.sqCurrentUser || null,
      onOpenCommunity: (community) => {
        setImmersive(true);
        setupBack(host, backToGroups);
        renderCommunitySpace(host, { community, onBack: backToGroups });
      }
    });
    return;
  }

  if (clean === 'profile' || clean === 'badges') {
    renderProfileScreen(host, {
      navigate: (sub, p) => routeV2Screen(sub, p),
      onOpenSettings: (opts) => window.sqShell?.openSettings?.(opts),
      openAchievements: clean === 'badges'
    });
    return;
  }

  if (clean === 'friends') {
    renderFriendsScreen(host, { navigate: (s, p) => routeV2Screen(s, p) });
    return;
  }

  if (clean === 'ranks') {
    renderLeaderboardScreen(host, {
      navigate: (s, p) => routeV2Screen(s, p),
      onChallenge: ({ uid, name } = {}) => {
        if (!uid) return;
        enqueueIncomingChallenge(
          { challengerId: uid, challengerName: name },
          { onReview: () => routeV2Screen('quiz') }
        );
      }
    });
    return;
  }

  if (clean === 'notifications') {
    setImmersive(true);
    renderNotificationsPage(host, {
      onClose: () => routeV2Screen(PARENT.notifications || lastMain || 'home')
    });
    return;
  }

  if (clean === 'battles') {
    renderBattlesAndRewards(host, {
      section: clean,
      badgeId: params?.badgeId || null,
      user: window.sqCurrentUser || null,
      onBack: goBack,
      onChallengeOnlineUser: ({ uid, name } = {}) => {
        if (!uid) return;
        enqueueIncomingChallenge(
          { challengerId: uid, challengerName: name },
          { onReview: () => routeV2Screen('quiz') }
        );
      }
    });
  }
}

window.sqRouteV2 = routeV2Screen;
window.addEventListener('sq-auth-changed', (ev) => {
  window.sqCurrentUser = ev.detail?.user || null;
  if (activeRoute) {
    const currentScreen = activeRoute.split(':')[0] || 'home';
    routeV2Screen(currentScreen);
  }
});