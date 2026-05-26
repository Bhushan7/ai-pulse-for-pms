import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});

function buildConfirmationEmail(confirmUrl: string): { html: string; text: string } {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Confirm your subscription</title>
</head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">

          <!-- Logo -->
          <tr>
            <td style="padding-bottom:32px;">
              <div style="display:inline-flex;align-items:center;gap:8px;">
                <div style="width:20px;height:20px;background:#111827;border-radius:3px;"></div>
                <span style="font-size:14px;font-weight:600;color:#111827;">AI Pulse for PMs</span>
              </div>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:40px 32px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:600;color:#111827;letter-spacing:-0.02em;">
                Confirm your subscription
              </h1>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#6b7280;">
                One click and you're in. Every Sunday you'll get 3 PM-focused AI stories in 5 minutes or less.
              </p>
              <a href="${confirmUrl}"
                 style="display:inline-block;background:#111827;color:#ffffff;font-size:14px;font-weight:500;text-decoration:none;padding:12px 28px;border-radius:6px;">
                Confirm subscription →
              </a>
              <p style="margin:24px 0 0 0;font-size:12px;color:#9ca3af;">
                If you didn't sign up for AI Pulse for PMs, you can safely ignore this email.
                This link expires in 48 hours.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `Confirm your AI Pulse for PMs subscription

Click the link below to confirm:
${confirmUrl}

If you didn't sign up, ignore this email. Link expires in 48 hours.`;

  return { html, text };
}

export const subscribeToNewsletter = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => schema.parse(input))
  .handler(async ({ data }) => {
    // 1. Insert subscriber — Supabase auto-generates confirmation_token via DEFAULT
    const { data: row, error } = await supabaseAdmin
      .from("subscribers")
      .insert({ email: data.email })
      .select("confirmation_token")
      .single();

    if (error) {
      if (error.code === "23505") {
        // Already subscribed — don't leak whether confirmed or not
        return { ok: true, alreadySubscribed: true };
      }
      console.error("Subscribe error:", error);
      throw new Error("Could not subscribe right now. Please try again.");
    }

    // 2. Send confirmation email via Resend
    const siteUrl = process.env.SITE_URL ?? "";
    const resendKey = process.env.RESEND_API_KEY ?? "";
    const emailFrom = process.env.EMAIL_FROM ?? "";
    const confirmUrl = `${siteUrl}/confirm?token=${row.confirmation_token}`;
    const { html, text } = buildConfirmationEmail(confirmUrl);

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: emailFrom,
        to: data.email,
        subject: "Confirm your AI Pulse for PMs subscription",
        html,
        text,
      }),
    });

    if (!resendRes.ok) {
      // Don't block the user — log and move on
      console.error("Resend confirmation email failed:", await resendRes.text());
    }

    return { ok: true, alreadySubscribed: false };
  });
