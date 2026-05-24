import { createClient } from "@supabase/supabase-js";
import { SOURCES } from "./sources.js";
import { parseFeed } from "./parser.js";

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY // use service role key here, not anon
);

export default async function handler(req, res) {
  // Optional: protect with a secret so only Vercel cron can trigger it
  const authHeader = req.headers["authorization"];
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  let totalSaved = 0;
  let totalSkipped = 0;

  for (const source of SOURCES) {
    const articles = await parseFeed(source);

    for (const article of articles) {
      const { error } = await supabase
        .from("articles")
        .upsert(article, { onConflict: "url" }); // skip duplicates by URL

      if (error) {
        console.error(`Skipped (${article.url}):`, error.message);
        totalSkipped++;
      } else {
        totalSaved++;
      }
    }
  }

  return res.status(200).json({
    message: "Scrape complete",
    saved: totalSaved,
    skipped: totalSkipped,
  });
}
