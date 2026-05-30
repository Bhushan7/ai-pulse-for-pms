import { useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast, Toaster } from "sonner";
import {
  Loader2, LogOut, Send, ChevronLeft, ChevronRight,
  Check, ExternalLink, Pencil, X, Save, RefreshCw, Inbox, Play,
} from "lucide-react";
import {
  verifyAdminPassword,
  fetchAdminArticles,
  fetchBacklogArticles,
  generateUseCases,
  saveUseCase,
  triggerEmailSend,
  scrapeRSSFeeds,
  summariseUnsummarisedArticles,
  scoreUnScoredArticles,
  triggerFullCron,
  type AdminArticle,
} from "@/lib/admin.functions";

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  head: () => ({ meta: [{ title: "Admin — AI Pulse for PMs" }] }),
});

const SESSION_KEY = "admin_pw";
const MAX_SELECTED = 3;

const MODE_LABELS: Record<string, string> = {
  prompt: "Prompt",
  workflow: "Workflow",
  framework: "Framework",
  tool_comparison: "Tool comparison",
};

const MODE_COLORS: Record<string, string> = {
  prompt: "bg-violet-100 text-violet-700",
  workflow: "bg-blue-100 text-blue-700",
  framework: "bg-amber-100 text-amber-700",
  tool_comparison: "bg-emerald-100 text-emerald-700",
};

// ─── Pipeline control ─────────────────────────────────────────────────────────

type StepStatus =
  | { state: "idle" }
  | { state: "running" }
  | { state: "done"; message: string }
  | { state: "error"; message: string };

function StatusText({ status }: { status: StepStatus }) {
  if (status.state === "idle")    return <span className="text-xs text-muted-foreground">Idle</span>;
  if (status.state === "running") return <span className="text-xs text-muted-foreground animate-pulse">Running…</span>;
  if (status.state === "done")    return <span className="text-xs text-emerald-600 font-medium">Done — {status.message}</span>;
  return <span className="text-xs text-red-500">{status.message}</span>;
}

