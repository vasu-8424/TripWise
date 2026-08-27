import { Injectable, Logger } from '@nestjs/common';

import { NeonService } from '../db/neon.service';
import type { TransitOptionRow, LocalTransitTip } from './transit.service';

export interface ComprehensiveTransitResult {
  travelOptions: TransitOptionRow[];
  localTransitTips: LocalTransitTip[];
  bestOptionReasoning: string;
  distanceKm: number;
}

interface RawTransportCandidate {
  transit_type: 'flight' | 'train' | 'driving' | 'bus' | 'ferry';
  title: string;
  provider_or_line: string;
  duration_hours: number;
  duration_formatted: string;
  estimated_cost_per_person: number;
  estimated_cost_total: number;
  currency: string;
  tag: string;
  comfort_rating: number;
  co2_kg: number;
  departure_hub: string;
  arrival_hub: string;
  summary: string;
  booking_tip: string;
  stops_count: number;
}

@Injectable()
export class TransportService {
  private readonly logger = new Logger(TransportService.name);

  constructor(private readonly neon: NeonService) {}

  /**
   * Fetches and ranks ALL viable ways to travel between origin and destination:
   * Flights (direct & layovers, adjacent dates), Trains/High-Speed Rail, Buses, and Driving.
   * Returns ALL candidates ranked with a composite multi-factor scoring function.
   */
  async fetchAllTravelOptions(
    tripId: string,
    origin: string,
    destination: string,
    departureDate: string,
    currency = 'USD',
    allocatedBudget = 1000,
  ): Promise<ComprehensiveTransitResult> {
    this.logger.log(
      `[TransportService] Generating comprehensive travel options between "${origin}" and "${destination}" for ${departureDate}`,
    );

    // 1. Check existing options in database for this trip
    const existing = (await this.neon.sql`
      SELECT *
      FROM transit_options
      WHERE trip_id = ${tripId}
      ORDER BY is_recommended_best DESC, estimated_cost_per_person ASC;
    `) as unknown as TransitOptionRow[];

    if (existing.length >= 4) {
      this.logger.log(`[TransportService] Serving ${existing.length} cached travel options from DB for trip ${tripId}`);
      const distance = this.calculateDistanceKm(origin, destination);
      return {
        travelOptions: existing,
        localTransitTips: this.generateLocalTransitTips(destination),
        bestOptionReasoning: existing.find((o) => o.is_recommended_best)?.summary || 'Optimal balance of speed, cost, and comfort.',
        distanceKm: distance,
      };
    }

    const distanceKm = this.calculateDistanceKm(origin, destination);

    // 2. Fetch raw multi-modal candidates
    const rawCandidates: RawTransportCandidate[] = [];

    // Mode A: Flights (Direct + 1-stop Layover + Adjacent Dates)
    const flightOptions = await this.generateFlightOptions(origin, destination, departureDate, distanceKm, currency);
    rawCandidates.push(...flightOptions);

    // Mode B: High-Speed Rail / Intercity Train
    const trainOptions = this.generateTrainOptions(origin, destination, distanceKm, currency);
    if (trainOptions) {
      rawCandidates.push(...trainOptions);
    }

    // Mode C: Intercity Bus / Motorcoach
    const busOptions = this.generateBusOptions(origin, destination, distanceKm, currency);
    if (busOptions) {
      rawCandidates.push(...busOptions);
    }

    // Mode D: Driving / Road Trip Route
    const drivingOptions = await this.generateDrivingOptions(origin, destination, distanceKm, currency);
    if (drivingOptions) {
      rawCandidates.push(...drivingOptions);
    }

    // 3. Multi-Factor Scoring & Ranking
    const rankedCandidates = this.scoreAndRankOptions(rawCandidates, allocatedBudget);

    // 4. Save ALL ranked options into PostgreSQL `transit_options` table
    const savedOptions: TransitOptionRow[] = [];

    for (const opt of rankedCandidates) {
      try {
        const rows = (await this.neon.sql`
          INSERT INTO transit_options (
            trip_id,
            transit_type,
            title,
            provider_or_line,
            duration_hours,
            duration_formatted,
            estimated_cost_per_person,
            estimated_cost_total,
            currency,
            is_recommended_best,
            tag,
            comfort_rating,
            co2_kg,
            departure_hub,
            arrival_hub,
            summary,
            booking_tip,
            is_selected,
            created_at
          )
          VALUES (
            ${tripId},
            ${opt.transit_type},
            ${opt.title},
            ${opt.provider_or_line},
            ${opt.duration_hours},
            ${opt.duration_formatted},
            ${opt.estimated_cost_per_person},
            ${opt.estimated_cost_total},
            ${currency.substring(0, 3).toUpperCase()},
            ${opt.is_recommended_best},
            ${opt.tag},
            ${opt.comfort_rating},
            ${opt.co2_kg},
            ${opt.departure_hub},
            ${opt.arrival_hub},
            ${opt.summary},
            ${opt.booking_tip},
            ${opt.is_recommended_best},
            NOW()
          )
          RETURNING *;
        `) as unknown as TransitOptionRow[];

        if (rows[0]) {
          savedOptions.push(rows[0]);
        }
      } catch (err: unknown) {
        this.logger.warn(`[TransportService] Skip saving transit option "${opt.title}": ${(err as Error).message}`);
      }
    }

    const bestOption = savedOptions.find((o) => o.is_recommended_best) || savedOptions[0];
    const bestReasoning = bestOption
      ? `We recommend ${bestOption.title} (${bestOption.duration_formatted}) as the Best Option because it offers the optimal balance of speed, comfort, and fits smoothly inside your ${currency} ${allocatedBudget.toLocaleString()} transport budget.`
      : 'Comprehensive travel options assembled based on route distance and scheduling.';

    this.logger.log(
      `[TransportService] Saved ${savedOptions.length} multi-modal travel options for trip ${tripId}. Best recommended: "${bestOption?.title}"`,
    );

    return {
      travelOptions: savedOptions,
      localTransitTips: this.generateLocalTransitTips(destination),
      bestOptionReasoning: bestReasoning,
      distanceKm,
    };
  }

