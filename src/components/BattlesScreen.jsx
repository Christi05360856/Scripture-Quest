// src/components/BattlesScreen.jsx
import React, { useState } from "react";
import { TopHeader, OncePageNudge } from "./TopBarAndNudge";

const INITIAL_MATCHES = [
  {
    id: "m1",
    topic: "Gospels Quickfire",
    opponent: "GraceO",
    status: "Ready",
    scoreLabel: "Best: 840 pts",
  },
  {
    id: "m2",
    topic: "Old Testament Heroes",
    opponent: "Daniel_K",
    status: "In Progress",
    scoreLabel: "Round 2 of 3",
  },
  {
    id: "m3",
    topic: "Epistles Challenge",
    opponent: "Femi99",
    status: "Completed",
    scoreLabel: "Won • 920 vs 780",
  },
];

export default function BattlesScreen({
  matches = INITIAL_MATCHES,
  onStartBattle,
  onBack,
}) {
  const [filter, setFilter] = useState("All");
  const [selectedMatchId, setSelectedMatchId] = useState(null);

  const visibleMatches = matches.filter((m) =>
    filter === "All" ? true : m.status === filter
  );

  const handleAction = (match) => {
    setSelectedMatchId(match.id);
    if (typeof onStartBattle === "function") {
      onStartBattle(match);
    }
  };

  return (
    <div className="sq-stable-screen" style={{ paddingBottom: 84 }}>
      <TopHeader title="Battles" onBack={onBack} />

      <OncePageNudge
        pageKey="battles-hub"
        message="Pick a topic match below to test speed and accuracy."
      />

      {/* Filter Pills */}
      <div
        style={{
          display: "flex",
          gap: 8,
          padding: "14px 16px 6px",
          overflowX: "auto",
        }}
      >
        {["All", "Ready", "In Progress", "Completed"].map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              style={{
                padding: "7px 14px",
                borderRadius: "var(--radius-pill)",
                border: active
                  ? "1px solid var(--accent-primary)"
                  : "1px solid var(--border-subtle)",
                background: active ? "var(--accent-primary)" : "var(--bg-surface)",
                color: active ? "#ffffff" : "var(--text-secondary)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* Match List */}
      <div style={{ padding: "10px 16px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
        {visibleMatches.map((match) => {
          const isSelected = selectedMatchId === match.id;
          return (
            <div
              key={match.id}
              style={{
                background: "var(--bg-surface)",
                border: isSelected
                  ? "1.5px solid var(--accent-primary)"
                  : "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-card)",
                padding: 16,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 16, fontWeight: 700 }}>{match.topic}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "3px 8px",
                      borderRadius: 999,
                      background: "var(--bg-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {match.status}
                  </span>
                </div>

                <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
                  vs {match.opponent} • {match.scoreLabel}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleAction(match)}
                style={{
                  padding: "9px 14px",
                  borderRadius: 12,
                  border: "none",
                  background: "var(--accent-primary)",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                {match.status === "Completed" ? "Rematch" : "Play"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}