import { createServerFn } from "@tanstack/react-start";

const CLAUDE_MODEL = "claude-sonnet-4-5";

function buildPrompt({ title, content }: { title: string; content: string }) {
  return `You are a concise news summarizer. Summarize the article below into exactly 3–5 bullet points.

Rules:
- Each bullet must be one sentence, factual, and self-contained.
- Focus on: what happened, who is involved, why it matters.
- No preamble, no conclusion, no markdown headers.
- Return ONLY the bullet points, one per line, each starting with "•".

Title: ${title}

Article:
${content.slice(0, 8000)}`;
}

export const summarizeArticle = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input as { title: string; content: string })
  .handler(async ({ data }) => {
    if (!data.content?.trim()) {
      throw new Error("No article content provided.");
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 1000,
        messages: [{ role: "user", content: buildPrompt(data) }],
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({})) as { error?: { message?: string } };
      throw new Error(err?.error?.message ?? `API error: ${response.status}`);
    }

    const json = await response.json() as { content?: Array<{ text: string }> };
    const raw = json.content?.[0]?.text ?? "";

    if (!raw.trim()) {
      throw new Error("Claude returned an empty response.");
    }

    const bullets = raw
      .split("\n")
      .map((line) => line.replace(/^[•\-\*]\s*/, "").trim())
      .filter(Boolean);

    if (bullets.length === 0) {
      throw new Error("Could not parse summary bullets.");
    }

    return bullets;
  });
