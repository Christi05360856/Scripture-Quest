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

function getOrCreateV2Viewport() {
  let host = document.getElementById('sq-v2-viewport');
  if (!host) {
    host = document.createElement('main');
    host.id = 'sq-v2-viewport';
    host.style.cssText = 'max-width:860px;margin:0 auto;padding:12px 16px 88px;';
    const shellRoot = document.getElementById('sq-v2-shell-root');
    if (shellRoot && shellRoot.parentNode) {
      shellRoot.parentNode.insertBefore(host, shellRoot.nextSibling);
    } else {
      document.body.appendChild(host);
    }
  }
  return host;
}

export function routeV2Screen(screenName = 'home', params = {}) {
  const clean = (screenName === 'path' || screenName === 'journey') ? 'learn' : screenName;
  const host = getOrCreateV2Viewport();
  syncPhaseAShellState(clean);

  if (clean === 'home') {
    renderHomeDashboard(host, { navigate: routeV2Screen });
    return;
  }

  if (clean === 'learn') {
    renderBibleLearningView(host, {
      onOpenAssessment: ({ book }) => {
        renderAssessmentAndRevisions(host, {
          book,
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
      onFinish: () => routeV2Screen('home')
    });
    return;
  }

  if (clean === 'groups') {
    renderCommunitiesDiscovery(host, {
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
      onNavigate: (sub) => routeV2Screen(sub),
      onOpenSettings: () => window.sqShell?.openSettings?.()
    });
    return;
  }

  if (clean === 'battles' || clean === 'rewards') {
    renderBattlesAndRewards(host, {
      section: clean,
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