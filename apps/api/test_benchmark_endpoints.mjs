import { neon } from '@neondatabase/serverless';

const dbUrl = process.env.DATABASE_URL;
const sql = neon(dbUrl);

async function benchmark() {
  console.log('--- RUNNING ENDPOINT BENCHMARKS (PHASE 1.1) ---');

  // Grab active session token & user
  const sessions = await sql`
    SELECT s.token, s."userId"
    FROM neon_auth.session s
    WHERE s."expiresAt" > NOW()
    ORDER BY s."expiresAt" DESC
    LIMIT 1;
  `;

  if (!sessions || sessions.length === 0) {
    console.error('No active session found.');
    process.exit(1);
  }

  const { token, userId } = sessions[0];
  const apiUrl = 'http://localhost:3001';
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'x-user-id': userId,
  };

  // Get an existing trip ID for the user
  const trips = await sql`SELECT id FROM trips WHERE user_id = ${userId} LIMIT 1;`;
  let tripId = trips[0]?.id;

  if (!tripId) {
    const tRes = await fetch(`${apiUrl}/trips`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sourceLocation: 'London, UK',
        destinationLocation: 'Paris, France',
        startDate: '2026-10-01',
        endDate: '2026-10-07',
        totalBudget: 3000,
        currency: 'EUR',
        travelStyle: 'luxury',
        travelersCount: 2,
        status: 'planned',
      }),
    });
    const created = await tRes.json();
    tripId = created.id;
  }

  const results = {};

  // 1. GET /trips
  let t0 = performance.now();
  let res = await fetch(`${apiUrl}/trips`, { headers });
  results['GET /trips'] = `${(performance.now() - t0).toFixed(1)} ms (status ${res.status})`;

  // 2. GET /trips/:id
  t0 = performance.now();
  res = await fetch(`${apiUrl}/trips/${tripId}`, { headers });
  results[`GET /trips/${tripId}`] = `${(performance.now() - t0).toFixed(1)} ms (status ${res.status})`;

  // 3. GET /trips/:id/places/suggestions
  t0 = performance.now();
  res = await fetch(`${apiUrl}/trips/${tripId}/places/suggestions`, { headers });
  results[`GET /trips/${tripId}/places/suggestions`] = `${(performance.now() - t0).toFixed(1)} ms (status ${res.status})`;

  // 4. GET /trips/:id/map-data
  t0 = performance.now();
  res = await fetch(`${apiUrl}/trips/${tripId}/map-data`, { headers });
  results[`GET /trips/${tripId}/map-data`] = `${(performance.now() - t0).toFixed(1)} ms (status ${res.status})`;

  // 5. POST /trips
  t0 = performance.now();
  res = await fetch(`${apiUrl}/trips`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      sourceLocation: 'Tokyo, Japan',
      destinationLocation: 'Kyoto, Japan',
      startDate: '2026-11-01',
      endDate: '2026-11-08',
      totalBudget: 4000,
      currency: 'USD',
      travelStyle: 'cultural',
      travelersCount: 2,
      status: 'planned',
    }),
  });
  const createdTrip = await res.json();
  results['POST /trips'] = `${(performance.now() - t0).toFixed(1)} ms (status ${res.status})`;

  console.log('\n--- MEASUREMENT RESULTS ---');
  console.log(JSON.stringify(results, null, 2));

  // Cleanup created trip
  if (createdTrip?.id) {
    await sql`DELETE FROM trips WHERE id = ${createdTrip.id}`;
  }
}

benchmark().catch(console.error);