function StepRow({ label, status, onRun }: { label: string; status: StepStatus; onRun: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <div className="mt-0.5"><StatusText status={status} /></div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {status.state === "error" && (
          <button
            onClick={onRun}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium transition hover:bg-secondary/40"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        )}
        <button
          onClick={onRun}
          disabled={status.state === "running"}
          className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background transition hover:bg-foreground/90 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {status.state === "running"
            ? <Loader2 className="h-3 w-3 animate-spin" />
            : <Play className="h-3 w-3 fill-current" />}
          {status.state === "running" ? "Running…" : "Run"}
        </button>
      </div>
    </div>
  );
}

function PipelineControl({ password, onComplete }: { password: string; onComplete: () => void }) {
  const runScrape    = useServerFn(scrapeRSSFeeds);
  const runSummarise = useServerFn(summariseUnsummarisedArticles);
  const runScore     = useServerFn(scoreUnScoredArticles);
  const runFull      = useServerFn(triggerFullCron);

  const [scrapeStatus,    setScrapeStatus]    = useState<StepStatus>({ state: "idle" });
  const [summariseStatus, setSummariseStatus] = useState<StepStatus>({ state: "idle" });
  const [scoreStatus,     setScoreStatus]     = useState<StepStatus>({ state: "idle" });
  const [fullStatus,      setFullStatus]      = useState<StepStatus>({ state: "idle" });

  const handleScrape = async () => {
    setScrapeStatus({ state: "running" });
    try {
      const r = await runScrape({ data: { password } });
      setScrapeStatus({ state: "done", message: `${r.saved} saved, ${r.skipped} skipped` });
      toast.success(`Scrape complete — ${r.saved} saved`);
      onComplete();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed";
      setScrapeStatus({ state: "error", message });
      toast.error("Scrape failed.");
    }
  };

  const handleSummarise = async () => {
    setSummariseStatus({ state: "running" });
    try {
      const r = await runSummarise({ data: { password } });
      setSummariseStatus({ state: "done", message: `${r.summarised} summarised, ${r.failed} failed` });
      toast.success(`Summarise complete — ${r.summarised} summarised`);
      onComplete();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed";
      setSummariseStatus({ state: "error", message });
      toast.error("Summarise failed.");
    }
  };

  const handleScore = async () => {
    setScoreStatus({ state: "running" });
    try {
      const r = await runScore({ data: { password } });
      setScoreStatus({ state: "done", message: `${r.scored} scored, ${r.failed} failed` });
      toast.success(`Scoring complete — ${r.scored} scored`);
      onComplete();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed";
      setScoreStatus({ state: "error", message });
      toast.error("Scoring failed.");
    }
  };

  const handleFull = async () => {
    setFullStatus({ state: "running" });
    setScrapeStatus({ state: "idle" });
    setSummariseStatus({ state: "idle" });
    setScoreStatus({ state: "idle" });
    try {
      const r = await runFull({ data: { password } });
      setFullStatus({
        state: "done",
        message: `${r.saved} saved · ${r.summarised} summarised · ${r.scored} scored`,
      });
      toast.success("Full pipeline complete.");
      onComplete();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed";
      setFullStatus({ state: "error", message });
      toast.error("Pipeline failed.");
    }
  };

  return (
    <div className="mb-8 rounded-lg border border-border bg-background overflow-hidden">
      <div className="px-5 py-3 border-b border-border bg-secondary/20">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Pipeline Control
        </h2>
      </div>
      <div className="divide-y divide-border">
        <StepRow label="Step 1: Scrape RSS feeds"               status={scrapeStatus}    onRun={handleScrape} />
        <StepRow label="Step 2: Summarise unsummarised articles" status={summariseStatus} onRun={handleSummarise} />
        <StepRow label="Step 3: Score unscored articles"        status={scoreStatus}     onRun={handleScore} />
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div className="min-w-0">
            <StatusText status={fullStatus} />
          </div>
          <button
            onClick={handleFull}
            disabled={fullStatus.state === "running"}
            className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background transition hover:bg-foreground/90 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            {fullStatus.state === "running" ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Running…</>
            ) : fullStatus.state === "error" ? (
              <><RefreshCw className="h-4 w-4" /> Retry full pipeline</>
            ) : (
              <>Run full pipeline (all steps)</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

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

// ─── Score badge ──────────────────────────────────────────────────────────────

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) return null;
  const color =
    score >= 8 ? "bg-emerald-100 text-emerald-700" :
    score >= 6 ? "bg-amber-100 text-amber-700" :
    "bg-secondary text-muted-foreground";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${color}`}>
      {score}/10
    </span>
  );
}

// ─── Use case display / editor ────────────────────────────────────────────────

function UseCaseBlock({
  articleId,
  initialValue,
  onSaved,
}: {
  articleId: string;
  initialValue: string;
  onSaved: (id: string, value: string) => void;
}) {
  const saveUseCaseFn = useServerFn(saveUseCase);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initialValue);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveUseCaseFn({ data: { id: articleId, pm_use_case: draft } });
      onSaved(articleId, draft);
      setEditing(false);
      toast.success("Use case saved.");
    } catch {
      toast.error("Failed to save use case.");
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="mt-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={8}
          className="w-full rounded-md border border-border bg-secondary/40 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 resize-none"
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
            onClick={() => { setDraft(initialValue); setEditing(false); }}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-secondary/40"
          >
            <X className="h-3 w-3" />
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-md bg-secondary/30 border border-border/60 px-3.5 py-3">
      <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">{draft}</p>
      <button
        onClick={() => setEditing(true)}
        className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition"
      >
        <Pencil className="h-3 w-3" />
        Edit use case
      </button>
    </div>
  );
}

// ─── Article card ─────────────────────────────────────────────────────────────

function AdminCard({
  article,
  selected,
  selectionDisabled,
  onToggle,
  useCaseText,
  onUseCaseSaved,
}: {
  article: AdminArticle;
  selected: boolean;
  selectionDisabled: boolean;
  onToggle: (id: string) => void;
  useCaseText: string | null;
  onUseCaseSaved: (id: string, value: string) => void;
}) {
  return (
    <div
      className={`flex flex-col rounded-lg border bg-background transition ${
        selected ? "border-foreground ring-1 ring-foreground" : "border-border"
      }`}
    >
      <div className="flex items-start gap-3 p-5 pb-3">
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
          {/* Source + mode badges row */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {article.source}
            </span>
            {article.suggested_mode && (
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                MODE_COLORS[article.suggested_mode] ?? "bg-secondary text-muted-foreground"
              }`}>
                {MODE_LABELS[article.suggested_mode] ?? article.suggested_mode}
              </span>
            )}
          </div>

          <h3 className="mt-1 text-sm font-semibold leading-snug tracking-tight line-clamp-2">
            {article.title}
          </h3>

          {/* Score row */}
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            <ScoreBadge score={article.score} />
            {article.score_reason && (
              <span className="text-xs text-muted-foreground line-clamp-1 flex-1">
                {article.score_reason}
              </span>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-3">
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
              Read
            </a>
          </div>
        </div>
      </div>

      {/* Use case block (only shown after generation) */}
      {useCaseText !== null && (
        <div className="px-5 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">PM Use Case</p>
          <UseCaseBlock
            articleId={article.id}
            initialValue={useCaseText}
            onSaved={onUseCaseSaved}
          />
        </div>
      )}
    </div>
  );
}

// ─── Backlog view ─────────────────────────────────────────────────────────────

function BacklogView({ password }: { password: string }) {
  const fetchBacklog = useServerFn(fetchBacklogArticles);
  const genUseCases = useServerFn(generateUseCases);
  const triggerSend = useServerFn(triggerEmailSend);
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [useCases, setUseCases] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const useCasesGenerated = selected.size === MAX_SELECTED &&
    Array.from(selected).every((id) => useCases[id] !== undefined);

  useEffect(() => {
    fetchBacklog({ data: {} })
      .then(setArticles)
      .catch(() => toast.error("Failed to load backlog."))
      .finally(() => setLoading(false));
  }, []);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleGenerate = async () => {
    if (selected.size !== MAX_SELECTED) return;
    setGenerating(true);
    try {
      const results = await genUseCases({ data: { articleIds: Array.from(selected) } });
      const map: Record<string, string> = {};
      for (const r of results) map[r.id] = r.pm_use_case;
      setUseCases((prev) => ({ ...prev, ...map }));
      setArticles((prev) =>
        prev.map((a) => (map[a.id] !== undefined ? { ...a, pm_use_case: map[a.id] } : a))
      );
      toast.success("Use cases generated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSend = async () => {
    if (selected.size !== MAX_SELECTED) return;
    setSending(true);
    try {
      const result = await triggerSend({ data: { articleIds: Array.from(selected), password } });
      toast.success(result.message ?? "Email sent!");
      setSelected(new Set());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!articles.length) {
    return (
      <div className="rounded-lg border border-border bg-secondary/40 px-6 py-16 text-center">
        <Inbox className="h-8 w-8 mx-auto text-muted-foreground/40 mb-3" />
        <p className="text-sm font-medium">Backlog is empty.</p>
        <p className="mt-1 text-sm text-muted-foreground">Articles scoring 7+ that haven't been sent will appear here.</p>
      </div>
    );
  }

  return (
    <div>
      <SelectionBar
        selectedCount={selected.size}
        useCasesGenerated={useCasesGenerated}
        generating={generating}
        sending={sending}
        onGenerate={handleGenerate}
        onSend={handleSend}
      />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 mt-6">
        {articles.map((article) => (
          <AdminCard
            key={article.id}
            article={article}
            selected={selected.has(article.id)}
            selectionDisabled={selected.size >= MAX_SELECTED}
            onToggle={toggleSelect}
            useCaseText={useCases[article.id] ?? article.pm_use_case ?? null}
            onUseCaseSaved={(id, val) => setUseCases((prev) => ({ ...prev, [id]: val }))}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Selection bar ────────────────────────────────────────────────────────────

function SelectionBar({
  selectedCount,
  useCasesGenerated,
  generating,
  sending,
  onGenerate,
  onSend,
}: {
  selectedCount: number;
  useCasesGenerated: boolean;
  generating: boolean;
  sending: boolean;
  onGenerate: () => void;
  onSend: () => void;
}) {
  const ready = selectedCount === MAX_SELECTED;

  return (
    <div className={`flex items-center justify-between rounded-lg border px-5 py-3 transition ${
      ready ? "border-foreground bg-foreground/5" : "border-border bg-secondary/20"
    }`}>
      <p className="text-sm">
        <span className="font-semibold">{selectedCount}</span>
        <span className="text-muted-foreground"> / {MAX_SELECTED} articles selected</span>
        {ready && !useCasesGenerated && (
          <span className="ml-2 text-foreground font-medium">— ready to generate</span>
        )}
        {useCasesGenerated && (
          <span className="ml-2 text-foreground font-medium">— ready to send</span>
        )}
      </p>

      {useCasesGenerated ? (
        <button
          onClick={onSend}
          disabled={sending}
          className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background transition hover:bg-foreground/90 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {sending ? "Sending…" : "Send Newsletter"}
        </button>
      ) : (
        <button
          onClick={onGenerate}
          disabled={!ready || generating}
          className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background transition hover:bg-foreground/90 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {generating ? "Generating use cases…" : "Generate Use Cases for Selected 3"}
        </button>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

type Tab = "curator" | "backlog";

function AdminPage() {
  const [password, setPassword] = useState<string | null>(null);
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [weeksBack, setWeeksBack] = useState(0);
  const [refreshCount, setRefreshCount] = useState(0);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [useCases, setUseCases] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<Tab>("curator");

  const fetchArticles = useServerFn(fetchAdminArticles);
  const genUseCases = useServerFn(generateUseCases);
  const triggerSend = useServerFn(triggerEmailSend);

  useEffect(() => {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) setPassword(stored);
  }, []);

  useEffect(() => {
    if (!password) return;
    setLoadingArticles(true);
    setSelected(new Set());
    setUseCases({});
    fetchArticles({ data: { weeksBack } })
      .then(setArticles)
      .catch(() => toast.error("Failed to load articles."))
      .finally(() => setLoadingArticles(false));
  }, [password, weeksBack, refreshCount]);

  if (!password) return <LoginScreen onSuccess={setPassword} />;

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const useCasesGenerated = selected.size === MAX_SELECTED &&
    Array.from(selected).every((id) => useCases[id] !== undefined);

  const handleGenerate = async () => {
    if (selected.size !== MAX_SELECTED) return;
    setGenerating(true);
    try {
      const results = await genUseCases({ data: { articleIds: Array.from(selected) } });
      const map: Record<string, string> = {};
      for (const r of results) map[r.id] = r.pm_use_case;
      setUseCases((prev) => ({ ...prev, ...map }));
      setArticles((prev) =>
        prev.map((a) => (map[a.id] !== undefined ? { ...a, pm_use_case: map[a.id] } : a))
      );
      toast.success("Use cases generated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSend = async () => {
    if (selected.size !== MAX_SELECTED) return;
    setSending(true);
    try {
      const result = await triggerSend({ data: { articleIds: Array.from(selected), password } });
      toast.success(result.message ?? "Email sent!");
      setSelected(new Set());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setSending(false);
    }
  };

  const weekLabel = weeksBack === 0 ? "This week" : weeksBack === 1 ? "Last week" : `${weeksBack} weeks ago`;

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
            onClick={() => { sessionStorage.removeItem(SESSION_KEY); setPassword(null); }}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">

        {/* Pipeline control */}
        <PipelineControl
          password={password}
          onComplete={() => setRefreshCount((c) => c + 1)}
        />

        {/* Tabs */}
        <div className="flex items-center gap-1 mb-8 border-b border-border">
          {(["curator", "backlog"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2.5 text-sm font-medium capitalize transition border-b-2 -mb-px ${
                tab === t
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t === "curator" ? "Curation" : "Backlog"}
            </button>
          ))}
        </div>

        {tab === "backlog" ? (
          <BacklogView password={password} />
        ) : (
          <>
            {/* Toolbar */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Review & Send</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Select exactly 3 articles, generate use cases, then send.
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

            {/* Selection / action bar */}
            <div className="mb-6">
              <SelectionBar
                selectedCount={selected.size}
                useCasesGenerated={useCasesGenerated}
                generating={generating}
                sending={sending}
                onGenerate={handleGenerate}
                onSend={handleSend}
              />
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
                        <div className="h-3 w-24 rounded bg-muted" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : articles.length === 0 ? (
              <div className="rounded-lg border border-border bg-secondary/40 px-6 py-16 text-center">
                <p className="text-sm font-medium">No articles found for {weekLabel.toLowerCase()}.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try navigating to a different week, or check that the cron scorer has run.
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
                    useCaseText={useCases[article.id] ?? null}
                    onUseCaseSaved={(id, val) => setUseCases((prev) => ({ ...prev, [id]: val }))}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
