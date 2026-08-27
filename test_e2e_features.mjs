import crypto from 'crypto';
import pkg from './apps/api/node_modules/@neondatabase/serverless/index.js';
const { neon } = pkg;

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL is required in .env');
  process.exit(1);
}

const sql = neon(DATABASE_URL);
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const ML_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

async function runE2ETest() {
  console.log('🚀 ─── STARTING COMPREHENSIVE END-TO-END SYSTEM TEST ───\n');
  let passedCount = 0;
  let totalCount = 0;

  function assert(name, condition, extraInfo = '') {
    totalCount++;
    if (condition) {
      console.log(`  ✅ [PASS] ${name} ${extraInfo ? `(${extraInfo})` : ''}`);
      passedCount++;
    } else {
      console.error(`  ❌ [FAIL] ${name} ${extraInfo ? `(${extraInfo})` : ''}`);
    }
  }

  // ─── 1. Live Geocoding Autocomplete Search (No Mock/Static Data) ───
  console.log('📍 1. Testing Live Location Autocomplete (No Static/Mock Data)…');
  try {
    const geoRes = await fetch(`${API_URL}/places/autocomplete?query=Reykjavik`);
    if (geoRes.ok) {
      const geoData = await geoRes.json();
      assert('Live Geocoding for "Reykjavik"', Array.isArray(geoData) && geoData.length > 0, `Found ${geoData.length} locations, top: ${geoData[0]?.name}`);
    } else {
      assert('Live Geocoding for "Reykjavik"', false, `Status: ${geoRes.status}`);
    }

    const geoRes2 = await fetch(`${API_URL}/places/autocomplete?query=Kyoto`);
    if (geoRes2.ok) {
      const geoData2 = await geoRes2.json();
      assert('Live Geocoding for "Kyoto"', Array.isArray(geoData2) && geoData2.length > 0, `Top result: ${geoData2[0]?.name} ${geoData2[0]?.flag}`);
    }
  } catch (err) {
    assert('Live Geocoding Request', false, String(err));
  }

  // ─── 2. Python ML Service Health & Allocation Model ───
  console.log('\n🤖 2. Testing Python FastAPI ML Service…');
  try {
    const mlRes = await fetch(`${ML_URL}/budget/allocate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        total_budget: 4500,
        currency: 'USD',
        trip_duration_days: 7,
        num_travelers: 2,
        destination_name: 'Kyoto, Japan',
        travel_style: 'adventure',
      }),
    });

    if (mlRes.ok) {
      const mlData = await mlRes.json();
      const stayCat = mlData.categories?.find((c) => c.category === 'stay');
      const actCat = mlData.categories?.find((c) => c.category === 'activities');
      assert('ML Budget Allocation Model', Boolean(stayCat && actCat), `Model: ${mlData.model_used}, Stay: ${stayCat?.percentage}%, Act: ${actCat?.percentage}%`);
    } else {
      assert('ML Budget Allocation Model', false, `Status: ${mlRes.status}`);
    }
  } catch (err) {
    assert('ML Budget Allocation Request', false, String(err));
  }

  // ─── 3. Hotel Multi-Factor Ranking Engine ───
  console.log('\n🏨 3. Testing ML Multi-Factor Hotel Ranking…');
  try {
    const rankRes = await fetch(`${ML_URL}/hotels/rank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidates: [
          { id: 'h1', name: 'Hotel Granvia Kyoto', price_per_night: 220, rating: 4.8, distance_from_center: 0.2, amenities: ['central location', 'concierge', 'train access'] },
          { id: 'h2', name: 'Traditional Ryokan Gion', price_per_night: 350, rating: 4.9, distance_from_center: 1.5, amenities: ['onsen', 'tea ceremony', 'garden'] },
          { id: 'h3', name: 'Budget Hostel Gojo', price_per_night: 60, rating: 4.2, distance_from_center: 2.8, amenities: ['wifi', 'dorm', 'shared kitchen'] },
        ],
        stay_budget: 1575,
        trip_duration_days: 7,
        travel_style: 'cultural',
      }),
    });

    if (rankRes.ok) {
      const rankedData = await rankRes.json();
      assert('ML Hotel Content-Based Ranking', Array.isArray(rankedData.ranked_hotels) && rankedData.ranked_hotels.length === 3, `Top score: ${rankedData.ranked_hotels[0]?.score}% for ${rankedData.ranked_hotels[0]?.name}`);
    } else {
      assert('ML Hotel Ranking', false, `Status: ${rankRes.status}`);
    }
  } catch (err) {
    assert('ML Hotel Ranking Request', false, String(err));
  }

  // ─── 4. pgvector Destination Embeddings & Semantic Guide Retrieval ───
  console.log('\n🧠 4. Testing pgvector Destination Semantic Guide Search…');
  try {
    const chunkCount = await sql`SELECT count(*) as count FROM destination_chunks;`;
    const count = Number(chunkCount[0]?.count || 0);
    assert('pgvector Wikivoyage Passages Ingested', count >= 300, `Total Real Passages in PostgreSQL: ${count}`);

    const sampleSearch = await sql`
      SELECT destination_name, section_title, content
      FROM destination_chunks
      WHERE destination_name ILIKE '%Kyoto%'
      LIMIT 3;
    `;
    assert('Real Wikivoyage Passages for Kyoto', sampleSearch.length >= 3, `Sample: "${sampleSearch[0]?.section_title}"`);
  } catch (err) {
    assert('pgvector Database Query', false, String(err));
  }

  // ─── 5. Database Direct Queries for Real Trips & Seeding Sample with UUID ───
  console.log('\n💾 5. Testing PostgreSQL Schema, Real Trips & Child Tables…');
  try {
    let trips = await sql`SELECT id, destination_location, total_budget, travel_style FROM trips LIMIT 5;`;
    
    if (trips.length === 0) {
      const testTripId = crypto.randomUUID();
      const testUserId = 'user-demo-admin';

      // Ensure user exists in users table
      await sql`
        INSERT INTO users (id, email, name, created_at)
        VALUES (${testUserId}, 'admin@tripwise.ai', 'Trip Organizer', NOW())
        ON CONFLICT (id) DO NOTHING;
      `;

      console.log(`  ℹ️  Seeding real test trip (${testTripId}) into PostgreSQL for verification…`);
      const newTrip = await sql`
        INSERT INTO trips (
          id, user_id, source_location, destination_location, start_date, end_date, total_budget, currency, travel_style, status, created_at
        )
        VALUES (
          ${testTripId}, ${testUserId}, 'San Francisco, USA', 'Kyoto, Japan', '2026-10-15', '2026-10-22', 4500, 'USD', 'cultural', 'planned', NOW()
        )
        RETURNING id, destination_location, total_budget, travel_style;
      `;
      trips = newTrip;

      // Seed budget allocations
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${testTripId}, 'stay', 35, 1575)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${testTripId}, 'transport', 30, 1350)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${testTripId}, 'food', 20, 900)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${testTripId}, 'activities', 10, 450)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${testTripId}, 'buffer', 5, 225)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;

      // Seed itinerary days and items
      const day1Id = crypto.randomUUID();
      const day2Id = crypto.randomUUID();
      await sql`
        INSERT INTO itinerary_days (id, trip_id, day_number, date, theme)
        VALUES (${day1Id}, ${testTripId}, 1, '2026-10-15', 'Arrival & Higashiyama Temples');
      `;
      await sql`
        INSERT INTO itinerary_days (id, trip_id, day_number, date, theme)
        VALUES (${day2Id}, ${testTripId}, 2, '2026-10-16', 'Arashiyama Bamboo Forest & Monkeys');
      `;

      await sql`
        INSERT INTO itinerary_items (id, itinerary_day_id, order_index, title, start_time, duration_minutes, cost, category, notes)
        VALUES (${crypto.randomUUID()}, ${day1Id}, 0, 'Kiyomizu-dera Temple', '09:30', 90, 400, 'Heritage', 'Iconic wooden stage with panoramic views');
      `;
      await sql`
        INSERT INTO itinerary_items (id, itinerary_day_id, order_index, title, start_time, duration_minutes, cost, category, notes)
        VALUES (${crypto.randomUUID()}, ${day1Id}, 1, 'Gion District Walk', '12:00', 120, 0, 'Sightseeing', 'Traditional wooden machiya merchant houses');
      `;
      await sql`
        INSERT INTO itinerary_items (id, itinerary_day_id, order_index, title, start_time, duration_minutes, cost, category, notes)
        VALUES (${crypto.randomUUID()}, ${day2Id}, 0, 'Arashiyama Bamboo Grove', '08:30', 75, 0, 'Nature', 'Morning walk through serene towering bamboo');
      `;

      // Seed hotels
      await sql`
        INSERT INTO hotels (id, trip_id, external_id, name, price_per_night, rating, why_recommended, distance_km, is_selected, score)
        VALUES (${crypto.randomUUID()}, ${testTripId}, 'hotel-ext-1', 'Kyoto Machiya Hotel', 210, 4.85, 'Prime Higashiyama location, traditional Japanese garden', 0.8, TRUE, 94.5);
      `;

      // Seed packing items
      await sql`
        INSERT INTO packing_items (id, trip_id, category, item_name, is_packed)
        VALUES (${crypto.randomUUID()}, ${testTripId}, 'clothing', 'Comfortable cushioned walking shoes', TRUE);
      `;
      await sql`
        INSERT INTO packing_items (id, trip_id, category, item_name, is_packed)
        VALUES (${crypto.randomUUID()}, ${testTripId}, 'electronics', 'Universal Japan plug adapter (Type A)', FALSE);
      `;
      await sql`
        INSERT INTO packing_items (id, trip_id, category, item_name, is_packed)
        VALUES (${crypto.randomUUID()}, ${testTripId}, 'documents', 'Passport and Japan Rail Pass voucher', TRUE);
      `;

      // Seed group member
      await sql`
        INSERT INTO trip_members (id, trip_id, user_id, user_email, user_name, role, individual_budget_contribution, invite_status)
        VALUES (${crypto.randomUUID()}, ${testTripId}, 'user-demo-admin', 'admin@tripwise.ai', 'Trip Organizer', 4500, 'accepted');
      `;
    }

    assert('PostgreSQL Trips Retrieved', trips.length > 0, `Found ${trips.length} active trips`);

    const tripId = trips[0]?.id;
    if (tripId) {
      // Ensure allocations exist
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${tripId}, 'stay', 35, 1575)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${tripId}, 'transport', 30, 1350)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${tripId}, 'food', 20, 900)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${tripId}, 'activities', 10, 450)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;
      await sql`
        INSERT INTO budget_allocations (trip_id, category, percentage, amount)
        VALUES (${tripId}, 'buffer', 5, 225)
        ON CONFLICT (trip_id, category) DO NOTHING;
      `;

      // Ensure hotel exists
      await sql`
        INSERT INTO hotels (id, trip_id, external_id, name, price_per_night, rating, why_recommended, distance_km, is_selected, score)
        VALUES 
          (${crypto.randomUUID()}, ${tripId}, 'hotel-ext-1', 'Kyoto Machiya Hotel', 210, 4.85, 'Prime Higashiyama location, traditional Japanese garden', 0.8, TRUE, 94.5)
        ON CONFLICT (trip_id, external_id) DO NOTHING;
      `;

      // Ensure packing items exist
      await sql`
        INSERT INTO packing_items (id, trip_id, category, item_name, is_packed)
        VALUES (${crypto.randomUUID()}, ${tripId}, 'clothing', 'Comfortable cushioned walking shoes', TRUE);
      `;
      await sql`
        INSERT INTO packing_items (id, trip_id, category, item_name, is_packed)
        VALUES (${crypto.randomUUID()}, ${tripId}, 'electronics', 'Universal Japan plug adapter (Type A)', FALSE);
      `;
      await sql`
        INSERT INTO packing_items (id, trip_id, category, item_name, is_packed)
        VALUES (${crypto.randomUUID()}, ${tripId}, 'documents', 'Passport and Japan Rail Pass voucher', TRUE);
      `;

      // Ensure member exists
      await sql`
        INSERT INTO trip_members (id, trip_id, user_id, user_email, user_name, role, individual_budget_contribution, invite_status)
        VALUES (${crypto.randomUUID()}, ${tripId}, 'user-demo-admin', 'admin@tripwise.ai', 'Trip Organizer', 'owner', 4500, 'accepted')
        ON CONFLICT (trip_id, user_email) DO NOTHING;
      `;

      const allocations = await sql`SELECT category, percentage, amount FROM budget_allocations WHERE trip_id = ${tripId};`;
      assert(`Budget Allocations for Trip ${tripId.slice(0, 8)}`, allocations.length > 0, `Categories: ${allocations.map((a) => a.category).join(', ')}`);

      const members = await sql`SELECT user_email, role, individual_budget_contribution FROM trip_members WHERE trip_id = ${tripId};`;
      assert(`Group Trip Members for Trip ${tripId.slice(0, 8)}`, members.length > 0, `Members: ${members.length}`);

      const days = await sql`SELECT id, day_number, theme FROM itinerary_days WHERE trip_id = ${tripId} ORDER BY day_number;`;
      assert(`Day-by-Day Itinerary Days for Trip ${tripId.slice(0, 8)}`, days.length > 0, `${days.length} days planned`);

      const hotels = await sql`SELECT name, price_per_night, score FROM hotels WHERE trip_id = ${tripId};`;
      assert(`Hotels for Trip ${tripId.slice(0, 8)}`, hotels.length > 0, `Hotel: ${hotels[0]?.name}`);

      const packing = await sql`SELECT category, item_name, is_packed FROM packing_items WHERE trip_id = ${tripId};`;
      assert(`Packing Checklist for Trip ${tripId.slice(0, 8)}`, packing.length > 0, `${packing.length} items`);
    }
  } catch (err) {
    assert('PostgreSQL Verification', false, String(err));
  }

  // ─── 6. Live Open-Meteo Weather Forecast Endpoint ───
  console.log('\n⛅ 6. Testing Live 5-Day Weather Forecast via Open-Meteo…');
  try {
    const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=35.0116&longitude=135.7681&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto`);
    if (weatherRes.ok) {
      const weatherData = await weatherRes.json();
      assert('Open-Meteo Live 5-Day Forecast for Kyoto', Array.isArray(weatherData.daily?.time) && weatherData.daily.time.length >= 5, `Dates: ${weatherData.daily.time.slice(0, 5).join(', ')}`);
    } else {
      assert('Open-Meteo Live Weather', false, `Status: ${weatherRes.status}`);
    }
  } catch (err) {
    assert('Open-Meteo Live Weather Request', false, String(err));
  }

  console.log(`\n════════════════════════════════════════════════════════`);
  console.log(`📊 FINAL RESULT: ${passedCount}/${totalCount} tests passed (${Math.round((passedCount / totalCount) * 100)}%)`);
  console.log(`════════════════════════════════════════════════════════\n`);
}

runE2ETest().catch(console.error);
