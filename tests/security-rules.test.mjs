import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rules = readFileSync(join(ROOT, 'firestore.rules'), 'utf8');

function extractMatchBlock(source, header) {
  const idx = source.indexOf(header);
  assert.notEqual(idx, -1, `Missing rules block: ${header}`);
  const start = source.indexOf('{', idx + header.length);
  assert.notEqual(start, -1, `Missing opening brace for: ${header}`);
  let depth = 0;
  for (let i = start; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Unbalanced braces for ${header}`);
}

test('firestore.rules enforces owner/role isolation on users, quizSessions, quizAttempts, and rewardClaims', () => {
  const users = extractMatchBlock(rules, 'match /users/{uid}');
  assert.match(users, /request\.resource\.data\.role == 'user'/);

  const sessions = extractMatchBlock(rules, 'match /quizSessions/{sessionId}');
  assert.match(sessions, /allow\s+create:\s*if\s+false;/);
  assert.match(sessions, /allow\s+update:\s*if\s+false;/);
  assert.match(sessions, /allow\s+delete:\s*if\s+false;/);

  const attempts = extractMatchBlock(rules, 'match /quizAttempts/{attemptId}');
  assert.match(attempts, /request\.resource\.data\.userId == request\.auth\.uid/);
  assert.match(attempts, /allow\s+update:\s*if\s+false;/);

  const claims = extractMatchBlock(rules, 'match /rewardClaims/{claimId}');
  assert.match(claims, /allow\s+create:\s*if\s+false;/);
});

test('firestore.rules protects question answer keys, analytics, and adminLogs', () => {
  const questions = extractMatchBlock(rules, 'match /questions/{questionId}');
  assert.match(questions, /allow\s+read:\s*if\s+isAdmin\(\);/);
  assert.doesNotMatch(questions, /allow\s+read:\s*if\s+true;/);

  const analytics = extractMatchBlock(questions, 'match /analytics/{doc}');
  assert.match(analytics, /allow\s+write:\s*if\s+false;/);

  const pathQs = extractMatchBlock(rules, 'match /pathQuestions/{questionId}');
  assert.match(pathQs, /allow\s+read:\s*if\s+isAdmin\(\);/);
  assert.doesNotMatch(pathQs, /allow\s+read:\s*if\s+true;/);

  const logs = extractMatchBlock(rules, 'match /adminLogs/{logId}');
  assert.doesNotMatch(logs, /allow\s+create:\s*if\s+isAuth\(\)/);
  assert.match(logs, /allow\s+read,\s*write:\s*if\s+isAdmin\(\);/);
});

test('firestore.rules allows safe v2 profile fields and pendingNotifications read/seen updates', () => {
  assert.match(rules, /'avatar'/);
  assert.match(rules, /'avatarId'/);
  assert.match(rules, /'timezone'/);

  const pending = extractMatchBlock(rules, 'match /pendingNotifications/{notifId}');
  assert.match(pending, /affectedKeys\(\)\.hasOnly\(\['seen'\]\)/);
});

test('client services contain no direct writes to authoritative collections or local quiz fallback', () => {
  const progressSrc = readFileSync(join(ROOT, 'src/services/progress.service.js'), 'utf8');
  assert.doesNotMatch(progressSrc, /\bsetDoc\b|\bupdateDoc\b|\baddDoc\b/);

  const localQuizSrc = readFileSync(join(ROOT, 'src/services/localquiz.service.js'), 'utf8');
  assert.doesNotMatch(localQuizSrc, /\bsetDoc\b|\bupdateDoc\b|\baddDoc\b/);

  const authSrc = readFileSync(join(ROOT, 'src/services/auth.service.js'), 'utf8');
  assert.match(authSrc, /FUNCTIONS\.INITIALISE_USER_PROFILE/);
  assert.doesNotMatch(authSrc, /role:\s*['"]admin['"]/);
  assert.doesNotMatch(authSrc, /updateDoc\s*\(\s*doc\s*\(\s*db\s*,\s*['"]userStats['"]/);

  const appSrc = readFileSync(join(ROOT, 'src/app.js'), 'utf8');
  assert.doesNotMatch(appSrc, /createLocalQuizSession/);

  const matchSrc = readFileSync(join(ROOT, 'src/services/match.service.js'), 'utf8');
  assert.doesNotMatch(matchSrc, /\b(addDoc|setDoc|updateDoc)\b/);

  const challengeSrc = readFileSync(join(ROOT, 'src/services/challenge.service.js'), 'utf8');
  assert.doesNotMatch(challengeSrc, /\b(addDoc|setDoc|updateDoc)\b/);

  const matchesRules = extractMatchBlock(rules, 'match /matches/{matchId}');
  assert.doesNotMatch(matchesRules, /allow\s+read:\s*if\s+isAuth\(\)/);
  assert.match(matchesRules, /allow\s+create,\s*update,\s*delete:\s*if\s+isAdmin\(\);/);

  const secretsRules = extractMatchBlock(rules, 'match /matchSecrets/{matchId}');
  assert.match(secretsRules, /allow\s+read,\s*write:\s*if\s+false;/);
});
