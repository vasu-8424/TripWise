-- Migration: 009_destination_photos.sql
-- Adds destination cover photo caching and trip coordinate columns

ALTER TABLE trips ADD COLUMN IF NOT EXISTS cover_photo_url TEXT;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS source_lat NUMERIC(10, 6);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS source_lng NUMERIC(10, 6);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS source_place_id TEXT;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS destination_lat NUMERIC(10, 6);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS destination_lng NUMERIC(10, 6);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS destination_place_id TEXT;

CREATE TABLE IF NOT EXISTS destination_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destination TEXT NOT NULL UNIQUE,
  place_id TEXT,
  photo_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dest_photos_dest ON destination_photos(destination);
CREATE INDEX IF NOT EXISTS idx_dest_photos_place ON destination_photos(place_id);
