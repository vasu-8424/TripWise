-- Migration: 006_packing_items.sql
-- Create packing_items table for categorized travel checklists

CREATE TABLE IF NOT EXISTS packing_items (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id     UUID         NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  category    TEXT         NOT NULL,
  item_name   TEXT         NOT NULL,
  is_packed   BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_packing_items_trip_id ON packing_items(trip_id);
CREATE INDEX IF NOT EXISTS idx_packing_items_category ON packing_items(trip_id, category);
