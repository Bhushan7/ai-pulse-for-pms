import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { runScrapeAndUpsert, runSummarise, runScore } from "../worker/cron";
import { getWorkerEnv } from "../server";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AdminArticle {
  id: string;
  title: string;
  url: string;
  source: string;
  published_at: string;
  summary: string | null;
  raw_content: string | null;
  score: number | null;
  score_reason: string | null;
  suggested_mode: string | null;
  pm_use_case: string | null;
  why_it_matters: string | null;
  backlog_status: string | null;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const verifyAdminPassword = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { password: string })
  .handler(async ({ data }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) throw new Error("ADMIN_PASSWORD env var not set.");
    if (data.password !== adminPassword) throw new Error("Incorrect password.");
    return { ok: true };
  });

// ─── Fetch articles ───────────────────────────────────────────────────────────

export const fetchAdminArticles = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { weeksBack: number })
  .handler(async ({ data }) => {
    const since = new Date();
    since.setDate(since.getDate() - 7 * (data.weeksBack + 1));

    const until = new Date();
    until.setDate(until.getDate() - 7 * data.weeksBack);

    const { data: rows, error } = await supabaseAdmin
      .from("articles")
      .select("id, title, url, source, published_at, summary, raw_content, score, score_reason, suggested_mode, pm_use_case, why_it_matters, backlog_status")
      .gte("published_at", since.toISOString())
      .lte("published_at", until.toISOString())
      .gte("score", 5)
      .order("score", { ascending: false });

    if (error) throw new Error("Failed to fetch articles.");
    return (rows ?? []) as AdminArticle[];
  });

// ─── Save summary ─────────────────────────────────────────────────────────────

export const saveSummary = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const schema = z.object({ id: z.string().uuid(), summary: z.string().min(1).max(5000) });
    return schema.parse(input);
  })
  .handler(async ({ data }) => {
    const { error } = await supabaseAdmin
      .from("articles")
      .update({ summary: data.summary })
      .eq("id", data.id);

    if (error) throw new Error("Failed to save summary.");
    return { ok: true };
  });

// ─── Generate use cases ───────────────────────────────────────────────────────

function buildUseCasePrompt(title: string, source: string, content: string, suggested_mode: string): string {
  return `You are a PM use case writer for an AI newsletter. Your job is to turn an article
into a specific, actionable use case that a PM can apply immediately.

YOUR ROLE
The PM reading this has ~2 minutes. They want to know: what can I do with this news
TODAY? Not tomorrow, not after a meeting — today. Your job is to make that crystal clear.

OUTPUT FORMAT
Write in this exact structure:

[Use case headline that starts with a verb or concrete action]

[1-2 paragraphs explaining the use case and concrete action. Include:
  - What the PM actually does (the steps)
  - What tool they use
  - Roughly how long it takes
  - Why this matters right now]

Do NOT include "Why it matters" section or news bullets —
just the use case itself.

KEY PRINCIPLES
- Be specific, not aspirational
- Include the actual steps or prompt the PM will use
- Time estimates should be realistic
- No fluff, no "think about"
- Tone: direct, friendly, no marketing speak
- Write as if you're advising a colleague over coffee

ARTICLE DATA
Title: ${title}
Source: ${source}
Content: ${content}
Assigned Mode: ${suggested_mode}`;
}

export const generateUseCases = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const schema = z.object({ articleIds: z.array(z.string().uuid()).length(3) });
    return schema.parse(input);
  })
  .handler(async ({ data }) => {
    const { data: rows, error } = await supabaseAdmin
      .from("articles")
      .select("id, title, source, raw_content, suggested_mode")
      .in("id", data.articleIds);

    if (error || !rows?.length) throw new Error("Failed to fetch articles for use case generation.");

    const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY ?? "";

    const results: Array<{ id: string; pm_use_case: string }> = [];

    await Promise.all(
      rows.map(async (article) => {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-6",
            max_tokens: 1000,
            messages: [{
              role: "user",
              content: buildUseCasePrompt(
                article.title ?? "",
                article.source ?? "",
                article.raw_content ?? "",
                article.suggested_mode ?? "workflow"
              ),
            }],
          }),
        });

        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
          throw new Error(err?.error?.message ?? `Claude API error ${res.status} for article ${article.id}`);
        }

        const json = (await res.json()) as { content?: Array<{ text: string }> };
        const pm_use_case = json.content?.[0]?.text?.trim() ?? "";

        await supabaseAdmin
          .from("articles")
          .update({ pm_use_case })
          .eq("id", article.id);

        results.push({ id: article.id, pm_use_case });
      })
    );

    return results;
  });

