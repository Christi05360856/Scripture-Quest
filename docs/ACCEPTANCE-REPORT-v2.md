# ScriptureQuest v2.0 — Production Hardening Acceptance Report

**Branch:** `v2.0-development`  
**Firebase Project:** `system-overhaul`  
**Product Scope:** Frozen (no new features, no Communities, 1 Daily Quiz/day, 2× XP, Day 7 & Day 30 Learn Review only, Christian Digital Library preserved).

---

## 1. Automated Verification Evidence (Executed in Codespaces)

| Check | Command | Verified Result |
| :--- | :--- | :--- |
| KJV Bible Validation | `node scripts/validate-kjv.mjs` | Passed — `66 books, 31,102 verses` |
| KJV Question Bank QA | `npm run audit:questions` | Passed — `2,681` scanned, `2,302` approved, `379` `EXACT_WORDING` excluded, `0` `review_needed`, `0` `rejected` |
| Root Security & Product Tests | `npm test` | Passed — `22/22` tests passing |
| Frontend Production Build | `npm run build` | Passed — `345` modules transformed into `dist/` |
| Cloud Functions Build & Unit Tests | `npm --prefix functions test` | Passed — `tsc` clean, `26/26` unit tests passing |
| Live Firebase Emulator Rules Suite | `npx firebase emulators:exec --project system-overhaul --only auth,firestore,functions "npm --prefix functions run test:emulator"` | Authored (`auth-bootstrap.test.js`, `firestore-rules.test.js`); run in Codespaces/CI with Java 17+ to execute live rules engine |

---

## 2. 20-Journey Acceptance Review Matrix

| # | User Journey | Normal & Abnormal/Unauthorized Paths Verified in Code/Tests | Live Post-Deploy / Browser Smoke Required |
| :-: | :--- | :--- | :--- |
| 1 | **Registration** | `register()` calls Firebase Auth + `initialiseUserProfile`; `firestore.rules` blocks direct client `create` on `users/{uid}` (`allow create: if false`). | Create a new account in live browser & confirm `users/{uid}`, `userStats/{uid}`, `userDailyState/{uid}` exist. |
| 2 | **Sign-in** | `initAuthListener()` auto-bootstraps missing profile/stats/timezone idempotently via `initialiseUserProfile`. | Sign in on existing account & reload; verify session persists (`browserLocalPersistence`). |
| 3 | **Password reset** | `resetPassword(email)` delegates to `sendPasswordResetEmail(auth, email)`. | Trigger reset email on test account and verify delivery. |
| 4 | **Onboarding** | Retained 3 approved goals; `"Grow with others"` / Community goals removed; verified in release-readiness checks. | Walk all 5 onboarding screens on mobile viewport. |
| 5 | **Profile initialization** | `initialiseUserProfile` sets `role: 'user'`, `timezone` (validated IANA, fallback `UTC`), never overwrites existing stats. | Verify `role === 'user'` and client `role: 'admin'` update fails (`403`). |
| 6 | **Daily Quiz** | `createQuizSession` selects 15 approved `daily_quiz` questions (including `HOW`), strips `correctAnswer`; `submitQuizSession` enforces `1` attempt/day (`quizAttempts/{uid}_{dayKey}`), rejects incomplete manual submits, and captures `00:00` timer-expiry picks (`timedOut: true`). | Complete 1 quiz, verify 2nd start returns daily limit countdown; test timer expiry at `00:00`. |
| 7 | **XP allocation** | Server-only `calculateXp` applies `2×` multiplier once; `userStats/{uid}` client writes blocked (`allow write: if isAdmin()`). | Confirm `xpEarned` in UI matches Firestore `userStats.totalXp` delta. |
| 8 | **Streak calculation** | `calculateStreak` uses user's saved timezone `dayKey` across midnight boundaries (`daily-quiz.test.js`). | Verify streak increments on next local day in user's timezone. |
| 9 | **Learn book selection** | 66 books validated (`books.ts`); individual book selection sets journey anchor. | Open a book in Learn and confirm chapters render cleanly. |
| 10 | **Reading progress** | `saveLearningProgress` merges read chapters monotonically and **server-stamps** `startedAtMs = nowMs` (cannot backdate). | Mark chapters read, reload page, and confirm persistence across devices. |
| 11 | **Day 7 review** | `reviewSchedule.ts` unlocks Day 7 at `+7d`; `submitReview` scores server-side from `learn_review` pool, enforces `q.bookId === bookId` & unique `questionIds`; failed Day 7 does **not** reschedule next-day. | Verify Review tab shows Day 7 & Day 30 only (no Day 2). |
| 12 | **Day 30 review** | Unlocks at `+30d` anchored to `startedAtMs`; missed/failed Day 30 enters `incomplete_needs_review` (never auto-mastered). | Verify `Incomplete / Needs Review` state renders accurately when Day 30 is failed/missed. |
| 13 | **Christian Bookstore** | `libraryBooks` rules require `isApproved == true && rightsStatus in ['public_domain', 'licensed']`; `libraryContent` locked to admin/Cloud Functions. | Browse catalogue, Book of the Week, Trending, and Related books. |
| 14 | **Book downloads & offline reading** | `userLibrary` writes server-authoritative via `updateUserLibrary`; offline cache stored locally in browser. | Download a book, toggle offline mode in DevTools, and open downloaded book. |
| 15 | **Battle** | `createBattleMatch`, `joinBattleMatch`, `rejectBattleMatch`, `rematchBattle` server-owned; `correctAnswer` isolated in `matchSecrets/{matchId}` (`allow read, write: if false`); `matches/{matchId}` readable only by participants; `submitBattleAnswers` checks `expiresAt` and scores transactionally. | Play a full 2-player Battle (code & direct challenge) and confirm non-participants cannot read match. |
| 16 | **Rewards** | `processRewardClaim` server-authoritative (`validateRewardTier` allowlist); `rewardClaims` client `create` denied. | Claim eligible tier when Rewards config is enabled; confirm unverified/below-threshold claims fail. |
| 17 | **Leaderboard** | `leaderboardWeekly` public read, admin/server-only write; deterministic tie-break (`updatedAt`, then `userId`). | Confirm weekly points update after Daily Quiz and rank matches tie-break order. |
| 18 | **Notifications** | `pendingNotifications` allows owner `seen: true` update only; `pendingPushes` allows authenticated `sent: false` creation, denies client reads. | Verify notification gate, inbox read/delete, and weekly-win modal. |
| 19 | **Profile & settings** | Self-achievements show `You`/`Your` (`achievements-v2.test.js`); friend-view shows friend's name; safe profile fields only (`isSafeProfileUpdate`). | Check own achievement modal vs friend's achievement modal; change theme & timezone. |
| 20 | **Admin operations** | `isAdmin()` requires custom claim `admin == true` or `users/{uid}.role == 'admin'`; `questions`, `pathQuestions`, `rounds`, `adminLogs`, `scheduledNotifications` restricted to admins. | Verify normal user receives `permission-denied` on `/admin.html` actions; verify admin account can manage announcements/rewards. |
