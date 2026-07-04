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
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?on_conflict=url`, {
      method: "POST",
      headers: supabaseHeaders(env),
      body: JSON.stringify(chunk),
    });

    if (res.ok) {
      // When on_conflict=url, duplicates are silently skipped, so count all as "processed"
      saved += chunk.length;
    } else {
      const err = await res.text();
      console.error("[cron] Supabase upsert error:", err);
      // Treat as skipped (either duplicate or other conflict)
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

async function fetchUnscored(env: Env): Promise<DbArticle[]> {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const since = sevenDaysAgo.toISOString();

  const res = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?score=is.null&published_at=gte.${encodeURIComponent(since)}&select=id,title,source,raw_content`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    }
  );
  if (!res.ok) {
    console.error("[cron] Failed to fetch unscored articles:", await res.text());
    return [];
  }
  return res.json() as Promise<DbArticle[]>;
}

async function saveScore(
  env: Env,
  id: string,
  score: number,
  score_reason: string,
  suggested_mode: string,
  backlog_status: string
): Promise<void> {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?id=eq.${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({ score, score_reason, suggested_mode, backlog_status }),
  });
  if (!res.ok) {
    console.error(`[cron] Failed to save score for ${id}:`, await res.text());
  }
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
const CLAUDE_SCORING_MODEL = "claude-haiku-4-5-20251001";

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

interface BatchScoringResponse {
  article_index: number;
  actionability_score: number;
  specificity_score: number;
  universality_score: number;
  final_score: number;
  score_reason: string;
  suggested_mode: string;
}

function buildBatchScoringPrompt(articles: DbArticle[]): string {
  const articleBlocks = articles
    .map(
      (a, i) =>
        `Article ${i + 1}:\nTitle: ${a.title}\nSource: ${a.source}\nContent: ${a.raw_content}\n---`
    )
    .join("\n\n");

  return `You are an article scoring system for a PM newsletter. Your job is to evaluate
whether each article has a practical, actionable use case for Product Managers.

SCORING DIMENSIONS
You will score each article 1-10 across three dimensions. Use this rubric:

1. ACTIONABILITY (50% weight)
   - Can a PM fire up Claude/ChatGPT/Notion AI right now and apply this?
   - 9-10: Concrete action a PM can take today (a prompt, a workflow, a framework)
   - 7-8: Clear application path but requires some setup/interpretation
   - 5-6: Useful concept but application is vague or multi-step
   - 1-4: Interesting but not actionable for most PMs

2. SPECIFICITY (30% weight)
   - Is the use case concrete or hand-wavy?
   - 9-10: Specific tool, prompt, workflow, or framework with clear steps
   - 7-8: Mostly concrete with minor ambiguity
   - 5-6: General idea but lacks concrete detail
   - 1-4: Hand-wavy ("think about this", "keep this in mind")

3. UNIVERSALITY (20% weight)
   - How useful is this to most PMs versus niche PMs?
   - 9-10: 80%+ of PMs would find this useful
   - 7-8: 50-80% of PMs would find this useful
   - 5-6: 30-50% of PMs would find this useful
   - 1-4: <30% of PMs would find this useful (very niche)

FINAL SCORE CALCULATION
- Score each dimension (1-10)
- Apply weights: (Actionability × 0.5) + (Specificity × 0.3) + (Universality × 0.2)
- Round to nearest integer
- Final score range: 1-10

MODE SELECTION
After scoring, assign ONE of these modes based on which best fits the article's
strongest use case:

- prompt: A specific prompt or prompting technique PMs can copy-paste tomorrow
- workflow: A workflow or process change PMs can implement immediately
- framework: A decision framework, rubric, or mental model PMs can apply
- tool_comparison: A comparison of 2+ tools on a specific PM task (head-to-head)

OUTPUT FORMAT
Return ONLY a valid JSON array, no other text. Each object must include article_index (0-based):

[
  {
    "article_index": 0,
    "actionability_score": <1-10>,
    "specificity_score": <1-10>,
    "universality_score": <1-10>,
    "final_score": <1-10>,
    "score_reason": "<one sentence explaining the score>",
    "suggested_mode": "<prompt|workflow|framework|tool_comparison>"
  }
]

ARTICLES TO SCORE (${articles.length} articles):

${articleBlocks}`;
}

