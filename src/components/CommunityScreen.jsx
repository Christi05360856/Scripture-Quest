// src/components/CommunityScreen.jsx
import React, { useMemo, useState } from "react";
import { TopHeader, OncePageNudge } from "./TopBarAndNudge";

const PRIMARY_EMOJIS = ["❤️", "🙏", "😌", "🙌", "🔥"];
const EXTRA_EMOJIS = [
  "🤭",
  "🤔",
  "👏",
  "😱",
  "✍️",
  "👌",
  "👍",
  "🗣️",
  "🙇‍♂️",
  "💃",
  "🧎‍♂️",
  "🧘‍♂️",
];

const INITIAL_ANNOUNCEMENT = {
  id: "ann-1",
  title: "Pinned Announcement",
  text: "Week 4 reading & reflection thread is live. Keep encouragement clear and on-topic.",
};

const INITIAL_POSTS = [
  {
    id: "p1",
    author: "Chioma",
    time: "09:14",
    tag: "Reflection",
    body: "Finished the chapter today and paused on how patience shapes steady growth.",
    reactions: { "❤️": 6, "🙏": 4 },
  },
  {
    id: "p2",
    author: "Tunde",
    time: "10:42",
    tag: "Community",
    body: "Sharing a quick reminder for anyone jumping into today's quiz: take your time on the context questions.",
    reactions: { "🙌": 5, "🔥": 3 },
  },
];

