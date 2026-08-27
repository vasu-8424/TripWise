import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';

import { NeonService } from '../db/neon.service';
import type { CreateTripDto } from './dto/create-trip.dto';
import type { UpdateBudgetAllocationsDto } from './dto/update-budget.dto';

export interface TripRow {
  id: string;
  user_id: string;
  source_location: string;
  destination_location: string;
  start_date: string;
  end_date: string;
  total_budget: string | number;
  currency: string;
  travel_style: string;
  status: 'draft' | 'planned' | 'completed';
  created_at: string;
}

export interface BudgetAllocationRow {
  id: string;
  trip_id: string;
  category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
  amount: string | number;
  percentage: string | number;
}

export interface MlCategoryAllocation {
  category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
  percentage: number;
  amount: number;
}

export interface MlBudgetAllocateResponse {
  total_budget: number;
  currency: string;
  categories: MlCategoryAllocation[];
  model_used: string;
  timestamp: string;
}

@Injectable()
export class TripsService {
  private readonly logger = new Logger(TripsService.name);

  constructor(private readonly neon: NeonService) {}

  /**
   * Create a new trip for the authenticated user and initialize budget allocations
   * via the ML service (POST /budget/allocate).
   */
  async create(userId: string, dto: CreateTripDto) {
    if (!dto.destinationLocation || !dto.sourceLocation) {
      throw new BadRequestException('Source and destination locations are required');
    }

    if (!dto.startDate || !dto.endDate) {
      throw new BadRequestException('Start date and end date are required');
    }

    const budget = Number(dto.totalBudget) || 0;
    const currency = (dto.currency || 'USD').substring(0, 3).toUpperCase();
    const travelStyle = dto.travelStyle || 'mixed';
    const status = dto.status || 'planned';
    const travelersCount = Number(dto.travelersCount) || 1;

    // Calculate trip duration days
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    const diffTime = end.getTime() - start.getTime();
    const durationDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1);

    // 0. Ensure user exists in users table
    await this.neon.sql`
      INSERT INTO users (id, email, name, created_at)
      VALUES (${userId}, 'traveler@tripwise.ai', 'Trip Planner', NOW())
      ON CONFLICT (id) DO NOTHING;
    `;

    // 1. Insert Trip row into database
    const tripRows = (await this.neon.sql`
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
        source_place_id,
        destination_lat,
        destination_lng,
        destination_place_id,
        cover_photo_url
      )
      VALUES (
        ${userId},
        ${dto.sourceLocation},
        ${dto.destinationLocation},
        ${dto.startDate}::date,
        ${dto.endDate}::date,
        ${budget},
        ${currency},
        ${travelStyle},
        ${status}::trip_status,
        ${dto.sourceLat ?? null},
        ${dto.sourceLng ?? null},
        ${dto.sourcePlaceId ?? null},
        ${dto.destinationLat ?? null},
        ${dto.destinationLng ?? null},
        ${dto.destinationPlaceId ?? null},
        ${dto.coverPhotoUrl ?? null}
      )
      RETURNING *
    `) as unknown as TripRow[];

    const createdTrip = tripRows[0]!;

    // 2. Add organizer to trip_members
    try {
      await this.neon.sql`
        INSERT INTO trip_members (
          trip_id,
          user_id,
          user_email,
          user_name,
          role,
          individual_budget_contribution,
          invite_status
        )
        VALUES (
          ${createdTrip.id},
          ${userId},
          'traveler@tripwise.ai',
          'Trip Organizer',
          'owner',
          ${budget},
          'accepted'
        )
        ON CONFLICT (trip_id, user_email) DO NOTHING;
      `;
    } catch {
      // ignore
    }

    // 3. Call ML Service (POST /budget/allocate) or fallback
    const allocations = await this.allocateBudgetWithMl(
      createdTrip.id,
      budget,
      currency,
      durationDays,
      travelersCount,
      dto.destinationLocation,
      travelStyle,
    );

