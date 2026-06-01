import { useEffect } from "react";
import type { Article } from "@/components/ArticleCard";

function renderLines(text: string) {
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "10px" }}>
      {lines.map((line, i) => {
        const stripped = line.replace(/^[-•*]\s*/, "");
        return (
          <li
            key={i}
            style={{ display: "flex", gap: "10px", fontSize: "15px", lineHeight: 1.55, color: "#222" }}
          >
            <span style={{ flexShrink: 0, marginTop: "8px", width: "5px", height: "5px", borderRadius: "50%", background: "#999", display: "block" }} />
            {stripped}
          </li>
        );
      })}
    </ul>
  );
}

export function ArticleModal({ article, onClose }: { article: Article | null; onClose: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  if (!article) return null;

  const formattedDate = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  const summaryText = article.summary ?? article.content;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.55)",
          backdropFilter: "blur(3px)",
          zIndex: 100,
          animation: "fadeIn 0.15s ease",
        }}
      />

      {/* Modal panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 101,
          width: "min(640px, 92vw)",
          maxHeight: "82vh",
          overflowY: "auto",
          background: "#fff",
          borderRadius: "16px",
          boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
          padding: "32px",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          animation: "slideUp 0.2s ease",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
          <div style={{ flex: 1 }}>
            {(article.source || formattedDate) && (
              <p style={{ margin: "0 0 6px", fontSize: "12px", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "#888" }}>
                {[article.source, formattedDate].filter(Boolean).join(" · ")}
              </p>
            )}
            <h2
              id="modal-title"
              style={{ margin: 0, fontSize: "20px", fontWeight: 700, lineHeight: 1.35, color: "#111" }}
            >
              {article.title}
            </h2>
          </div>

          {/* Close button */}
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              flexShrink: 0,
              width: "32px",
              height: "32px",
              borderRadius: "50%",
              border: "none",
              background: "#f2f2f2",
              cursor: "pointer",
              fontSize: "16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#555",
            }}
          >
            ✕
          </button>
        </div>

        {/* Divider */}
        <hr style={{ border: "none", borderTop: "1px solid #eee", margin: 0 }} />

        {/* Summary */}
        {summaryText && (
          <div>
            <p style={{ margin: "0 0 12px", fontSize: "11px", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#aaa" }}>
              Summary
            </p>
            {renderLines(summaryText)}
          </div>
        )}

        {/* PM Use Case */}
        {article.pmUseCase && (
          <div
            style={{
              background: "#f5f0ff",
              borderLeft: "3px solid #7c3aed",
              borderRadius: "0 8px 8px 0",
              padding: "16px 20px",
            }}
          >
            <p style={{ margin: "0 0 12px", fontSize: "11px", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#7c3aed" }}>
              PM Use Case
            </p>
            {renderLines(article.pmUseCase)}
          </div>
        )}

        {/* Why it matters */}
        {article.whyItMatters && (
          <div
            style={{
              background: "#f0f9ff",
              borderLeft: "3px solid #0ea5e9",
              borderRadius: "0 8px 8px 0",
              padding: "16px 20px",
            }}
          >
            <p style={{ margin: "0 0 12px", fontSize: "11px", fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "#0ea5e9" }}>
              Why it matters
            </p>
            {renderLines(article.whyItMatters)}
          </div>
        )}

        {/* Footer */}
        <div style={{ marginTop: "auto", paddingTop: "8px" }}>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "13px",
              fontWeight: 600,
              color: "#0066cc",
              textDecoration: "none",
            }}
          >
            Read full article →
          </a>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slideUp { from { opacity: 0; transform: translate(-50%, -46%) } to { opacity: 1; transform: translate(-50%, -50%) } }
      `}</style>
    </>
  );
}
