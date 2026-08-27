-- Migration: 007_trip_members.sql
-- Create trip_members table for group trips and combined budget tracking

CREATE TABLE IF NOT EXISTS trip_members (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id                         UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  user_id                         TEXT NOT NULL,
  user_email                      TEXT NOT NULL,
  user_name                       TEXT,
  role                            TEXT NOT NULL DEFAULT 'member', -- 'owner' | 'member'
  individual_budget_contribution  NUMERIC(12, 2) DEFAULT 0,
  invite_status                   TEXT NOT NULL DEFAULT 'accepted', -- 'pending' | 'accepted' | 'declined'
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (trip_id, user_email)
);

CREATE INDEX IF NOT EXISTS idx_trip_members_trip ON trip_members(trip_id);
CREATE INDEX IF NOT EXISTS idx_trip_members_user ON trip_members(user_id);
CREATE INDEX IF NOT EXISTS idx_trip_members_email ON trip_members(user_email);