// ─── Save pm_use_case ─────────────────────────────────────────────────────────

export const saveUseCase = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const schema = z.object({ id: z.string().uuid(), pm_use_case: z.string().min(1).max(10000) });
    return schema.parse(input);
  })
  .handler(async ({ data }) => {
    const { error } = await supabaseAdmin
      .from("articles")
      .update({ pm_use_case: data.pm_use_case })
      .eq("id", data.id);
    if (error) throw new Error("Failed to save use case.");
    return { ok: true };
  });

// ─── Generate "why it matters" bullets ───────────────────────────────────────

function buildWhyItMattersPrompt(title: string, source: string, content: string): string {
  return `You are writing opinionated, PM-focused bullets about why a news item matters.

For the article below, write 2-3 bullet points that explain why this matters
specifically for Product Managers. Be opinionated, not neutral. Focus on:
- What does this change for PM workflows or thinking?
- What's the practical implication (not the hype)?
- What should PMs be aware of or change because of this?

Keep each bullet to 1 sentence. Start with action-oriented language.

Examples of good "why it matters" bullets:
- "Most PRD reviews catch surface-level gaps — extended thinking goes deeper"
- "Defaulting to one AI tool for everything leaves capability on the table"
- "Most AI agent features fail not because the model was wrong but because the PM didn't design for when it would be wrong"

Examples of bad "why it matters" bullets:
- "This model is very capable" (neutral, not opinionated)
- "Think about how this could change your roadmap" (hand-wavy)
- "OpenAI shipped a new feature" (just repeating the news)

Return ONLY the 2-3 bullets as a plain text string, one per line, each starting with "•".
No preamble, no markdown.

ARTICLE
Title: ${title}
Source: ${source}
Content: ${content}`;
}

export const generateWhyItMatters = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const schema = z.object({ articleIds: z.array(z.string().uuid()) });
    return schema.parse(input);
  })
  .handler(async ({ data }) => {
    const { data: rows, error } = await supabaseAdmin
      .from("articles")
      .select("id, title, source, raw_content")
      .in("id", data.articleIds);

    if (error || !rows?.length) throw new Error("Failed to fetch articles for why-it-matters generation.");

    const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY ?? "";

    const results: Array<{ id: string; why_it_matters: string }> = [];

    await Promise.all(
      rows.map(async (article) => {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 300,
            messages: [{
              role: "user",
              content: buildWhyItMattersPrompt(
                article.title ?? "",
                article.source ?? "",
                article.raw_content ?? ""
              ),
            }],
          }),
        });

        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
          throw new Error(err?.error?.message ?? `Claude API error ${res.status} for article ${article.id}`);
        }

        const json = (await res.json()) as { content?: Array<{ text: string }> };
        const why_it_matters = json.content?.[0]?.text?.trim() ?? "";

        await supabaseAdmin
          .from("articles")
          .update({ why_it_matters })
          .eq("id", article.id);

        results.push({ id: article.id, why_it_matters });
      })
    );

    return results;
  });

// ─── Fetch backlog articles ───────────────────────────────────────────────────

export const fetchBacklogArticles = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as Record<string, never>)
  .handler(async () => {
    const twoWeeksAgo = new Date();
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

    const { data: rows, error } = await supabaseAdmin
      .from("articles")
      .select("id, title, url, source, published_at, summary, raw_content, score, score_reason, suggested_mode, pm_use_case, why_it_matters, backlog_status")
      .gte("published_at", twoWeeksAgo.toISOString())
      .gte("score", 7)
      .is("sent_at", null)
      .order("score", { ascending: false });

    if (error) throw new Error("Failed to fetch backlog articles.");
    return (rows ?? []) as AdminArticle[];
  });

// ─── Trigger send ─────────────────────────────────────────────────────────────

