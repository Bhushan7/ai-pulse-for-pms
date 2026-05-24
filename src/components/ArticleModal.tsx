import { useEffect, useState } from "react";
import { summarize } from "@/lib/summarize";
import type { Article } from "@/components/ArticleCard";

interface ArticleModalProps {
  article: Article;
  onClose: () => void;
}

export function ArticleModal({ article, onClose }: ArticleModalProps) {
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [summary, setSummary] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function fetchSummary() {
    setStatus("loading");
    try {
      const text = await summarize({ data: { title: article.title, content: article.content } });
      setSummary(text);
      setStatus("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong");
      setStatus("error");
    }
  }

  useEffect(() => {
    fetchSummary();
  }, [article.url]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const bullets = summary
    .split("\n")
    .map((line) => line.replace(/^[-•*\d.]+\s*/, "").trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/20 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-xl border border-border bg-background p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {article.source}
            </span>
            <h2 className="mt-1 text-lg font-semibold leading-snug tracking-tight">
              {article.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 text-lg leading-none text-muted-foreground transition hover:text-foreground"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="mt-5 min-h-[120px]">
          {status === "loading" && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-foreground" />
              Summarising with Claude…
            </div>
          )}

          {status === "success" && (
            <ul className="space-y-2">
              {bullets.map((bullet, i) => (
                <li key={i} className="flex gap-2 text-sm leading-relaxed">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  {bullet}
                </li>
              ))}
            </ul>
          )}

          {status === "error" && (
            <div className="space-y-3">
              <p className="text-sm text-destructive">{errorMsg}</p>
              <button
                onClick={fetchSummary}
                className="text-sm font-medium underline-offset-4 hover:underline"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-6 border-t border-border pt-4">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-foreground transition hover:opacity-70"
          >
            Read full article →
          </a>
        </div>
      </div>
    </div>
  );
}
