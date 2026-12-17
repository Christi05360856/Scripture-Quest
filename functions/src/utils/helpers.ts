// ============================================
// SCRIPTUREQUEST v4 — Cloud Functions Utils
// Shared helpers used across all functions.
// Server-side authority — no frontend copies.
// ============================================

import { admin } from '../firebaseAdmin';
import { getCurrentWeekId as getCanonicalWeekId } from './week';
import {
  getDateKeyForTimeZone,
  getNextMidnightMsForTimeZone,
  getPreviousDateKey,
  resolveTimeZone
} from './timezone';

// ── Get current week ID (canonical) ──
export function getCurrentWeekId(): string {
  return getCanonicalWeekId();
}

// ── Get today's date string in a user's saved timezone (safe UTC fallback) ──
export function getTodayDateString(timeZone?: unknown, now: Date = new Date()): string {
  const resolved = resolveTimeZone(timeZone).timeZone;
  return getDateKeyForTimeZone(now, resolved);
}

// ── Get next midnight boundary in a user's saved timezone ──
export function getNextQuizResetMs(timeZone?: unknown, now: Date = new Date()): number {
  const resolved = resolveTimeZone(timeZone).timeZone;
  return getNextMidnightMsForTimeZone(now, resolved);
}

// ─────────────────────────────────────────
// XP CALCULATION (server-authoritative)
// ─────────────────────────────────────────

export const DAILY_QUIZ_XP_MULTIPLIER = 2;

export interface XpResult {
  baseXp:          number;
  accuracyBonus:   number;
  completionBonus: number;
  streakBonus:     number;
  subtotalXp:      number;
  multiplier:      number;
  totalXp:         number;
}

export function calculateXp(
  correctAnswers:  number,
  totalQuestions:  number,
  currentStreak:   number,
  allAnswered:     boolean
): XpResult {
  const percentage    = totalQuestions > 0 ? correctAnswers / totalQuestions : 0;

  const baseXp        = correctAnswers * 10;
  const accuracyBonus = percentage >= 0.9 ? 90
                      : percentage >= 0.7 ? 40
                      : 0;
  const completionBonus = allAnswered ? 50 : 0;
  const streakBonus   = Math.min(70, Math.max(0, currentStreak) * 10);

  const subtotalXp = baseXp + accuracyBonus + completionBonus + streakBonus;
  const multiplier = DAILY_QUIZ_XP_MULTIPLIER;
  const totalXp    = subtotalXp * multiplier;

  return {
    baseXp,
    accuracyBonus,
    completionBonus,
    streakBonus,
    subtotalXp,
    multiplier,
    totalXp
  };
}

// ─────────────────────────────────────────
// LEVEL CALCULATION
// Formula: requiredXP = 100 × level^1.5
// ─────────────────────────────────────────

export interface LevelResult {
  newLevel:        number;
  currentLevelXp:  number;
  xpForNextLevel:  number;
  leveledUp:       boolean;
  oldLevel:        number;
}

export function calculateLevel(totalXp: number, oldLevel: number): LevelResult {
  let level = 1;
  let xpUsed = 0;

  // Walk up levels until we can't afford the next
  while (true) {
    const needed = Math.ceil(100 * Math.pow(level, 1.5));
    if (xpUsed + needed > totalXp) break;
    xpUsed += needed;
    level++;
  }

  const xpForThisLevel  = Math.ceil(100 * Math.pow(level, 1.5));
  const currentLevelXp  = totalXp - xpUsed;

  return {
    newLevel:       level,
    currentLevelXp,
    xpForNextLevel: xpForThisLevel,
    leveledUp:      level > oldLevel,
    oldLevel
  };
}

// ─────────────────────────────────────────
// STREAK CALCULATION
// ─────────────────────────────────────────

export interface StreakResult {
  newStreak:     number;
  longestStreak: number;
  streakBroken:  boolean;
}

export interface StreakMaintenanceOptions {
  timeZone?: string;
  pausedIntervals?: Array<{ startMs: number; endMs: number | null }>;
  nowMs?: number;
}

function isDateCoveredByMaintenance(
  dateKey: string,
  ranges: Array<{ startKey: string; endKey: string }>
): boolean {
  return ranges.some((r) => dateKey >= r.startKey && dateKey <= r.endKey);
}

