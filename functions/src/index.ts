// Ensure single central Admin SDK initialization before any module uses Firestore/Messaging.
import './firebaseAdmin';

export { initialiseUserProfile }      from './auth/initialiseUserProfile';
export { getDailyQuizStatus }         from './quiz/getDailyStatus';
export { createQuizSession }          from './quiz/createSession';
export { submitQuizSession }          from './quiz/submitSession';
export { getLearningProgress,
         saveLearningProgress }       from './learn/progress';
export { getDueReviews,
         submitReview }               from './learn/reviews';
export { getLibraryCatalogue,
         getLibraryBookContent }      from './library/catalogue';
export { getUserLibrary,
         updateUserLibrary }          from './library/userLibrary';
export { getFriendsSnapshot,
         searchFriends,
         matchContacts,
         friendAction }               from './friends/friends';
export { processRewardClaim }         from './rewards/processRewardClaim';
export { archiveWeeklyLeaderboard }   from './leaderboard/archiveWeeklyLeaderboard';
export {
  checkLeaderboardOvertakes,
  sendStreakReminders,
  sendStreakRemindersEvening,
  sendChallengeNotifications,
  sendBattleNotifications
} from './notifications/scheduler';

// — Battle functions —
export { createBattleMatch,
         joinBattleMatch,
         rejectBattleMatch,
         rematchBattle }              from './battle/matchLifecycle';
export { submitBattleAnswers }        from './battle/submitBattleAnswers';
export { sendChallengeNotification }  from './battle/sendChallengeNotification';
export { onMatchUpdate }              from './battle/onMatchUpdate';
export { completeBattle }             from './battle/completeBattle';
