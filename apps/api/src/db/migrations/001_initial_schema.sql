-- =============================================================================
-- TripWise AI — Initial Schema Migration
-- Migration: 001_initial_schema.sql
-- Run once against your Neon database (main branch first, then dev branch).
--
-- HOW TO RUN:
--   Option A — Neon SQL Editor:
--     Open your project in console.neon.tech → SQL Editor → paste & run.
--
--   Option B — Neon CLI:
--     neon connection-string --project-id <id> --branch main \
--       | xargs -I{} psql {} -f apps/api/src/db/migrations/001_initial_schema.sql
--
--   Option C — psql directly:
--     psql "$DATABASE_URL" -f apps/api/src/db/migrations/001_initial_schema.sql
--
-- NOTE ON ivfflat:
--   The ivfflat index on places.embedding uses lists=100, which is a good
--   baseline for up to ~10k rows. As the dataset grows, drop and recreate the
--   index with lists ≈ sqrt(row_count). Also tune ivfflat.probes at query time:
--     SET ivfflat.probes = 10;  -- higher = better recall, slower query
-- =============================================================================

-- ─── Extensions ──────────────────────────────────────────────────────────────
-- pgvector must be enabled once per database (not per schema).
CREATE EXTENSION IF NOT EXISTS vector;

-- ─── Enum Types ──────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE trip_status     AS ENUM ('draft', 'planned', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE budget_category AS ENUM ('transport', 'stay', 'food', 'activities', 'buffer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE chat_role       AS ENUM ('user', 'assistant');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ─── users ───────────────────────────────────────────────────────────────────
-- id is the Neon Auth user ID (the JWT `sub` claim — a string, not a UUID).
-- Row-level isolation is enforced at the application layer: every query for
-- user-owned tables filters by the authenticated user's id via UserScopedQuery.
CREATE TABLE IF NOT EXISTS users (
  id                  TEXT        PRIMARY KEY,          -- Neon Auth subject
  email               TEXT        NOT NULL UNIQUE,
  name                TEXT,
  avatar_url          TEXT,
  travel_preferences  JSONB       NOT NULL DEFAULT '{}',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── trips ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS trips (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              TEXT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_location      TEXT        NOT NULL,
  destination_location TEXT        NOT NULL,
  start_date           DATE        NOT NULL,
  end_date             DATE        NOT NULL,
  total_budget         NUMERIC(12, 2) NOT NULL CHECK (total_budget >= 0),
  currency             CHAR(3)     NOT NULL DEFAULT 'USD',
  travel_style         TEXT,
  status               trip_status NOT NULL DEFAULT 'draft',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT trips_dates_check CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_trips_user_id   ON trips(user_id);
CREATE INDEX IF NOT EXISTS idx_trips_status    ON trips(status);
CREATE INDEX IF NOT EXISTS idx_trips_created   ON trips(created_at DESC);

-- ─── budget_allocations ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS budget_allocations (
  id          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id     UUID            NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  category    budget_category NOT NULL,
  amount      NUMERIC(12, 2)  NOT NULL CHECK (amount >= 0),
  percentage  NUMERIC(5, 2)   NOT NULL CHECK (percentage >= 0 AND percentage <= 100),

  -- Each trip can have at most one allocation per category
  UNIQUE (trip_id, category)
);

CREATE INDEX IF NOT EXISTS idx_budget_trip_id ON budget_allocations(trip_id);

-- ─── hotels ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS hotels (
  id              UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id         UUID           NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  external_id     TEXT           NOT NULL,               -- ID from external provider
  name            TEXT           NOT NULL,
  price_per_night NUMERIC(10, 2) NOT NULL CHECK (price_per_night >= 0),
  rating          NUMERIC(3, 1)            CHECK (rating >= 0 AND rating <= 5),
  amenities       JSONB          NOT NULL DEFAULT '[]',
  score           NUMERIC(5, 2)            CHECK (score >= 0 AND score <= 100),
  raw_data        JSONB          NOT NULL DEFAULT '{}',  -- full provider response

  -- Prevent duplicate provider entries for the same trip
  UNIQUE (trip_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_hotels_trip_id ON hotels(trip_id);
CREATE INDEX IF NOT EXISTS idx_hotels_score   ON hotels(score DESC NULLS LAST);

-- ─── places ──────────────────────────────────────────────────────────────────
-- Global reference table — not user-owned. Used for itinerary suggestions and
-- vector similarity search (semantic place retrieval via ML service).
CREATE TABLE IF NOT EXISTS places (
  id                UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_name  TEXT             NOT NULL,
  name              TEXT             NOT NULL,
  category          TEXT             NOT NULL,
  description       TEXT,
  avg_visit_minutes INTEGER          CHECK (avg_visit_minutes > 0),
  lat               DOUBLE PRECISION CHECK (lat  BETWEEN -90  AND  90),
  lng               DOUBLE PRECISION CHECK (lng  BETWEEN -180 AND 180),
  source            TEXT,                                -- e.g. 'google', 'osm', 'manual'
  embedding         vector(768)                         -- text-embedding-004 / similar 768-dim model
);

CREATE INDEX IF NOT EXISTS idx_places_destination ON places(destination_name);
CREATE INDEX IF NOT EXISTS idx_places_category    ON places(category);

-- ivfflat cosine-similarity index for semantic search.
-- lists=100 suits ~10k rows. Rebuild with higher lists as dataset grows:
--   DROP INDEX idx_places_embedding;
--   CREATE INDEX idx_places_embedding ON places USING ivfflat (embedding vector_cosine_ops) WITH (lists = <new_value>);
CREATE INDEX IF NOT EXISTS idx_places_embedding
  ON places USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- ─── itinerary_days ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS itinerary_days (
  id          UUID  PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id     UUID  NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_number  INTEGER NOT NULL CHECK (day_number >= 1),
  date        DATE  NOT NULL,

  UNIQUE (trip_id, day_number)
);

CREATE INDEX IF NOT EXISTS idx_itin_days_trip_id ON itinerary_days(trip_id);

-- ─── itinerary_items ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS itinerary_items (
  id                UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  itinerary_day_id  UUID    NOT NULL REFERENCES itinerary_days(id) ON DELETE CASCADE,
  place_id          UUID    NOT NULL REFERENCES places(id) ON DELETE RESTRICT,
  order_index       INTEGER NOT NULL CHECK (order_index >= 0),
  start_time        TIME,
  notes             TEXT,

  UNIQUE (itinerary_day_id, order_index)
);

CREATE INDEX IF NOT EXISTS idx_itin_items_day_id   ON itinerary_items(itinerary_day_id);
CREATE INDEX IF NOT EXISTS idx_itin_items_place_id ON itinerary_items(place_id);

-- ─── chat_messages ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chat_messages (
  id          UUID      PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id     UUID      NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  role        chat_role NOT NULL,
  content     TEXT      NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_trip_id  ON chat_messages(trip_id);
CREATE INDEX IF NOT EXISTS idx_chat_created  ON chat_messages(trip_id, created_at);
