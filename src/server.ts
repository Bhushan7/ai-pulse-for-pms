import "./lib/error-capture";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { scheduledHandler } from "./worker/cron";
import { emailHandler } from "./worker/email";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Env {
  VITE_SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ANTHROPIC_API_KEY: string;
  RESEND_API_KEY: string;
  EMAIL_FROM: string;
  SITE_URL: string;
  CRON_SECRET: string;
}

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

// ─── SSR fetch handler (unchanged) ───────────────────────────────────────────

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => ((m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry))
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }
  if (!payload || Array.isArray(payload) || typeof payload !== "object") return false;
  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) return false;
  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;
  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) return response;
  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

// ─── Worker env accessor ──────────────────────────────────────────────────────

let _workerEnv: Record<string, string> = {};

export function getWorkerEnv() {
  return _workerEnv;
}

// ─── Cloudflare Worker export ─────────────────────────────────────────────────

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    _workerEnv = env as unknown as Record<string, string>;
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/api/trigger-cron") {
      const typedEnv = env as Env;
      const secret = url.searchParams.get("secret");
      if (!secret || secret !== typedEnv.CRON_SECRET) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        });
      }
      try {
        await scheduledHandler(typedEnv as Parameters<typeof scheduledHandler>[0]);
        return new Response(JSON.stringify({ ok: true, message: "Cron pipeline triggered successfully" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: (err as Error).message }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }
    }

    if (url.pathname === "/api/debug-feeds" && url.searchParams.get("secret") === (env as Env).CRON_SECRET) {
      const { SOURCES } = await import("../api/scraper/sources.js");
      const results = await Promise.all(
        SOURCES.map(async (source) => {
          try {
            const res = await fetch(source.url, {
              headers: { "User-Agent": "AI-Pulse-Bot/1.0" },
              signal: AbortSignal.timeout(8_000),
            });
            const text = await res.text();
            return {
              name: source.name,
              status: res.status,
              preview: text.slice(0, 200),
            };
          } catch (err) {
            return { name: source.name, status: "error", preview: (err as Error).message };
          }
        })
      );
      return new Response(JSON.stringify(results, null, 2), {
        headers: { "Content-Type": "application/json" },
      });
    }

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return brandedErrorResponse();
    }
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    _workerEnv = env as unknown as Record<string, string>;
    switch (event.cron) {
      // Sunday 06:00 UTC — scrape RSS + summarise (moved from Monday per PR#5)
      case "0 6 * * 7":
        ctx.waitUntil(scheduledHandler(env));
        break;

      // Sunday 18:00 UTC — send weekly email to subscribers
      case "0 18 * * 7":
        ctx.waitUntil(emailHandler(env));
        break;

      default:
        console.warn(`[server] Unknown cron: ${event.cron}`);
    }
  },
};
