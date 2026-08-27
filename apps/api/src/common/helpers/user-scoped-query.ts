import type { NeonQueryFunction } from '@neondatabase/serverless';

// ─── Row Types ────────────────────────────────────────────────────────────────
// Minimal row shapes returned from DB queries. Feature modules can extend these.

export interface TripRow {
  id: string;
  user_id: string;
  source_location: string;
  destination_location: string;
  start_date: string;
  end_date: string;
  total_budget: string;
  currency: string;
  travel_style: string | null;
  status: 'draft' | 'planned' | 'completed';
  created_at: string;
}

export interface BudgetAllocationRow {
  id: string;
  trip_id: string;
  category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
  amount: string;
  percentage: string;
}

export interface HotelRow {
  id: string;
  trip_id: string;
  external_id: string;
  name: string;
  price_per_night: string;
  rating: string | null;
  amenities: unknown[];
  score: string | null;
  raw_data: Record<string, unknown>;
}

export interface ItineraryDayRow {
  id: string;
  trip_id: string;
  day_number: number;
  date: string;
}

export interface ItineraryItemRow {
  id: string;
  itinerary_day_id: string;
  place_id: string;
  order_index: number;
  start_time: string | null;
  notes: string | null;
}

export interface ChatMessageRow {
  id: string;
  trip_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

// ─── Create DTOs ──────────────────────────────────────────────────────────────

export interface CreateTripInput {
  sourceLocation: string;
  destinationLocation: string;
  startDate: string;
  endDate: string;
  totalBudget: number;
  currency?: string;
  travelStyle?: string;
}

export interface UpsertBudgetAllocationInput {
  tripId: string;
  category: BudgetAllocationRow['category'];
  amount: number;
  percentage: number;
}

export interface UpsertHotelInput {
  tripId: string;
  externalId: string;
  name: string;
  pricePerNight: number;
  rating?: number;
  amenities?: unknown[];
  score?: number;
  rawData?: Record<string, unknown>;
}

export interface CreateChatMessageInput {
  tripId: string;
  role: 'user' | 'assistant';
  content: string;
}

// ─── UserScopedQuery ──────────────────────────────────────────────────────────

/**
 * The single entry point for all user-owned data access.
 *
 * Created via `NeonService.forUser(userId)` — never constructed directly in
 * feature code.
 *
 * Design contract:
 *  • Every method that reads user-owned rows enforces ownership in SQL
 *    (either `WHERE user_id = $n` or `INNER JOIN trips t … AND t.user_id = $n`).
 *  • Mutation methods (create/update/delete) verify ownership before writing.
 *  • The `places` table is public (no user_id); query it via `NeonService.sql`
 *    directly.
 *
 * Example usage in a controller:
 *   @Get()
 *   @UseGuards(NeonAuthGuard)
 *   @UseInterceptors(UserScopeInterceptor)
 *   getTrips(@UserQuery() q: UserScopedQuery) {
 *     return q.getTrips();
 *   }
 */
export class UserScopedQuery {
  constructor(
    private readonly sql: NeonQueryFunction<false, false>,
    public readonly userId: string,
  ) {}

  // ── Internal helper ────────────────────────────────────────────────────────

  /**
   * Execute a parameterized query.
   * Spreads params so they map to $1, $2, … in the query string.
   */
  private async run<T>(query: string, params: unknown[] = []): Promise<T[]> {
    // @neondatabase/serverless accepts sql(queryString, ...values)
    return (await (this.sql as unknown as (...args: unknown[]) => Promise<T[]>)(
      query,
      ...params,
    )) as T[];
  }

  // ── Trips ──────────────────────────────────────────────────────────────────

  /** All trips for the current user, newest first. */
  async getTrips(): Promise<TripRow[]> {
    return this.run<TripRow>(
      'SELECT * FROM trips WHERE user_id = $1 ORDER BY created_at DESC',
      [this.userId],
    );
  }

  /**
   * Single trip by id, asserting it belongs to the current user.
   * Returns `null` if not found or not owned by this user.
   */
  async getTripById(tripId: string): Promise<TripRow | null> {
    const rows = await this.run<TripRow>(
      'SELECT * FROM trips WHERE id = $1 AND user_id = $2',
      [tripId, this.userId],
    );
    return rows[0] ?? null;
  }

