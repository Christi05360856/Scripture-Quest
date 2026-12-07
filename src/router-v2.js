import { renderHomeDashboard } from './home-v2.js';
import { renderBibleLearningView } from './bible-learning-v2.js';
import { renderAssessmentAndRevisions } from './assessment-revisions-v2.js';
import { renderDailyQuizRunner } from './quiz-v2.js';
import { enqueueIncomingChallenge } from './challenge-queue-v2.js';
import { renderProfileAndFriends } from './profile-social-v2.js';
import { renderBattlesAndRewards } from './battles-rewards-v2.js';
import { renderCommunitiesDiscovery } from './communities-v2.js';
import { renderCommunitySpace } from './community-room-v2.js';
import { syncPhaseAShellState } from './shell.js';

let activeRoute = null;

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
  const legacySelectors = [
    '#app',
    '#main-app',
    '[data-legacy-shell]',
    '.legacy-home',
    '.legacy-nav'
  ];
  document.querySelectorAll(legacySelectors.join(',')).forEach((el) => {
    if (!el.contains(document.getElementById('sq-v2-viewport')) && !el.querySelector('#sq-v2-viewport')) {
      el.classList.add('sq-hidden');
    }
  });
}

export function routeV2Screen(screenName = 'home', params = {}) {
  const clean = (screenName === 'path' || screenName === 'journey') ? 'learn' : screenName;
  const host = getOrCreateV2Viewport();
  hideLegacyAppViewsWhenV2Active();
  syncPhaseAShellState(clean);

  const key = `${clean}:${JSON.stringify(params || {})}`;
  activeRoute = key;

  if (clean === 'home') {
    renderHomeDashboard(host, {
      navigate: routeV2Screen,
      user: window.sqCurrentUser || null
    });
    return;
  }

  if (clean === 'learn') {
    renderBibleLearningView(host, {
      user: window.sqCurrentUser || null,
      onOpenAssessment: ({ book, chapter }) => {
        renderAssessmentAndRevisions(host, {
          book,
          chapter,
          onBack: () => routeV2Screen('learn')
        });
      },
      onOpenRevisions: ({ book }) => {
        renderAssessmentAndRevisions(host, {
          book,
          onBack: () => routeV2Screen('learn')
        });
      }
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
    renderCommunitiesDiscovery(host, {
      user: window.sqCurrentUser || null,
      onOpenCommunity: (community) => {
        renderCommunitySpace(host, {
          community,
          onBack: () => routeV2Screen('groups')
        });
      }
    });
    return;
  }

  if (clean === 'profile') {
    renderProfileAndFriends(host, {
      user: window.sqCurrentUser || null,
      onNavigate: (sub) => routeV2Screen(sub),
      onOpenSettings: () => window.sqShell?.openSettings?.()
    });
    return;
  }

  if (clean === 'battles' || clean === 'rewards') {
    renderBattlesAndRewards(host, {
      section: clean,
      user: window.sqCurrentUser || null,
      onChallengeOnlineUser: ({ targetUid, targetName, online }) => {
        if (!online) return;
        enqueueIncomingChallenge(
          { challengerId: targetUid, challengerName: targetName },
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