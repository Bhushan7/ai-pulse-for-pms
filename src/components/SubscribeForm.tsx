import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { subscribeToNewsletter } from "@/lib/subscribe.functions";
import { ArrowRight, Loader2 } from "lucide-react";

interface Props {
  size?: "default" | "large";
  buttonLabel?: string;
}

export function SubscribeForm({ size = "default", buttonLabel = "Subscribe for free" }: Props) {
  const subscribe = useServerFn(subscribeToNewsletter);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const res = await subscribe({ data: { email } });
      setDone(true);
      toast.success(
        res.alreadySubscribed
          ? "You're already on the list — first issue lands this Sunday."
          : "Almost there! Check your email to confirm your subscription."
      );
      setEmail("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      toast.error(msg.includes("email") ? "Please enter a valid email." : msg);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div
        className={`rounded-md border border-border bg-secondary/50 px-4 py-3 text-sm text-foreground ${
          size === "large" ? "max-w-md" : "max-w-md"
        }`}
      >
        ✓ Check your email to confirm your subscription.
      </div>
    );
  }

  const inputCls =
    size === "large"
      ? "h-12 text-base px-4"
      : "h-11 text-sm px-3.5";
  const btnCls =
    size === "large"
      ? "h-12 px-5 text-base"
      : "h-11 px-4 text-sm";

  return (
    <form
      onSubmit={onSubmit}
      className="flex w-full max-w-md flex-col gap-2 sm:flex-row"
    >
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@company.com"
        className={`flex-1 rounded-md border border-border bg-background ${inputCls} text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10 focus:border-foreground/30 transition`}
      />
      <button
        type="submit"
        disabled={loading}
        className={`inline-flex items-center justify-center gap-1.5 rounded-md bg-foreground ${btnCls} font-medium text-background transition hover:bg-foreground/90 disabled:opacity-60`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <>
            {buttonLabel}
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
}
