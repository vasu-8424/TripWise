import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);

async function run() {
  console.log('Running Migration 008: transit_options table...');
  await sql`
    CREATE TABLE IF NOT EXISTS transit_options (
      id                          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
      trip_id                     UUID            NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      transit_type                TEXT            NOT NULL,
      title                       TEXT            NOT NULL,
      provider_or_line            TEXT            NOT NULL,
      duration_hours              NUMERIC(5, 2)   NOT NULL,
      duration_formatted          TEXT            NOT NULL,
      estimated_cost_per_person   NUMERIC(10, 2)  NOT NULL,
      estimated_cost_total        NUMERIC(10, 2)  NOT NULL,
      currency                    CHAR(3)         NOT NULL DEFAULT 'USD',
      is_recommended_best         BOOLEAN         NOT NULL DEFAULT FALSE,
      tag                         TEXT            NOT NULL,
      comfort_rating              NUMERIC(2, 1)   NOT NULL DEFAULT 4.0,
      co2_kg                      NUMERIC(8, 2)   NOT NULL DEFAULT 0,
      departure_hub               TEXT            NOT NULL,
      arrival_hub                 TEXT            NOT NULL,
      summary                     TEXT            NOT NULL,
      booking_tip                 TEXT            NOT NULL,
      is_selected                 BOOLEAN         NOT NULL DEFAULT FALSE,
      created_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_transit_trip_id ON transit_options(trip_id)
  `;

  console.log('✅ Migration 008 completed successfully!');
}

run().catch(console.error);
