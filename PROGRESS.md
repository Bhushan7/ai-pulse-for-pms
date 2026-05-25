# AI Pulse for PMs — Project Progress

## What It Is

A weekly AI news briefing for Product Managers. The app scrapes 10 AI RSS feeds every Monday, summarises each article with Claude, stores everything in Supabase, and serves it via a TanStack Start SSR app deployed on Cloudflare Workers.

---

## Session Progress

### PR #1 — Green theme + Supabase migration
- Switched the entire design system from blue/slate to an emerald green palette (`oklch` hue ~145) across light and dark modes
- Migrated Supabase project to `ymsvbkmxsyjiaakcbclm`, updated all `.env` variables to use the new publishable key format

### PR #2 — Claude API summarisation
- `src/lib/summarize.ts` — TanStack Start server function that calls `claude-sonnet-4-5` via `POST /v1/messages`. Runs server-side so `ANTHROPIC_API_KEY` is never exposed to the browser.
- `src/components/ArticleCard.tsx` — Clickable card component with `Article` type (`title, url, content, source, publishedAt`) and `onClick` prop
- `src/components/ArticleModal.tsx` — Fixed modal with loading spinner, numbered bullet summary, retry on error, backdrop/Escape to close, and "Read full article →" link
- `src/routes/index.tsx` — Replaced hardcoded `SAMPLE_ISSUES` with a live `useQuery` fetch from Supabase `articles` table (3 most recent, ordered by `published_at` desc). Animated skeleton cards while loading; falls back to sample data on error.

### PR #3 — Cloudflare scheduled cron
- `src/worker/cron.ts` — Native Cloudflare Worker scheduled handler (no npm deps). Three-step pipeline:
  1. Scrape all 10 RSS feeds (CF-compatible XML regex parser, 7-day window)
  2. Batch-upsert articles to Supabase in chunks of 50
  3. Fetch unsummarised articles and call `claude-sonnet-4-5` for each
- `src/server.ts` — Added `scheduled()` export to wire the cron trigger; added typed `Env` interface
- `wrangler.jsonc` — Renamed worker to `ai-pulse-for-pms`, added `triggers.crons: ["0 6 * * 1"]`

### PR #4 — /issues archive page
- `src/routes/issues.tsx` — New `/issues` page. Fetches all summarised articles from Supabase, groups them into Monday-anchored weekly buckets, renders as collapsible week accordions (newest open by default). Includes loading skeletons, empty state ("first issue after Monday cron"), and error fallback.
- `src/routes/index.tsx` — Footer "Past Issues" link replaced with `<Link to="/issues">` for client-side navigation

### Other changes
- `api/scraper/` — Added Vercel-based RSS scraper (`index.js`, `parser.js`, `sources.js`) with `rss-parser` dependency. **Superseded by the native CF cron in PR #3** but kept in repo.
- `vercel.json` — Cron config (`0 6 * * 1`). Only applies if deploying to Vercel instead of Cloudflare.

---

## Current File Structure

```
/
├── api/scraper/
│   ├── index.js          # Vercel handler (superseded by CF cron)
│   ├── parser.js         # rss-parser wrapper
│   └── sources.js        # 10 RSS feed sources
├── src/
│   ├── components/
│   │   ├── ArticleCard.tsx   # Clickable article card
│   │   ├── ArticleModal.tsx  # Summary modal (calls Claude server fn)
│   │   └── SubscribeForm.tsx # Email subscription form
│   ├── lib/
│   │   ├── summarize.ts      # createServerFn → claude-sonnet-4-5
│   │   └── subscribe.functions.ts
│   ├── routes/
│   │   ├── index.tsx         # Landing page (live articles + subscribe)
│   │   └── issues.tsx        # /issues archive (weekly accordion)
│   ├── worker/
│   │   └── cron.ts           # CF scheduled handler (scrape → upsert → summarise)
│   └── server.ts             # CF Worker entry (SSR + scheduled)
├── vercel.json               # Cron config (Vercel fallback)
└── wrangler.jsonc            # CF Worker config (primary deploy target)
```

---

## Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env` + Vercel/CF | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env` + Vercel/CF | Supabase anon key (client) |
| `SUPABASE_URL` | `.env` + CF | Supabase URL (server) |
| `SUPABASE_PUBLISHABLE_KEY` | `.env` + CF | Supabase anon key (server) |
| `SUPABASE_SERVICE_ROLE_KEY` | CF only | Supabase admin key (cron upserts) |
| `ANTHROPIC_API_KEY` | CF only | Claude API key (server fn + cron) |
| `CRON_SECRET` | `.env` + Vercel | Protects Vercel `/api/scraper` endpoint |

> `SUPABASE_SERVICE_ROLE_KEY` and `ANTHROPIC_API_KEY` are **not** in `.env` yet — add them to Cloudflare Workers environment variables in the dashboard.

---

## Database (Supabase — `ymsvbkmxsyjiaakcbclm`)

| Table | Columns | Notes |
|---|---|---|
| `subscribers` | `id, email, created_at` | RLS enabled; insert policy validates email format |
| `articles` | `id, title, url, source, published_at, raw_content, summary` | `url` is unique (upsert key); `summary` is null until cron runs |

> The `articles` table is not yet in `src/integrations/supabase/types.ts` — Supabase types need to be regenerated after the migration that creates it.

---

## Next Steps

### Must-do before launch
- [ ] **Create `articles` table in Supabase** — run a migration with `id, title, url, source, published_at, raw_content, summary` columns and a unique constraint on `url`
- [ ] **Set CF env vars** — add `SUPABASE_SERVICE_ROLE_KEY` and `ANTHROPIC_API_KEY` in the Cloudflare Workers dashboard
- [ ] **Regenerate Supabase types** — run `supabase gen types typescript` so `articles` table is typed; remove the `as any` casts in `index.tsx` and `issues.tsx`
- [ ] **Test the cron** — run `wrangler dev --test-scheduled` locally to verify the full scrape → upsert → summarise pipeline

### Nice to have
- [ ] **Pagination on `/issues`** — currently fetches all articles; add a `limit`/`offset` or infinite scroll for when the archive grows
- [ ] **RLS policy for `articles`** — currently open; add a read-only policy for anon users and restrict writes to the service role
- [ ] **Email delivery** — wire a sending service (Resend, Postmark) to actually dispatch the weekly digest to subscribers
- [ ] **`/issues` SEO** — pre-render the page at build time or add ISR so the archive is indexable
- [ ] **Remove `api/scraper/`** — the Vercel-based scraper is superseded by the CF cron; clean it up to reduce confusion
