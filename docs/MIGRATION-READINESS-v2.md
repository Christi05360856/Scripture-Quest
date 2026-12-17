# ScriptureQuest v2.0 — Question Bank Migration Readiness Report

## 1. Reconciled 66-Book KJV Audit Scope

After resolving the two flagged references (`RUT-05-A-Q1` in `src/data/ruth.js` and `3JN-01-A-Q6` in `src/data/john3.js`) against the canonical KJV dataset (`66` books, `31,102` verses):

| Metric | Previous | Hardening Batch 2 Target |
| :--- | ---: | ---: |
| Bible books scanned | 66 | 66 |
| Total questions scanned | 2,681 | 2,681 |
| Approved for migration | 2,300 | **2,302** (`daily_quiz` + `learn_review`) |
| Excluded (`EXACT_WORDING`) | 379 | 379 |
| Needs review (`review_needed`) | 2 | **0** |
| Rejected | 0 | 0 |

### Resolved Items
1. **`RUT-05-A-Q1` (`src/data/ruth.js`)**: Replaced non-verse reference `"Ruth (book structure)"` and inaccurate `"According to Ruth 1:4..."` phrasing with `"How many chapters does the book of Ruth have?"` and `"Ruth 1:1-4:22"`.
2. **`3JN-01-A-Q6` (`src/data/john3.js`)**: Aligned `"3 John 1:1-15"` (NIV verse numbering) to KJV `"3 John 1:1-14"` (14 verses in KJV 3 John 1), preserving the exact sequence options and meaning.

## 2. Migration Safety Guarantees (`scripts/migrate-questions.mjs`)

* **Dry-run by default:** Running `node scripts/migrate-questions.mjs` performs **0 Firestore writes** and updates `reports/question-migration-manifest.json` with `mode: "dry-run"`.
* **Explicit project-ID guard:** Running with `--apply` requires `--project system-overhaul` (or `FIREBASE_PROJECT_ID=system-overhaul`) **and** verifies `FIREBASE_SERVICE_ACCOUNT.project_id === "system-overhaul"` before initializing writes.
* **Deterministic IDs & Idempotent upserts:** Writes to `questions/{question.id}` with `{ merge: true }` in batches of `400` (`< 500` Firestore batch limit). Re-running `--apply` updates existing documents without creating duplicates.
* **No unintended deletions:** Never deletes existing collections or legacy question documents.
* **Strict filtering:** Only `status === 'approved'` (`daily_quiz` and `learn_review`) enter Firestore; `EXACT_WORDING` (`379`), `review_needed`, and `rejected` items are never written.

## 3. What Happens When Live Migration Is Eventually Executed

When explicitly approved for production release and executed with:
```bash
FIREBASE_SERVICE_ACCOUNT='<service-account-json>' node scripts/migrate-questions.mjs --apply --project system-overhaul
```
1. The script re-runs the full 66-book KJV QA audit in memory.
2. It validates that `--project system-overhaul` matches `FIREBASE_SERVICE_ACCOUNT.project_id`.
3. It commits `6` Firestore batches (`400` docs × 5 + `302` docs = `2,302` approved questions) into `questions/{question.id}` with `migratedFrom` and `updatedAt: serverTimestamp()`.
4. It writes the final `mode: "apply"` manifest to `reports/question-migration-manifest.json`.
5. **Do NOT run `--apply` during development/hardening** without explicit product-owner approval.
