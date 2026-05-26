import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { Loader2, CheckCircle, XCircle } from "lucide-react";

// ─── Server function ──────────────────────────────────────────────────────────

const confirmSubscription = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { token: string })
  .handler(async ({ data }) => {
    if (!data.token) throw new Error("Missing token.");

    const { error } = await supabaseAdmin
      .from("subscribers")
      .update({ confirmed: true })
      .eq("confirmation_token", data.token)
      .eq("confirmed", false); // idempotent — no-op if already confirmed

    if (error) {
      console.error("Confirm error:", error);
      throw new Error("Could not confirm subscription. Please try again.");
    }

    return { ok: true };
  });

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/confirm")({
  component: ConfirmPage,
  head: () => ({
    meta: [{ title: "Confirm Subscription — AI Pulse for PMs" }],
  }),
});

// ─── Page ─────────────────────────────────────────────────────────────────────

type Status = "loading" | "success" | "error";

function ConfirmPage() {
  const [status, setStatus] = useState<Status>("loading");
  const confirm = confirmSubscription;

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");

    if (!token) {
      setStatus("error");
      return;
    }

    confirm({ data: { token } })
      .then(() => setStatus("success"))
      .catch(() => setStatus("error"));
  }, []);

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
        <div className="w-full max-w-md text-center">

          {status === "loading" && (
            <>
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-muted-foreground" />
              <h1 className="mt-6 text-2xl font-semibold tracking-tight">
                Confirming your subscription…
              </h1>
              <p className="mt-2 text-muted-foreground text-sm">Just a moment.</p>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle className="mx-auto h-10 w-10 text-foreground" />
              <h1 className="mt-6 text-2xl font-semibold tracking-tight">
                You're confirmed!
              </h1>
              <p className="mt-2 text-muted-foreground text-sm">
                Welcome to AI Pulse for PMs. Your first issue lands this Sunday.
              </p>
              <Link
                to="/"
                className="mt-8 inline-block rounded-md bg-foreground px-6 py-2.5 text-sm font-medium text-background transition hover:bg-foreground/90"
              >
                Back to home
              </Link>
            </>
          )}

          {status === "error" && (
            <>
              <XCircle className="mx-auto h-10 w-10 text-muted-foreground" />
              <h1 className="mt-6 text-2xl font-semibold tracking-tight">
                Something went wrong
              </h1>
              <p className="mt-2 text-muted-foreground text-sm">
                This link may be invalid or already used. Try subscribing again.
              </p>
              <Link
                to="/"
                className="mt-8 inline-block rounded-md bg-foreground px-6 py-2.5 text-sm font-medium text-background transition hover:bg-foreground/90"
              >
                Back to home
              </Link>
            </>
          )}

        </div>
      </main>

    </div>
  );
}
