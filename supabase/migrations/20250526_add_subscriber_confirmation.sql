-- PR#5: Add double opt-in columns to subscribers table
ALTER TABLE subscribers
  ADD COLUMN IF NOT EXISTS confirmed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS confirmation_token uuid DEFAULT gen_random_uuid();

-- Index for fast token lookups on the confirm route
CREATE UNIQUE INDEX IF NOT EXISTS subscribers_confirmation_token_idx
  ON subscribers (confirmation_token);