export default function CommunityScreen({
  initialPosts = INITIAL_POSTS,
  announcement = INITIAL_ANNOUNCEMENT,
  currentUserName = "You",
  onReportPost,
  onBack,
}) {
  const [posts, setPosts] = useState(initialPosts);
  const [searchQuery, setSearchQuery] = useState("");
  const [composerText, setComposerText] = useState("");
  const [composerMode, setComposerMode] = useState("Community"); // Single unified composer: Community | Reflection
  const [expandedEmojiPostId, setExpandedEmojiPostId] = useState(null);
  const [menuOpenPostId, setMenuOpenPostId] = useState(null);
  const [announcementExpanded, setAnnouncementExpanded] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.author.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.tag.toLowerCase().includes(q)
    );
  }, [posts, searchQuery]);

  const showToast = (msg) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(""), 2200);
  };

  const handleAddPost = (e) => {
    e.preventDefault();
    const trimmed = composerText.trim();
    if (!trimmed) return;

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");

    const newPost = {
      id: `post-${Date.now()}`,
      author: currentUserName,
      time: `${hh}:${mm}`,
      tag: composerMode,
      body: trimmed,
      reactions: { "❤️": 1 },
    };

    setPosts((prev) => [newPost, ...prev]);
    setComposerText("");
    showToast(`Posted to ${composerMode}`);
  };

  const handleToggleReaction = (postId, emoji) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const currentCount = post.reactions[emoji] || 0;
        const nextCount = currentCount > 0 ? currentCount - 1 : 1;
        const updated = { ...post.reactions };
        if (nextCount === 0) {
          delete updated[emoji];
        } else {
          updated[emoji] = nextCount;
        }
        return { ...post, reactions: updated };
      })
    );
  };

  const handleReport = (post) => {
    setMenuOpenPostId(null);
    if (typeof onReportPost === "function") {
      onReportPost(post);
    }
    showToast(`Reported message from ${post.author}`);
  };

  return (
    <div className="sq-stable-screen" style={{ paddingBottom: 92 }}>
      <TopHeader title="Community" onBack={onBack} />

      <OncePageNudge
        pageKey="community-chat"
        message="Pinned updates sit at the top; tap + on any message for more emojis."
      />

      {statusMessage && (
        <div
          role="status"
          style={{
            margin: "10px 16px 0",
            padding: "10px 14px",
            borderRadius: 12,
            background: "var(--accent-soft)",
            color: "var(--text-primary)",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {statusMessage}
        </div>
      )}

      {/* WhatsApp-style Pinned Announcement (#20) */}
      {announcement && (
        <section style={{ padding: "12px 16px 0" }}>
          <button
            type="button"
            onClick={() => setAnnouncementExpanded((prev) => !prev)}
            style={{
              width: "100%",
              textAlign: "left",
              padding: "11px 14px",
              borderRadius: 14,
              border: "1px solid var(--border-subtle)",
              borderLeft: "4px solid var(--accent-primary)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              cursor: "pointer",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: 12,
                fontWeight: 700,
                color: "var(--accent-primary)",
              }}
            >
              <span>📌 {announcement.title}</span>
              <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                {announcementExpanded ? "Less" : "Pin"}
              </span>
            </div>
            <div
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
                marginTop: 4,
                lineHeight: 1.4,
                whiteSpace: announcementExpanded ? "normal" : "nowrap",
                overflow: "hidden",
                textOverflow: announcementExpanded ? "clip" : "ellipsis",
              }}
            >
              {announcement.text}
            </div>
          </button>
        </section>
      )}

      {/* Stable Search Bar (#13, #14) */}
      <section style={{ padding: "12px 16px 6px" }}>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search messages or members..."
          aria-label="Search community messages"
          className="sq-input-clean"
        />
      </section>

      {/* Single Unified Composer (#16 — merges Share + Daily Reflection) */}
      <section style={{ padding: "8px 16px 12px" }}>
        <form
          onSubmit={handleAddPost}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-card)",
            padding: 12,
          }}
        >
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            {["Community", "Reflection"].map((mode) => {
              const active = composerMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setComposerMode(mode)}
                  style={{
                    padding: "5px 12px",
                    borderRadius: "var(--radius-pill)",
                    border: active
                      ? "1px solid var(--accent-primary)"
                      : "1px solid var(--border-subtle)",
                    background: active ? "var(--accent-soft)" : "transparent",
                    color: active ? "var(--accent-primary)" : "var(--text-secondary)",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {mode}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="text"
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              placeholder={
                composerMode === "Reflection"
                  ? "Write a daily reflection..."
                  : "Share a note with the group..."
              }
              aria-label="Message input"
              className="sq-input-clean"
            />
            <button
              type="submit"
              style={{
                padding: "10px 16px",
                borderRadius: 12,
                border: "none",
                background: "var(--accent-primary)",
                color: "#ffffff",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              Send
            </button>
          </div>
        </form>
      </section>

      {/* WhatsApp-Style Group Thread (#15, #17, #18, #19) */}
      <section
        style={{
          padding: "0 16px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {filteredPosts.map((post) => {
          const isExtraOpen = expandedEmojiPostId === post.id;
          const isMenuOpen = menuOpenPostId === post.id;
          const activeEntries = Object.entries(post.reactions || {});

          return (
            <article
              key={post.id}
              style={{
                position: "relative",
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-card)",
                padding: 14,
              }}
            >
              {/* Header row + Overflow menu with Report (#19) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  marginBottom: 6,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>{post.author}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: "2px 8px",
                      borderRadius: 999,
                      background: "var(--bg-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {post.tag}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    {post.time}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setMenuOpenPostId((prev) => (prev === post.id ? null : post.id))
                    }
                    aria-label="Message options"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      border: "none",
                      background: "transparent",
                      color: "var(--text-secondary)",
                      fontSize: 16,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ⋮
                  </button>
                </div>
              </div>

              {isMenuOpen && (
                <div
                  role="menu"
                  style={{
                    position: "absolute",
                    top: 42,
                    right: 14,
                    zIndex: 15,
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: 12,
                    padding: 4,
                    minWidth: 132,
                  }}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleReport(post)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: "none",
                      background: "transparent",
                      color: "#b91c1c",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Report message
                  </button>
                </div>
              )}

              <p style={{ margin: "0 0 10px", fontSize: 14, lineHeight: 1.5 }}>{post.body}</p>

              {/* Active Reaction Pills (Emoji + count only, no word labels #17) */}
              {activeEntries.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                  {activeEntries.map(([emoji, count]) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleToggleReaction(post.id, emoji)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "3px 9px",
                        borderRadius: "var(--radius-pill)",
                        border: "1px solid var(--accent-primary)",
                        background: "var(--accent-soft)",
                        color: "var(--text-primary)",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <span>{emoji}</span>
                      <span>{count}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* 5 Core Emojis + "+" Drawer (#18) */}
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                {PRIMARY_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleToggleReaction(post.id, emoji)}
                    aria-label={emoji}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 999,
                      border: "1px solid var(--border-subtle)",
                      background: "var(--bg-subtle)",
                      fontSize: 15,
                      cursor: "pointer",
                    }}
                  >
                    {emoji}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setExpandedEmojiPostId((prev) => (prev === post.id ? null : post.id))
                  }
                  aria-label="More reactions"
                  style={{
                    height: 32,
                    padding: "0 10px",
                    borderRadius: 999,
                    border: "1px solid var(--border-subtle)",
                    background: isExtraOpen ? "var(--accent-soft)" : "var(--bg-surface)",
                    color: "var(--text-primary)",
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {isExtraOpen ? "−" : "+"}
                </button>
              </div>

              {isExtraOpen && (
                <div
                  style={{
                    marginTop: 8,
                    padding: 8,
                    borderRadius: 12,
                    background: "var(--bg-subtle)",
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 6,
                  }}
                >
                  {EXTRA_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        handleToggleReaction(post.id, emoji);
                        setExpandedEmojiPostId(null);
                      }}
                      aria-label={emoji}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 999,
                        border: "1px solid var(--border-subtle)",
                        background: "var(--bg-surface)",
                        fontSize: 16,
                        cursor: "pointer",
                      }}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}