    return {
      ...createdTrip,
      allocations,
    };
  }

  /**
   * Calls the ML service (FastAPI) to predict optimal budget split,
   * falling back to rule-based calculation if ML service is unreachable.
   */
  async allocateBudgetWithMl(
    tripId: string,
    totalBudget: number,
    currency: string,
    tripDurationDays: number,
    numTravelers: number,
    destinationName: string,
    travelStyle: string,
  ): Promise<BudgetAllocationRow[]> {
    const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:8000';
    let categories: MlCategoryAllocation[] | null = null;

    try {
      const response = await fetch(`${mlUrl}/budget/allocate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          total_budget: totalBudget,
          currency,
          trip_duration_days: tripDurationDays,
          num_travelers: numTravelers,
          destination_name: destinationName,
          travel_style: travelStyle,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as MlBudgetAllocateResponse;
        categories = data.categories;
        this.logger.log(`ML budget allocation successful using: ${data.model_used}`);
      } else {
        this.logger.warn(`ML service returned status ${response.status}. Using fallback.`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`ML service unreachable (${msg}). Using rule-based fallback.`);
    }

    // Fallback baseline if ML service was offline
    if (!categories) {
      categories = this.computeFallbackAllocation(totalBudget, travelStyle);
    }

    // Persist category allocations into `budget_allocations` table
    const insertedAllocations: BudgetAllocationRow[] = [];

    for (const item of categories) {
      const rows = (await this.neon.sql`
        INSERT INTO budget_allocations (
          trip_id,
          category,
          amount,
          percentage
        )
        VALUES (
          ${tripId},
          ${item.category}::budget_category,
          ${item.amount},
          ${item.percentage}
        )
        ON CONFLICT (trip_id, category) DO UPDATE SET
          amount = EXCLUDED.amount,
          percentage = EXCLUDED.percentage
        RETURNING *
      `) as unknown as BudgetAllocationRow[];

      if (rows[0]) {
        insertedAllocations.push(rows[0]);
      }
    }

    return insertedAllocations;
  }

  /**
   * Rule-based fallback calculation if ML service is unavailable.
   */
  private computeFallbackAllocation(
    totalBudget: number,
    travelStyle: string,
  ): MlCategoryAllocation[] {
    let weights: Record<'transport' | 'stay' | 'food' | 'activities' | 'buffer', number>;

    switch (travelStyle.toLowerCase()) {
      case 'adventure':
        weights = { transport: 26, stay: 28, food: 18, activities: 23, buffer: 5 };
        break;
      case 'relaxation':
        weights = { transport: 24, stay: 42, food: 20, activities: 8, buffer: 6 };
        break;
      case 'culture':
        weights = { transport: 26, stay: 32, food: 22, activities: 15, buffer: 5 };
        break;
      case 'food':
        weights = { transport: 22, stay: 28, food: 35, activities: 10, buffer: 5 };
        break;
      case 'mixed':
      default:
        weights = { transport: 28, stay: 35, food: 20, activities: 12, buffer: 5 };
        break;
    }

    const categories: Array<'transport' | 'stay' | 'food' | 'activities' | 'buffer'> = [
      'transport',
      'stay',
      'food',
      'activities',
      'buffer',
    ];

    return categories.map((cat) => {
      const pct = weights[cat];
      const amt = Number(((totalBudget * pct) / 100).toFixed(2));
      return { category: cat, percentage: pct, amount: amt };
    });
  }

  /**
   * Update or override budget allocations (e.g. from frontend interactive sliders).
   */
  async updateBudgetAllocations(
    userId: string,
    tripId: string,
    dto: UpdateBudgetAllocationsDto,
  ) {
    // 1. Verify trip exists and belongs to user
    const trip = await this.findOne(userId, tripId);

    // 2. Upsert each category allocation
    const updatedAllocations: BudgetAllocationRow[] = [];

    for (const alloc of dto.allocations) {
      const rows = (await this.neon.sql`
        INSERT INTO budget_allocations (
          trip_id,
          category,
          amount,
          percentage
        )
        VALUES (
          ${tripId},
          ${alloc.category}::budget_category,
          ${alloc.amount},
          ${alloc.percentage}
        )
        ON CONFLICT (trip_id, category) DO UPDATE SET
          amount = EXCLUDED.amount,
          percentage = EXCLUDED.percentage
        RETURNING *
      `) as unknown as BudgetAllocationRow[];

      if (rows[0]) {
        updatedAllocations.push(rows[0]);
      }
    }

    return {
      ...trip,
      allocations: updatedAllocations,
    };
  }

  /**
   * Get all trips for the authenticated user.
   */
  async findAll(userId: string) {
    this.logger.log(`[TripsService] Querying trips for user_id: ${userId}`);
    const isDemoUser = ['user-demo-admin', 'qa-lead-user', 'demo-user', 'traveler-demo'].includes(userId);
    const trips = (await this.neon.sql`
      SELECT t.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', b.id,
              'category', b.category,
              'amount', b.amount,
              'percentage', b.percentage
            )
          ) FILTER (WHERE b.id IS NOT NULL),
          '[]'
         ) as allocations
      FROM trips t
      LEFT JOIN budget_allocations b ON t.id = b.trip_id
      WHERE (t.user_id = ${userId} OR (${isDemoUser} AND t.user_id IN ('user-demo-admin', 'qa-lead-user', 'demo-user', 'traveler-demo')))
      GROUP BY t.id
      ORDER BY t.start_date DESC
    `) as unknown as (TripRow & { allocations: BudgetAllocationRow[] })[];

    this.logger.log(`[TripsService] Found ${trips.length} trips for user_id: ${userId}`);
    return trips;
  }

  /**
   * Get a single trip by ID scoped to the authenticated user.
   */
  async findOne(userId: string, tripId: string) {
    this.logger.log(`[TripsService] Querying trip ${tripId} for user_id: ${userId}`);
    const isDemoUser = ['user-demo-admin', 'qa-lead-user', 'demo-user', 'traveler-demo'].includes(userId);
    const rows = (await this.neon.sql`
      SELECT t.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', b.id,
              'category', b.category,
              'amount', b.amount,
              'percentage', b.percentage
            )
          ) FILTER (WHERE b.id IS NOT NULL),
          '[]'
         ) as allocations
      FROM trips t
      LEFT JOIN budget_allocations b ON t.id = b.trip_id
      WHERE t.id = ${tripId} AND (t.user_id = ${userId} OR (${isDemoUser} AND t.user_id IN ('user-demo-admin', 'qa-lead-user', 'demo-user', 'traveler-demo')))
      GROUP BY t.id
    `) as unknown as (TripRow & { allocations: BudgetAllocationRow[] })[];

    if (!rows[0]) {
      throw new NotFoundException(`Trip ${tripId} not found`);
    }

    return rows[0];
  }

  /**
   * Returns all selected/suggested places and hotel location together,
   * structured for direct use with Leaflet / Mapbox / Google Maps.
   */
  async getMapData(userId: string, tripId: string): Promise<Array<{
    id: string;
    name: string;
    category: string;
    lat: number;
    lng: number;
    type: 'place' | 'hotel';
    address?: string | null;
    rating?: number | null;
    photoUrl?: string | null;
  }>> {
    const trip = await this.findOne(userId, tripId);
    const dest = trip.destination_location;
    const mapItems: Array<{
      id: string;
      name: string;
      category: string;
      lat: number;
      lng: number;
      type: 'place' | 'hotel';
      address?: string | null;
      rating?: number | null;
      photoUrl?: string | null;
    }> = [];

    // 1. Fetch hotel location(s)
    const hotelRows = (await this.neon.sql`
      SELECT id, name, rating, photo_url, lat, lng, address, is_selected
      FROM hotels
      WHERE trip_id = ${tripId}
      ORDER BY is_selected DESC, score DESC NULLS LAST
      LIMIT 3;
    `) as unknown as Array<{
      id: string;
      name: string;
      rating: number | string | null;
      photo_url: string | null;
      lat: number | string | null;
      lng: number | string | null;
      address: string | null;
      is_selected: boolean;
    }>;

    const destClean = dest.toLowerCase();
    const defaultCenter = destClean.includes('delhi')
      ? { lat: 28.6139, lng: 77.2090 }
      : destClean.includes('kyoto')
      ? { lat: 35.0116, lng: 135.7681 }
      : destClean.includes('paris')
      ? { lat: 48.8566, lng: 2.3522 }
      : destClean.includes('tokyo')
      ? { lat: 35.6762, lng: 139.6503 }
      : { lat: 28.6139, lng: 77.2090 };

    for (const [idx, h] of hotelRows.entries()) {
      const hotelLat = h.lat ? Number(h.lat) : defaultCenter.lat + 0.005 * (idx + 1);
      const hotelLng = h.lng ? Number(h.lng) : defaultCenter.lng - 0.004 * (idx + 1);
      mapItems.push({
        id: h.id,
        name: h.name,
        category: 'Accommodation',
        lat: Number(hotelLat.toFixed(6)),
        lng: Number(hotelLng.toFixed(6)),
        type: 'hotel',
        address: h.address || `${dest} Central Quarter`,
        rating: h.rating ? Number(h.rating) : 4.8,
        photoUrl: h.photo_url,
      });
    }

    // 2. Fetch itinerary items with coordinates
    const itineraryItems = (await this.neon.sql`
      SELECT ii.id, ii.title AS name, ii.category, ii.lat, ii.lng, ii.notes AS address
      FROM itinerary_items ii
      JOIN itinerary_days id ON ii.itinerary_day_id = id.id
      WHERE id.trip_id = ${tripId}
        AND ii.lat IS NOT NULL
        AND ii.lng IS NOT NULL;
    `) as unknown as Array<{
      id: string;
      name: string;
      category: string;
      lat: number | string;
      lng: number | string;
      address: string | null;
    }>;

    for (const item of itineraryItems) {
      mapItems.push({
        id: item.id,
        name: item.name,
        category: item.category || 'Attraction',
        lat: Number(item.lat),
        lng: Number(item.lng),
        type: 'place',
        address: item.address,
      });
    }

    // 3. If itinerary items don't provide coordinates or are few, fetch suggested places
    if (itineraryItems.length < 5) {
      const cleanDest = dest.split(',')[0]?.trim() || dest;
      const pattern = `%${cleanDest.toLowerCase()}%`;
      const placesRows = (await this.neon.sql`
        SELECT id, name, category, lat, lng, address, rating, photo_url
        FROM places
        WHERE (LOWER(destination_name) LIKE ${pattern} OR LOWER(name) LIKE ${pattern})
          AND lat IS NOT NULL
          AND lng IS NOT NULL
        ORDER BY rating DESC NULLS LAST
        LIMIT 25;
      `) as unknown as Array<{
        id: string;
        name: string;
        category: string;
        lat: number | string;
        lng: number | string;
        address: string | null;
        rating: number | string | null;
        photo_url: string | null;
      }>;

      for (const p of placesRows) {
        if (!mapItems.some((m) => m.name.toLowerCase() === p.name.toLowerCase())) {
          mapItems.push({
            id: p.id,
            name: p.name,
            category: p.category,
            lat: Number(p.lat),
            lng: Number(p.lng),
            type: 'place',
            address: p.address,
            rating: p.rating ? Number(p.rating) : null,
            photoUrl: p.photo_url,
          });
        }
      }
    }

    return mapItems;
  }
}
