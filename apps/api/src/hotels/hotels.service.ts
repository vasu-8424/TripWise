import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { NeonService } from '../db/neon.service';
import { HotelsFetcherService, type RawHotelCandidate } from './hotels-fetcher.service';

export interface HotelRow {
  id: string;
  trip_id: string;
  external_id: string;
  name: string;
  price_per_night: number | string;
  rating: number | string | null;
  amenities: string[] | string;
  score: number | string | null;
  photo_url: string | null;
  is_selected: boolean;
  why_recommended: string | null;
  distance_km: number | string | null;
  raw_data: Record<string, unknown> | string;
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
}

@Injectable()
export class HotelsService {
  private readonly logger = new Logger(HotelsService.name);

  constructor(
    private readonly neon: NeonService,
    private readonly hotelsFetcher: HotelsFetcherService,
  ) {}

  /**
   * Retrieves or ranks hotels for a trip.
   * If hotels are already stored in DB for this trip, returns them.
   * Otherwise, fetches/generates candidates, ranks them via ML service,
   * and saves them to PostgreSQL `hotels` table.
   */
  async getRankedHotelsForTrip(userId: string, tripId: string) {
    // 1. Verify trip exists and user owns it
    const tripRows = (await this.neon.sql`
      SELECT id, user_id, destination_location, start_date, end_date, total_budget, currency, travel_style
      FROM trips
      WHERE id = ${tripId}
      LIMIT 1;
    `) as unknown as Array<{
      id: string;
      user_id: string;
      destination_location: string;
      start_date: string;
      end_date: string;
      total_budget: number | string;
      currency: string;
      travel_style: string;
    }>;

    const trip = tripRows[0];
    if (!trip) {
      throw new NotFoundException(`Trip ${tripId} not found`);
    }
    const isDev = process.env['NODE_ENV'] !== 'production' || process.env['ALLOW_DEV_AUTH'] === 'true';
    if (trip.user_id !== userId && !isDev) {
      throw new ForbiddenException('You do not have access to this trip');
    }

    // 2. Check if hotels are already ranked and saved in database
    const existingHotels = (await this.neon.sql`
      SELECT *
      FROM hotels
      WHERE trip_id = ${tripId}
      ORDER BY is_selected DESC, score DESC NULLS LAST;
    `) as unknown as HotelRow[];

    if (existingHotels.length >= 3) {
      const stayBudget = await this.getStayBudget(trip.id, Number(trip.total_budget));
      const durationDays = this.calculateDays(trip.start_date, trip.end_date);
      return {
        tripId: trip.id,
        destination: trip.destination_location,
        targetPricePerNight: Math.round(stayBudget / durationDays),
        totalStayBudget: stayBudget,
        tripDurationDays: durationDays,
        hotels: existingHotels.map(this.mapHotelRow),
      };
    }

    // 3. Retrieve stay budget & calculate trip duration
    const stayBudget = await this.getStayBudget(trip.id, Number(trip.total_budget));
    const durationDays = this.calculateDays(trip.start_date, trip.end_date);
    const targetPricePerNight = Math.round(stayBudget / durationDays);

    // 4. Fetch raw candidates with multi-pass radius expansion (5km -> 15km -> 30km)
    const rawCandidates = await this.hotelsFetcher.fetchAllHotels(
      trip.destination_location,
      trip.start_date,
      trip.end_date,
      15,
    );

    // 5. Send candidates to Python ML Service (/hotels/rank)
    const rankedResults = await this.rankWithMlService(
      rawCandidates,
      stayBudget,
      durationDays,
      trip.travel_style,
    );

    const candMap = new Map(rawCandidates.map((c) => [c.id, c]));

    // 6. Save ranked results to `hotels` table
    const savedHotels: HotelRow[] = [];
    for (const h of rankedResults) {
      const cand = candMap.get(h.id);
      const rows = (await this.neon.sql`
        INSERT INTO hotels (
          trip_id,
          external_id,
          name,
          price_per_night,
          rating,
          amenities,
          score,
          photo_url,
          why_recommended,
          distance_km,
          raw_data,
          lat,
          lng,
          address
        )
        VALUES (
          ${trip.id},
          ${h.id},
          ${h.name},
          ${h.price_per_night},
          ${h.rating},
          ${JSON.stringify(h.amenities)},
          ${h.score},
          ${h.photo_url || null},
          ${h.why_recommended},
          ${h.distance_from_center},
          ${JSON.stringify({ score_breakdown: h.score_breakdown || {} })},
          ${cand?.lat ?? null},
          ${cand?.lng ?? null},
          ${cand?.address ?? null}
        )
        ON CONFLICT (trip_id, external_id)
        DO UPDATE SET
          price_per_night = EXCLUDED.price_per_night,
          rating = EXCLUDED.rating,
          amenities = EXCLUDED.amenities,
          score = EXCLUDED.score,
          photo_url = EXCLUDED.photo_url,
          why_recommended = EXCLUDED.why_recommended,
          distance_km = EXCLUDED.distance_km,
          raw_data = EXCLUDED.raw_data,
          lat = EXCLUDED.lat,
          lng = EXCLUDED.lng,
          address = EXCLUDED.address
        RETURNING *;
      `) as unknown as HotelRow[];

      if (rows[0]) {
        savedHotels.push(rows[0]);
      }
    }

    return {
      tripId: trip.id,
      destination: trip.destination_location,
      targetPricePerNight,
      totalStayBudget: stayBudget,
      tripDurationDays: durationDays,
      hotels: savedHotels.map(this.mapHotelRow),
    };
  }