async function scoreArticlesBatch(env: Env, articles: DbArticle[]): Promise<{ scored: number; failed: number }> {
  const BATCH_SIZE = 10;
  const totalBatches = Math.ceil(articles.length / BATCH_SIZE);
  let scored = 0;
  let failed = 0;

  for (let i = 0; i < articles.length; i += BATCH_SIZE) {
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const batch = articles.slice(i, i + BATCH_SIZE);
    
    // Separate empty and valid articles
    const validBatch = batch.filter((a) => a.raw_content?.trim());
    const emptyBatch = batch.filter((a) => !a.raw_content?.trim());

    // Auto-mark empty articles as ineligible with score 0
    for (const article of emptyBatch) {
      console.log(`[cron] Article "${article.title}" is empty, marking as ineligible`);
      try {
        await saveScore(
          env,
          article.id,
          0,
          "Skipped: Article has no content.",
          "workflow",
          "ineligible"
        );
      } catch (err) {
        console.error(`[cron] Failed to auto-score empty article ${article.id}:`, (err as Error).message);
      }
    }

    if (validBatch.length === 0) continue;

    console.log(`[cron] Batch ${batchNum}/${totalBatches}: scoring ${validBatch.length} articles`);

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: CLAUDE_SCORING_MODEL,
          max_tokens: 2_048,
          messages: [
            {
              role: "user",
              content: buildBatchScoringPrompt(validBatch),
            },
          ],
        }),
        signal: AbortSignal.timeout(60_000),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(err?.error?.message ?? `HTTP ${res.status}`);
      }

      const json = (await res.json()) as { content?: Array<{ text: string }> };
      const raw = json.content?.[0]?.text ?? "";
      const cleaned = raw
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const results = JSON.parse(cleaned) as BatchScoringResponse[];

      const scoredIndices = new Set<number>();
      for (const result of results) {
        const article = validBatch[result.article_index];
        if (!article) {
          console.error(`[cron] Invalid article_index ${result.article_index} in batch ${batchNum}`);
          failed++;
          continue;
        }
        const backlog_status = result.final_score >= 7 ? "eligible" : "ineligible";
        await saveScore(
          env,
          article.id,
          result.final_score,
          result.score_reason,
          result.suggested_mode,
          backlog_status
        );
        scoredIndices.add(result.article_index);
        scored++;
      }

      const missing = validBatch.length - scoredIndices.size;
      if (missing > 0) {
        console.error(`[cron] Batch ${batchNum}/${totalBatches}: ${missing} articles had no score returned`);
        failed += missing;
      }

      console.log(`[cron] Batch ${batchNum}/${totalBatches}: scored ${scoredIndices.size} articles`);
    } catch (err) {
      console.error(`[cron] Batch ${batchNum}/${totalBatches} failed:`, (err as Error).message);
      failed += validBatch.length;
    }
  }

  return { scored, failed };
}

// ─── Main scheduled handler ───────────────────────────────────────────────────

export async function scheduledHandler(env: Env): Promise<void> {
  console.log("[cron] Starting weekly scrape + summarise + score pipeline");

  // ── Step 1+2: Scrape RSS feeds and upsert ────────────────────────────────
  console.log("[cron] Step 1+2/4 — Scraping RSS feeds and upserting");
  const { saved, skipped } = await runScrapeAndUpsert(env);
  console.log(`[cron] Scrape+upsert done — saved: ${saved}, skipped: ${skipped}`);

  // ── Step 3: Summarise ─────────────────────────────────────────────────────
  console.log("[cron] Step 3/4 — Summarising new articles");
  const { summarised, failed: summariseFailed } = await runSummarise(env);
  console.log(`[cron] Summarisation done — summarised: ${summarised}, failed: ${summariseFailed}`);

  // ── Step 4: Score ─────────────────────────────────────────────────────────
  console.log("[cron] Step 4/4 — Scoring articles for PM relevance");
  const { scored, failed: scoreFailed } = await runScore(env);
  console.log(`[cron] Pipeline complete — scored: ${scored}, failed: ${scoreFailed}`);
}

// ─── Exported step helpers (used by admin panel) ─────────────────────────────

export type CronEnv = Env;

