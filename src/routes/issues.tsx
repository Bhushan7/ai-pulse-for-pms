import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { Twitter, ChevronDown, ChevronUp } from "lucide-react";
import { ArticleCard, type Article } from "@/components/ArticleCard";
import { ArticleModal } from "@/components/ArticleModal";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/issues")({
  component: IssuesPage,
  head: () => ({
    meta: [
      { title: "Past Issues — AI Pulse for PMs" },
      {
        name: "description",
        content:
          "Browse every past issue of AI Pulse for PMs. Weekly AI news and PM use cases, grouped by week.",
      },
      { property: "og:title", content: "Past Issues — AI Pulse for PMs" },
      {
        property: "og:description",
        content: "Every AI Pulse issue, archived. Weekly AI briefings built for Product Managers.",
      },
    ],
  }),
});

// ─── Types ────────────────────────────────────────────────────────────────────

type ArticleRow = {
  title: string;
  url: string;
  source: string;
  published_at: string;
  summary: string | null;
  raw_content: string | null;
};

type WeeklyIssue = {
  weekLabel: string;       // e.g. "Week of 19 May 2026"
  weekStart: Date;
  articles: Article[];
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns the Monday on or before a given date */
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sun, 1 = Mon …
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatWeekLabel(date: Date): string {
  return `Week of ${date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })}`;
}

/** Groups a flat list of articles into weekly buckets, newest first */
function groupByWeek(articles: Article[]): WeeklyIssue[] {
  const map = new Map<string, WeeklyIssue>();

  for (const article of articles) {
    const weekStart = getWeekStart(new Date(article.publishedAt));
    const key = weekStart.toISOString();

    if (!map.has(key)) {
      map.set(key, {
        weekLabel: formatWeekLabel(weekStart),
        weekStart,
        articles: [],
      });
    }
    map.get(key)!.articles.push(article);
  }

  return Array.from(map.values()).sort(
    (a, b) => b.weekStart.getTime() - a.weekStart.getTime()
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function CardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col rounded-lg border border-border bg-background p-6">
      <div className="h-3 w-20 rounded bg-muted" />
      <div className="mt-3 h-5 w-full rounded bg-muted" />
      <div className="mt-1 h-5 w-3/4 rounded bg-muted" />
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-muted" />
        <div className="h-3 w-full rounded bg-muted" />
        <div className="h-3 w-2/3 rounded bg-muted" />
      </div>
      <div className="mt-auto flex justify-between pt-5">
        <div className="h-3 w-16 rounded bg-muted" />
        <div className="h-3 w-20 rounded bg-muted" />
      </div>
    </div>
  );
}

// ─── Weekly issue accordion ───────────────────────────────────────────────────

function WeekSection({
  issue,
  defaultOpen,
  onArticleClick,
}: {
  issue: WeeklyIssue;
  defaultOpen: boolean;
  onArticleClick: (a: Article) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      {/* Week header / toggle */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-secondary/40 transition"
      >
        <div>
          <p className="text-sm font-semibold tracking-tight">{issue.weekLabel}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {issue.articles.length} article{issue.articles.length !== 1 ? "s" : ""}
          </p>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </button>

      {/* Article grid */}
      {open && (
        <div className="border-t border-border bg-secondary/20 px-6 py-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {issue.articles.map((article) => (
              <ArticleCard
                key={article.url}
                article={article}
                onClick={onArticleClick}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function IssuesPage() {
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  const { data: weeklyIssues, isLoading, isError } = useQuery({
    queryKey: ["issues-archive"],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("articles")
        .select("title, url, source, published_at, summary, raw_content")
        .not("summary", "is", null)          // only show summarised articles
        .order("published_at", { ascending: false }) as {
          data: ArticleRow[] | null;
          error: unknown;
        };

      if (error) throw error;

      const articles: Article[] = (data ?? []).map((row) => ({
        title: row.title,
        url: row.url,
        source: row.source,
        // Show AI summary on the archive; fall back to raw_content if somehow null
        content: row.summary ?? row.raw_content ?? "",
        publishedAt: row.published_at,
      }));

      return groupByWeek(articles);
    },
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toaster position="top-center" />

      {selectedArticle && (
        <ArticleModal
          article={selectedArticle}
          onClose={() => setSelectedArticle(null)}
        />
      )}

      {/* Nav */}
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-sm bg-foreground" />
            <span className="text-sm font-semibold tracking-tight">
              AI Pulse for PMs
            </span>
          </Link>
          <a
            href="/#subscribe"
            className="text-sm text-muted-foreground hover:text-foreground transition"
          >
            Subscribe
          </a>
        </div>
      </header>

      {/* Page header */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
            Past Issues
          </h1>
          <p className="mt-3 text-muted-foreground text-base sm:text-lg">
            Every AI Pulse issue, archived. Browse by week or dive into individual articles.
          </p>
        </div>
      </section>

      {/* Content */}
      <main className="mx-auto max-w-5xl px-6 py-12">
        {isLoading && (
          <div className="space-y-4">
            {/* Skeleton week accordion */}
            {Array.from({ length: 3 }).map((_, wi) => (
              <div key={wi} className="border border-border rounded-lg overflow-hidden">
                <div className="flex animate-pulse items-center justify-between px-6 py-4">
                  <div className="space-y-1.5">
                    <div className="h-4 w-40 rounded bg-muted" />
                    <div className="h-3 w-20 rounded bg-muted" />
                  </div>
                  <div className="h-4 w-4 rounded bg-muted" />
                </div>
                {wi === 0 && (
                  <div className="border-t border-border bg-secondary/20 px-6 py-6">
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <CardSkeleton key={i} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {isError && (
          <div className="rounded-lg border border-border bg-secondary/40 px-6 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              Couldn't load issues right now. Please try again later.
            </p>
          </div>
        )}

        {!isLoading && !isError && weeklyIssues?.length === 0 && (
          <div className="rounded-lg border border-border bg-secondary/40 px-6 py-12 text-center">
            <p className="text-sm font-medium">No issues yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The first issue will appear here after the cron runs on Monday.
            </p>
          </div>
        )}

        {!isLoading && !isError && weeklyIssues && weeklyIssues.length > 0 && (
          <div className="space-y-4">
            {weeklyIssues.map((issue, i) => (
              <WeekSection
                key={issue.weekStart.toISOString()}
                issue={issue}
                defaultOpen={i === 0} // newest issue open by default
                onArticleClick={setSelectedArticle}
              />
            ))}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="mx-auto max-w-5xl px-6 py-12">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-5 w-5 rounded-sm bg-foreground" />
                <span className="text-sm font-semibold tracking-tight">
                  AI Pulse for PMs
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                The weekly 5-minute AI briefing built for Product Managers.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                No spam. Unsubscribe anytime.
              </p>
            </div>
            <nav className="flex items-center gap-6 text-sm text-muted-foreground">
              <Link to="/about" className="hover:text-foreground transition">About</Link>
              <Link to="/issues" className="hover:text-foreground transition text-foreground font-medium">
                Past Issues
              </Link>
              <a href="#" aria-label="Twitter" className="hover:text-foreground transition">
                <Twitter className="h-4 w-4" />
              </a>
            </nav>
          </div>
          <p className="mt-10 text-xs text-muted-foreground">
            © {new Date().getFullYear()} AI Pulse for PMs.
          </p>
        </div>
      </footer>
    </div>
  );
}
