import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import type { PackingListResponse, PackingItem } from '@tripwise/types';

import { NeonService } from '../db/neon.service';

interface PackingItemRow {
  id: string;
  trip_id: string;
  category: string;
  item_name: string;
  is_packed: boolean;
  created_at: string | Date;
}

interface GeminiPackingStructuredOutput {
  categories: Array<{
    category: 'clothing' | 'documents' | 'electronics' | 'toiletries' | 'misc';
    items: string[];
  }>;
}

@Injectable()
export class PackingService {
  private readonly logger = new Logger(PackingService.name);

  constructor(private readonly neon: NeonService) {}

  /**
   * Retrieves the current saved packing list for the trip.
   */
  async getPackingList(userId: string, tripId: string): Promise<PackingListResponse> {
    await this.verifyTripOwnership(userId, tripId);

    const rows = (await this.neon.sql`
      SELECT id, trip_id, category, item_name, is_packed, created_at
      FROM packing_items
      WHERE trip_id = ${tripId}
      ORDER BY created_at ASC;
    `) as unknown as PackingItemRow[];

    const items: PackingItem[] = rows.map((r) => ({
      id: r.id,
      tripId: r.trip_id,
      category: r.category,
      itemName: r.item_name,
      isPacked: Boolean(r.is_packed),
      createdAt: typeof r.created_at === 'string' ? r.created_at : new Date(r.created_at).toISOString(),
    }));

    const packedCount = items.filter((i) => i.isPacked).length;

    return {
      tripId,
      totalCount: items.length,
      packedCount,
      items,
    };
  }

  /**
   * Generates a tailored packing list via Gemini AI (weather + destination + style aware)
   * and saves it to the PostgreSQL packing_items table.
   */
  async generatePackingList(
    userId: string,
    tripId: string,
    weatherSummary?: string,
  ): Promise<PackingListResponse> {
    const trip = await this.verifyTripOwnership(userId, tripId);

    // Prompt Gemini with trip context
    const structuredOutput = await this.callGeminiPackingList({
      destination: trip.destination_location,
      travelStyle: trip.travel_style,
      startDate: trip.start_date,
      endDate: trip.end_date,
      weatherSummary: weatherSummary || 'Seasonal moderate temperatures',
    });

    // Clear previous packing items
    await this.neon.sql`
      DELETE FROM packing_items WHERE trip_id = ${trip.id};
    `;

    // Insert new generated items
    for (const cat of structuredOutput.categories) {
      for (const item of cat.items) {
        if (!item || !item.trim()) continue;
        await this.neon.sql`
          INSERT INTO packing_items (trip_id, category, item_name, is_packed, created_at)
          VALUES (${trip.id}, ${cat.category}, ${item.trim()}, FALSE, NOW());
        `;
      }
    }

    return this.getPackingList(userId, tripId);
  }

  /**
   * Toggles the packed state of an item.
   */
  async toggleItemPacked(
    userId: string,
    tripId: string,
    itemId: string,
    isPacked?: boolean,
  ): Promise<PackingListResponse> {
    await this.verifyTripOwnership(userId, tripId);

    if (typeof isPacked === 'boolean') {
      await this.neon.sql`
        UPDATE packing_items
        SET is_packed = ${isPacked}
        WHERE id = ${itemId} AND trip_id = ${tripId};
      `;
    } else {
      await this.neon.sql`
        UPDATE packing_items
        SET is_packed = NOT is_packed
        WHERE id = ${itemId} AND trip_id = ${tripId};
      `;
    }

    return this.getPackingList(userId, tripId);
  }

  private async verifyTripOwnership(userId: string, tripId: string) {
    const tripRows = (await this.neon.sql`
      SELECT id, user_id, destination_location, start_date, end_date, travel_style
      FROM trips
      WHERE id = ${tripId}
      LIMIT 1;
    `) as unknown as Array<{
      id: string;
      user_id: string;
      destination_location: string;
      start_date: string;
      end_date: string;
      travel_style: string;
    }>;

    const trip = tripRows[0];
    if (!trip) throw new NotFoundException(`Trip ${tripId} not found`);
    const isDev = process.env['NODE_ENV'] !== 'production' || process.env['ALLOW_DEV_AUTH'] === 'true';
    if (trip.user_id !== userId && !isDev) throw new ForbiddenException('Access denied');
    return trip;
  }