export async function runScrapeAndUpsert(env: Env): Promise<{ saved: number; skipped: number }> {
  const allArticles: RawArticle[] = [];
  for (const source of SOURCES) {
    const articles = await parseFeed(source);
    allArticles.push(...articles);
  }

  // De-duplicate by URL locally
  const uniqueArticlesMap = new Map<string, RawArticle>();
  for (const art of allArticles) {
    uniqueArticlesMap.set(art.url, art);
  }
  const uniqueArticles = Array.from(uniqueArticlesMap.values());
  const urls = uniqueArticles.map((art) => art.url);

  // Find which ones already exist in Supabase
  let existingUrls = new Set<string>();
  try {
    existingUrls = await fetchExistingUrls(env, urls);
  } catch (err) {
    console.error("[cron] Failed to fetch existing URLs:", (err as Error).message);
  }

  const newArticles = uniqueArticles.filter((art) => !existingUrls.has(art.url));
  console.log(`[cron] Found ${newArticles.length} new articles out of ${uniqueArticles.length} scraped.`);

  // Process empty articles among the new ones by fetching target pages
  for (const art of newArticles) {
    if (!art.raw_content.trim() && art.url) {
      console.log(`[cron] Fetching full page content for new empty article: "${art.title}" (${art.url})`);
      try {
        const res = await fetch(art.url, {
          headers: { "User-Agent": "AI-Pulse-Bot/1.0" },
          signal: AbortSignal.timeout(8_000),
        });
        if (res.ok) {
          const html = await res.text();
          const cleanText = extractTextFromHtml(html);
          art.raw_content = cleanText.slice(0, 8_000);
          console.log(`[cron] Extracted ${art.raw_content.length} chars for "${art.title}"`);
        } else {
          console.error(`[cron] Failed to fetch page for "${art.title}": HTTP ${res.status}`);
        }
      } catch (err) {
        console.error(`[cron] Error fetching page content for "${art.title}":`, (err as Error).message);
      }
    }
  }

  return upsertArticles(env, uniqueArticles);
}

export async function runSummarise(env: Env): Promise<{ summarised: number; failed: number }> {
  const all = await fetchUnsummarised(env);
  const unsummarised = all.slice(0, 20);
  console.log(`[cron] Summarising ${unsummarised.length} of ${all.length} unsummarised articles`);
  let summarised = 0;
  let failed = 0;
  for (const article of unsummarised) {
    const summary = await summariseArticle(env, article);
    if (summary) {
      await saveSummary(env, article.id, summary);
      summarised++;
    } else {
      failed++;
    }
  }
  return { summarised, failed };
}

export async function runScore(env: Env): Promise<{ scored: number; failed: number }> {
  const all = await fetchUnscored(env);
  const unscored = all.slice(0, 20);
  console.log(`[cron] Scoring ${unscored.length} of ${all.length} unscored articles`);
  return scoreArticlesBatch(env, unscored);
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
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripHtml(str: string): string {
  return str.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

async function fetchExistingUrls(env: Env, urls: string[]): Promise<Set<string>> {
  if (urls.length === 0) return new Set();

  const existing = new Set<string>();
  const CHUNK = 50;
  for (let i = 0; i < urls.length; i += CHUNK) {
    const chunk = urls.slice(i, i + CHUNK);
    const urlQuery = chunk.map((u) => `"${u.replace(/"/g, '\\"')}"`).join(",");
    const res = await fetch(
      `${env.SUPABASE_URL}/rest/v1/articles?url=in.(${encodeURIComponent(urlQuery)})&select=url`,
      {
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        },
      }
    );
    if (res.ok) {
      const data = (await res.json()) as Array<{ url: string }>;
      for (const row of data) {
        existing.add(row.url);
      }
    } else {
      console.error("[cron] Failed to fetch existing URLs:", await res.text());
    }
  }
  return existing;
}

function extractTextFromHtml(html: string): string {
  // Strip out script, style, nav, header, footer, svg blocks
  let clean = html
    .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, " ")
    .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, " ")
    .replace(/<nav[^>]*>([\s\S]*?)<\/nav>/gi, " ")
    .replace(/<header[^>]*>([\s\S]*?)<\/header>/gi, " ")
    .replace(/<footer[^>]*>([\s\S]*?)<\/footer>/gi, " ")
    .replace(/<svg[^>]*>([\s\S]*?)<\/svg>/gi, " ");

  // Extract paragraphs
  const paragraphs: string[] = [];
  const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  let match: RegExpExecArray | null;
  while ((match = pRegex.exec(clean)) !== null) {
    const text = stripHtml(decodeEntities(match[1]));
    if (text.length > 20) {
      paragraphs.push(text);
    }
  }

  if (paragraphs.length > 0) {
    return paragraphs.join("\n\n");
  }

  // Fallback: strip body tags
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : html;
  return stripHtml(decodeEntities(bodyHtml));
}
