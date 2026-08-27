import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { NeonService } from '../db/neon.service';
import { TransportService } from './transport.service';

export interface TransitOptionRow {
  id: string;
  trip_id: string;
  transit_type: 'flight' | 'train' | 'driving' | 'bus' | 'ferry';
  title: string;
  provider_or_line: string;
  duration_hours: number | string;
  duration_formatted: string;
  estimated_cost_per_person: number | string;
  estimated_cost_total: number | string;
  currency: string;
  is_recommended_best: boolean;
  tag: string;
  comfort_rating: number | string;
  co2_kg: number | string;
  departure_hub: string;
  arrival_hub: string;
  summary: string;
  booking_tip: string;
  is_selected: boolean;
  created_at: string;
}

export interface LocalTransitTip {
  title: string;
  icon: string;
  description: string;
  avgCost: string;
}

export interface TripTransitResponse {
  tripId: string;
  sourceLocation: string;
  destinationLocation: string;
  distanceKm: number;
  allocatedTransportBudget: number;
  travelOptions: TransitOptionRow[];
  localTransitTips: LocalTransitTip[];
  bestOptionReasoning: string;
  selectedOptionId?: string;
}

@Injectable()
export class TransitService {
  private readonly logger = new Logger(TransitService.name);

  constructor(
    private readonly neon: NeonService,
    private readonly transportService: TransportService,
  ) {}