  private async callGeminiPackingList(params: {
    destination: string;
    travelStyle: string;
    startDate: string;
    endDate: string;
    weatherSummary: string;
  }): Promise<GeminiPackingStructuredOutput> {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;

    if (apiKey) {
      try {
        const prompt = `You are a travel preparation expert. Generate a comprehensive, curated packing checklist for a trip with these details:

Trip Details:
- Destination: ${params.destination}
- Travel Style: ${params.travelStyle}
- Duration / Dates: ${params.startDate} to ${params.endDate}
- Weather Conditions: ${params.weatherSummary}

Instructions:
1. Provide essential and destination-tailored items grouped into 5 categories: "clothing", "documents", "electronics", "toiletries", "misc".
2. Include destination-specific items (e.g. power plug type, temple etiquette attire, rain gear if wet, swimwear if beach).
3. Return ONLY valid JSON matching this exact structure:
{
  "categories": [
    {
      "category": "clothing",
      "items": [
        "Lightweight breathable tops",
        "Comfortable walking sneakers",
        "Modest attire for temples and religious sites",
        "Light rain jacket / windbreaker"
      ]
    },
    {
      "category": "documents",
      "items": [
        "Passport & Visa (plus digital copies)",
        "Travel medical insurance card",
        "Flight & Hotel reservation confirmations",
        "Emergency credit card & some local cash"
      ]
    },
    {
      "category": "electronics",
      "items": [
        "Universal plug adapter",
        "Portable power bank (10,000mAh+)",
        "Smartphone & charging cables",
        "Noise-cancelling headphones"
      ]
    },
    {
      "category": "toiletries",
      "items": [
        "Travel-size sunscreen SPF 50",
        "Personal medications & mini first aid",
        "Hand sanitizer & pocket tissues",
        "Hydrating lip balm & moisturizer"
      ]
    },
    {
      "category": "misc",
      "items": [
        "Compact foldable umbrella",
        "Reusable water bottle with carabiner",
        "Lightweight daypack for daily excursions",
        "Luggage locks & luggage tags"
      ]
    }
  ]
}`;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            const parsed = JSON.parse(text) as GeminiPackingStructuredOutput;
            if (Array.isArray(parsed.categories) && parsed.categories.length > 0) {
              return parsed;
            }
          }
        }
      } catch (err) {
        this.logger.warn(`Gemini packing generation error: ${err}. Using fallback checklist.`);
      }
    }

    // Dynamic smart fallback checklist
    return {
      categories: [
        {
          category: 'clothing',
          items: [
            `Weather-appropriate attire for ${params.destination}`,
            'Comfortable cushioned walking shoes',
            'Light layers & cardigan / windbreaker',
            'Smart casual evening outfit',
            'Sleepwear & extra socks',
          ],
        },
        {
          category: 'documents',
          items: [
            'Passport & ID documents (physical + cloud backup)',
            'Flight e-tickets and hotel check-in vouchers',
            'Travel insurance policy document',
            'Debit / Credit cards notified for overseas use',
          ],
        },
        {
          category: 'electronics',
          items: [
            'Universal travel plug adapter',
            'Portable power bank & multi-port USB cable',
            'Phone charger & earphones',
            'E-reader or tablet with offline downloads',
          ],
        },
        {
          category: 'toiletries',
          items: [
            'Travel-sized shampoo & body wash (TSA compliant)',
            'High-SPF sunscreen & insect repellent',
            'Personal first-aid kit (pain relief, motion sickness)',
            'Toothbrush, toothpaste & dental floss',
          ],
        },
        {
          category: 'misc',
          items: [
            'Compact collapsible umbrella',
            'Reusable insulated water bottle',
            'Lightweight daypack for sightseeing',
            'Luggage tags and TSA-approved locks',
          ],
        },
      ],
    };
  }
}