export function calculateStreak(
  lastQuizDate:   string | null,
  currentStreak:  number,
  longestStreak:  number,
  todayKey:       string = getTodayDateString(),
  options:        StreakMaintenanceOptions = {}
): StreakResult {
  const today     = todayKey;
  const yesterday = getPreviousDateKey(today);

  if (!lastQuizDate) {
    // First quiz ever
    return { newStreak: 1, longestStreak: Math.max(1, longestStreak), streakBroken: false };
  }

  if (lastQuizDate === today) {
    // Already completed today — streak unchanged
    return { newStreak: currentStreak, longestStreak, streakBroken: false };
  }

  if (lastQuizDate === yesterday) {
    // Consecutive day — increment streak
    const newStreak = currentStreak + 1;
    return {
      newStreak,
      longestStreak: Math.max(newStreak, longestStreak),
      streakBroken:  false
    };
  }

  // Automatic maintenance-window streak protection:
  // If every missed calendar day strictly between lastQuizDate and today
  // falls within a recorded maintenance interval (using the user's timezone),
  // continue their streak without inventing fake attempts or XP.
  const intervals = Array.isArray(options.pausedIntervals) ? options.pausedIntervals : [];
  if (intervals.length > 0 && lastQuizDate < yesterday) {
    const tz = resolveTimeZone(options.timeZone).timeZone;
    const fallbackEndMs = typeof options.nowMs === 'number' ? options.nowMs : Date.now();
    const ranges = intervals.map((iv) => ({
      startKey: getDateKeyForTimeZone(new Date(iv.startMs), tz),
      endKey: getDateKeyForTimeZone(new Date(iv.endMs ?? fallbackEndMs), tz)
    }));

    let cursor = yesterday;
    let allDaysPaused = true;
    let steps = 0;
    while (cursor > lastQuizDate && steps < 400) {
      if (!isDateCoveredByMaintenance(cursor, ranges)) {
        allDaysPaused = false;
        break;
      }
      cursor = getPreviousDateKey(cursor);
      steps += 1;
    }

    if (allDaysPaused && cursor === lastQuizDate) {
      const newStreak = currentStreak + 1;
      return {
        newStreak,
        longestStreak: Math.max(newStreak, longestStreak),
        streakBroken:  false
      };
    }
  }

  // Missed a day outside maintenance — streak resets
  return { newStreak: 1, longestStreak, streakBroken: true };
}

// ─────────────────────────────────────────
// SCORE CALCULATION (server-authoritative)
// ─────────────────────────────────────────

export interface ScoreResult {
  score:       number;
  percentage:  number;
  allAnswered: boolean;
  passed:      boolean;
}

export function calculateScore(
  userAnswers:    Record<string, number>,
  questions:      Array<{ correctAnswer: number }>,
  totalQuestions: number
): ScoreResult {
  let score = 0;

  for (let i = 0; i < totalQuestions; i++) {
    const userAnswer    = userAnswers[i.toString()];
    const correctAnswer = questions[i]?.correctAnswer;

    if (userAnswer !== undefined && userAnswer === correctAnswer) {
      score++;
    }
  }

  const allAnswered = Object.keys(userAnswers).length >= totalQuestions;
  const percentage  = Math.round((score / totalQuestions) * 100);

  return { score, percentage, allAnswered, passed: percentage >= 50 };
}

// ─────────────────────────────────────────
// ANTI-CHEAT: Submission timing check
// Flag if quiz completed impossibly fast
// ─────────────────────────────────────────

export function isSuspiciousSubmission(
  sessionCreatedAt: admin.firestore.Timestamp,
  submittedAt:      Date,
  totalQuestions:   number
): boolean {
  const elapsed   = submittedAt.getTime() - sessionCreatedAt.toMillis();
  const minTime   = totalQuestions * 2 * 1000; // 2 seconds minimum per question
  return elapsed < minTime;
}

// ─────────────────────────────────────────
// FIRESTORE HELPER: safe batch write
// ─────────────────────────────────────────

export async function safeCommit(
  batch: admin.firestore.WriteBatch,
  context: string
): Promise<void> {
  try {
    await batch.commit();
  } catch (err: any) {
    console.error(`[${context}] Batch commit failed:`, err.message);
    throw err;
  }
}

// ─────────────────────────────────────────
// LOGGING
// ─────────────────────────────────────────

export function log(fn: string, message: string, data?: object): void {
  console.log(JSON.stringify({ fn, message, ...data, ts: new Date().toISOString() }));
}

export function logError(fn: string, message: string, err: unknown): void {
  console.error(JSON.stringify({ fn, message, error: String(err), ts: new Date().toISOString() }));
  }