  /** Create a trip for the current user. Returns the new row. */
  async createTrip(input: CreateTripInput): Promise<TripRow> {
    const rows = await this.run<TripRow>(
      `INSERT INTO trips
         (user_id, source_location, destination_location,
          start_date, end_date, total_budget, currency, travel_style)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        this.userId,
        input.sourceLocation,
        input.destinationLocation,
        input.startDate,
        input.endDate,
        input.totalBudget,
        input.currency ?? 'USD',
        input.travelStyle ?? null,
      ],
    );
    return rows[0]!;
  }

  /**
   * Update a trip's status or travel_style.
   * Only updates if the trip belongs to this user.
   */
  async updateTripStatus(
    tripId: string,
    status: TripRow['status'],
  ): Promise<TripRow | null> {
    const rows = await this.run<TripRow>(
      `UPDATE trips SET status = $1
       WHERE id = $2 AND user_id = $3
       RETURNING *`,
      [status, tripId, this.userId],
    );
    return rows[0] ?? null;
  }

  /**
   * Delete a trip. Cascades to all child tables.
   * Returns true if a row was deleted, false if not found / not owned.
   */
  async deleteTripById(tripId: string): Promise<boolean> {
    const rows = await this.run<{ id: string }>(
      'DELETE FROM trips WHERE id = $1 AND user_id = $2 RETURNING id',
      [tripId, this.userId],
    );
    return rows.length > 0;
  }

  // ── Budget Allocations ─────────────────────────────────────────────────────

  /**
   * Budget allocations for a trip.
   * JOINs to trips to enforce user ownership — even if tripId is guessed,
   * the row won't be returned unless the trip belongs to this user.
   */
  async getBudgetAllocations(tripId: string): Promise<BudgetAllocationRow[]> {
    return this.run<BudgetAllocationRow>(
      `SELECT ba.*
       FROM budget_allocations ba
       INNER JOIN trips t ON t.id = ba.trip_id
       WHERE ba.trip_id = $1 AND t.user_id = $2`,
      [tripId, this.userId],
    );
  }

  /** Insert or update a budget allocation (upsert on trip_id + category). */
  async upsertBudgetAllocation(input: UpsertBudgetAllocationInput): Promise<BudgetAllocationRow> {
    // First verify trip ownership
    const trip = await this.getTripById(input.tripId);
    if (!trip) throw new Error(`Trip ${input.tripId} not found or not accessible`);

    const rows = await this.run<BudgetAllocationRow>(
      `INSERT INTO budget_allocations (trip_id, category, amount, percentage)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (trip_id, category)
       DO UPDATE SET amount = EXCLUDED.amount, percentage = EXCLUDED.percentage
       RETURNING *`,
      [input.tripId, input.category, input.amount, input.percentage],
    );
    return rows[0]!;
  }

  // ── Hotels ─────────────────────────────────────────────────────────────────

  /** Hotels for a trip, enforcing user ownership via JOIN. */
  async getHotels(tripId: string): Promise<HotelRow[]> {
    return this.run<HotelRow>(
      `SELECT h.*
       FROM hotels h
       INNER JOIN trips t ON t.id = h.trip_id
       WHERE h.trip_id = $1 AND t.user_id = $2
       ORDER BY h.score DESC NULLS LAST`,
      [tripId, this.userId],
    );
  }

  /** Insert or update a hotel (upsert on trip_id + external_id). */
  async upsertHotel(input: UpsertHotelInput): Promise<HotelRow> {
    const trip = await this.getTripById(input.tripId);
    if (!trip) throw new Error(`Trip ${input.tripId} not found or not accessible`);

    const rows = await this.run<HotelRow>(
      `INSERT INTO hotels
         (trip_id, external_id, name, price_per_night, rating, amenities, score, raw_data)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (trip_id, external_id)
       DO UPDATE SET
         name            = EXCLUDED.name,
         price_per_night = EXCLUDED.price_per_night,
         rating          = EXCLUDED.rating,
         amenities       = EXCLUDED.amenities,
         score           = EXCLUDED.score,
         raw_data        = EXCLUDED.raw_data
       RETURNING *`,
      [
        input.tripId,
        input.externalId,
        input.name,
        input.pricePerNight,
        input.rating ?? null,
        JSON.stringify(input.amenities ?? []),
        input.score ?? null,
        JSON.stringify(input.rawData ?? {}),
      ],
    );
    return rows[0]!;
  }

  // ── Itinerary Days ─────────────────────────────────────────────────────────

  /** Itinerary days for a trip, ordered by day number. */
  async getItineraryDays(tripId: string): Promise<ItineraryDayRow[]> {
    return this.run<ItineraryDayRow>(
      `SELECT iday.*
       FROM itinerary_days iday
       INNER JOIN trips t ON t.id = iday.trip_id
       WHERE iday.trip_id = $1 AND t.user_id = $2
       ORDER BY iday.day_number`,
      [tripId, this.userId],
    );
  }

  // ── Itinerary Items ────────────────────────────────────────────────────────

  /**
   * Itinerary items for a day.
   * Double-JOINs through itinerary_days → trips to enforce user ownership.
   */
  async getItineraryItems(dayId: string): Promise<ItineraryItemRow[]> {
    return this.run<ItineraryItemRow>(
      `SELECT ii.*
       FROM itinerary_items ii
       INNER JOIN itinerary_days iday ON iday.id = ii.itinerary_day_id
       INNER JOIN trips t             ON t.id    = iday.trip_id
       WHERE ii.itinerary_day_id = $1 AND t.user_id = $2
       ORDER BY ii.order_index`,
      [dayId, this.userId],
    );
  }

  // ── Chat Messages ──────────────────────────────────────────────────────────

  /** All messages for a trip conversation, oldest first. */
  async getChatMessages(tripId: string): Promise<ChatMessageRow[]> {
    return this.run<ChatMessageRow>(
      `SELECT cm.*
       FROM chat_messages cm
       INNER JOIN trips t ON t.id = cm.trip_id
       WHERE cm.trip_id = $1 AND t.user_id = $2
       ORDER BY cm.created_at`,
      [tripId, this.userId],
    );
  }

  /** Append a message to a trip's conversation. */
  async createChatMessage(input: CreateChatMessageInput): Promise<ChatMessageRow> {
    const trip = await this.getTripById(input.tripId);
    if (!trip) throw new Error(`Trip ${input.tripId} not found or not accessible`);

    const rows = await this.run<ChatMessageRow>(
      `INSERT INTO chat_messages (trip_id, role, content)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [input.tripId, input.role, input.content],
    );
    return rows[0]!;
  }
}
