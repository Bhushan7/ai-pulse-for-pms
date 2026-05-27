import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AdminArticle {
  id: string;
  title: string;
  url: string;
  source: string;
  published_at: string;
  summary: string | null;
  raw_content: string | null;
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
      .select("id, title, url, source, published_at, summary, raw_content")
      .gte("published_at", since.toISOString())
      .lte("published_at", until.toISOString())
      .order("published_at", { ascending: false });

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

// ─── Trigger send ─────────────────────────────────────────────────────────────

function buildEmailHtml(articles: AdminArticle[], siteUrl: string): string {
  const issueDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });

  const articleBlocks = articles.map((a) => `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
      <tr>
        <td style="padding:24px;">
          <p style="margin:0 0 6px 0;font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#6b7280;">
            ${a.source}
          </p>
          <h2 style="margin:0 0 16px 0;font-size:18px;font-weight:600;line-height:1.4;color:#111827;">
            ${a.title}
          </h2>
          <div style="font-size:14px;line-height:1.7;color:#374151;">
            ${(a.summary ?? "")
              .split("\n")
              .filter(Boolean)
              .map((line) => `<p style="margin:0 0 8px 0;padding-left:16px;border-left:2px solid #e5e7eb;">
                ${line.replace(/^[•\-\*]\s*/, "")}
              </p>`)
              .join("")}
          </div>
          <p style="margin:16px 0 0 0;">
            <a href="${a.url}" style="font-size:13px;font-weight:500;color:#111827;text-decoration:none;">
              Read full article →
            </a>
          </p>
        </td>
      </tr>
    </table>`).join("");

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
  const blocks = articles.map((a, i) =>
    `${i + 1}. ${a.title} (${a.source})\n${a.summary ?? ""}\n\nRead more: ${a.url}`
  ).join("\n\n---\n\n");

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
      .select("id, title, url, source, published_at, summary, raw_content")
      .in("id", data.articleIds);

    if (fetchError || !rows?.length) throw new Error("Failed to fetch selected articles.");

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

    return { ok: true, sent, failed, message: `Sent to ${sent} subscriber${sent !== 1 ? "s" : ""}.` };
  });