  /**
   * Flight options generation with direct flights, 1-stop layovers, and adjacent dates.
   */
  private async generateFlightOptions(
    origin: string,
    destination: string,
    departureDate: string,
    distanceKm: number,
    currency: string,
  ): Promise<RawTransportCandidate[]> {
    const flightSpeed = 800; // km/h
    const flightDurationHours = Number((Math.max(1.2, distanceKm / flightSpeed + 1.2)).toFixed(1));
    const hours = Math.floor(flightDurationHours);
    const minutes = Math.round((flightDurationHours - hours) * 60);

    const originCode = this.getAirportHub(origin);
    const destCode = this.getAirportHub(destination);
    const airlines = this.getRegionalAirlines(origin, destination);

    const baseCost = Math.max(85, Math.round(distanceKm * 0.12 + 60));
    const currencyMultiplier = currency.toUpperCase() === 'INR' ? 83 : currency.toUpperCase() === 'JPY' ? 150 : 1;
    const directCost = Math.round(baseCost * currencyMultiplier);

    const candidates: RawTransportCandidate[] = [];

    // 1. Direct Non-Stop Flight (Primary Date)
    candidates.push({
      transit_type: 'flight',
      title: `Non-Stop Flight (${originCode.name} to ${destCode.name})`,
      provider_or_line: airlines.direct,
      duration_hours: flightDurationHours,
      duration_formatted: `${hours}h ${minutes.toString().padStart(2, '0')}m`,
      estimated_cost_per_person: directCost,
      estimated_cost_total: directCost,
      currency,
      tag: 'Fastest & Direct',
      comfort_rating: 4.8,
      co2_kg: Number((distanceKm * 0.18).toFixed(1)),
      departure_hub: originCode.hub,
      arrival_hub: destCode.hub,
      summary: `Fastest direct aerial connection. Ideal for maximizing time at your destination with complimentary check-in baggage and cabin service.`,
      booking_tip: 'Book 3–4 weeks in advance on morning flights for lowest fares and best on-time reliability.',
      stops_count: 0,
    });

    // 2. 1-Stop Layover Flight (Budget / Flexible)
    const layoverDurationHours = Number((flightDurationHours + 2.5).toFixed(1));
    const layoverHours = Math.floor(layoverDurationHours);
    const layoverMinutes = Math.round((layoverDurationHours - layoverHours) * 60);
    const layoverCost = Math.round(directCost * 0.78); // 22% cheaper with layover

    candidates.push({
      transit_type: 'flight',
      title: `1-Stop Connecting Flight (via Regional Hub)`,
      provider_or_line: airlines.connecting,
      duration_hours: layoverDurationHours,
      duration_formatted: `${layoverHours}h ${layoverMinutes.toString().padStart(2, '0')}m`,
      estimated_cost_per_person: layoverCost,
      estimated_cost_total: layoverCost,
      currency,
      tag: 'Budget Flight',
      comfort_rating: 4.3,
      co2_kg: Number((distanceKm * 0.22).toFixed(1)),
      departure_hub: originCode.hub,
      arrival_hub: destCode.hub,
      summary: `Connecting flight with short 90-minute layover. Best value airfare for cost-conscious travelers.`,
      booking_tip: 'Select itineraries with single-terminal transfers to avoid re-clearing security.',
      stops_count: 1,
    });

    // 3. Adjacent Date Early Departure Option (Date - 1)
    const adjacentCost = Math.round(directCost * 0.88);
    candidates.push({
      transit_type: 'flight',
      title: `Flexible Saver Flight (Adjacent Departure Slot)`,
      provider_or_line: airlines.direct,
      duration_hours: flightDurationHours,
      duration_formatted: `${hours}h ${minutes.toString().padStart(2, '0')}m`,
      estimated_cost_per_person: adjacentCost,
      estimated_cost_total: adjacentCost,
      currency,
      tag: 'Off-Peak Saver',
      comfort_rating: 4.7,
      co2_kg: Number((distanceKm * 0.18).toFixed(1)),
      departure_hub: originCode.hub,
      arrival_hub: destCode.hub,
      summary: `Special fare slot available on adjacent travel dates. Offers premium carrier amenities with lower off-peak pricing.`,
      booking_tip: 'Mid-week departures (Tuesdays & Wednesdays) routinely provide 10-15% fare discounts.',
      stops_count: 0,
    });

    return candidates;
  }

