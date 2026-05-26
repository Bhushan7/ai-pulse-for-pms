import { useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast, Toaster } from "sonner";
import {
  Loader2, LogOut, Send, ChevronLeft, ChevronRight,
  Check, ExternalLink, Pencil, X, Save,
} from "lucide-react";
import {
  verifyAdminPassword,
  fetchAdminArticles,
  saveSummary,
  triggerEmailSend,
  type AdminArticle,
} from "@/lib/admin.functions";

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  head: () => ({ meta: [{ title: "Admin — AI Pulse for PMs" }] }),
});

const SESSION_KEY = "admin_pw";
const MAX_SELECTED = 3;

// ─── Login ────────────────────────────────────────────────────────────────────

function LoginScreen({ onSuccess }: { onSuccess: (pw: string) => void }) {
  const verify = useServerFn(verifyAdminPassword);
  const [pw, setPw] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await verify({ data: { password: pw } });
      sessionStorage.setItem(SESSION_KEY, pw);
      onSuccess(pw);
    } catch {
      toast.error("Incorrect password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 mb-10">
          <div className="h-6 w-6 rounded-sm bg-foreground" />
          <span className="text-sm font-semibold tracking-tight">AI Pulse for PMs</span>
          <span className="text-xs text-muted-foreground ml-1">/ Admin</span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight mb-6">Sign in</h1>
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <input
            type="password"
            required
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="Admin password"
            className="h-11 rounded-md border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 focus:border-foreground/30 transition"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-11 inline-flex items-center justify-center gap-2 rounded-md bg-foreground text-sm font-medium text-background transition hover:bg-foreground/90 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue →"}
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Article card ─────────────────────────────────────────────────────────────

function AdminCard({
  article,
  selected,
  selectionDisabled,
  onToggle,
  onSave,
}: {
  article: AdminArticle;
  selected: boolean;
  selectionDisabled: boolean;
  onToggle: (id: string) => void;
  onSave: (id: string, summary: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(article.summary ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(article.id, draft);
      setEditing(false);
      toast.success("Summary saved.");
    } catch {
      toast.error("Failed to save summary.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setDraft(article.summary ?? "");
    setEditing(false);
  };

  return (
    <div
      className={`flex flex-col rounded-lg border bg-background transition ${
        selected
          ? "border-foreground ring-1 ring-foreground"
          : "border-border"
      }`}
    >
      {/* Card header */}
      <div className="flex items-start gap-3 p-5 pb-3">
        {/* Checkbox */}
        <button
          onClick={() => onToggle(article.id)}
          disabled={selectionDisabled && !selected}
          className={`mt-0.5 h-5 w-5 shrink-0 rounded border transition flex items-center justify-center ${
            selected
              ? "bg-foreground border-foreground text-background"
              : "border-border bg-background hover:border-foreground/50"
          } disabled:opacity-40 disabled:cursor-not-allowed`}
          title={selectionDisabled && !selected ? "Max 3 articles selected" : ""}
        >
          {selected && <Check className="h-3 w-3" />}
        </button>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {article.source}
          </p>
          <h3 className="mt-1 text-sm font-semibold leading-snug tracking-tight line-clamp-2">
            {article.title}
          </h3>
          <div className="mt-1 flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              {new Date(article.published_at).toLocaleDateString("en-GB", {
                day: "numeric", month: "short", year: "numeric",
              })}
            </span>
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition"
            >
              <ExternalLink className="h-3 w-3" />
              Source
            </a>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="px-5 pb-5 flex-1 flex flex-col">
        {editing ? (
          <>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={6}
              className="w-full rounded-md border border-border bg-secondary/40 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-none"
              placeholder="Enter summary bullets, one per line starting with •"
            />
            <div className="mt-2 flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background transition hover:bg-foreground/90 disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                Save
              </button>
              <button
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-secondary/40"
              >
                <X className="h-3 w-3" />
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            {article.summary ? (
              <div className="text-sm leading-relaxed text-muted-foreground space-y-1 flex-1">
                {article.summary.split("\n").filter(Boolean).map((line, i) => (
                  <p key={i} className="flex gap-2">
                    <span className="text-foreground/40 shrink-0">•</span>
                    <span>{line.replace(/^[•\-\*]\s*/, "")}</span>
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground/60 italic flex-1">No summary yet.</p>
            )}
            <button
              onClick={() => setEditing(true)}
              className="mt-3 self-start inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition"
            >
              <Pencil className="h-3 w-3" />
              Edit summary
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

function AdminPage() {
  const [password, setPassword] = useState<string | null>(null);
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [weeksBack, setWeeksBack] = useState(0);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);

  const fetchArticles = useServerFn(fetchAdminArticles);
  const saveArticleSummary = useServerFn(saveSummary);
  const triggerSend = useServerFn(triggerEmailSend);

  // Restore session on mount
  useEffect(() => {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) setPassword(stored);
  }, []);

  // Fetch articles when authenticated or week changes
  useEffect(() => {
    if (!password) return;
    setLoadingArticles(true);
    setSelected(new Set());
    fetchArticles({ data: { weeksBack } })
      .then(setArticles)
      .catch(() => toast.error("Failed to load articles."))
      .finally(() => setLoadingArticles(false));
  }, [password, weeksBack]);

  if (!password) {
    return <LoginScreen onSuccess={setPassword} />;
  }

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleSave = async (id: string, summary: string) => {
    await saveArticleSummary({ data: { id, summary } });
    setArticles((prev) =>
      prev.map((a) => (a.id === id ? { ...a, summary } : a))
    );
  };

  const handleSend = async () => {
    if (selected.size !== MAX_SELECTED) return;
    setSending(true);
    try {
      const result = await triggerSend({
        data: { articleIds: Array.from(selected), password },
      });
      toast.success(result.message ?? "Email sent!");
      setSelected(new Set());
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Send failed.";
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  const weekLabel = weeksBack === 0
    ? "This week"
    : weeksBack === 1
    ? "Last week"
    : `${weeksBack} weeks ago`;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toaster position="top-center" />

      {/* Nav */}
      <header className="border-b border-border sticky top-0 bg-background z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2">
              <div className="h-5 w-5 rounded-sm bg-foreground" />
              <span className="text-sm font-semibold tracking-tight">AI Pulse for PMs</span>
            </Link>
            <span className="text-muted-foreground/40">/</span>
            <span className="text-sm text-muted-foreground">Admin</span>
          </div>
          <button
            onClick={() => {
              sessionStorage.removeItem(SESSION_KEY);
              setPassword(null);
            }}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">

        {/* Toolbar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Review & Send</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Select exactly 3 articles, edit summaries if needed, then send.
            </p>
          </div>

          {/* Week navigator */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setWeeksBack((w) => w + 1)}
              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-border hover:bg-secondary/40 transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium w-28 text-center">{weekLabel}</span>
            <button
              onClick={() => setWeeksBack((w) => Math.max(0, w - 1))}
              disabled={weeksBack === 0}
              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-border hover:bg-secondary/40 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Selection bar */}
        <div className={`mb-6 flex items-center justify-between rounded-lg border px-5 py-3 transition ${
          selected.size === MAX_SELECTED
            ? "border-foreground bg-foreground/5"
            : "border-border bg-secondary/20"
        }`}>
          <p className="text-sm">
            <span className="font-semibold">{selected.size}</span>
            <span className="text-muted-foreground"> / {MAX_SELECTED} articles selected</span>
            {selected.size === MAX_SELECTED && (
              <span className="ml-2 text-foreground font-medium">— ready to send</span>
            )}
          </p>
          <button
            onClick={handleSend}
            disabled={selected.size !== MAX_SELECTED || sending}
            className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background transition hover:bg-foreground/90 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {sending
              ? <Loader2 className="h-4 w-4 animate-spin" />
              : <Send className="h-4 w-4" />
            }
            {sending ? "Sending…" : "Send issue"}
          </button>
        </div>

        {/* Articles grid */}
        {loadingArticles ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse rounded-lg border border-border bg-background p-5">
                <div className="flex gap-3">
                  <div className="h-5 w-5 rounded border bg-muted shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-16 rounded bg-muted" />
                    <div className="h-4 w-full rounded bg-muted" />
                    <div className="h-4 w-3/4 rounded bg-muted" />
                  </div>
                </div>
                <div className="mt-4 space-y-2 pl-8">
                  <div className="h-3 w-full rounded bg-muted" />
                  <div className="h-3 w-full rounded bg-muted" />
                  <div className="h-3 w-2/3 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : articles.length === 0 ? (
          <div className="rounded-lg border border-border bg-secondary/40 px-6 py-16 text-center">
            <p className="text-sm font-medium">No articles found for {weekLabel.toLowerCase()}.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try navigating to a different week.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <AdminCard
                key={article.id}
                article={article}
                selected={selected.has(article.id)}
                selectionDisabled={selected.size >= MAX_SELECTED}
                onToggle={toggleSelect}
                onSave={handleSave}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
