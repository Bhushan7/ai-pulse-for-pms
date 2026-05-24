import { createFileRoute } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { Newspaper, Zap, Link2, Twitter } from "lucide-react";
import { SubscribeForm } from "@/components/SubscribeForm";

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

const SAMPLE_ISSUES = [
  {
    tag: "Model update",
    headline: "OpenAI releases new model with improved reasoning",
    summary:
      "The new model trades a little speed for noticeably better multi-step reasoning. Early benchmarks show stronger performance on planning and code tasks. Pricing stays in line with the previous generation.",
    useCase:
      "Swap it into your AI-assisted ticket triage flow and re-run last week's hard cases. If accuracy jumps, ship it behind a feature flag for your support team.",
  },
  {
    tag: "Tooling",
    headline: "Anthropic ships native computer-use for agents",
    summary:
      "Claude can now drive a real browser end-to-end with screenshots and clicks. Reliability is uneven but the affordance is new. Expect a wave of QA, research, and onboarding agents.",
    useCase:
      "Prototype a 'first-run walkthrough' agent that actually completes setup for new users instead of just describing it. Measure activation lift in your next experiment cycle.",
  },
  {
    tag: "Industry shift",
    headline: "Enterprise buyers start asking about 'model portability'",
    summary:
      "Procurement teams are pushing vendors to avoid hard model lock-in. Abstraction layers and BYO-key are showing up in RFPs. This changes how you architect AI features for big customers.",
    useCase:
      "Audit your AI features for hard-coded providers. Add a thin model router now — it's a one-sprint task and unblocks enterprise deals later.",
  },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toaster position="top-center" />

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
            {SAMPLE_ISSUES.map((issue) => (
              <article
                key={issue.headline}
                className="flex flex-col rounded-lg border border-border bg-background p-6 shadow-[0_1px_0_rgb(0_0_0_/_0.02)]"
              >
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {issue.tag}
                </span>
                <h3 className="mt-2 text-lg font-semibold tracking-tight leading-snug">
                  {issue.headline}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {issue.summary}
                </p>

                <div className="mt-5 rounded-md border-l-2 border-accent bg-accent/10 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-foreground/80">
                    PM use case
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-foreground">
                    {issue.useCase}
                  </p>
                </div>

                <a
                  href="#"
                  className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-foreground hover:opacity-70 transition"
                >
                  Read more →
                </a>
              </article>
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
              <a href="#" className="hover:text-foreground transition">About</a>
              <a href="#" className="hover:text-foreground transition">Past Issues</a>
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