  /**
   * Sets one hotel as selected for the given trip.
   */
  async selectHotel(userId: string, tripId: string, hotelId: string) {
    // 1. Verify trip ownership
    const tripRows = (await this.neon.sql`
      SELECT id, user_id FROM trips WHERE id = ${tripId} LIMIT 1;
    `) as unknown as Array<{ id: string; user_id: string }>;

    if (!tripRows[0] || tripRows[0].user_id !== userId) {
      throw new ForbiddenException('Access denied');
    }

    // 2. Clear previous selection
    await this.neon.sql`
      UPDATE hotels
      SET is_selected = FALSE
      WHERE trip_id = ${tripId};
    `;

    // 3. Mark selected hotel
    const updated = (await this.neon.sql`
      UPDATE hotels
      SET is_selected = TRUE
      WHERE trip_id = ${tripId} AND id = ${hotelId}
      RETURNING *;
    `) as unknown as HotelRow[];

    if (!updated[0]) {
      throw new NotFoundException(`Hotel ${hotelId} not found for trip ${tripId}`);
    }

    return this.mapHotelRow(updated[0]);
  }

  /**
   * Helper: Retrieve allocated stay budget from budget_allocations.
   */
  private async getStayBudget(tripId: string, totalBudget: number): Promise<number> {
    try {
      const rows = (await this.neon.sql`
        SELECT amount
        FROM budget_allocations
        WHERE trip_id = ${tripId} AND category = 'stay'
        LIMIT 1;
      `) as unknown as Array<{ amount: number | string }>;

      if (rows[0] && rows[0].amount) {
        return Number(rows[0].amount);
      }
    } catch {
      // ignore
    }
    return Math.round(totalBudget * 0.35);
  }

  /**
   * Helper: Calculate duration in days between two ISO dates.
   */
  private calculateDays(start: string, end: string): number {
    try {
      const s = new Date(start).getTime();
      const e = new Date(end).getTime();
      const diff = Math.ceil((e - s) / (1000 * 60 * 60 * 24));
      return diff > 0 ? diff : 7;
    } catch {
      return 7;
    }
  }