function buildEmailHtml(articles: AdminArticle[], siteUrl: string): string {
  const issueDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });

  const articleBlocks = articles.map((a) => {
    const useCaseLines = (a.pm_use_case ?? "").split("\n").filter(Boolean);
    const useCaseHeadline = useCaseLines[0] ?? "";
    const useCaseBody = useCaseLines.slice(1).join("<br/>");
    return `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
      <tr>
        <td style="padding:24px;">
          <h2 style="margin:0 0 16px 0;font-size:18px;font-weight:600;line-height:1.4;color:#111827;">
            ${useCaseHeadline}
          </h2>
          <div style="font-size:14px;line-height:1.7;color:#374151;margin-bottom:16px;">
            ${useCaseBody}
          </div>
          <div style="background:#f9fafb;border-left:2px solid #e5e7eb;padding:12px 16px;margin:16px 0;font-size:13px;line-height:1.6;color:#374151;">
            <p style="margin:0 0 8px 0;font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#6b7280;">
              Why it matters
            </p>
            ${(a.why_it_matters ?? "").split("\n").filter(Boolean).map((line) => `
            <p style="margin:0 0 6px 0;padding-left:12px;">
              ${line.replace(/^[•\-\*]\s*/, "")}
            </p>`).join("")}
          </div>
          <p style="margin:0;">
            <a href="${a.url}" style="font-size:13px;font-weight:500;color:#111827;text-decoration:none;">
              Read full article →
            </a>
          </p>
        </td>
      </tr>
    </table>`;
  }).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
        <tr><td style="padding-bottom:32px;">
          <table width="100%" cellpadding="0" cellspacing="0"><tr>
            <td><div style="display:inline-flex;align-items:center;gap:8px;">
              <div style="width:20px;height:20px;background:#111827;border-radius:3px;"></div>
              <span style="font-size:14px;font-weight:600;color:#111827;">AI Pulse for PMs</span>
            </div></td>
            <td align="right"><span style="font-size:12px;color:#6b7280;">${issueDate}</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#111827;border-radius:12px;padding:40px 32px;margin-bottom:32px;">
          <p style="margin:0 0 8px 0;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#9ca3af;">Weekly Briefing</p>
          <h1 style="margin:0 0 12px 0;font-size:28px;font-weight:700;line-height:1.2;color:#ffffff;letter-spacing:-0.02em;">Your AI Pulse<br/>for this week</h1>
          <p style="margin:0;font-size:15px;line-height:1.6;color:#9ca3af;">3 stories. Each with a PM-shaped takeaway. 5 minutes or less.</p>
        </td></tr>
        <tr><td style="height:32px;"></td></tr>
        <tr><td>${articleBlocks}</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:24px;text-align:center;">
          <p style="margin:0 0 12px 0;font-size:14px;color:#374151;">Want to browse every past issue?</p>
          <a href="${siteUrl}/issues" style="display:inline-block;background:#111827;color:#ffffff;font-size:14px;font-weight:500;text-decoration:none;padding:10px 24px;border-radius:6px;">View the archive →</a>
        </td></tr>
        <tr><td style="height:32px;"></td></tr>
        <tr><td style="border-top:1px solid #e5e7eb;padding-top:24px;text-align:center;">
          <p style="margin:0 0 4px 0;font-size:12px;color:#9ca3af;">You're receiving this because you subscribed at <a href="${siteUrl}" style="color:#6b7280;">${siteUrl.replace("https://", "")}</a>.</p>
          <p style="margin:0;font-size:12px;color:#9ca3af;">No spam. <a href="${siteUrl}/unsubscribe" style="color:#6b7280;">Unsubscribe anytime</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function buildEmailText(articles: AdminArticle[], siteUrl: string): string {
  const issueDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });
  const blocks = articles.map((a, i) => {
    const useCase = a.pm_use_case ?? "";
    const whyItMatters = a.why_it_matters ?? "";
    return `${i + 1}. ${useCase}\n\nWhy it matters:\n${whyItMatters}\n\nRead more: ${a.url}`;
  }).join("\n\n---\n\n");

  return `AI Pulse for PMs — ${issueDate}\n\n${blocks}\n\n---\nBrowse past issues: ${siteUrl}/issues\nUnsubscribe: ${siteUrl}/unsubscribe`;
}

