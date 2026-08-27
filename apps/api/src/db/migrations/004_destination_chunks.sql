-- Migration: 004_destination_chunks.sql
-- Create destination_chunks table for Wikivoyage travel guide passages & pgvector semantic search

CREATE TABLE IF NOT EXISTS destination_chunks (
  id                UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_name  TEXT             NOT NULL,
  section_title     TEXT,
  content           TEXT             NOT NULL,
  token_count       INTEGER,
  source            TEXT             DEFAULT 'wikivoyage',
  embedding         vector(768),
  created_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dest_chunks_destination ON destination_chunks(destination_name);
CREATE INDEX IF NOT EXISTS idx_dest_chunks_created_at  ON destination_chunks(created_at DESC);

-- ivfflat cosine-similarity index for semantic search
CREATE INDEX IF NOT EXISTS idx_dest_chunks_embedding
  ON destination_chunks USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 50);