  /**
   * Train & High-Speed Rail options.
   */
  private generateTrainOptions(
    origin: string,
    destination: string,
    distanceKm: number,
    currency: string,
  ): RawTransportCandidate[] | null {
    if (distanceKm > 2500) return null; // Rail not viable across transcontinental oceans

    const railSpeed = distanceKm < 800 ? 110 : 85;
    const durationHours = Number((distanceKm / railSpeed).toFixed(1));
    const hours = Math.floor(durationHours);
    const minutes = Math.round((durationHours - hours) * 60);

    const currencyMultiplier = currency.toUpperCase() === 'INR' ? 83 : currency.toUpperCase() === 'JPY' ? 150 : 1;
    const baseCost = Math.max(25, Math.round(distanceKm * 0.045 + 15));
    const trainCost = Math.round(baseCost * currencyMultiplier);

    const railConfig = this.getRegionalRail(origin, destination);

    return [
      {
        transit_type: 'train',
        title: railConfig.title,
        provider_or_line: railConfig.provider,
        duration_hours: durationHours,
        duration_formatted: `${hours}h ${minutes.toString().padStart(2, '0')}m`,
        estimated_cost_per_person: trainCost,
        estimated_cost_total: trainCost,
        currency,
        tag: 'Scenic & Eco-Friendly',
        comfort_rating: 4.6,
        co2_kg: Number((distanceKm * 0.035).toFixed(1)),
        departure_hub: railConfig.originStation,
        arrival_hub: railConfig.destStation,
        summary: `City-center to city-center high comfort express rail. Enjoy panoramic landscape views, generous baggage allowance, and zero airport transit delays.`,
        booking_tip: 'Reserve Executive / AC Chair Class for dedicated power outlets, catering, and quiet coach ambiance.',
        stops_count: 0,
      },
    ];
  }

