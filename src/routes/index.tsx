import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { Newspaper, Zap, Link2, Twitter } from "lucide-react";
import { SubscribeForm } from "@/components/SubscribeForm";
import { ArticleCard, type Article } from "@/components/ArticleCard";
import { ArticleModal } from "@/components/ArticleModal";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "AI Pulse for PMs — The weekly 5-minute AI briefing for Product Managers" },
      {
        name: "description",
        content:
          "A weekly AI briefing built for Product Managers. New tools, model updates, and industry shifts — each with a real-world PM use case.",
      },
      { property: "og:title", content: "AI Pulse for PMs" },
      {
        property: "og:description",
        content: "The weekly 5-minute AI briefing built for Product Managers.",
      },
    ],
  }),
});

const SAMPLE_ISSUES: Article[] = [
  {
    source: "Model update",
    title: "OpenAI releases new model with improved reasoning",
    content:
      "The new model trades a little speed for noticeably better multi-step reasoning. Early benchmarks show stronger performance on planning and code tasks. Pricing stays in line with the previous generation.",
    url: "#",
    publishedAt: new Date().toISOString(),
  },
  {
    source: "Tooling",
    title: "Anthropic ships native computer-use for agents",
    content:
      "Claude can now drive a real browser end-to-end with screenshots and clicks. Reliability is uneven but the affordance is new. Expect a wave of QA, research, and onboarding agents.",
    url: "#",
    publishedAt: new Date().toISOString(),
  },
  {
    source: "Industry shift",
    title: "Enterprise buyers start asking about 'model portability'",
    content:
      "Procurement teams are pushing vendors to avoid hard model lock-in. Abstraction layers and BYO-key are showing up in RFPs. This changes how you architect AI features for big customers.",
    url: "#",
    publishedAt: new Date().toISOString(),
  },
];

type ArticleRow = {
  title: string;
  url: string;
  source: string;
  published_at: string;
  raw_content: string | null;
};

function Landing() {
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  const { data: liveArticles, isLoading, isError } = useQuery({
    queryKey: ["articles"],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("articles")
        .select("title, url, source, published_at, raw_content")
        .order("published_at", { ascending: false })
        .limit(3) as { data: ArticleRow[] | null; error: unknown };

      if (error) throw error;

      return (data ?? []).map((row) => ({
        title: row.title,
        url: row.url,
        source: row.source,
        content: row.raw_content ?? "",
        publishedAt: row.published_at,
      })) satisfies Article[];
    },
  });

  const displayArticles = isError || !liveArticles?.length ? SAMPLE_ISSUES : liveArticles;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toaster position="top-center" />
      {selectedArticle && (
        <ArticleModal article={selectedArticle} onClose={() => setSelectedArticle(null)} />
      )}

      {/* Nav */}
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-sm bg-foreground" />
            <span className="text-sm font-semibold tracking-tight">
              AI Pulse for PMs
            </span>
          </div>
          <a
            href="#subscribe"
            className="text-sm text-muted-foreground hover:text-foreground transition"
          >
            Subscribe
          </a>
        </div>
      </header>

      {/* Hero */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-3xl px-6 py-24 sm:py-32">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            New issue every Sunday
          </div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
            AI Pulse for PMs
          </h1>
          <p className="mt-4 text-lg text-foreground sm:text-xl">
            The weekly 5-minute AI briefing built for Product Managers.
          </p>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground">
            Every week, we cut through the AI noise and deliver what actually
            matters to PMs — in plain English. New tools, model updates, and
            industry shifts, each with a real-world PM use case and links to go
            deeper.
          </p>

          <div className="mt-10">
            <SubscribeForm size="large" />
            <p className="mt-3 text-sm text-muted-foreground">
              Join 1,000+ product managers staying ahead of AI.
            </p>
          </div>
        </div>
      </section>

      {/* What you get */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-5xl px-6 py-20">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            What you get
          </h2>
          <p className="mt-2 text-muted-foreground">
            Built for the way PMs actually read on a Sunday evening.
          </p>

          <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
            {[
              {
                icon: Newspaper,
                title: "Weekly AI Digest",
                desc: "Top AI news and updates curated for product managers.",
              },
              {
                icon: Zap,
                title: "PM Use Cases",
                desc: "See exactly how each update applies to your daily work.",
              },
              {
                icon: Link2,
                title: "Deep Dive Links",
                desc: "Original articles, blogs, and sources if you want to go further.",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-background p-8">
                <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <h3 className="mt-5 text-base font-semibold tracking-tight">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sample issue */}
      <section className="border-b border-border bg-secondary/40">
        <div className="mx-auto max-w-5xl px-6 py-20">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Here's what a typical issue looks like
          </h2>
          <p className="mt-2 text-muted-foreground">
            Three stories. Each with a PM-shaped takeaway.
          </p>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {isLoading
              ? Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex animate-pulse flex-col rounded-lg border border-border bg-background p-6"
                  >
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
                ))
              : displayArticles.map((article) => (
                  <ArticleCard
                    key={article.title}
                    article={article}
                    onClick={setSelectedArticle}
                  />
                ))}
          </div>
        </div>
      </section>

      {/* Repeat CTA */}
      <section id="subscribe" className="border-b border-border">
        <div className="mx-auto max-w-2xl px-6 py-24 text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Get your first issue this Sunday.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Five minutes. Zero hype. Built for busy PMs.
          </p>
          <div className="mt-8 flex justify-center">
            <SubscribeForm size="large" />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            No spam. Unsubscribe anytime.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer>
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
              <Link to="/issues" className="hover:text-foreground transition">Past Issues</Link>
              <a
                href="#"
                aria-label="Twitter"
                className="hover:text-foreground transition"
              >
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
