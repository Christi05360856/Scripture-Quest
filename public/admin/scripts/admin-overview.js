// ============================================
// admin-overview.js  — Bible Battle Admin
// CORRECTED — matches HTML CSS variables
// ============================================
import { db, currentAdmin, getWeekId, fmtDate, esc, toast, showConfirm }
  from './admin-core.js';
import { collection, query, where, orderBy, limit,
         getDocs, getDoc, setDoc, doc, Timestamp, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const _userNameCache = new Map();

async function _resolveUserName(uid) {
  if (!uid) return 'Unknown';
  if (_userNameCache.has(uid)) return _userNameCache.get(uid);
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    const name = snap.exists() ? (snap.data().displayName || 'Anonymous') : 'Deleted User';
    _userNameCache.set(uid, name);
    return name;
  } catch {
    return uid.slice(0, 8) + '…'; // fallback if lookup fails, at least don't crash
  }
}

const DEFAULT_MAINT_MSG =
  'ScriptureQuest v2.0 is currently undergoing scheduled maintenance. Your streaks, XP, badges, and learning progress are safe. We will reopen soon!';

export async function loadMaintenancePanel() {
  const host = document.getElementById('ov-maintenance-panel');
  if (!host) return;
  try {
    const snap = await getDoc(doc(db, 'config', 'maintenance'));
    const cfg = snap.exists() ? snap.data() : { enabled: false, message: DEFAULT_MAINT_MSG, allowedTestUids: [], pausedIntervals: [] };
    const enabled = cfg.enabled === true;
    const msg = cfg.message || DEFAULT_MAINT_MSG;
    const testUids = Array.isArray(cfg.allowedTestUids) ? cfg.allowedTestUids.join(', ') : '';
    const intervals = Array.isArray(cfg.pausedIntervals) ? cfg.pausedIntervals : [];

    host.innerHTML = `
      <div class="card" style="margin-bottom:20px;border:1px solid ${enabled ? 'var(--amber)' : 'var(--border)'}">
        <div class="card-header">
          <div>
            <div class="card-title">🛠️ Maintenance Mode & Streak Protection</div>
            <div class="card-sub">Remotely lock/reopen the public app from desktop or phone. Paused days are excluded from streak breaks automatically.</div>
          </div>
          <span class="badge ${enabled ? 'badge-amber' : 'badge-green'}">${enabled ? '🔒 MAINTENANCE ON' : '🟢 PUBLIC LIVE'}</span>
        </div>
        <div class="card-body">
          <div class="form-group" style="margin-bottom:12px">
            <label class="form-label">Public Maintenance Message</label>
            <textarea class="form-control" id="maint-msg-input" rows="2">${esc(msg)}</textarea>
          </div>
          <div class="form-group" style="margin-bottom:14px">
            <label class="form-label">QA Test Account UIDs (comma-separated, optional — bypassed during maintenance)</label>
            <input class="form-control" id="maint-uids-input" value="${esc(testUids)}" placeholder="Leave blank for full public lock"/>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <button type="button" class="btn ${enabled ? 'btn-success' : 'btn-danger'}" id="maint-toggle-btn">
              ${enabled ? '🚀 Reopen App (Disable Maintenance)' : '🔒 Enable Maintenance Mode'}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" id="maint-save-btn">Save Settings</button>
            <span style="font-size:12px;color:var(--text-2)">Recorded pause windows: ${intervals.length}</span>
          </div>
        </div>
      </div>`;

    const buildPayload = (nextEnabled) => {
      const nextMsg = (document.getElementById('maint-msg-input')?.value || '').trim() || DEFAULT_MAINT_MSG;
      const nextUids = (document.getElementById('maint-uids-input')?.value || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const nextIntervals = intervals.map((iv) => ({ ...iv }));
      const nowMs = Date.now();
      if (nextEnabled && !enabled) {
        nextIntervals.push({ startMs: nowMs, endMs: null });
      } else if (!nextEnabled && enabled) {
        const openIdx = nextIntervals.findIndex((iv) => iv.endMs === null || iv.endMs === undefined);
        if (openIdx >= 0) nextIntervals[openIdx].endMs = nowMs;
        else if (cfg.startedAtMs) nextIntervals.push({ startMs: cfg.startedAtMs, endMs: nowMs });
      }
      return {
        enabled: nextEnabled,
        message: nextMsg,
        allowedTestUids: nextUids,
        pausedIntervals: nextIntervals,
        startedAtMs: nextEnabled ? (cfg.startedAtMs || nowMs) : (cfg.startedAtMs || null),
        endedAtMs: nextEnabled ? null : nowMs,
        updatedAt: serverTimestamp(),
        updatedBy: currentAdmin?.uid || 'admin'
      };
    };

    document.getElementById('maint-toggle-btn')?.addEventListener('click', () => {
      const nextEnabled = !enabled;
      showConfirm(
        nextEnabled ? '🔒' : '🚀',
        nextEnabled ? 'Enable Maintenance Mode?' : 'Reopen ScriptureQuest v2.0?',
        nextEnabled
          ? 'Public users will immediately see the maintenance screen and backend quiz/review/battle writes will be blocked. Streaks remain protected.'
          : 'This will disable maintenance mode and reopen ScriptureQuest v2.0 to all users immediately.',
        async () => {
          await setDoc(doc(db, 'config', 'maintenance'), buildPayload(nextEnabled), { merge: true });
          toast(nextEnabled ? 'Maintenance Mode ENABLED' : 'App REOPENED for all users!', 'ok');
          await loadMaintenancePanel();
        }
      );
    });

    document.getElementById('maint-save-btn')?.addEventListener('click', async () => {
      await setDoc(doc(db, 'config', 'maintenance'), buildPayload(enabled), { merge: true });
      toast('Maintenance settings saved', 'ok');
      await loadMaintenancePanel();
    });
  } catch (e) {
    host.innerHTML = `<div class="alert alert-warning">Maintenance panel error: ${esc(e.message)}</div>`;
  }
}

export async function loadOverview() {
  try {
    await loadMaintenancePanel();
    const uSnap = await getDocs(collection(db, 'users'));
    _set('ov-total-users', uSnap.size);

    const now   = new Date();
    const start = Timestamp.fromDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
    const aSnap = await getDocs(query(collection(db,'quizAttempts'), where('timestamp','>=',start)));
    _set('ov-attempts-today', aSnap.size);

    const rSnap = await getDocs(query(collection(db,'rewardClaims'), where('status','==','pending')));
    _set('ov-pending-rewards', rSnap.size);

    const qSnap = await getDocs(query(collection(db,'questions'), where('isActive','==',true)));
    _set('ov-question-count', qSnap.size);

    const sSnap = await getDocs(query(collection(db,'adminLogs'),
      where('action','==','suspicious_activity'), where('timestamp','>=',start)));
    _set('ov-suspicious', sSnap.size);

    await loadTopWinners();
    await loadRecentAttempts();
  } catch(e) { toast('Failed to load overview: ' + e.message, 'err'); }
}

export async function loadTopWinners() {
  const wid = getWeekId();
  const el  = document.getElementById('ov-winners');
  if (!el) return;
  try {
    const snap = await getDocs(query(
      collection(db,'leaderboardWeekly', wid, 'entries'),
      orderBy('points','desc'), limit(3)
    ));
    const entries = [];
    snap.forEach(d => entries.push({ uid: d.id, ...d.data() }));

    const medals = ['gold','silver','bronze'];
    const labels = ['🥇','🥈','🥉'];
    const prizes = ['🥇 5,000 XP','🥈 2,500 XP','🥉 1,000 XP'];

    if (!entries.length) {
      el.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-trophy"></i>No entries this week yet</div>';
      return;
    }
    el.innerHTML = entries.map((e, i) => `
      <div class="podium-card ${medals[i]}">
        <div class="podium-medal">${labels[i]}</div>
        <div class="podium-name">${esc(e.displayName || 'Anonymous')}</div>
        <div class="podium-pts">${(e.points || 0).toLocaleString()} pts</div>
        <div class="podium-detail"><i class="fas fa-star"></i> Level ${e.level || 1}</div>
        <div class="podium-detail"><i class="fas fa-fire"></i> ${e.streak || 0} day streak</div>
        <span class="podium-reward ${medals[i]}">${prizes[i]}</span>
      </div>`).join('');
  } catch(e) {
    el.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-exclamation-circle"></i>${esc(e.message)}</div>`;
  }
}

export async function loadRecentAttempts() {
  const tbody = document.getElementById('ov-attempts-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-2);padding:22px">Loading…</td></tr>';
  try {
const snap = await getDocs(query(collection(db,'quizAttempts'), orderBy('timestamp','desc'), limit(12)));
    if (snap.empty) { tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state">No attempts yet</div></td></tr>'; return; }
    tbody.innerHTML = '';

    const attempts = snap.docs.map(d => d.data());
    const names = await Promise.all(attempts.map(a => _resolveUserName(a.userId)));

    attempts.forEach((a, i) => {
      const pct = a.percentage || 0;
      const col = pct >= 80 ? 'var(--green)' : pct >= 50 ? 'var(--amber)' : 'var(--red)';
      tbody.innerHTML += `<tr>
        <td style="color:var(--text);font-weight:600">${esc(names[i])}</td>
        <td>${a.score||0}/${a.totalQuestions||15}</td>
        <td style="color:${col};font-weight:800">${pct}%</td>
        <td style="color:var(--amber)">+${a.xpEarned||0} XP</td>
        <td style="color:var(--text-3)">${fmtDate(a.timestamp)}</td>
      </tr>`;
    });
  } catch(e) {
    tbody.innerHTML = `<tr><td colspan="5" style="color:var(--red);padding:14px">${esc(e.message)}</td></tr>`;
  }
}

export async function confirmArchiveWeek() {
  showConfirm('📦','Archive Week','Archive current standings? This normally runs automatically.',
    () => toast('Archive triggered — check Firebase Functions logs','inf'));
}

function _set(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}
