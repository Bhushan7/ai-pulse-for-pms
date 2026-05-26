/**
 * PR#5 — Weekly email send via Resend
 *
 * Runs every Sunday at 18:00 UTC (after you've reviewed the morning scrape).
 * Pipeline: Fetch top 3 summarised articles → Fetch subscribers → Send via Resend
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Env {
  VITE_SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  RESEND_API_KEY: string;
  EMAIL_FROM: string; // e.g. "AI Pulse for PMs <newsletter@yourdomain.com>"
  SITE_URL: string;   // e.g. "https://aipulseforpms.com"
}

interface ArticleRow {
  id: string;
  title: string;
  url: string;
  source: string;
  published_at: string;
  summary: string;
}

interface Subscriber {
  email: string;
}

// ─── Supabase helpers ─────────────────────────────────────────────────────────

function sbHeaders(env: Env) {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
  };
}

/** Fetch top 3 summarised articles from the current week */
async function fetchTopArticles(env: Env): Promise<ArticleRow[]> {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const params = new URLSearchParams({
    select: "id,title,url,source,published_at,summary",
    "summary": "not.is.null",
    "published_at": `gte.${sevenDaysAgo.toISOString()}`,
    order: "published_at.desc",
    limit: "3",
  });

  const res = await fetch(
    `${env.VITE_SUPABASE_URL}/rest/v1/articles?${params}`,
    { headers: sbHeaders(env) }
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch articles: ${await res.text()}`);
  }

  return res.json() as Promise<ArticleRow[]>;
}

/** Fetch all confirmed subscribers */
async function fetchSubscribers(env: Env): Promise<Subscriber[]> {
  const params = new URLSearchParams({
    select: "email",
    confirmed: "eq.true",   // only confirmed subscribers
  });

  const res = await fetch(
    `${env.VITE_SUPABASE_URL}/rest/v1/subscribers?${params}`,
    { headers: sbHeaders(env) }
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch subscribers: ${await res.text()}`);
  }

  return res.json() as Promise<Subscriber[]>;
}

// ─── Email template ───────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function buildEmailHtml(articles: ArticleRow[], siteUrl: string): string {
  const issueDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const articleBlocks = articles
    .map(
      (a) => `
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
            ${a.summary
              .split("\n")
              .filter(Boolean)
              .map(
                (line) =>
                  `<p style="margin:0 0 8px 0;padding-left:16px;border-left:2px solid #e5e7eb;">
                    ${line.replace(/^[•\-\*]\s*/, "")}
                  </p>`
              )
              .join("")}
          </div>
          <p style="margin:16px 0 0 0;">
            <a href="${a.url}" style="font-size:13px;font-weight:500;color:#111827;text-decoration:none;">
              Read full article →
            </a>
          </p>
        </td>
      </tr>
    </table>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AI Pulse for PMs</title>
</head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">

          <!-- Header -->
          <tr>
            <td style="padding-bottom:32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="display:inline-flex;align-items:center;gap:8px;">
                      <div style="width:20px;height:20px;background:#111827;border-radius:3px;"></div>
                      <span style="font-size:14px;font-weight:600;color:#111827;letter-spacing:-0.01em;">
                        AI Pulse for PMs
                      </span>
                    </div>
                  </td>
                  <td align="right">
                    <span style="font-size:12px;color:#6b7280;">${issueDate}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Hero -->
          <tr>
            <td style="background:#111827;border-radius:12px;padding:40px 32px;margin-bottom:32px;">
              <p style="margin:0 0 8px 0;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#9ca3af;">
                Weekly Briefing
              </p>
              <h1 style="margin:0 0 12px 0;font-size:28px;font-weight:700;line-height:1.2;color:#ffffff;letter-spacing:-0.02em;">
                Your AI Pulse<br/>for this week
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.6;color:#9ca3af;">
                3 stories. Each with a PM-shaped takeaway. 5 minutes or less.
              </p>
            </td>
          </tr>

          <tr><td style="height:32px;"></td></tr>

          <!-- Articles -->
          <tr>
            <td>
              ${articleBlocks}
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:24px;text-align:center;margin-bottom:32px;">
              <p style="margin:0 0 12px 0;font-size:14px;color:#374151;">
                Want to browse every past issue?
              </p>
              <a href="${siteUrl}/issues"
                 style="display:inline-block;background:#111827;color:#ffffff;font-size:14px;font-weight:500;text-decoration:none;padding:10px 24px;border-radius:6px;">
                View the archive →
              </a>
            </td>
          </tr>

          <tr><td style="height:32px;"></td></tr>

          <!-- Footer -->
          <tr>
            <td style="border-top:1px solid #e5e7eb;padding-top:24px;text-align:center;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#9ca3af;">
                You're receiving this because you subscribed at
                <a href="${siteUrl}" style="color:#6b7280;">${siteUrl.replace("https://", "")}</a>.
              </p>
              <p style="margin:0;font-size:12px;color:#9ca3af;">
                No spam. <a href="${siteUrl}/unsubscribe" style="color:#6b7280;">Unsubscribe anytime</a>.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildEmailText(articles: ArticleRow[], siteUrl: string): string {
  const issueDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });

  const articleBlocks = articles
    .map((a, i) =>
      `${i + 1}. ${a.title} (${a.source})
${formatDate(a.published_at)}

${a.summary}

Read more: ${a.url}`
    )
    .join("\n\n---\n\n");

  return `AI Pulse for PMs — ${issueDate}
Your weekly 5-minute AI briefing for Product Managers.

${articleBlocks}

---
Browse past issues: ${siteUrl}/issues
Unsubscribe: ${siteUrl}/unsubscribe

You're receiving this because you subscribed at ${siteUrl}.`;
}

// ─── Resend sender ────────────────────────────────────────────────────────────

async function sendEmail(
  env: Env,
  to: string,
  subject: string,
  html: string,
  text: string
): Promise<boolean> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to,
      subject,
      html,
      text,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error(`[email] Failed to send to ${to}:`, err);
    return false;
  }

  return true;
}

// ─── Main scheduled handler ───────────────────────────────────────────────────

export async function emailHandler(env: Env): Promise<void> {
  console.log("[email] Starting weekly email send");

  // ── Step 1: Fetch top 3 articles ─────────────────────────────────────────
  console.log("[email] Step 1/3 — Fetching top 3 articles");
  const articles = await fetchTopArticles(env);

  if (articles.length === 0) {
    console.warn("[email] No summarised articles found for this week — aborting send");
    return;
  }
  console.log(`[email] Found ${articles.length} articles`);

  // ── Step 2: Fetch subscribers ─────────────────────────────────────────────
  console.log("[email] Step 2/3 — Fetching subscribers");
  const subscribers = await fetchSubscribers(env);

  if (subscribers.length === 0) {
    console.warn("[email] No subscribers found — aborting send");
    return;
  }
  console.log(`[email] Sending to ${subscribers.length} subscribers`);

  // ── Step 3: Build email + send ────────────────────────────────────────────
  console.log("[email] Step 3/3 — Sending emails");

  const issueDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });
  const subject = `AI Pulse for PMs — ${issueDate}`;
  const html = buildEmailHtml(articles, env.SITE_URL);
  const text = buildEmailText(articles, env.SITE_URL);

  let sent = 0;
  let failed = 0;

  // Send individually so one bad address doesn't block others.
  // For scale (1000+ subs), swap this for Resend's batch endpoint.
  for (const { email } of subscribers) {
    const ok = await sendEmail(env, email, subject, html, text);
    ok ? sent++ : failed++;
  }

  console.log(`[email] Done — sent: ${sent}, failed: ${failed}`);
}
