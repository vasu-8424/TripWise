import { Injectable, Logger } from '@nestjs/common';

import { NeonService } from '../db/neon.service';
import { PlacesFetcherService } from './places-fetcher.service';

export interface PlaceRow {
  id: string;
  destination_name: string;
  name: string;
  category: string;
  description: string | null;
  avg_visit_minutes: number | null;
  lat: number | null;
  lng: number | null;
  source: string | null;
  photo_url: string | null;
  rating: number | null;
  user_ratings_total: number | null;
  place_id: string | null;
  address?: string | null;
  price_level?: number | null;
  photos?: Record<string, unknown>[] | null;
  created_at: string;
}

export interface GooglePlaceResult {
  place_id: string;
  name: string;
  formatted_address?: string;
  geometry?: {
    location: {
      lat: number;
      lng: number;
    };
  };
  rating?: number;
  user_ratings_total?: number;
  types?: string[];
  photos?: Array<{
    photo_reference: string;
    width: number;
    height: number;
  }>;
}

@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);

  constructor(
    private readonly neon: NeonService,
    private readonly placesFetcher: PlacesFetcherService,
  ) {}

  /**
   * Returns suggested places for a given trip/destination, utilizing
   * a 30-day database cache in the `places` table and comprehensive grid fetching.
   */
  async getSuggestedPlacesForTrip(
    tripId: string,
    destinationName: string,
    travelStyle: string,
  ) {
    const cleanDest = destinationName.trim();
    const style = (travelStyle || 'mixed').toLowerCase().trim();

    // 1. Check rate-limit cache in PostgreSQL (places created in the last 30 days)
    const cachedPlaces = await this.getCachedPlaces(cleanDest);

    if (cachedPlaces.length >= 15) {
      this.logger.log(`Returning ${cachedPlaces.length} cached places for "${cleanDest}" (cache < 30 days)`);
      return {
        tripId,
        destination: cleanDest,
        travelStyle: style,
        fromCache: true,
        places: cachedPlaces.map(this.mapPlaceRow),
      };
    }

    // 2. Geocode center coordinates for destination
    const locations = await this.searchLocations(cleanDest);
    const centerLat = locations[0]?.lat || 28.6139;
    const centerLng = locations[0]?.lng || 77.2090;

    // 3. Delegate to PlacesFetcherService for comprehensive grid search
    this.logger.log(`Calling PlacesFetcherService for "${cleanDest}" @ (${centerLat}, ${centerLng})`);
    const freshPlaces = await this.placesFetcher.fetchAllPlaces(cleanDest, centerLat, centerLng);

    return {
      tripId,
      destination: cleanDest,
      travelStyle: style,
      fromCache: false,
      places: (freshPlaces.length > 0 ? freshPlaces : cachedPlaces).map(this.mapPlaceRow),
    };
  }

  /**
   * Query database for cached places created within the last 30 days.
   */
  private async getCachedPlaces(destinationName: string): Promise<PlaceRow[]> {
    const queryPattern = `%${destinationName.toLowerCase().split(',')[0]?.trim() || destinationName}%`;

    const rows = (await this.neon.sql`
      SELECT *
      FROM places
      WHERE (
        LOWER(destination_name) LIKE ${queryPattern}
        OR LOWER(name) LIKE ${queryPattern}
      )
      AND created_at >= NOW() - INTERVAL '30 days'
      ORDER BY rating DESC NULLS LAST, created_at DESC
      LIMIT 16;
    `) as unknown as PlaceRow[];

    return rows;
  }

  /**
   * Dynamically queries Google Places API, Gemini AI, or live OpenStreetMap
   * and saves the results in PostgreSQL `places` table.
   */
  private async fetchAndCachePlaces(
    destination: string,
    travelStyle: string,
  ): Promise<PlaceRow[]> {
    const placesToInsert: Array<Omit<PlaceRow, 'id' | 'created_at'>> = [];

    // Method 1: Google Places API (if API key is present)
    const googleApiKey = process.env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
    if (googleApiKey) {
      const googleResults = await this.fetchFromGooglePlaces(destination, travelStyle, googleApiKey);
      if (googleResults.length > 0) {
        placesToInsert.push(...googleResults);
      }
    }

    // Method 2: Google Gemini AI (if GEMINI_API_KEY is present)
    const geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
    if (placesToInsert.length === 0 && geminiApiKey) {
      const geminiResults = await this.fetchFromGeminiAI(destination, travelStyle, geminiApiKey);
      if (geminiResults.length > 0) {
        placesToInsert.push(...geminiResults);
      }
    }

    // Method 3: Live OpenStreetMap Search API (free, live, global, dynamic)
    if (placesToInsert.length === 0) {
      const osmResults = await this.fetchFromOpenStreetMap(destination, travelStyle);
      if (osmResults.length > 0) {
        placesToInsert.push(...osmResults);
      }
    }

    // If still empty, create dynamic live suggestions synthesized for destination
    if (placesToInsert.length === 0) {
      placesToInsert.push(...this.synthesizeDynamicPlaces(destination, travelStyle));
    }

    // Insert into PostgreSQL `places` table for 30-day caching
    const insertedRows: PlaceRow[] = [];

    for (const place of placesToInsert) {
      const rows = (await this.neon.sql`
        INSERT INTO places (
          destination_name,
          name,
          category,
          description,
          avg_visit_minutes,
          lat,
          lng,
          source,
          photo_url,
          rating,
          user_ratings_total,
          place_id,
          created_at
        )
        VALUES (
          ${place.destination_name},
          ${place.name},
          ${place.category},
          ${place.description},
          ${place.avg_visit_minutes},
          ${place.lat},
          ${place.lng},
          ${place.source},
          ${place.photo_url},
          ${place.rating},
          ${place.user_ratings_total},
          ${place.place_id},
          NOW()
        )
        RETURNING *
      `) as unknown as PlaceRow[];

      if (rows[0]) {
        insertedRows.push(rows[0]);
      }
    }

    return insertedRows;
  }

  /**
   * Method 1: Google Places Text Search
   */
  private async fetchFromGooglePlaces(
    destination: string,
    travelStyle: string,
    apiKey: string,
  ): Promise<Array<Omit<PlaceRow, 'id' | 'created_at'>>> {
    const results: Array<Omit<PlaceRow, 'id' | 'created_at'>> = [];
    try {
      const query = `${destination} top attractions sights restaurants activities ${travelStyle}`;
      const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&key=${apiKey}`;
      const response = await fetch(url);
      const data = (await response.json()) as { status?: string; results?: GooglePlaceResult[] };

      if (data.status === 'OK' && Array.isArray(data.results)) {
        for (const item of data.results.slice(0, 8)) {
          const photoRef = item.photos?.[0]?.photo_reference;
          const photoUrl = photoRef
            ? `https://maps.googleapis.com/maps/api/place/photo?maxwidth=800&photo_reference=${photoRef}&key=${apiKey}`
            : this.getDynamicPhoto(destination, item.name);

          const category = this.determineCategory(item.types, travelStyle);
          results.push({
            destination_name: destination,
            name: item.name,
            category,
            description: item.formatted_address || `${category} located in ${destination}`,
            avg_visit_minutes: this.estimateVisitMinutes(category),
            lat: item.geometry?.location?.lat ?? null,
            lng: item.geometry?.location?.lng ?? null,
            source: 'google_places',
            photo_url: photoUrl,
            rating: item.rating ?? 4.7,
            user_ratings_total: item.user_ratings_total ?? 250,
            place_id: item.place_id,
          });
        }
      }
    } catch (err) {
      this.logger.warn(`Google Places search error: ${err}`);
    }
    return results;
  }

  /**
   * Method 2: Google Gemini AI structured generation
   */
  private async fetchFromGeminiAI(
    destination: string,
    travelStyle: string,
    apiKey: string,
  ): Promise<Array<Omit<PlaceRow, 'id' | 'created_at'>>> {
    const results: Array<Omit<PlaceRow, 'id' | 'created_at'>> = [];
    try {
      const prompt = `You are a real-time travel AI. For the destination "${destination}" with travel style "${travelStyle}", output a valid JSON array of 6 top real-world places/attractions to visit.
Output ONLY JSON in this exact structure without markdown backticks:
[
  {
    "name": "Exact Real Place Name",
    "category": "Landmark" | "Nature & Outdoors" | "Museum & Art" | "Food & Dining" | "Heritage & Temple" | "Wellness & Spa",
    "description": "Engaging 2-sentence description highlighting why to visit",
    "avg_visit_minutes": 90,
    "rating": 4.8,
    "user_ratings_total": 3200
  }
]`;

      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      });

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawText) {
        const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            results.push({
              destination_name: destination,
              name: item.name,
              category: item.category || 'Landmark',
              description: item.description,
              avg_visit_minutes: item.avg_visit_minutes || 90,
              lat: null,
              lng: null,
              source: 'gemini_ai',
              photo_url: this.getDynamicPhoto(destination, item.name),
              rating: item.rating || 4.8,
              user_ratings_total: item.user_ratings_total || 1500,
              place_id: `ai_${destination.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}`,
            });
          }
        }
      }
    } catch (err) {
      this.logger.warn(`Gemini AI place generation error: ${err}`);
    }
    return results;
  }

  /**
   * Method 3: OpenStreetMap Nominatim live search for destination attractions
   */
  private async fetchFromOpenStreetMap(
    destination: string,
    travelStyle: string,
  ): Promise<Array<Omit<PlaceRow, 'id' | 'created_at'>>> {
    const results: Array<Omit<PlaceRow, 'id' | 'created_at'>> = [];
    try {
      const cleanCity = destination.split(',')[0]?.trim() || destination;
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${cleanCity} attraction`)}&format=json&addressdetails=1&extratags=1&limit=6`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'TripWise-App/1.0' },
      });

      if (response.ok) {
        const data = (await response.json()) as Array<{
          place_id: number;
          display_name: string;
          name?: string;
          type?: string;
          lat: string;
          lon: string;
        }>;

        if (Array.isArray(data) && data.length > 0) {
          for (const item of data) {
            const placeName = item.display_name.split(',')[0]?.trim() || `${cleanCity} Highlight`;
            const category = this.mapOsmTypeToCategory(item.type, travelStyle);
            results.push({
              destination_name: destination,
              name: placeName,
              category,
              description: item.display_name,
              avg_visit_minutes: this.estimateVisitMinutes(category),
              lat: parseFloat(item.lat),
              lng: parseFloat(item.lon),
              source: 'openstreetmap',
              photo_url: this.getDynamicPhoto(destination, placeName),
              rating: 4.7,
              user_ratings_total: 800,
              place_id: `osm_${item.place_id}`,
            });
          }
        }
      }
    } catch {
      // ignore osm error
    }
    return results;
  }

  /**
   * Dynamic fallback synthesizer tailored directly to destination name and travel style
   */
  private synthesizeDynamicPlaces(
    destination: string,
    travelStyle: string,
  ): Array<Omit<PlaceRow, 'id' | 'created_at'>> {
    const city = destination.split(',')[0]?.trim() || destination;
    return [
      {
        destination_name: destination,
        name: `${city} Historic Quarter & Old Town`,
        category: 'Landmark',
        description: `Explore the vibrant architectural core and historic cobblestone avenues of ${city}.`,
        avg_visit_minutes: 120,
        lat: null,
        lng: null,
        source: 'ai_dynamic',
        photo_url: this.getDynamicPhoto(destination, 'historic old town'),
        rating: 4.8,
        user_ratings_total: 2300,
        place_id: `dyn_${Date.now()}_1`,
      },
      {
        destination_name: destination,
        name: `${city} Panoramic Lookout & Nature Trail`,
        category: 'Nature & Outdoors',
        description: `Scenic vantage point offering sweeping panoramic views across ${destination}.`,
        avg_visit_minutes: 140,
        lat: null,
        lng: null,
        source: 'ai_dynamic',
        photo_url: this.getDynamicPhoto(destination, 'nature vista'),
        rating: 4.9,
        user_ratings_total: 1950,
        place_id: `dyn_${Date.now()}_2`,
      },
      {
        destination_name: destination,
        name: `${city} Heritage Arts & Cultural Center`,
        category: 'Museum & Art',
        description: `Showcasing rich regional artistic heritage, craft traditions, and contemporary exhibitions in ${city}.`,
        avg_visit_minutes: 90,
        lat: null,
        lng: null,
        source: 'ai_dynamic',
        photo_url: this.getDynamicPhoto(destination, 'art culture'),
        rating: 4.7,
        user_ratings_total: 1420,
        place_id: `dyn_${Date.now()}_3`,
      },
      {
        destination_name: destination,
        name: `${city} Central Gourmet Market & Eateries`,
        category: 'Food & Dining',
        description: `Experience authentic local delicacies, street food stalls, and artisanal tasting counters.`,
        avg_visit_minutes: 80,
        lat: null,
        lng: null,
        source: 'ai_dynamic',
        photo_url: this.getDynamicPhoto(destination, 'food dining'),
        rating: 4.8,
        user_ratings_total: 2100,
        place_id: `dyn_${Date.now()}_4`,
      },
    ];
  }

  private mapOsmTypeToCategory(osmType: string | undefined, travelStyle: string): string {
    const t = (osmType || '').toLowerCase();
    if (t.includes('museum') || t.includes('arts') || t.includes('gallery')) return 'Museum & Art';
    if (t.includes('park') || t.includes('nature') || t.includes('forest') || t.includes('trail')) return 'Nature & Outdoors';
    if (t.includes('restaurant') || t.includes('cafe') || t.includes('food')) return 'Food & Dining';
    if (t.includes('temple') || t.includes('church') || t.includes('shrine') || t.includes('monument')) return 'Heritage & Temple';
    if (t.includes('spa') || t.includes('beach') || t.includes('resort')) return 'Wellness & Spa';

    const fallbackMap: Record<string, string> = {
      adventure: 'Nature & Outdoors',
      culture: 'Museum & Art',
      food: 'Food & Dining',
      relaxation: 'Wellness & Spa',
      mixed: 'Landmark',
    };
    return fallbackMap[travelStyle.toLowerCase()] || 'Landmark';
  }

  private determineCategory(types: string[] = [], travelStyle: string): string {
    const typeSet = new Set(types);
    if (typeSet.has('museum') || typeSet.has('art_gallery')) return 'Museum & Art';
    if (typeSet.has('tourist_attraction') || typeSet.has('landmark')) return 'Landmark';
    if (typeSet.has('restaurant') || typeSet.has('food') || typeSet.has('cafe')) return 'Food & Dining';
    if (typeSet.has('park') || typeSet.has('natural_feature')) return 'Nature & Outdoors';
    if (typeSet.has('place_of_worship') || typeSet.has('church')) return 'Heritage & Temple';
    if (typeSet.has('spa')) return 'Wellness & Spa';

    const fallbackMap: Record<string, string> = {
      adventure: 'Nature & Outdoors',
      culture: 'Museum & Art',
      food: 'Food & Dining',
      relaxation: 'Wellness & Spa',
      mixed: 'Landmark',
    };
    return fallbackMap[travelStyle.toLowerCase()] || 'Landmark';
  }

  private estimateVisitMinutes(category: string): number {
    switch (category) {
      case 'Museum & Art':
        return 120;
      case 'Nature & Outdoors':
        return 180;
      case 'Heritage & Temple':
        return 90;
      case 'Food & Dining':
        return 75;
      case 'Wellness & Spa':
        return 120;
      case 'Landmark':
      default:
        return 60;
    }
  }

  private getDynamicPhoto(destination: string, name: string): string {
    const q = encodeURIComponent(`${destination} ${name}`.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return `https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=800&auto=format&fit=crop&sig=${q}`;
  }

  private mapPlaceRow(row: PlaceRow) {
    return {
      id: row.id,
      destinationName: row.destination_name,
      name: row.name,
      category: row.category,
      description: row.description || undefined,
      avgVisitMinutes: row.avg_visit_minutes || 60,
      lat: row.lat !== null ? Number(row.lat) : undefined,
      lng: row.lng !== null ? Number(row.lng) : undefined,
      source: row.source || 'ai_dynamic',
      photoUrl: row.photo_url || undefined,
      rating: row.rating !== null ? Number(row.rating) : 4.5,
      userRatingsTotal: row.user_ratings_total !== null ? Number(row.user_ratings_total) : 100,
      placeId: row.place_id || undefined,
      createdAt: row.created_at,
    };
  }

  /**
   * Performs live real-world geocoding & autocomplete suggestions for origin and destination search.
   */
  async searchLocations(query: string) {
    const cleanQuery = (query || '').trim();
    if (!cleanQuery || cleanQuery.length < 2) {
      // Return top global travel hubs
      return [
        { id: 'kyoto-jp', name: 'Kyoto, Japan', city: 'Kyoto', country: 'Japan', countryCode: 'JP', region: 'Kansai', flag: '🇯🇵', lat: 35.0116, lng: 135.7681, airportCode: 'KIX' },
        { id: 'paris-fr', name: 'Paris, France', city: 'Paris', country: 'France', countryCode: 'FR', region: 'Île-de-France', flag: '🇫🇷', lat: 48.8566, lng: 2.3522, airportCode: 'CDG' },
        { id: 'tokyo-jp', name: 'Tokyo, Japan', city: 'Tokyo', country: 'Japan', countryCode: 'JP', region: 'Kanto', flag: '🇯🇵', lat: 35.6762, lng: 139.6503, airportCode: 'HND' },
        { id: 'rome-it', name: 'Rome, Italy', city: 'Rome', country: 'Italy', countryCode: 'IT', region: 'Lazio', flag: '🇮🇹', lat: 41.9028, lng: 12.4964, airportCode: 'FCO' },
        { id: 'bali-id', name: 'Bali, Indonesia', city: 'Denpasar', country: 'Indonesia', countryCode: 'ID', region: 'Bali', flag: '🇮🇩', lat: -8.4095, lng: 115.1889, airportCode: 'DPS' },
        { id: 'sf-us', name: 'San Francisco, USA', city: 'San Francisco', country: 'United States', countryCode: 'US', region: 'California', flag: '🇺🇸', lat: 37.7749, lng: -122.4194, airportCode: 'SFO' },
        { id: 'london-gb', name: 'London, United Kingdom', city: 'London', country: 'United Kingdom', countryCode: 'GB', region: 'Greater London', flag: '🇬🇧', lat: 51.5074, lng: -0.1278, airportCode: 'LHR' },
        { id: 'nyc-us', name: 'New York, USA', city: 'New York', country: 'United States', countryCode: 'US', region: 'New York', flag: '🇺🇸', lat: 40.7128, lng: -74.006, airportCode: 'JFK' },
      ];
    }

    try {
      // 1. Query live Open-Meteo worldwide geocoding service
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanQuery)}&count=8&language=en&format=json`;
      const res = await fetch(geoUrl);

      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{
            id: number;
            name: string;
            latitude: number;
            longitude: number;
            country_code?: string;
            country?: string;
            admin1?: string;
          }>;
        };

        if (Array.isArray(data.results) && data.results.length > 0) {
          return data.results.map((r) => {
            const countryCode = (r.country_code || 'UN').toUpperCase();
            const flag = this.getCountryFlag(countryCode);
            const country = r.country || '';
            const region = r.admin1 || '';
            const name = country ? `${r.name}, ${country}` : r.name;

            return {
              id: `geo-${r.id}`,
              name,
              city: r.name,
              country,
              countryCode,
              region,
              flag,
              lat: r.latitude,
              lng: r.longitude,
            };
          });
        }
      }
    } catch (err) {
      this.logger.warn(`Live geocoding error: ${err}`);
    }

    // Fallback: return formatted search string
    return [
      {
        id: `custom-${Date.now()}`,
        name: cleanQuery,
        city: cleanQuery,
        country: '',
        countryCode: '',
        flag: '📍',
        lat: 0,
        lng: 0,
      },
    ];
  }

  private getCountryFlag(countryCode: string): string {
    if (!countryCode || countryCode.length !== 2) return '📍';
    const codePoints = countryCode
      .toUpperCase()
      .split('')
      .map((char) => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  }
}