export const triggerEmailSend = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const schema = z.object({
      articleIds: z.array(z.string().uuid()).length(3),
      password: z.string(),
    });
    return schema.parse(input);
  })
  .handler(async ({ data }) => {
    // Re-verify password on every send — never trust client state alone
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || data.password !== adminPassword) {
      throw new Error("Unauthorized.");
    }

    // Fetch the selected articles
    const { data: rows, error: fetchError } = await supabaseAdmin
      .from("articles")
      .select("id, title, url, source, published_at, summary, raw_content, pm_use_case, why_it_matters")
      .in("id", data.articleIds);

    if (fetchError || !rows?.length) throw new Error("Failed to fetch selected articles.");

    // Backfill why_it_matters for any articles missing it
    const missingWhyIds = rows
      .filter((a) => !a.pm_use_case || !a.why_it_matters)
      .map((a) => a.id);

    if (missingWhyIds.length) {
      const backfilled = await generateWhyItMatters({ data: { articleIds: missingWhyIds } });
      for (const { id, why_it_matters } of backfilled) {
        const row = rows.find((r) => r.id === id);
        if (row) row.why_it_matters = why_it_matters;
      }
    }

    // Fetch confirmed subscribers
    const { data: subscribers, error: subError } = await supabaseAdmin
      .from("subscribers")
      .select("email")
      .eq("confirmed", true)
      .eq("unsubscribed", false);

    if (subError) throw new Error("Failed to fetch subscribers.");
    if (!subscribers?.length) return { ok: true, sent: 0, message: "No confirmed subscribers." };

    const siteUrl = process.env.SITE_URL ?? "";
    const resendKey = process.env.RESEND_API_KEY ?? "";
    const emailFrom = process.env.EMAIL_FROM ?? "";
    const issueDate = new Date().toLocaleDateString("en-GB", {
      day: "numeric", month: "long", year: "numeric",
    });
    const subject = `AI Pulse for PMs — ${issueDate}`;
    const html = buildEmailHtml(rows as AdminArticle[], siteUrl);
    const text = buildEmailText(rows as AdminArticle[], siteUrl);

    let sent = 0;
    let failed = 0;

    for (const { email } of subscribers) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({ from: emailFrom, to: email, subject, html, text }),
      });
      res.ok ? sent++ : failed++;
    }

    const { error: stampError } = await supabaseAdmin
      .from("articles")
      .update({ sent_at: new Date().toISOString() })
      .in("id", data.articleIds);

    if (stampError) console.error("Failed to stamp sent_at:", stampError.message);

    return { ok: true, sent, failed, message: `Sent to ${sent} subscriber${sent !== 1 ? "s" : ""}.` };
  });

// ─── Cron pipeline triggers ───────────────────────────────────────────────────

function buildCronEnv() {
  const wEnv = getWorkerEnv();
  return {
    SUPABASE_URL: wEnv.SUPABASE_URL || process.env.SUPABASE_URL || "",
    SUPABASE_SERVICE_ROLE_KEY: wEnv.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    ANTHROPIC_API_KEY: wEnv.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || "",
    CRON_SECRET: wEnv.CRON_SECRET || process.env.CRON_SECRET || "",
  };
}

export const scrapeRSSFeeds = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { password: string })
  .handler(async ({ data }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || data.password !== adminPassword) {
      throw new Error("Unauthorized.");
    }
    return runScrapeAndUpsert(buildCronEnv());
  });

export const summariseUnsummarisedArticles = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { password: string })
  .handler(async ({ data }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || data.password !== adminPassword) {
      throw new Error("Unauthorized.");
    }
    return runSummarise(buildCronEnv());
  });

export const scoreUnScoredArticles = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { password: string })
  .handler(async ({ data }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || data.password !== adminPassword) {
      throw new Error("Unauthorized.");
    }
    return runScore(buildCronEnv());
  });

export const triggerFullCron = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { password: string })
  .handler(async ({ data }) => {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || data.password !== adminPassword) {
      throw new Error("Unauthorized.");
    }
    const env = buildCronEnv();
    let saved = 0, skipped = 0;
    let summarised = 0, summariseFailed = 0;
    let scored = 0, scoreFailed = 0;

    try {
      const result = await runScrapeAndUpsert(env);
      saved = result.saved;
      skipped = result.skipped;
    } catch (err) {
      console.error("[admin] scrape+upsert step failed:", (err as Error).message);
    }

    try {
      const result = await runSummarise(env);
      summarised = result.summarised;
      summariseFailed = result.failed;
    } catch (err) {
      console.error("[admin] summarise step failed:", (err as Error).message);
    }

    try {
      const result = await runScore(env);
      scored = result.scored;
      scoreFailed = result.failed;
    } catch (err) {
      console.error("[admin] score step failed:", (err as Error).message);
    }

    return { saved, skipped, summarised, summariseFailed, scored, scoreFailed };
  });
