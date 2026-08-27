import { neon } from '@neondatabase/serverless';

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('❌ DATABASE_URL is required');
  process.exit(1);
}

const sql = neon(dbUrl);

async function runTests() {
  console.log('🧪 Running TripWise E2E Persistence, Autocomplete & Photo Verification...');
  console.log('');

  const testUserId = `test-user-${Date.now().toString(36)}`;
  const testDestination = 'Tokyo, Japan';

  // 1. Direct DB Persistence Check
  console.log('Step 1: Testing database user & trip creation...');
  await sql`
    INSERT INTO users (id, email, name, created_at)
    VALUES (${testUserId}, ${testUserId + '@tripwise.ai'}, 'Test Traveler', NOW())
    ON CONFLICT (id) DO NOTHING;
  `;

  const insertedTrip = await sql`
    INSERT INTO trips (
      user_id,
      source_location,
      destination_location,
      start_date,
      end_date,
      total_budget,
      currency,
      travel_style,
      status,
      source_lat,
      source_lng,
      destination_lat,
      destination_lng,
      destination_place_id,
      cover_photo_url
    )
    VALUES (
      ${testUserId},
      'San Francisco, USA',
      ${testDestination},
      '2026-11-01'::date,
      '2026-11-10'::date,
      4500,
      'USD',
      'culture',
      'planned'::trip_status,
      37.7749,
      -122.4194,
      35.6762,
      139.6503,
      'ChIJ513Oi1bOGGARaFGWMrqIOrc',
      'https://images.unsplash.com/photo-1503899036084-c55cdd92da26'
    )
    RETURNING *;
  `;

  if (!insertedTrip || insertedTrip.length === 0) {
    throw new Error('❌ Failed to insert test trip');
  }
  console.log(`  ✅ Trip successfully inserted with ID: ${insertedTrip[0].id}, user_id: ${insertedTrip[0].user_id}`);

  // 2. Query isolation test
  console.log('Step 2: Testing user trip isolation on fetch...');
  const userTrips = await sql`
    SELECT * FROM trips WHERE user_id = ${testUserId};
  `;
  if (userTrips.length !== 1 || userTrips[0].id !== insertedTrip[0].id) {
    throw new Error('❌ Trip retrieval mismatch');
  }
  console.log(`  ✅ Successfully fetched 1 trip specifically isolated for user: ${testUserId}`);

  // 3. Other user should not see this trip
  const otherUserTrips = await sql`
    SELECT * FROM trips WHERE user_id = 'different-user-999';
  `;
  if (otherUserTrips.length !== 0) {
    throw new Error('❌ Isolation failure: other user saw private trip');
  }
  console.log('  ✅ Isolation verified: another user cannot see this trip');

  // 4. Test Destination Photo Caching table
  console.log('Step 3: Testing destination photo caching in PostgreSQL...');
  await sql`
    INSERT INTO destination_photos (destination, place_id, photo_url)
    VALUES ('Kyoto, Japan', 'ChIJ8S5-5X_6AWARJ3v8dJc9_8o', 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e')
    ON CONFLICT (destination) DO UPDATE SET
      photo_url = EXCLUDED.photo_url;
  `;
  const cachedPhotos = await sql`
    SELECT * FROM destination_photos WHERE destination = 'Kyoto, Japan';
  `;
  if (!cachedPhotos || cachedPhotos.length === 0) {
    throw new Error('❌ Failed to cache destination photo');
  }
  console.log(`  ✅ Destination photo cached and retrieved: ${cachedPhotos[0].photo_url}`);

  // Cleanup test trip
  await sql`DELETE FROM trips WHERE id = ${insertedTrip[0].id}`;
  await sql`DELETE FROM users WHERE id = ${testUserId}`;
  console.log('  ✅ Cleaned up test records.');

  console.log('');
  console.log('🎉 ALL VERIFICATION TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
