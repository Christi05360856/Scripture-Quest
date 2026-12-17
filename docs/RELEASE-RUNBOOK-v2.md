# ScriptureQuest v2.0 — Production Release & Rollback Runbook

This checklist covers final verification and safe deployment when the product owner approves going live. **Do not run deployment or live migration commands until you are ready to update production.**

---

## 1. Pre-Deployment Verification (Run in Codespaces Root)

```bash
git branch --show-current && git status
```
Confirm you are on `v2.0-development` with a clean working tree.

```bash
npm run build && npm test && npm --prefix functions test && node scripts/validate-kjv.mjs
```
Confirm:
- Vite frontend build succeeds (`dist/` generated).
- All root tests pass.
- All Cloud Functions TypeScript builds and unit tests pass.
- `✓ KJV OK — 66 books, 31,102 verses`.

Confirm production demo isolation:
- Ensure `.env.production` / Vercel environment variables do **not** set `VITE_ENABLE_DEMO=true` or `VITE_DEFAULT_DEMO=true`. Standard production builds always enforce real Firebase Authentication.

---

## 2. Canonical Question Bank Migration (One-Time, Idempotent)

1. Run dry-run first (safe, zero database writes):
   ```bash
   npm run migrate:questions:dry
   ```
2. When ready to write approved questions (`usage: 'daily_quiz' | 'learn_review'`, `status: 'approved'`) to production Firestore using `FIREBASE_SERVICE_ACCOUNT`:
   ```bash
   node scripts/migrate-questions.mjs --apply
   ```
   - Uses deterministic document IDs (`questions/{id}`) with merge upserts.
   - Never migrates `EXACT_WORDING`, `review_needed`, or `rejected` items.
   - Never deletes legacy collections.

---

## 3. Firebase Deployment Order (Only After Owner Approval)

1. **Deploy Firestore Rules & Indexes first:**
   ```bash
   npx firebase deploy --only firestore:rules,firestore:indexes --project system-overhaul
   ```
2. **Deploy Cloud Functions:**
   ```bash
   npm --prefix functions run deploy
   ```
3. **Deploy Frontend Hosting (Vercel / Firebase Hosting):**
   - Push `v2.0-development` (or merge to `main` per your release branch policy) to trigger your hosting build.

---

## 4. Post-Deploy Smoke Checks

1. Sign up with a brand-new email (`?demo=0` or production URL) and verify:
   - `users/{uid}`, `userStats/{uid}`, `userDailyState/{uid}` are created with `timezone` set.
   - 5-step onboarding completes with the 3 approved goals.
2. Start and submit a Daily Quiz:
   - Verify 15 questions load with no `correctAnswer` in network payload.
   - Verify `2×` XP is awarded once and a second start attempt is blocked until local midnight in the user's saved timezone.
3. Open a book in Learn:
   - Verify reading progress persists across page reload.
   - Verify Revision shows Day 7 and Day 30 checkpoints only.

---

## 5. Rollback Procedure

- **Frontend / Functions code:** Revert to the previous known-good commit (`git revert <commit>` or redeploy previous commit).
- **Firestore Rules:** Restore `firestore.rules` from the prior commit and re-run `npx firebase deploy --only firestore:rules --project system-overhaul`.
- **Question Bank:** Legacy question documents are preserved untouched; if needed, re-run `migrate-questions.mjs` from the prior commit.
