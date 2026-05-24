import { createServerFn } from "@tanstack/react-start";

export const summarize = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const { title, content } = input as { title: string; content: string };
    return { title, content };
  })
  .handler(async ({ data }) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [
          {
            role: "user",
            content: `Summarize the following article in 3–5 concise bullet points for a product manager. Focus on what changed, why it matters, and any PM-relevant implications.\n\nTitle: ${data.title}\n\nContent:\n${data.content}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Anthropic API error: ${res.status}`);
    }

    const json = (await res.json()) as { content: Array<{ text: string }> };
    return json.content[0].text;
  });
