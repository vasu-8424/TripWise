-- Migration: 002_places_enhancements.sql
-- Add created_at, photo_url, and rating to places table for caching & rich UI

ALTER TABLE places ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE places ADD COLUMN IF NOT EXISTS photo_url TEXT;
ALTER TABLE places ADD COLUMN IF NOT EXISTS rating NUMERIC(3, 1);
ALTER TABLE places ADD COLUMN IF NOT EXISTS user_ratings_total INTEGER;
ALTER TABLE places ADD COLUMN IF NOT EXISTS place_id TEXT;

CREATE INDEX IF NOT EXISTS idx_places_created_at ON places(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_places_place_id ON places(place_id);
