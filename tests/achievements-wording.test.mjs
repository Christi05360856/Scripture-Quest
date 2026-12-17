import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('own profile does not pass user name into achievements modal (uses You/Your)', () => {
  const profileSrc = readFileSync(join(ROOT, 'src/profile-v2.js'), 'utf8');
  assert.match(profileSrc, /openAchievementsPanel\(getUserStats\(\) \|\| \{\}\)/);
  assert.match(profileSrc, /openBadge\(getUserStats\(\) \|\| \{\}, b\.dataset\.ach\)/);
  assert.doesNotMatch(profileSrc, /openAchievementsPanel\(getUserStats\(\) \|\| \{\}, who\)/);
});

test('achievements-v2 formats self-view with You/Your and friend-view with friend name', () => {
  const achSrc = readFileSync(join(ROOT, 'src/achievements-v2.js'), 'utf8');
  assert.match(achSrc, /export function formatAchievementMessage/);
  assert.match(achSrc, /cleanName \? `\$\{esc\(cleanName\)\}’s` : 'Your'/);
  assert.match(achSrc, /`\$\{cleanName \? esc\(cleanName\) : 'You'\} \$\{item\.says\}!`/);
});
