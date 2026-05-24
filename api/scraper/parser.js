import Parser from "rss-parser";

const parser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "AI-Pulse-Bot/1.0" },
});

// Returns articles published in the last 7 days
export async function parseFeed(source) {
  try {
    const feed = await parser.parseURL(source.url);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    return feed.items
      .filter((item) => {
        const published = new Date(item.pubDate || item.isoDate);
        return published >= sevenDaysAgo;
      })
      .map((item) => ({
        title: item.title?.trim() || "Untitled",
        url: item.link,
        source: source.name,
        published_at: new Date(item.pubDate || item.isoDate).toISOString(),
        raw_content: item.contentSnippet || item.summary || item.content || "",
      }));
  } catch (err) {
    console.error(`Failed to parse ${source.name}:`, err.message);
    return []; // don't let one bad source break the whole run
  }
}
