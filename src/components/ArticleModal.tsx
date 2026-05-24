import { useEffect, useState, useCallback } from "react";
import { summarizeArticle } from "@/lib/summarize";
import type { Article } from "@/components/ArticleCard";

/**
 * ArticleModal
 *
 * Props:
 *   article: Article | null
 *   onClose: () => void
 */
export function ArticleModal({ article, onClose }: { article: Article | null; onClose: () => void }) {
  const [bullets, setBullets] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const fetchSummary = useCallback(async () => {
    if (!article) return;
    setStatus("loading");
    setBullets([]);
    setErrorMsg("");

    try {
      const result = await summarizeArticle({
        data: { title: article.title, content: article.content },
      });
      setBullets(result);
      setStatus("success");
    } catch (err) {
      setErrorMsg((err as Error).message ?? "Something went wrong.");
      setStatus("error");
    }
  }, [article]);

  // Fetch summary whenever a new article is selected
  useEffect(() => {
    if (article) fetchSummary();
  }, [article, fetchSummary]);

  // Close on Escape key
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

        {/* Summary section label */}
        <p style={{ margin: 0, fontSize: "11px", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#aaa" }}>
          AI Summary
        </p>

        {/* States */}
        {status === "loading" && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#888", fontSize: "14px" }}>
            <Spinner />
            Summarizing…
          </div>
        )}

        {status === "error" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <p style={{ margin: 0, fontSize: "14px", color: "#c0392b" }}>
              ⚠ {errorMsg}
            </p>
            <button
              onClick={fetchSummary}
              style={{
                alignSelf: "flex-start",
                padding: "8px 16px",
                borderRadius: "8px",
                border: "1px solid #ddd",
                background: "#fff",
                fontSize: "13px",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Try again
            </button>
          </div>
        )}

        {status === "success" && (
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "12px" }}>
            {bullets.map((bullet, i) => (
              <li
                key={i}
                style={{
                  display: "flex",
                  gap: "10px",
                  fontSize: "15px",
                  lineHeight: 1.55,
                  color: "#222",
                }}
              >
                <span style={{ flexShrink: 0, marginTop: "2px", width: "20px", height: "20px", borderRadius: "50%", background: "#f0f0f0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: 700, color: "#555" }}>
                  {i + 1}
                </span>
                {bullet}
              </li>
            ))}
          </ul>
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
        @keyframes spin { to { transform: rotate(360deg) } }
      `}</style>
    </>
  );
}

function Spinner() {
  return (
    <span
      style={{
        display: "inline-block",
        width: "16px",
        height: "16px",
        border: "2px solid #ddd",
        borderTopColor: "#555",
        borderRadius: "50%",
        animation: "spin 0.7s linear infinite",
        flexShrink: 0,
      }}
    />
  );
}
