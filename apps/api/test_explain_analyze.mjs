import { neon } from '@neondatabase/serverless';

const dbUrl = process.env.DATABASE_URL;
const sql = neon(dbUrl);

async function checkDatabase() {
  console.log('--- PHASE 1.2: DATABASE TIMING & INDEX AUDIT ---');

  // 1. Check existing indexes in the database
  const indexRows = await sql`
    SELECT
      tablename,
      indexname,
      indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
    ORDER BY tablename, indexname;
  `;

  console.log('\nExisting indexes in public schema:');
  console.log(JSON.stringify(indexRows, null, 2));

  // Check specific columns
  const tableIndexes = {};
  for (const row of indexRows) {
    tableIndexes[row.tablename] = tableIndexes[row.tablename] || [];
    tableIndexes[row.tablename].push(row.indexdef);
  }

  console.log('\n--- Column Index Audit (user_id, trip_id, destination_name) ---');
  console.log('trips.user_id indexed:', indexRows.some(r => r.tablename === 'trips' && r.indexdef.includes('(user_id)')) ? 'YES' : 'NO');
  console.log('trip_members.trip_id indexed:', indexRows.some(r => r.tablename === 'trip_members' && r.indexdef.includes('(trip_id)')) ? 'YES' : 'NO');
  console.log('trip_members.user_id indexed:', indexRows.some(r => r.tablename === 'trip_members' && r.indexdef.includes('(user_id)')) ? 'YES' : 'NO');
  console.log('places.destination_name indexed:', indexRows.some(r => r.tablename === 'places' && (r.indexdef.includes('(destination_name)') || r.indexdef.includes('(destination)'))) ? 'YES' : 'NO');
  console.log('hotels.trip_id indexed:', indexRows.some(r => r.tablename === 'hotels' && r.indexdef.includes('(trip_id)')) ? 'YES' : 'NO');
  console.log('itinerary_days.trip_id indexed:', indexRows.some(r => r.tablename === 'itinerary_days' && r.indexdef.includes('(trip_id)')) ? 'YES' : 'NO');
  console.log('itinerary_items.day_id indexed:', indexRows.some(r => r.tablename === 'itinerary_items' && r.indexdef.includes('(day_id)')) ? 'YES' : 'NO');

  // 2. Run EXPLAIN ANALYZE on GET /trips query
  console.log('\n--- EXPLAIN ANALYZE: GET /trips query ---');
  const userId = '6c973849-9e12-4b3e-ba2e-5a388234e4ca';
  const explainTrips = await sql`
    EXPLAIN ANALYZE
    SELECT
      id, user_id, source_location, destination_location,
      start_date, end_date, total_budget, currency,
      travel_style, status, created_at
    FROM trips
    WHERE user_id = ${userId}
    ORDER BY created_at DESC;
  `;
  console.log(explainTrips.map(r => r['QUERY PLAN']).join('\n'));

  // 3. Run EXPLAIN ANALYZE on places query
  console.log('\n--- EXPLAIN ANALYZE: places query ---');
  const explainPlaces = await sql`
    EXPLAIN ANALYZE
    SELECT id, name, category, description, rating, price_level, lat, lng, photo_url
    FROM places
    WHERE destination_name ILIKE '%Mumbai%'
    LIMIT 20;
  `;
  console.log(explainPlaces.map(r => r['QUERY PLAN']).join('\n'));
}

checkDatabase().catch(console.error);