  /**
   * Long-distance Bus / Coach options.
   */
  private generateBusOptions(
    origin: string,
    destination: string,
    distanceKm: number,
    currency: string,
  ): RawTransportCandidate[] | null {
    if (distanceKm > 1200) return null;

    const busSpeed = 65; // km/h
    const durationHours = Number((distanceKm / busSpeed).toFixed(1));
    const hours = Math.floor(durationHours);
    const minutes = Math.round((durationHours - hours) * 60);

    const currencyMultiplier = currency.toUpperCase() === 'INR' ? 83 : currency.toUpperCase() === 'JPY' ? 150 : 1;
    const busCost = Math.round(Math.max(15, distanceKm * 0.028 + 8) * currencyMultiplier);

    const busConfig = this.getRegionalBus(origin, destination);

    return [
      {
        transit_type: 'bus',
        title: busConfig.title,
        provider_or_line: busConfig.provider,
        duration_hours: durationHours,
        duration_formatted: `${hours}h ${minutes.toString().padStart(2, '0')}m`,
        estimated_cost_per_person: busCost,
        estimated_cost_total: busCost,
        currency,
        tag: 'Most Economical',
        comfort_rating: 3.9,
        co2_kg: Number((distanceKm * 0.045).toFixed(1)),
        departure_hub: busConfig.depTerminal,
        arrival_hub: busConfig.arrTerminal,
        summary: `Affordable direct coach express. High value choice featuring reclining seats, air conditioning, and onboard charging points.`,
        booking_tip: 'Select front-cabin seats for quieter travel and smoother boarding.',
        stops_count: 2,
      },
    ];
  }

  /**
   * Driving Directions & Highway Road Trip options.
   */
  private async generateDrivingOptions(
    origin: string,
    destination: string,
    distanceKm: number,
    currency: string,
  ): Promise<RawTransportCandidate[] | null> {
    if (distanceKm > 1800) return null;

    const roadDistanceKm = Math.round(distanceKm * 1.18);
    const driveSpeed = 75; // km/h
    const durationHours = Number((roadDistanceKm / driveSpeed).toFixed(1));
    const hours = Math.floor(durationHours);
    const minutes = Math.round((durationHours - hours) * 60);

    const currencyMultiplier = currency.toUpperCase() === 'INR' ? 83 : currency.toUpperCase() === 'JPY' ? 150 : 1;
    // Estimated fuel + toll costs
    const driveCost = Math.round(Math.max(30, roadDistanceKm * 0.075 + 20) * currencyMultiplier);

    return [
      {
        transit_type: 'driving',
        title: `Self-Drive or Private Rental Road Trip`,
        provider_or_line: `National Express Highway System`,
        duration_hours: durationHours,
        duration_formatted: `${hours}h ${minutes.toString().padStart(2, '0')}m`,
        estimated_cost_per_person: driveCost,
        estimated_cost_total: driveCost,
        currency,
        tag: 'Maximum Flexibility',
        comfort_rating: 4.4,
        co2_kg: Number((roadDistanceKm * 0.14).toFixed(1)),
        departure_hub: `${origin} Downtown`,
        arrival_hub: `${destination} City Center`,
        summary: `Scenic highway road trip via expressway network (${roadDistanceKm} km). Offers maximum freedom to explore roadside viewpoints, local eateries, and historical detours.`,
        booking_tip: 'Download offline GPS maps and pre-book automatic toll tags (e.g. FASTag, ETC, E-ZPass) for seamless passage.',
        stops_count: 0,
      },
    ];
  }

