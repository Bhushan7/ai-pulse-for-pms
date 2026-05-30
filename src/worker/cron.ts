/**
 * PR#3 — Cloudflare Scheduled Worker (Cron)
 *
 * Runs every Monday at 06:00 UTC.
 * Pipeline: Fetch RSS feeds → Upsert to Supabase → Summarize unsummarised articles via Claude
 */

import { SOURCES } from "../../api/scraper/sources.js";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ANTHROPIC_API_KEY: string;
  CRON_SECRET: string;
}

interface RawArticle {
  title: string;
  url: string;
  source: string;
  published_at: string;
  raw_content: string;
}

interface DbArticle extends RawArticle {
  id: string;
}

// ─── RSS Parser (CF-compatible, no rss-parser npm dep) ───────────────────────

async function parseFeed(source: { name: string; url: string }): Promise<RawArticle[]> {
  try {
    const res = await fetch(source.url, {
      headers: { "User-Agent": "AI-Pulse-Bot/1.0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const xml = await res.text();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Parse <item> (RSS) or <entry> (Atom) blocks
    const itemRegex = /<(?:item|entry)>([\s\S]*?)<\/(?:item|entry)>/g;
    const articles: RawArticle[] = [];
    let match: RegExpExecArray | null;

    while ((match = itemRegex.exec(xml)) !== null) {
      const block = match[1];

      const title = decodeEntities(extractTag(block, "title") ?? "Untitled");
      const url =
        extractTag(block, "link") ??
        extractAttr(block, "link", "href") ??
        "";
      const pubDateRaw =
        extractTag(block, "pubDate") ??
        extractTag(block, "published") ??
        extractTag(block, "updated") ??
        "";
      const content =
        extractTag(block, "content:encoded") ??
        extractTag(block, "description") ??
        extractTag(block, "summary") ??
        extractTag(block, "content") ??
        "";

      if (!url) continue;

      const published = new Date(pubDateRaw);
      if (isNaN(published.getTime()) || published < sevenDaysAgo) continue;

      articles.push({
        title,
        url: url.trim(),
        source: source.name,
        published_at: published.toISOString(),
        // Strip HTML tags, trim to 8k chars for later summarisation
        raw_content: stripHtml(decodeEntities(content)).slice(0, 8_000),
      });
    }

    return articles;
  } catch (err) {
    console.error(`[cron] Failed to parse ${source.name}:`, (err as Error).message);
    return [];
  }
}

// ─── Supabase helpers ─────────────────────────────────────────────────────────

function supabaseHeaders(env: Env) {
  return {
    "Content-Type": "application/json",
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    Prefer: "resolution=merge-duplicates",
  };
}

async function upsertArticles(env: Env, articles: RawArticle[]): Promise<{ saved: number; skipped: number }> {
  let saved = 0;
  let skipped = 0;

  // Batch upsert in chunks of 50
  const CHUNK = 50;
  for (let i = 0; i < articles.length; i += CHUNK) {
    const chunk = articles.slice(i, i + CHUNK);
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/articles`, {
      method: "POST",
      headers: supabaseHeaders(env),
      body: JSON.stringify(chunk),
    });

    if (res.ok) {
      saved += chunk.length;
    } else {
      const err = await res.text();
      console.error("[cron] Supabase upsert error:", err);
      skipped += chunk.length;
    }
  }

  return { saved, skipped };
}

async function fetchUnsummarised(env: Env): Promise<DbArticle[]> {
  const res = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?summary=is.null&raw_content=neq.&select=id,title,raw_content`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    }
  );
  if (!res.ok) {
    console.error("[cron] Failed to fetch unsummarised articles:", await res.text());
    return [];
  }
  return res.json() as Promise<DbArticle[]>;
}

async function saveSummary(env: Env, id: string, summary: string): Promise<void> {
  const res = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({ summary }),
    }
  );
  if (!res.ok) {
    console.error(`[cron] Failed to save summary for ${id}:`, await res.text());
  }
}

// ─── Claude summariser ────────────────────────────────────────────────────────

const CLAUDE_MODEL = "claude-sonnet-4-5";

function buildPrompt(title: string, content: string): string {
  return `You are a concise news summarizer for Product Managers. Summarize the article below into exactly 3–5 bullet points.

Rules:
- Each bullet must be one sentence, factual, and self-contained.
- Focus on: what happened, who is involved, why it matters to PMs.
- No preamble, no conclusion, no markdown headers.
- Return ONLY the bullet points, one per line, each starting with "•".

Title: ${title}

Article:
${content}`;
}

async function summariseArticle(
  env: Env,
  article: DbArticle
): Promise<string | null> {
  if (!article.raw_content?.trim()) return null;

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 1_000,
        messages: [{ role: "user", content: buildPrompt(article.title, article.raw_content) }],
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(err?.error?.message ?? `HTTP ${res.status}`);
    }

    const json = (await res.json()) as { content?: Array<{ text: string }> };
    const raw = json.content?.[0]?.text ?? "";
    return raw.trim() || null;
  } catch (err) {
    console.error(`[cron] Summarise failed for "${article.title}":`, (err as Error).message);
    return null;
  }
}

// ─── Main scheduled handler ───────────────────────────────────────────────────

export async function scheduledHandler(env: Env): Promise<void> {
  console.log("[cron] Starting weekly scrape + summarise pipeline");

  // ── Step 1: Scrape all RSS feeds ──────────────────────────────────────────
  console.log("[cron] Step 1/3 — Scraping RSS feeds");
  const allArticles: RawArticle[] = [];
  for (const source of SOURCES) {
    const articles = await parseFeed(source);
    console.log(`[cron]   ${source.name}: ${articles.length} articles`);
    allArticles.push(...articles);
  }
  console.log(`[cron] Total fetched: ${allArticles.length}`);

  // ── Step 2: Upsert to Supabase ────────────────────────────────────────────
  console.log("[cron] Step 2/3 — Upserting to Supabase");
  const { saved, skipped } = await upsertArticles(env, allArticles);
  console.log(`[cron] Upsert done — saved: ${saved}, skipped: ${skipped}`);

  // ── Step 3: Summarise articles that have no summary yet ───────────────────
  console.log("[cron] Step 3/3 — Summarising new articles");
  const unsummarised = await fetchUnsummarised(env);
  console.log(`[cron] Articles to summarise: ${unsummarised.length}`);

  let summarised = 0;
  let summariseFailed = 0;

  for (const article of unsummarised) {
    const summary = await summariseArticle(env, article);
    if (summary) {
      await saveSummary(env, article.id, summary);
      summarised++;
    } else {
      summariseFailed++;
    }
  }

  console.log(
    `[cron] Pipeline complete — summarised: ${summarised}, failed: ${summariseFailed}`
  );
}

// ─── XML helpers ─────────────────────────────────────────────────────────────

function extractTag(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, "i"));
  return m ? m[1].trim() : null;
}

function extractAttr(xml: string, tag: string, attr: string): string | null {
  const m = xml.match(new RegExp(`<${tag}[^>]*${attr}="([^"]+)"`, "i"));
  return m ? m[1].trim() : null;
}

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function stripHtml(str: string): string {
  return str.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
