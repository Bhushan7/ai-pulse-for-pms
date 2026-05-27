-- Add unsubscribed column to subscribers table
ALTER TABLE subscribers
  ADD COLUMN IF NOT EXISTS unsubscribed boolean NOT NULL DEFAULT false;

-- Index for fast lookups when filtering confirmed + active subscribers
CREATE INDEX IF NOT EXISTS subscribers_active_idx
  ON subscribers (confirmed, unsubscribed);