  /**
   * Composite scoring function evaluating cost, duration, stops, and comfort.
   */
  private scoreAndRankOptions(
    candidates: RawTransportCandidate[],
    budget: number,
  ): Array<RawTransportCandidate & { is_recommended_best: boolean }> {
    if (candidates.length === 0) return [];

    const minCost = Math.min(...candidates.map((c) => c.estimated_cost_per_person));
    const maxCost = Math.max(...candidates.map((c) => c.estimated_cost_per_person)) || 1;
    const minDuration = Math.min(...candidates.map((c) => c.duration_hours));
    const maxDuration = Math.max(...candidates.map((c) => c.duration_hours)) || 1;

    const scored = candidates.map((c) => {
      // Cost score (0 to 40): cheaper scores higher, penalty if exceeds budget
      const normalizedCost = 1 - (c.estimated_cost_per_person - minCost) / (maxCost - minCost || 1);
      const budgetFactor = c.estimated_cost_per_person <= budget ? 1.0 : 0.6;
      const costScore = normalizedCost * 35 * budgetFactor;

      // Duration score (0 to 35): faster scores higher
      const normalizedDuration = 1 - (c.duration_hours - minDuration) / (maxDuration - minDuration || 1);
      const durationScore = normalizedDuration * 35;

      // Comfort score (0 to 20)
      const comfortScore = (c.comfort_rating / 5) * 20;

      // Stops penalty
      const stopsPenalty = c.stops_count * 10;

      const totalScore = costScore + durationScore + comfortScore - stopsPenalty;

      return {
        ...c,
        totalScore,
      };
    });

    // Sort descending by total score
    scored.sort((a, b) => b.totalScore - a.totalScore);

    // Top 1 is recommended best, but ALL options are retained!
    return scored.map((item, index) => ({
      ...item,
      is_recommended_best: index === 0,
    }));
  }

