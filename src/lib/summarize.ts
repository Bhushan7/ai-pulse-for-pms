/**
 * summarize.ts
 * Calls the Claude API to summarize a news article into bullet points.
 */

const CLAUDE_MODEL = "claude-sonnet-4-20250514";
const MAX_TOKENS = 1000;

/**
 * Summarizes a news article using the Claude API.
 *
 * @param {{ title: string, content: string }} article
 * @returns {Promise<string[]>} Array of bullet point strings
 * @throws {Error} If the API call fails or returns an unexpected shape
 */
export async function summarizeArticle({ title, content }: { title: string; content: string }): Promise<string[]> {
  if (!content?.trim()) {
    throw new Error("No article content provided.");
  }

  const prompt = `You are a concise news summarizer. Summarize the article below into exactly 3–5 bullet points.

Rules:
- Each bullet must be one sentence, factual, and self-contained.
- Focus on: what happened, who is involved, why it matters.
- No preamble, no conclusion, no markdown headers.
- Return ONLY the bullet points, one per line, each starting with "•".

Title: ${title}

Article:
${content.slice(0, 8000)}`; // guard against extremely long content

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": import.meta.env.VITE_ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: MAX_TOKENS,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(err?.error?.message ?? `API error: ${response.status}`);
  }

  const data = await response.json() as { content?: Array<{ text: string }> };
  const raw = data.content?.[0]?.text ?? "";

  if (!raw.trim()) {
    throw new Error("Claude returned an empty response.");
  }

  // Parse "• Bullet text" lines into a clean string array
  const bullets = raw
    .split("\n")
    .map((line) => line.replace(/^[•\-\*]\s*/, "").trim())
    .filter(Boolean);

  if (bullets.length === 0) {
    throw new Error("Could not parse summary bullets.");
  }

  return bullets;
}
