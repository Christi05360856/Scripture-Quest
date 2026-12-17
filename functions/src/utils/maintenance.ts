// ============================================
// SCRIPTUREQUEST v2.0 — Maintenance Mode & Streak-Pause Helper
// Reads `config/maintenance` from Firestore.
//   - Blocks non-exempt user mutations when `enabled === true`
//   - Exposes `pausedIntervals` for automatic streak protection
// ============================================

import * as functions from 'firebase-functions';
import { db } from '../firebaseAdmin';

export interface MaintenancePausedInterval {
  startMs: number;
  endMs: number | null;
}

export interface MaintenanceConfig {
  enabled: boolean;
  message: string;
  allowedTestUids: string[];
  pausedIntervals: MaintenancePausedInterval[];
}

const DEFAULT_MESSAGE =
  'ScriptureQuest v2.0 is currently undergoing scheduled maintenance. Your streaks, XP, badges, and learning progress are safe.';

function normalizeIntervals(raw: unknown): MaintenancePausedInterval[] {
  if (!Array.isArray(raw)) return [];
  const out: MaintenancePausedInterval[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const startMs = Number((item as Record<string, unknown>).startMs);
    const rawEnd = (item as Record<string, unknown>).endMs;
    const endMs = rawEnd === null || rawEnd === undefined ? null : Number(rawEnd);
    if (!Number.isFinite(startMs) || startMs <= 0) continue;
    if (endMs !== null && (!Number.isFinite(endMs) || endMs < startMs)) continue;
    out.push({ startMs, endMs });
  }
  return out;
}

export async function getMaintenanceConfig(): Promise<MaintenanceConfig> {
  try {
    const snap = await db.collection('config').doc('maintenance').get();
    if (!snap.exists) {
      return { enabled: false, message: DEFAULT_MESSAGE, allowedTestUids: [], pausedIntervals: [] };
    }
    const d = snap.data() || {};
    return {
      enabled: d.enabled === true,
      message: typeof d.message === 'string' && d.message.trim() ? d.message.trim() : DEFAULT_MESSAGE,
      allowedTestUids: Array.isArray(d.allowedTestUids)
        ? d.allowedTestUids.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        : [],
      pausedIntervals: normalizeIntervals(d.pausedIntervals)
    };
  } catch {
    return { enabled: false, message: DEFAULT_MESSAGE, allowedTestUids: [], pausedIntervals: [] };
  }
}

export async function assertNotInMaintenance(uid?: string | null): Promise<void> {
  const cfg = await getMaintenanceConfig();
  if (!cfg.enabled) return;
  if (uid && cfg.allowedTestUids.includes(uid)) return;
  throw new functions.https.HttpsError('unavailable', cfg.message, {
    maintenance: true,
    userMessage: cfg.message
  });
}
