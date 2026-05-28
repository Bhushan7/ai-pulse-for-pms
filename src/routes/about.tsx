import { createFileRoute, Link } from "@tanstack/react-router";
import { Newspaper, Zap, Link2, Twitter } from "lucide-react";

export const Route = createFileRoute("/about")({
  component: AboutPage,
  head: () => ({
    meta: [
      { title: "About — AI Pulse for PMs" },
      {
        name: "description",
        content:
          "Learn how AI Pulse for PMs works — 10 sources scraped, summarised by Claude, and delivered to product managers every Sunday.",
      },
      { property: "og:title", content: "About — AI Pulse for PMs" },
      {
        property: "og:description",
        content: "The AI briefing built for product managers. Here's how it works.",
      },
    ],
  }),
});

const SOURCES = [
  "Anthropic",
  "OpenAI",
  "Google DeepMind",
  "Mistral AI",
  "Sarvam AI",
  "Hugging Face",
  "Import AI",
  "MIT Tech Review AI",
  "VentureBeat AI",
  "The Batch (DeepLearning.AI)",
];

const WHAT_YOU_GET = [
  {
    icon: Newspaper,
    title: "Weekly AI Digest",
    desc: "Top AI news and updates curated for product managers — no noise, no hype.",
  },
  {
    icon: Zap,
    title: "PM Use Cases",
    desc: "See exactly how each update applies to your roadmap, your users, your daily work.",
  },
  {
    icon: Link2,
    title: "Deep Dive Links",
    desc: "Original articles, research, and sources — go further whenever you want to.",
  },
];

const HOW_IT_WORKS = [
  {
    step: 1,
    title: "Scrape",
    desc: "Every Sunday morning, 10 RSS feeds from the most trusted AI sources are pulled and filtered for the past week's stories.",
  },
  {
    step: 2,
    title: "Summarise",
    desc: "Claude reads each article and distils it into concise, PM-focused bullet points — what changed, why it matters, how to use it.",
  },
  {
    step: 3,
    title: "Send",
    desc: "The top 3 articles are curated and delivered straight to your inbox every Sunday. Five minutes or less.",
  },
];

function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* Nav */}
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-sm bg-foreground" />
            <span className="text-sm font-semibold tracking-tight">AI Pulse for PMs</span>
          </Link>
          <a
            href="/#subscribe"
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
            The AI briefing built for product managers
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground">
            Most AI newsletters are written for researchers or engineers. AI Pulse for PMs is
            different — every story is filtered, summarised, and framed around what it means
            for your product, your roadmap, and your users.
          </p>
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
            {WHAT_YOU_GET.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-background p-8">
                <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <h3 className="mt-5 text-base font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sources */}
      <section className="border-b border-border bg-secondary/40">
        <div className="mx-auto max-w-5xl px-6 py-20">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Where we look
          </h2>
          <p className="mt-2 text-muted-foreground">
            10 of the most trusted AI sources, tracked every week.
          </p>

          <div className="mt-10 flex flex-wrap gap-3">
            {SOURCES.map((name) => (
              <span
                key={name}
                className="inline-flex items-center rounded-full border border-border bg-background px-4 py-1.5 text-sm font-medium text-foreground"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-5xl px-6 py-20">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            How it works
          </h2>
          <p className="mt-2 text-muted-foreground">
            Fully automated, every week, without fail.
          </p>

          <ol className="mt-12 space-y-0 divide-y divide-border rounded-lg border border-border overflow-hidden">
            {HOW_IT_WORKS.map(({ step, title, desc }) => (
              <li key={step} className="flex gap-6 bg-background px-8 py-8">
                <span className="shrink-0 text-3xl font-semibold tracking-tight text-muted-foreground/30">
                  {step}
                </span>
                <div>
                  <h3 className="text-base font-semibold tracking-tight">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Subscribe CTA */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-2xl px-6 py-24 text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Get your first issue this Sunday.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Five minutes. Zero hype. Built for busy PMs.
          </p>
          <div className="mt-8">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-6 py-3 text-sm font-medium text-background transition hover:bg-foreground/90"
            >
              Subscribe for free →
            </Link>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            No spam. Unsubscribe anytime.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="mx-auto max-w-5xl px-6 py-12">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-5 w-5 rounded-sm bg-foreground" />
                <span className="text-sm font-semibold tracking-tight">AI Pulse for PMs</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                The weekly 5-minute AI briefing built for Product Managers.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                No spam. Unsubscribe anytime.
              </p>
            </div>
            <nav className="flex items-center gap-6 text-sm text-muted-foreground">
              <Link to="/about" className="hover:text-foreground transition text-foreground font-medium">
                About
              </Link>
              <Link to="/issues" className="hover:text-foreground transition">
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
