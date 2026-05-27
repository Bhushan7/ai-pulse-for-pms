import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, ArrowRight } from "lucide-react";
import { unsubscribeEmail } from "@/lib/unsubscribe.functions";

export const Route = createFileRoute("/unsubscribe")({
  component: UnsubscribePage,
  head: () => ({
    meta: [
      { title: "Unsubscribe — AI Pulse for PMs" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type Status = "idle" | "loading" | "done" | "error";

function UnsubscribePage() {
  const unsubscribe = useServerFn(unsubscribeEmail);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    try {
      await unsubscribe({ data: { email } });
      setStatus("done");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong.");
      setStatus("error");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">

      {/* Nav */}
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-sm bg-foreground" />
            <span className="text-sm font-semibold tracking-tight">AI Pulse for PMs</span>
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="flex flex-1 items-center justify-center px-6 py-24">
        <div className="w-full max-w-md">

          {status === "done" ? (
            // ── Success state ────────────────────────────────────────────────
            <div className="text-center">
              <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-border bg-secondary/40">
                <span className="text-xl">✓</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">
                You're unsubscribed
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                You won't receive any more emails from AI Pulse for PMs.
                Changed your mind?
              </p>
              <Link
                to="/"
                className="mt-6 inline-block rounded-md border border-border px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-secondary/40"
              >
                Resubscribe on the homepage
              </Link>
            </div>

          ) : (
            // ── Form state ───────────────────────────────────────────────────
            <>
              <h1 className="text-2xl font-semibold tracking-tight">
                Unsubscribe
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Enter your email below and we'll remove you from the list.
                No hard feelings.
              </p>

              <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  disabled={status === "loading"}
                  className="h-11 rounded-md border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 focus:border-foreground/30 transition disabled:opacity-60"
                />

                {status === "error" && (
                  <p className="text-sm text-red-500">{errorMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="h-11 inline-flex items-center justify-center gap-2 rounded-md bg-foreground text-sm font-medium text-background transition hover:bg-foreground/90 disabled:opacity-60"
                >
                  {status === "loading" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Unsubscribe
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-6 text-xs text-muted-foreground">
                Want to stay but reduce emails?{" "}
                <a
                  href="mailto:hello@aipulseforpms.com"
                  className="underline underline-offset-2 hover:text-foreground transition"
                >
                  Reply to any issue
                </a>{" "}
                and let us know.
              </p>
            </>
          )}

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="mx-auto max-w-5xl px-6 py-8 text-center">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} AI Pulse for PMs
          </p>
        </div>
      </footer>

    </div>
  );
}