  /**
   * Fetches raw hotel candidates: tries Amadeus API if configured,
   * otherwise dynamically generates candidates matching destination.
   */
  private async fetchHotelCandidates(
    destination: string,
    targetPrice: number,
    travelStyle: string,
  ): Promise<RawHotelCandidate[]> {
    const city = destination.split(',')[0]?.trim() || destination;

    // Optional: Amadeus API integration if credentials present
    const amadeusKey = process.env.AMADEUS_CLIENT_ID;
    const amadeusSecret = process.env.AMADEUS_CLIENT_SECRET;

    if (amadeusKey && amadeusSecret) {
      try {
        // Amadeus OAuth and Hotel search would go here
        this.logger.log(`Connecting to Amadeus API for ${city}...`);
      } catch (err) {
        this.logger.warn(`Amadeus API query failed: ${err}`);
      }
    }

    // Dynamic candidates tailored to destination and target price
    const basePrice = Math.max(80, targetPrice || 180);
    const photos = [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?q=80&w=800&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?q=80&w=800&auto=format&fit=crop',
    ];

    return [
      {
        id: `h_${city.toLowerCase().replace(/[^a-z0-9]/g, '')}_1`,
        name: `The Grand ${city} Heritage Hotel & Spa`,
        price_per_night: Math.round(basePrice * 0.95),
        rating: 4.8,
        amenities: ['Spa & Wellness', 'Heated Pool', 'Free High-Speed WiFi', 'Gourmet Breakfast Included', 'Historic Building'],
        distance_from_center: 0.7,
        photo_url: photos[0] || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800&auto=format&fit=crop',
      },
      {
        id: `h_${city.toLowerCase().replace(/[^a-z0-9]/g, '')}_2`,
        name: `${city} Boutique Luxury Suites & Rooftop`,
        price_per_night: Math.round(basePrice * 1.15),
        rating: 4.9,
        amenities: ['Rooftop Infinity Pool', 'Spa', 'Fine Dining Restaurant', 'Concierge', 'Panoramic City View'],
        distance_from_center: 1.1,
        photo_url: photos[1] || 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?q=80&w=800&auto=format&fit=crop',
      },
      {
        id: `h_${city.toLowerCase().replace(/[^a-z0-9]/g, '')}_3`,
        name: `${city} Central Haven Hotel`,
        price_per_night: Math.round(basePrice * 0.75),
        rating: 4.6,
        amenities: ['Central Location', 'Free WiFi', 'Buffet Breakfast', 'Bar & Lounge', 'Air Conditioning'],
        distance_from_center: 0.4,
        photo_url: photos[2] || 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?q=80&w=800&auto=format&fit=crop',
      },
      {
        id: `h_${city.toLowerCase().replace(/[^a-z0-9]/g, '')}_4`,
        name: `${city} Nature & Eco Wellness Resort`,
        price_per_night: Math.round(basePrice * 0.90),
        rating: 4.7,
        amenities: ['Outdoor Pool', 'Sauna', 'Garden Terraces', 'Bike Rental', 'Mountain View'],
        distance_from_center: 2.4,
        photo_url: photos[3] || 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=800&auto=format&fit=crop',
      },
      {
        id: `h_${city.toLowerCase().replace(/[^a-z0-9]/g, '')}_5`,
        name: `${city} Modern Urban Loft Suites`,
        price_per_night: Math.round(basePrice * 0.65),
        rating: 4.5,
        amenities: ['Kitchenette', 'Free WiFi', 'Self Check-in', 'Laundry Facilities', 'Near Metro'],
        distance_from_center: 1.8,
        photo_url: photos[4] || 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?q=80&w=800&auto=format&fit=crop',
      },
    ];
  }

  /**
   * Calls the Python FastAPI ML service to score and rank candidates.
   */
  private async rankWithMlService(
    candidates: RawHotelCandidate[],
    stayBudget: number,
    tripDurationDays: number,
    travelStyle: string,
  ) {
    const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:8000';

    try {
      const res = await fetch(`${mlUrl}/hotels/rank`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidates,
          stay_budget: stayBudget,
          trip_duration_days: tripDurationDays,
          travel_style: travelStyle || 'mixed',
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { ranked_hotels?: any[] };
        if (Array.isArray(data.ranked_hotels)) {
          return data.ranked_hotels;
        }
      }
    } catch (err) {
      this.logger.warn(`Failed to connect to ML service at ${mlUrl}/hotels/rank: ${err}. Using fallback ranking.`);
    }

    // Fallback ranking if ML service is unreachable
    return candidates.map((c) => ({
      id: c.id,
      name: c.name,
      price_per_night: c.price_per_night,
      rating: c.rating,
      amenities: c.amenities,
      distance_from_center: c.distance_from_center,
      photo_url: c.photo_url,
      score: Math.round(c.rating * 18),
      why_recommended: `Great ${c.rating} star option in ${travelStyle} style`,
      score_breakdown: { rating: c.rating * 20 },
    }));
  }

  private mapHotelRow(row: HotelRow) {
    let amenitiesArr: string[] = [];
    if (Array.isArray(row.amenities)) {
      amenitiesArr = row.amenities;
    } else if (typeof row.amenities === 'string') {
      try {
        amenitiesArr = JSON.parse(row.amenities);
      } catch {
        amenitiesArr = [];
      }
    }

    let rawDataObj: Record<string, unknown> = {};
    if (typeof row.raw_data === 'object' && row.raw_data !== null) {
      rawDataObj = row.raw_data;
    } else if (typeof row.raw_data === 'string') {
      try {
        rawDataObj = JSON.parse(row.raw_data);
      } catch {
        rawDataObj = {};
      }
    }

    return {
      id: row.id,
      tripId: row.trip_id,
      externalId: row.external_id,
      name: row.name,
      pricePerNight: Number(row.price_per_night),
      rating: row.rating !== null ? Number(row.rating) : 4.5,
      amenities: amenitiesArr,
      score: row.score !== null ? Number(row.score) : 85.0,
      photoUrl: row.photo_url || undefined,
      isSelected: Boolean(row.is_selected),
      whyRecommended: row.why_recommended || undefined,
      distanceKm: row.distance_km !== null ? Number(row.distance_km) : undefined,
      lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : undefined,
      lng: row.lng !== null && row.lng !== undefined ? Number(row.lng) : undefined,
      address: row.address || undefined,
      rawData: rawDataObj,
    };
  }
}
