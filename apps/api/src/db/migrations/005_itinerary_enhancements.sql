-- Migration: 005_itinerary_enhancements.sql
-- Add theme to itinerary_days, and title, duration_minutes, cost, lat, lng to itinerary_items

ALTER TABLE itinerary_days ADD COLUMN IF NOT EXISTS theme TEXT;

-- Make place_id nullable so custom stops / AI-generated items can be added flexibly
ALTER TABLE itinerary_items ALTER COLUMN place_id DROP NOT NULL;

ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS duration_minutes INTEGER DEFAULT 90;
ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS cost NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS end_time TIME;

-- Drop strict UNIQUE (itinerary_day_id, order_index) if present to allow seamless reordering
ALTER TABLE itinerary_items DROP CONSTRAINT IF EXISTS itinerary_items_itinerary_day_id_order_index_key;

CREATE INDEX IF NOT EXISTS idx_itin_items_order ON itinerary_items(itinerary_day_id, order_index ASC);
