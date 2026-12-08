// src/components/ProfileScreen.jsx
import React, { useState } from "react";
import { TopHeader, OncePageNudge } from "./TopBarAndNudge";

const DEFAULT_BADGES = [
  {
    id: "b1",
    title: "First Steps",
    earned: true,
    description: "Completed your opening study session in Scripture Quest.",
  },
  {
    id: "b2",
    title: "7-Day Flame",
    earned: true,
    description: "Kept a consistent 7-day daily streak.",
  },
  {
    id: "b3",
    title: "Quiz Challenger",
    earned: false,
    description: "Score 90% or higher on a topic quiz.",
  },
];

const DEFAULT_LEADERBOARD = [
  { rank: 1, name: "Amaka", xp: 2450 },
  { rank: 2, name: "Tunde", xp: 2180 },
  { rank: 3, name: "Chioma", xp: 1940 },
  { rank: 8, name: "You", xp: 1320 },
];

const DEFAULT_NOTIFICATIONS = [
  { id: "n1", text: "You moved up to #8 on the weekly leaderboard.", unread: true },
  { id: "n2", text: "New reflection posted in Community.", unread: false },
];

export default function ProfileScreen({
  profile = {
    name: "Scripture Explorer",
    handle: "@explorer",
    bio: "Daily reading, quizzes, and community reflections.",
    streakDays: 12,
    xp: 1320,
    rank: 8,
  },
  badges = DEFAULT_BADGES,
  leaderboard = DEFAULT_LEADERBOARD,
  notifications: initialNotifications = DEFAULT_NOTIFICATIONS,
  onSaveProfile,
  onBack,
}) {
  const [userProfile, setUserProfile] = useState(profile);
  const [notifications, setNotifications] = useState(initialNotifications);

  // Active sub-views / modals
  const [editOpen, setEditOpen] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftBio, setDraftBio] = useState(profile.bio);

  const [streakSheetOpen, setStreakSheetOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dailyGoalXp, setDailyGoalXp] = useState(100);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const openEditModal = () => {
    setDraftName(userProfile.name);
    setDraftBio(userProfile.bio);
    setEditOpen(true);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const updated = {
      ...userProfile,
      name: draftName.trim() || userProfile.name,
      bio: draftBio.trim(),
    };
    setUserProfile(updated);
    setEditOpen(false);
    if (typeof onSaveProfile === "function") {
      onSaveProfile(updated);
    }
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  return (
    <div className="sq-stable-screen" style={{ paddingBottom: 92 }}>
      <TopHeader
        title="Profile"
        onBack={onBack}
        rightSlot={
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {/* Notifications button (#1) */}
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="Notifications"
              style={{
                position: "relative",
                width: 36,
                height: 36,
                borderRadius: 999,
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                fontSize: 15,
                cursor: "pointer",
              }}
            >
              🔔
              {unreadCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: 4,
                    right: 5,
                    width: 8,
                    height: 8,
                    borderRadius: 999,
                    background: "var(--accent-primary)",
                  }}
                />
              )}
            </button>

            {/* Single consolidated Settings button (#24, #25) */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                fontSize: 15,
                cursor: "pointer",
              }}
            >
              ⚙️
            </button>
          </div>
        }
      />

      <OncePageNudge
        pageKey="profile-overview"
        message="Tap your Streak or Rank card for details, or tap any badge to inspect it."
      />

      {/* Profile Header + Working Edit Profile (#3, #25) */}
      <section style={{ padding: 16 }}>
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-card)",
            padding: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>{userProfile.name}</h2>
              <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>
                {userProfile.handle} • {userProfile.xp} XP
              </div>
            </div>

            <button
              type="button"
              onClick={openEditModal}
              style={{
                padding: "8px 13px",
                borderRadius: 10,
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-subtle)",
                color: "var(--text-primary)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Edit Profile
            </button>
          </div>

          <p style={{ margin: "10px 0 0", fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.45 }}>
            {userProfile.bio}
          </p>
        </div>
      </section>

      {/* Uncovered Streak Holder (#28, #29) & Rank -> Leaderboard (#9, #22) */}
      <section
        style={{
          padding: "0 16px 16px",
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
        }}
      >
        <button
          type="button"
          onClick={() => setStreakSheetOpen(true)}
          style={{
            textAlign: "left",
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-card)",
            padding: 14,
            cursor: "pointer",
            color: "var(--text-primary)",
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)" }}>
            STREAK
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
            🔥 {userProfile.streakDays}d
          </div>
          <div style={{ fontSize: 12, color: "var(--accent-primary)", marginTop: 4, fontWeight: 600 }}>
            View streak
          </div>
        </button>

        <button
          type="button"
          onClick={() => setLeaderboardOpen(true)}
          style={{
            textAlign: "left",
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-card)",
            padding: 14,
            cursor: "pointer",
            color: "var(--text-primary)",
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)" }}>
            YOUR RANK
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
            #{userProfile.rank}
          </div>
          <div style={{ fontSize: 12, color: "var(--accent-primary)", marginTop: 4, fontWeight: 600 }}>
            Leaderboard →
          </div>
        </button>
      </section>

      {/* Interactive Badges (#21) */}
      <section style={{ padding: "0 16px 16px" }}>
        <h3 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 700 }}>Badges</h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 10,
          }}
        >
          {badges.map((badge) => (
            <button
              key={badge.id}
              type="button"
              onClick={() => setSelectedBadge(badge)}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: 14,
                padding: 12,
                textAlign: "center",
                cursor: "pointer",
                opacity: badge.earned ? 1 : 0.55,
                color: "var(--text-primary)",
              }}
            >
              <div style={{ fontSize: 22 }}>{badge.earned ? "🏅" : "🔒"}</div>
              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 6 }}>{badge.title}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Profile"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(20, 24, 36, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              background: "var(--bg-surface)",
              borderRadius: 18,
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Edit Profile</h3>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
              Display Name
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="sq-input-clean"
                style={{ marginTop: 4 }}
              />
            </label>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
              Bio
              <textarea
                rows={3}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                className="sq-input-clean"
                style={{ marginTop: 4, resize: "vertical" }}
              />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-surface)",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  padding: "8px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "var(--accent-primary)",
                  color: "#fff",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Streak Detail Sheet (#29) */}
      {streakSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Streak Details"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(20, 24, 36, 0.45)",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
          }}
          onClick={() => setStreakSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 520,
              background: "var(--bg-surface)",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                🔥 {userProfile.streakDays}-Day Streak
              </h3>
              <button
                type="button"
                onClick={() => setStreakSheetOpen(false)}
                style={{
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-subtle)",
                  borderRadius: 999,
                  padding: "5px 12px",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Done
              </button>
            </div>
            <p style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 8 }}>
              Complete any daily reading, quiz, or battle before midnight to keep your streak active.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginTop: 12 }}>
              {["M", "T", "W", "T", "F", "S", "S"].map((day, idx) => (
                <div
                  key={`${day}-${idx}`}
                  style={{
                    textAlign: "center",
                    padding: "8px 4px",
                    borderRadius: 10,
                    background: idx < 5 ? "var(--accent-soft)" : "var(--bg-subtle)",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  <div>{day}</div>
                  <div style={{ marginTop: 4 }}>{idx < 5 ? "✓" : "•"}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Badge Detail Modal (#21) */}
      {selectedBadge && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedBadge.title}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(20, 24, 36, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setSelectedBadge(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 380,
              background: "var(--bg-surface)",
              borderRadius: 18,
              padding: 20,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 36 }}>{selectedBadge.earned ? "🏅" : "🔒"}</div>
            <h3 style={{ margin: "10px 0 6px", fontSize: 18, fontWeight: 700 }}>
              {selectedBadge.title}
            </h3>
            <div
              style={{
                display: "inline-block",
                fontSize: 12,
                fontWeight: 700,
                padding: "3px 10px",
                borderRadius: 999,
                background: selectedBadge.earned ? "#dcfce7" : "var(--bg-subtle)",
                color: selectedBadge.earned ? "#14532d" : "var(--text-secondary)",
              }}
            >
              {selectedBadge.earned ? "Earned" : "Locked"}
            </div>
            <p style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 12 }}>
              {selectedBadge.description}
            </p>
            <button
              type="button"
              onClick={() => setSelectedBadge(null)}
              style={{
                marginTop: 8,
                padding: "9px 18px",
                borderRadius: 10,
                border: "none",
                background: "var(--accent-primary)",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Leaderboard Modal (#9, #22) */}
      {leaderboardOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Leaderboard"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(20, 24, 36, 0.45)",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
          }}
          onClick={() => setLeaderboardOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 520,
              background: "var(--bg-surface)",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Weekly Leaderboard</h3>
              <button
                type="button"
                onClick={() => setLeaderboardOpen(false)}
                style={{
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-subtle)",
                  borderRadius: 999,
                  padding: "5px 12px",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {leaderboard.map((entry) => (
                <div
                  key={`${entry.rank}-${entry.name}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 14px",
                    borderRadius: 12,
                    border: "1px solid var(--border-subtle)",
                    background: entry.name === "You" ? "var(--accent-soft)" : "var(--bg-surface)",
                  }}
                >
                  <div style={{ fontWeight: 700 }}>
                    #{entry.rank} • {entry.name}
                  </div>
                  <div style={{ fontWeight: 700, color: "var(--accent-primary)" }}>{entry.xp} XP</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Notifications Modal (#1) */}
      {notificationsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(20, 24, 36, 0.45)",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
          }}
          onClick={() => setNotificationsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 520,
              background: "var(--bg-surface)",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Notifications</h3>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={markAllRead}
                  style={{
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-subtle)",
                    borderRadius: 999,
                    padding: "5px 10px",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Mark read
                </button>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  style={{
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-surface)",
                    borderRadius: 999,
                    padding: "5px 12px",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Close
                </button>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {notifications.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid var(--border-subtle)",
                    background: item.unread ? "var(--accent-soft)" : "var(--bg-surface)",
                    fontSize: 14,
                  }}
                >
                  {item.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Consolidated Settings Modal (#24, #25) */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(20, 24, 36, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setSettingsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              background: "var(--bg-surface)",
              borderRadius: 18,
              padding: 20,
            }}
          >
            <h3 style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 700 }}>Settings</h3>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>
              Account & Contact: {userProfile.name} ({userProfile.handle})
            </div>
            <label style={{ fontSize: 13, fontWeight: 600, display: "block" }}>
              Daily XP Goal
              <select
                value={dailyGoalXp}
                onChange={(e) => setDailyGoalXp(Number(e.target.value))}
                className="sq-input-clean"
                style={{ marginTop: 6 }}
              >
                <option value={50}>50 XP / day (Casual)</option>
                <option value={100}>100 XP / day (Steady)</option>
                <option value={200}>200 XP / day (Intense)</option>
              </select>
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                style={{
                  padding: "9px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "var(--accent-primary)",
                  color: "#fff",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}