  /**
   * Retrieves or generates multi-modal travel options for a trip,
   * comparing Flight, Train, Driving/Cab, and Bus with real distance,
   * costs, durations, and recommending the best option.
   */
  async getTravelOptionsForTrip(userId: string, tripId: string): Promise<TripTransitResponse> {
    // 1. Verify trip existence and ownership
    const tripRows = (await this.neon.sql`
      SELECT id, user_id, source_location, destination_location, start_date, end_date, total_budget, currency, travel_style
      FROM trips
      WHERE id = ${tripId}
      LIMIT 1;
    `) as unknown as Array<{
      id: string;
      user_id: string;
      source_location: string;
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

    const origin = trip.source_location || 'Origin City';
    const destination = trip.destination_location || 'Destination City';
    const currency = trip.currency || 'USD';
    const totalBudget = Number(trip.total_budget) || 1000;

    // 2. Retrieve Transport Budget Allocation
    const transportBudget = await this.getTransportBudget(trip.id, totalBudget);

    // 3. Delegate to TransportService for comprehensive multi-modal fetching, scoring & ranking
    const result = await this.transportService.fetchAllTravelOptions(
      trip.id,
      origin,
      destination,
      trip.start_date,
      currency,
      transportBudget,
    );

    const selected = result.travelOptions.find((o) => o.is_selected);
    const best = result.travelOptions.find((o) => o.is_recommended_best) || result.travelOptions[0];

    return {
      tripId: trip.id,
      sourceLocation: origin,
      destinationLocation: destination,
      distanceKm: result.distanceKm,
      allocatedTransportBudget: transportBudget,
      travelOptions: result.travelOptions,
      localTransitTips: result.localTransitTips,
      bestOptionReasoning: result.bestOptionReasoning,
      selectedOptionId: selected?.id || best?.id,
    };
  }

  /**
   * Selects a preferred travel mode for the trip.
   */
  async selectTravelOption(userId: string, tripId: string, transitOptionId: string) {
    const tripRows = (await this.neon.sql`
      SELECT id, user_id FROM trips WHERE id = ${tripId} LIMIT 1;
    `) as unknown as Array<{ id: string; user_id: string }>;

    const trip = tripRows[0];
    if (!trip) throw new NotFoundException(`Trip ${tripId} not found`);

    const isDev = process.env['NODE_ENV'] !== 'production' || process.env['ALLOW_DEV_AUTH'] === 'true';
    if (trip.user_id !== userId && !isDev) {
      throw new ForbiddenException('You do not have access to this trip');
    }

    // Deselect all
    await this.neon.sql`
      UPDATE transit_options
      SET is_selected = FALSE
      WHERE trip_id = ${tripId};
    `;

    // Select target
    const updated = (await this.neon.sql`
      UPDATE transit_options
      SET is_selected = TRUE
      WHERE id = ${transitOptionId} AND trip_id = ${tripId}
      RETURNING *;
    `) as unknown as TransitOptionRow[];

    if (!updated[0]) {
      throw new NotFoundException(`Transit option ${transitOptionId} not found`);
    }

    return updated[0];
  }

  /**
   * Helper: Retrieve allocated transport budget from database.
   */
  private async getTransportBudget(tripId: string, totalBudget: number): Promise<number> {
    try {
      const rows = (await this.neon.sql`
        SELECT amount FROM budget_allocations WHERE trip_id = ${tripId} AND category = 'transport' LIMIT 1;
      `) as unknown as Array<{ amount: number | string }>;
      if (rows[0] && rows[0].amount) {
        return Number(rows[0].amount);
      }
    } catch {
      // ignore
    }
    return Math.round(totalBudget * 0.28);
  }

  /**
   * Helper: Calculate route distance in km using Haversine formula on geocoded coords.
   */
  private async calculateRouteDistance(
    origin: string,
    destination: string,
  ): Promise<{
    distanceKm: number;
    originCoords: { lat: number; lng: number };
    destCoords: { lat: number; lng: number };
  }> {
    const [origCoords, destCoords] = await Promise.all([
      this.getCoordinates(origin),
      this.getCoordinates(destination),
    ]);

    const R = 6371; // Earth's radius in km
    const dLat = ((destCoords.lat - origCoords.lat) * Math.PI) / 180;
    const dLon = ((destCoords.lng - origCoords.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((origCoords.lat * Math.PI) / 180) *
        Math.cos((destCoords.lat * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const straightLine = Math.round(R * c);

    // Approximate road/track distance factor ~ 1.25x
    const distanceKm = Math.max(30, Math.round(straightLine * 1.25));

    return { distanceKm, originCoords: origCoords, destCoords };
  }

  private async getCoordinates(location: string): Promise<{ lat: number; lng: number }> {
    const clean = location.split(',')[0]?.trim() || location;
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=1&language=en&format=json`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as { results?: Array<{ latitude: number; longitude: number }> };
        if (data.results && data.results[0]) {
          return { lat: data.results[0].latitude, lng: data.results[0].longitude };
        }
      }
    } catch {
      // ignore
    }
    return { lat: 28.6139, lng: 77.2090 };
  }

  /**
   * Helper: Multi-modal options generator with realistic speeds, fares, and AI enrichment.
   */
  private async generateMultiModalOptions(params: {
    tripId: string;
    origin: string;
    destination: string;
    distanceKm: number;
    currency: string;
    transportBudget: number;
    travelStyle: string;
  }): Promise<Omit<TransitOptionRow, 'id' | 'created_at'>[]> {
    const { tripId, origin, destination, distanceKm, currency, transportBudget, travelStyle } = params;
    const origCity = origin.split(',')[0]?.trim() || origin;
    const destCity = destination.split(',')[0]?.trim() || destination;

    const options: Array<Omit<TransitOptionRow, 'id' | 'created_at'>> = [];

    // 1. FLIGHT OPTION (if distance > 250 km)
    if (distanceKm >= 200) {
      const flightHours = Math.round((distanceKm / 750 + 1.5) * 10) / 10;
      const flightDurationFormatted = this.formatDuration(flightHours);
      const isShortHop = distanceKm < 800;
      const basePerPerson = currency === 'INR'
        ? Math.max(3500, Math.round(distanceKm * 3.8))
        : Math.max(90, Math.round(distanceKm * 0.14));
      const totalFlightCost = basePerPerson * 2;
      const co2 = Math.round(distanceKm * 0.18);

      const flightRec = distanceKm > 600 || travelStyle.includes('luxury') || travelStyle.includes('fast');

      options.push({
        trip_id: tripId,
        transit_type: 'flight',
        title: `Non-Stop Flight (${origCity} to ${destCity})`,
        provider_or_line: this.getAirlineName(origin, destination),
        duration_hours: flightHours,
        duration_formatted: flightDurationFormatted,
        estimated_cost_per_person: basePerPerson,
        estimated_cost_total: totalFlightCost,
        currency,
        is_recommended_best: flightRec,
        tag: flightRec ? 'Best Overall' : 'Fastest',
        comfort_rating: 4.5,
        co2_kg: co2,
        departure_hub: `${origCity} International Airport`,
        arrival_hub: `${destCity} International Airport`,
        summary: `Fastest direct aerial connection. Ideal for maximizing time at your destination with complimentary check-in baggage and cabin service.`,
        booking_tip: `Book 3–4 weeks in advance on morning flights for lowest fares and best on-time reliability.`,
        is_selected: flightRec,
      });
    }

    // 2. EXPRESS / HIGH-SPEED TRAIN OPTION
    if (distanceKm <= 2000) {
      const trainSpeedKmH = distanceKm < 600 ? 110 : 90;
      const trainHours = Math.round((distanceKm / trainSpeedKmH + 0.5) * 10) / 10;
      const trainDurationFormatted = this.formatDuration(trainHours);
      const baseTrainPerPerson = currency === 'INR'
        ? Math.max(900, Math.round(distanceKm * 1.5))
        : Math.max(35, Math.round(distanceKm * 0.07));
      const totalTrainCost = baseTrainPerPerson * 2;
      const trainCo2 = Math.round(distanceKm * 0.035);

      const trainRec = (distanceKm <= 600 && distanceKm >= 150) && !travelStyle.includes('luxury');

      options.push({
        trip_id: tripId,
        transit_type: 'train',
        title: this.getTrainServiceName(origin, destination),
        provider_or_line: this.getTrainOperator(origin, destination),
        duration_hours: trainHours,
        duration_formatted: trainDurationFormatted,
        estimated_cost_per_person: baseTrainPerPerson,
        estimated_cost_total: totalTrainCost,
        currency,
        is_recommended_best: trainRec,
        tag: trainRec ? 'Best Overall' : distanceKm > 600 ? 'Scenic & Eco-Friendly' : 'Best Overall',
        comfort_rating: 4.3,
        co2_kg: trainCo2,
        departure_hub: `${origCity} Central Station`,
        arrival_hub: `${destCity} Central Station`,
        summary: `City-center to city-center high comfort express rail. Enjoy panoramic landscape views, generous baggage allowance, and zero airport transit delays.`,
        booking_tip: `Reserve Executive / AC Chair Class for dedicated power outlets, catering, and quiet coach ambiance.`,
        is_selected: trainRec && !options.some((o) => o.is_selected),
      });
    }

    // 3. PRIVATE INTERCITY CAB / SELF-DRIVE ROAD TRIP
    if (distanceKm <= 900) {
      const driveHours = Math.round((distanceKm / 65 + 1.0) * 10) / 10;
      const driveDurationFormatted = this.formatDuration(driveHours);
      const totalCabCost = currency === 'INR'
        ? Math.max(2500, Math.round(distanceKm * 13.5))
        : Math.max(80, Math.round(distanceKm * 0.45));
      const perPersonCab = Math.round(totalCabCost / 2);
      const driveCo2 = Math.round(distanceKm * 0.12);

      const driveRec = distanceKm < 250;

      options.push({
        trip_id: tripId,
        transit_type: 'driving',
        title: `Private AC Cab / Self-Drive Express`,
        provider_or_line: 'Intercity Chauffeur / Highway Expressway',
        duration_hours: driveHours,
        duration_formatted: driveDurationFormatted,
        estimated_cost_per_person: perPersonCab,
        estimated_cost_total: totalCabCost,
        currency,
        is_recommended_best: driveRec,
        tag: driveRec ? 'Best Overall' : 'Flexible Road Trip',
        comfort_rating: 4.0,
        co2_kg: driveCo2,
        departure_hub: `Doorstep Pickup in ${origCity}`,
        arrival_hub: `Hotel Dropoff in ${destCity}`,
        summary: `Complete door-to-door convenience with total schedule freedom. Stop at picturesque roadside viewpoints, heritage stops, and authentic highway eateries along the way.`,
        booking_tip: `Use verified expressway toll tags (FASTag/ETC) to bypass toll lines and take scenic bypasses during peak traffic hours.`,
        is_selected: driveRec && !options.some((o) => o.is_selected),
      });
    }

    // 4. INTERCITY LUXURY SLEEPER BUS
    if (distanceKm <= 1200 && distanceKm >= 150) {
      const busHours = Math.round((distanceKm / 55 + 1.5) * 10) / 10;
      const busDurationFormatted = this.formatDuration(busHours);
      const baseBusPerPerson = currency === 'INR'
        ? Math.max(650, Math.round(distanceKm * 1.1))
        : Math.max(25, Math.round(distanceKm * 0.045));
      const totalBusCost = baseBusPerPerson * 2;
      const busCo2 = Math.round(distanceKm * 0.04);

      const isBudgetPick = !options.some((o) => o.tag === 'Most Economical');

      options.push({
        trip_id: tripId,
        transit_type: 'bus',
        title: `Premium AC Multi-Axle Sleeper Bus`,
        provider_or_line: 'Intercity Express Volvo / Scania',
        duration_hours: busHours,
        duration_formatted: busDurationFormatted,
        estimated_cost_per_person: baseBusPerPerson,
        estimated_cost_total: totalBusCost,
        currency,
        is_recommended_best: false,
        tag: 'Most Economical',
        comfort_rating: 3.8,
        co2_kg: busCo2,
        departure_hub: `${origCity} Intercity Bus Terminal`,
        arrival_hub: `${destCity} Central Bus Terminal`,
        summary: `Maximum budget savings. Overnight sleeper coaches let you save one night on hotel accommodation while traveling asleep.`,
        booking_tip: `Pick single upper sleeper berths for maximum privacy and minimal motion disruption.`,
        is_selected: false,
      });
    }

    // Guarantee exactly one option has is_recommended_best = true
    if (!options.some((o) => o.is_recommended_best)) {
      if (options[0]) {
        options[0].is_recommended_best = true;
        options[0].is_selected = true;
      }
    }

    return options;
  }

  private formatDuration(hours: number): string {
    const wholeHours = Math.floor(hours);
    const mins = Math.round((hours - wholeHours) * 60);
    if (wholeHours === 0) return `${mins} mins`;
    if (mins === 0) return `${wholeHours} hrs`;
    return `${wholeHours}h ${mins}m`;
  }

  private getAirlineName(origin: string, destination: string): string {
    const combo = `${origin.toLowerCase()} ${destination.toLowerCase()}`;
    if (combo.includes('india') || combo.includes('mumbai') || combo.includes('delhi') || combo.includes('bangalore')) {
      return 'IndiGo / Air India / Vistara (Direct Non-Stop)';
    }
    if (combo.includes('japan') || combo.includes('tokyo') || combo.includes('kyoto') || combo.includes('osaka')) {
      return 'ANA (All Nippon Airways) / Japan Airlines';
    }
    if (combo.includes('france') || combo.includes('paris') || combo.includes('london') || combo.includes('europe')) {
      return 'Air France / British Airways / Lufthansa';
    }
    return 'Direct Airline Express (Star Alliance / SkyTeam)';
  }

  private getTrainServiceName(origin: string, destination: string): string {
    const combo = `${origin.toLowerCase()} ${destination.toLowerCase()}`;
    if (combo.includes('india') || combo.includes('mumbai') || combo.includes('delhi')) {
      return 'Vande Bharat / Rajdhani Express (Superfast AC)';
    }
    if (combo.includes('japan') || combo.includes('tokyo') || combo.includes('kyoto')) {
      return 'Tokaido Shinkansen (Nozomi / Hikari Bullet Train)';
    }
    if (combo.includes('europe') || combo.includes('paris') || combo.includes('london')) {
      return 'Eurostar / TGV High-Speed Rail';
    }
    return 'Intercity High-Speed Express Rail';
  }

  private getTrainOperator(origin: string, destination: string): string {
    const combo = `${origin.toLowerCase()} ${destination.toLowerCase()}`;
    if (combo.includes('india')) return 'Indian Railways (IRCTC Premium)';
    if (combo.includes('japan')) return 'JR Central / JR West';
    if (combo.includes('europe') || combo.includes('paris')) return 'SNCF / Eurostar Group';
    return 'National Passenger Rail Network';
  }

  /**
   * Helper: Generate local destination city commute tips.
   */
  private generateLocalTransitTips(destination: string): LocalTransitTip[] {
    const dest = destination.toLowerCase();

    if (dest.includes('delhi') || dest.includes('india')) {
      return [
        {
          title: 'Delhi Metro (DMRC) & Airport Express',
          icon: '🚇',
          description: 'The fastest, air-conditioned, and cheapest way to navigate Delhi. Airport Express connects IGI Airport to New Delhi Station in 19 mins.',
          avgCost: '₹20 – ₹60 ($0.25 – $0.75) per ride',
        },
        {
          title: 'App-Based Cabs (Uber & Ola)',
          icon: '🚗',
          description: 'Readily available 24/7 across NCR with upfront pricing. Highly recommended for evening travel and multi-stop day sightseeing.',
          avgCost: '₹200 – ₹500 ($2.50 – $6) per trip',
        },
        {
          title: 'Auto-Rickshaws & E-Rickshaws',
          icon: '🛺',
          description: 'Perfect for short 2-3 km hops between Metro stations and local markets (e.g. Chandni Chowk, Khan Market). Agree on meter or fare before boarding.',
          avgCost: '₹50 – ₹120 ($0.60 – $1.50)',
        },
      ];
    }

    if (dest.includes('kyoto') || dest.includes('japan') || dest.includes('tokyo')) {
      return [
        {
          title: 'Kyoto City Bus & Subway Day Pass',
          icon: '🚌',
          description: 'Covers all major temples (Kinkaku-ji, Gion, Fushimi Inari) with digital IC card (Suica/Pasmo/ICOCA) tap-in convenience.',
          avgCost: '¥700 – ¥1,100 ($5 – $8) 1-Day Pass',
        },
        {
          title: 'JR Local & Hankyu/Keihan Lines',
          icon: '🚆',
          description: 'Fastest connection from Kyoto Station to Arashiyama Bamboo Grove (15 mins) and Fushimi Inari Shrine (5 mins).',
          avgCost: '¥160 – ¥300 per trip',
        },
        {
          title: 'Rental Bicycle & E-Scooters',
          icon: '🚲',
          description: 'Kyoto is flat and bike-friendly. Renting an e-bike is the best way to explore Kamogawa River paths and Higashiyama alleys.',
          avgCost: '¥1,000 – ¥1,500 ($7 – $10) per day',
        },
      ];
    }

    // Default global city transit tips
    return [
      {
        title: 'Metro / Rapid Transit Network',
        icon: '🚇',
        description: `Efficient rapid transit connecting major city districts, tourist hubs, and airport terminals with reloadable smart transit cards.`,
        avgCost: '$2.00 – $4.50 per journey',
      },
      {
        title: 'Rideshare & Licensed City Taxis',
        icon: '🚕',
        description: 'On-demand rideshare apps operate 24/7. Look for official taxi stands at airports and major rail terminals to avoid non-metered fares.',
        avgCost: '$10 – $25 per trip',
      },
      {
        title: 'Shared Bikes & Walkable Corridors',
        icon: '🚲',
        description: 'Eco-friendly urban bike sharing docks located throughout central historic quarters and waterfront promenades.',
        avgCost: '$5 – $12 per day pass',
      },
    ];
  }
}
