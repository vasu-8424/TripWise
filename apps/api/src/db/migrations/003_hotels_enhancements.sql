-- Migration: 003_hotels_enhancements.sql
-- Add photo_url and is_selected to hotels table

ALTER TABLE hotels ADD COLUMN IF NOT EXISTS photo_url TEXT;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS is_selected BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS why_recommended TEXT;
ALTER TABLE hotels ADD COLUMN IF NOT EXISTS distance_km NUMERIC(5, 2);

CREATE INDEX IF NOT EXISTS idx_hotels_selected ON hotels(trip_id, is_selected);
