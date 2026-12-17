# ScriptureQuest v2.0 — Production Release & Rollback Runbook

This runbook reflects the hardened `v2.0-development` implementation. Commands are explicitly labeled as **DEV-SAFE** (read-only / local) or **APPROVAL-REQUIRED (MODIFIES PRODUCTION)**.

---

## 1. Pre-Release Checklist (DEV-SAFE)

1. **Verify Git branch & clean working tree** (in Codespaces `/workspaces/Scripture-Quest`):
   ```bash
   git branch --show-current && git status
   ```
   * Confirm branch is `v2.0-development` (note: `Downloads/` is git-ignored).
2. **Verify Firebase project target:**
   * Confirm `.firebaserc` sets `"default": "system-overhaul"`.
   * Confirm `functions/package.json` `"deploy"` includes `--project system-overhaul`.
3. **Run full automated verification suite:**
   ```bash
   node scripts/validate-kjv.mjs && npm run audit:questions && npm test && npm run build && npm --prefix functions test
   ```
   * Expected: KJV `66 books, 31,102 verses`; QA `2,302` approved, `0` `review_needed`, `0` `rejected`; `22/22` root tests pass; Vite `dist/` builds cleanly; `26/26` Functions unit tests pass.
4. **Run Firebase Emulator rules, auth, migration & hardening tests (when Java 17+ is available):**
   ```bash
   npx firebase emulators:exec --project system-overhaul --only auth,firestore,functions "npm --prefix functions run test:emulator"
   ```
   * Expected: `6/6` emulator tests pass (`auth-bootstrap.test.js`, `firestore-rules.test.js`, `hardening-flows.test.js`), including `migrate-questions.mjs --apply` against the local emulator with zero production writes.
5. **Confirm environment & secret hygiene:**
   * Vercel production environment must **NOT** set `VITE_ENABLE_DEMO=true` or `VITE_DEFAULT_DEMO=true`.
   * Never commit `.env*`, `service-account*.json`, or `*firebase-adminsdk*.json`.

---

## 2. Required Environment Variables & Secrets

| Where | Name | Purpose |
| :--- | :--- | :--- |
| GitHub Actions Secrets | `FIREBASE_SERVICE_ACCOUNT` | Used by scheduled notification dispatchers (never committed to repo). |
| Local/Admin CLI (only during approved migration) | `FIREBASE_SERVICE_ACCOUNT` | Service account JSON for `system-overhaul` when running `migrate-questions.mjs --apply`. |
| Vercel Production | *(none for demo)* | Leave `VITE_ENABLE_DEMO` and `VITE_DEFAULT_DEMO` unset in production. |

---

## 3. Canonical Question Migration Procedure

1. **Dry-Run Verification (DEV-SAFE — 0 Firestore writes):**
   ```bash
   npm run migrate:questions:dry
   ```
   * Verifies `reports/question-migration-manifest.json` shows `mode: "dry-run"`, `approvedCount: 2302`, `writtenCount: 0`.
2. **Live Migration (APPROVAL-REQUIRED — MODIFIES PRODUCTION):**
   ```bash
   FIREBASE_SERVICE_ACCOUNT='<system-overhaul-service-account-json>' node scripts/migrate-questions.mjs --apply --project system-overhaul
   ```
   * Safety guard refuses `--apply` unless `--project system-overhaul` matches `FIREBASE_SERVICE_ACCOUNT.project_id`.
   * Commits `6` idempotent merge batches (`400` docs/batch) to `questions/{id}` without deleting legacy data.

---

## 4. Production Deployment Order (APPROVAL-REQUIRED — MODIFIES PRODUCTION)

> **Do NOT run these commands without explicit product-owner approval.**

1. **Deploy Firestore Rules & Indexes first** (ensures `matchSecrets`, `matches`, `pendingPushes`, and `questions` protections are live before client/Functions traffic):
   ```bash
   npx firebase deploy --only firestore:rules,firestore:indexes --project system-overhaul
   ```
2. **Deploy Cloud Functions:**
   ```bash
   npm --prefix functions run deploy
   ```
   *(Runs `tsc` predeploy and deploys `createBattleMatch`, `joinBattleMatch`, `rejectBattleMatch`, `rematchBattle`, `submitBattleAnswers`, `createQuizSession`, `submitQuizSession`, `saveLearningProgress`, `submitReview`, etc. to `system-overhaul`.)*
3. **Run Canonical Question Migration (`--apply --project system-overhaul`)** if not already applied for this release.
4. **Deploy Frontend (Vercel / Hosting):**
   * Merge/push approved release commit per product-owner instruction to trigger production build (`npm run build` -> `dist/`).

---

## 5. Post-Deployment Smoke Tests (Live Browser)

1. **Auth & Bootstrap:** Sign up a fresh account; verify `users/{uid}` has `role: 'user'` and saved `timezone`.
2. **Daily Quiz:** Start Daily Quiz; verify network response has 15 questions with **no `correctAnswer`**; submit all 15 (and test `00:00` timeout on a test account); confirm `2×` XP credited once and second attempt blocked until local midnight.
3. **Learn & Review:** Open a book in Learn, mark Chapter 1 read, reload, and confirm Day 7 & Day 30 checkpoints only.
4. **Battle:** Create a code battle, join from a second account, confirm `matches/{id}` has no `correctAnswer`, submit both, and verify winner calculation.
5. **Security Check:** Attempt unauthenticated or cross-user read on `/admin.html` or `questions` — verify `permission-denied`.

---

## 6. Backup, Rollback & Monitoring

* **Pre-Deploy Firestore Backup (APPROVAL-REQUIRED):**
  ```bash
  gcloud firestore export gs://system-overhaul-backups/$(date +%Y%m%d-%H%M%S) --project=system-overhaul
  ```
* **Rollback Procedure (APPROVAL-REQUIRED):**
  * **Frontend:** Re-deploy previous known-good commit in Vercel / `git revert <commit>`.
  * **Cloud Functions:** Check out previous release commit and run `npm --prefix functions run deploy`.
  * **Firestore Rules:** Restore `firestore.rules` from prior commit and run `npx firebase deploy --only firestore:rules --project system-overhaul`.
  * **Question Bank:** Legacy question collections are untouched; re-run `migrate-questions.mjs --apply --project system-overhaul` from the prior commit if needed.
* **Production Monitoring:**
  * Check Cloud Functions logs (`npm --prefix functions run logs`) for `HttpsError` spikes (`permission-denied`, `failed-precondition`, `deadline-exceeded`).
  * Monitor GitHub Actions `Build, Test & KJV Validation` (`ci.yml`) and scheduled notification workflows.

---

## 7. Required GitHub Branch Protection Settings (Before Release)

Configure these rules in **GitHub → Settings → Branches → Branch protection rules** for **`main`** (and **`v2.0-development`**):

1. **Require a pull request before merging:** Enabled (require at least `1` approval; **Dismiss stale pull request approvals when new commits are pushed**).
2. **Require status checks to pass before merging:** Enabled (**Require branches to be up to date before merging**), requiring both CI jobs from `.github/workflows/ci.yml`:
   * `Build, Test & KJV Validation`
   * `Firebase Emulator Suite`
3. **Require conversation resolution before merging:** Enabled.
4. **Do not allow bypassing the above settings** (recommended for `main`).
5. **Block force pushes & deletions:** Restrict force pushes and branch deletions on both `main` and `v2.0-development`.