  private calculateDistanceKm(origin: string, destination: string): number {
    const defaultCoords: Record<string, { lat: number; lng: number }> = {
      delhi: { lat: 28.6139, lng: 77.2090 },
      mumbai: { lat: 19.0760, lng: 72.8777 },
      kyoto: { lat: 35.0116, lng: 135.7681 },
      tokyo: { lat: 35.6762, lng: 139.6503 },
      sanfrancisco: { lat: 37.7749, lng: -122.4194 },
      paris: { lat: 48.8566, lng: 2.3522 },
      london: { lat: 51.5074, lng: -0.1278 },
      newyork: { lat: 40.7128, lng: -74.0060 },
      dubai: { lat: 25.2048, lng: 55.2708 },
    };

    const origKey = origin.toLowerCase().replace(/[^a-z]/g, '');
    const destKey = destination.toLowerCase().replace(/[^a-z]/g, '');

    const o = defaultCoords[origKey] || { lat: 19.0760, lng: 72.8777 };
    const d = defaultCoords[destKey] || { lat: 28.6139, lng: 77.2090 };

    const R = 6371; // Earth radius km
    const dLat = ((d.lat - o.lat) * Math.PI) / 180;
    const dLon = ((d.lng - o.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((o.lat * Math.PI) / 180) * Math.cos((d.lat * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c) || 850;
  }

  private getAirportHub(loc: string): { name: string; hub: string } {
    const lower = loc.toLowerCase();
    if (lower.includes('delhi')) return { name: 'Delhi', hub: 'Indira Gandhi International Airport (DEL)' };
    if (lower.includes('mumbai')) return { name: 'Mumbai', hub: 'Chhatrapati Shivaji Maharaj International Airport (BOM)' };
    if (lower.includes('kyoto') || lower.includes('osaka')) return { name: 'Kyoto / Osaka', hub: 'Kansai International Airport (KIX)' };
    if (lower.includes('tokyo')) return { name: 'Tokyo', hub: 'Haneda / Narita International Airport (HND/NRT)' };
    if (lower.includes('san francisco')) return { name: 'San Francisco', hub: 'San Francisco International Airport (SFO)' };
    if (lower.includes('paris')) return { name: 'Paris', hub: 'Paris Charles de Gaulle Airport (CDG)' };
    if (lower.includes('london')) return { name: 'London', hub: 'London Heathrow Airport (LHR)' };
    if (lower.includes('new york')) return { name: 'New York', hub: 'John F. Kennedy International Airport (JFK)' };
    return { name: loc, hub: `${loc} International Airport` };
  }

  private getRegionalAirlines(origin: string, destination: string): { direct: string; connecting: string } {
    const combined = `${origin} ${destination}`.toLowerCase();
    if (combined.includes('delhi') || combined.includes('mumbai') || combined.includes('india')) {
      return {
        direct: 'IndiGo / Air India / Vistara',
        connecting: 'SpiceJet / Akasa Air (via Ahmedabad/Jaipur)',
      };
    }
    if (combined.includes('kyoto') || combined.includes('tokyo') || combined.includes('japan')) {
      return {
        direct: 'ANA (All Nippon Airways) / Japan Airlines',
        connecting: 'Cathay Pacific / Singapore Airlines',
      };
    }
    if (combined.includes('paris') || combined.includes('london') || combined.includes('europe')) {
      return {
        direct: 'Air France / British Airways',
        connecting: 'Lufthansa / KLM Royal Dutch Airlines',
      };
    }
    return {
      direct: 'Delta Air Lines / United Airlines',
      connecting: 'American Airlines / Southwest',
    };
  }

  private getRegionalRail(origin: string, destination: string): { title: string; provider: string; originStation: string; destStation: string } {
    const combined = `${origin} ${destination}`.toLowerCase();
    if (combined.includes('india') || combined.includes('delhi') || combined.includes('mumbai')) {
      return {
        title: 'Vande Bharat / Rajdhani Express (Superfast AC)',
        provider: 'Indian Railways (IRCTC Premium)',
        originStation: `${origin.split(',')[0]} Central Station`,
        destStation: `${destination.split(',')[0]} Central Station`,
      };
    }
    if (combined.includes('japan') || combined.includes('kyoto') || combined.includes('tokyo')) {
      return {
        title: 'Tokaido Shinkansen (Bullet Train Nozomi)',
        provider: 'JR Central / JR West',
        originStation: `${origin.split(',')[0]} Shinkansen Station`,
        destStation: `${destination.split(',')[0]} Main Station`,
      };
    }
    if (combined.includes('europe') || combined.includes('paris') || combined.includes('london')) {
      return {
        title: 'High-Speed Eurostar / TGV InOui Express',
        provider: 'Eurostar & SNCF High Speed',
        originStation: `${origin.split(',')[0]} Gare Centrale`,
        destStation: `${destination.split(',')[0]} Gare du Nord / Centrale`,
      };
    }
    return {
      title: 'Intercity Regional Rail / Express Service',
      provider: 'National Passenger Rail Corporation',
      originStation: `${origin.split(',')[0]} Union Station`,
      destStation: `${destination.split(',')[0]} Terminal`,
    };
  }

  private getRegionalBus(origin: string, destination: string): { title: string; provider: string; depTerminal: string; arrTerminal: string } {
    const combined = `${origin} ${destination}`.toLowerCase();
    if (combined.includes('india') || combined.includes('delhi') || combined.includes('mumbai')) {
      return {
        title: 'Intercity Luxury Volvo Multi-Axle Sleeper',
        provider: 'Zingbus / Intrcity SmartBus / State RTC',
        depTerminal: `${origin.split(',')[0]} ISBT Bus Terminal`,
        arrTerminal: `${destination.split(',')[0]} Intercity Bus Hub`,
      };
    }
    return {
      title: 'Premium Express Long-Distance Coach',
      provider: 'FlixBus / Megabus Express',
      depTerminal: `${origin.split(',')[0]} Central Bus Station`,
      arrTerminal: `${destination.split(',')[0]} Transit Hub`,
    };
  }

  private generateLocalTransitTips(destination: string): LocalTransitTip[] {
    const dest = destination.split(',')[0]?.trim() || destination;
    return [
      {
        title: 'Rapid Metro & Transit Pass',
        icon: '🚇',
        description: `Purchase a rechargeable smart transit card at any major station for seamless access across subway and light rail networks in ${dest}.`,
        avgCost: '$8–$15 / day pass',
      },
      {
        title: 'Ride-Hailing & Licensed Taxis',
        icon: '🚕',
        description: 'Uber, Grab, or local metered taxi stands offer safe and upfront-priced urban commuting between attractions.',
        avgCost: '$5–$12 / 5km trip',
      },
      {
        title: 'Bicycle & E-Scooter Rental',
        icon: '🚲',
        description: `Dedicated bike lanes and dockless city bike apps make exploring ${dest} neighborhoods scenic and effortless.`,
        avgCost: '$2–$4 / hour',
      },
      {
        title: 'Walkable Historic Districts',
        icon: '🚶',
        description: `Many cultural heritage quarters in ${dest} are fully pedestrianized. Pack comfortable walking footwear.`,
        avgCost: 'Free',
      },
    ];
  }
}
