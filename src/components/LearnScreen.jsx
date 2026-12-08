// src/components/LearnScreen.jsx
import React, { useState } from "react";
import { TopHeader, OncePageNudge } from "./TopBarAndNudge";

const DEFAULT_BOOKS = [
  { id: "genesis", title: "Genesis", chapters: 50, progressLabel: "Ch. 4 • 18/50" },
  { id: "psalms", title: "Psalms", chapters: 150, progressLabel: "Ch. 23 • 42/150" },
  { id: "john", title: "John", chapters: 21, progressLabel: "Ch. 3 • 11/21" },
  { id: "acts", title: "Acts", chapters: 28, progressLabel: "Ch. 2 • 6/28" },
];

const DEFAULT_HIGHLIGHTS = [
  {
    id: "h1",
    verse: "Genesis 1:1",
    text: "In the beginning God created the heavens and the earth.",
    communityMessage: "“Started the week right here—faith and clarity in every line.” — Tunde",
  },
  {
    id: "h2",
    verse: "Psalm 23:1",
    text: "The Lord is my shepherd; I shall not want.",
    communityMessage: "“Helped me through a busy morning commute today.” — Amaka",
  },
];

export default function LearnScreen({
  books = DEFAULT_BOOKS,
  activeBookId = "genesis",
  highlights = DEFAULT_HIGHLIGHTS,
  onSelectBook,
  onRevision,
  onBack,
}) {
  const [bookPickerOpen, setBookPickerOpen] = useState(false);
  const [revisionNotice, setRevisionNotice] = useState("");

  const currentBook =
    books.find((b) => b.id === activeBookId) || books[0] || DEFAULT_BOOKS[0];

  const handleBookPick = (book) => {
    setBookPickerOpen(false);
    if (typeof onSelectBook === "function") {
      onSelectBook(book);
    }
  };

  const handleRevisionClick = () => {
    setRevisionNotice(`Revision queue loaded for ${currentBook.title}`);
    if (typeof onRevision === "function") {
      onRevision(currentBook);
    }
    setTimeout(() => setRevisionNotice(""), 2400);
  };

  return (
    <div className="sq-stable-screen" style={{ paddingBottom: 84 }}>
      <TopHeader
        title="Learn"
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={handleRevisionClick}
            aria-label="Start revision"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "7px 12px",
              borderRadius: "var(--radius-pill)",
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-subtle)",
              color: "var(--text-primary)",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <span>Revise</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M1 4v6h6" />
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
            </svg>
          </button>
        }
      />

      <OncePageNudge
        pageKey={`learn-${currentBook.id}`}
        message={`Reading ${currentBook.title} — tap Switch Book anytime to change.`}
      />

      {revisionNotice && (
        <div
          role="status"
          style={{
            margin: "10px 16px 0",
            padding: "10px 14px",
            borderRadius: 12,
            background: "#dcfce7",
            color: "#14532d",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {revisionNotice}
        </div>
      )}

      {/* Active Book & Switch Book (#27) */}
      <section style={{ padding: 16 }}>
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-card)",
            padding: 16,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 600 }}>
              CURRENT BOOK
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>
              {currentBook.title}
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
              {currentBook.progressLabel}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBookPickerOpen(true)}
            style={{
              padding: "10px 14px",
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
            Switch Book
          </button>
        </div>
      </section>

      {/* Highlights with Community Message instead of "New" badge (#7) */}
      <section style={{ padding: "0 16px 16px" }}>
        <h2 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 700 }}>
          Highlights & Community Notes
        </h2>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {highlights.map((item) => (
            <article
              key={item.id}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-card)",
                padding: 14,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "var(--accent-primary)",
                  marginBottom: 6,
                }}
              >
                {item.verse}
              </div>

              <p style={{ margin: "0 0 10px", fontSize: 15, lineHeight: 1.5 }}>
                {item.text}
              </p>

              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "var(--bg-subtle)",
                  fontSize: 13,
                  color: "var(--text-secondary)",
                  lineHeight: 1.4,
                }}
              >
                {item.communityMessage}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Book Switcher Modal */}
      {bookPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Switch Book"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(20, 24, 36, 0.45)",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
          }}
          onClick={() => setBookPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 520,
              maxHeight: "75vh",
              overflowY: "auto",
              background: "var(--bg-surface)",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 18,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 14,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Select a Book</h3>
              <button
                type="button"
                onClick={() => setBookPickerOpen(false)}
                style={{
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-subtle)",
                  color: "var(--text-primary)",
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
              {books.map((book) => {
                const isSelected = book.id === currentBook.id;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => handleBookPick(book)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      width: "100%",
                      textAlign: "left",
                      padding: "12px 14px",
                      borderRadius: 12,
                      border: isSelected
                        ? "1.5px solid var(--accent-primary)"
                        : "1px solid var(--border-subtle)",
                      background: isSelected ? "var(--accent-soft)" : "var(--bg-surface)",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{book.title}</div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                        {book.chapters} chapters • {book.progressLabel}
                      </div>
                    </div>
                    {isSelected && (
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--accent-primary)",
                        }}
                      >
                        Active
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}