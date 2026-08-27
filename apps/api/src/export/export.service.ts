import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { NeonService } from '../db/neon.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfmake = require('pdfmake');

pdfmake.addFonts({
  Helvetica: {
    normal: 'Helvetica',
    bold: 'Helvetica-Bold',
    italics: 'Helvetica-Oblique',
    bolditalics: 'Helvetica-BoldOblique',
  },
});

@Injectable()
export class ExportService {
  private readonly logger = new Logger(ExportService.name);

  constructor(private readonly neon: NeonService) {}

  /**
   * Generates a branded, publication-ready PDF itinerary buffer.
   */
  async generateTripPdf(userId: string, tripId: string): Promise<{ buffer: Buffer; destination: string }> {
    // 1. Fetch trip metadata
    const trip = await this.verifyTripOwnership(userId, tripId);
    const destination = trip.destination_location;
    const currency = trip.currency || 'USD';
    const totalBudget = Number(trip.total_budget);

    // 2. Fetch budget allocations
    const allocations = (await this.neon.sql`
      SELECT category, percentage, amount
      FROM budget_allocations
      WHERE trip_id = ${tripId}
      ORDER BY amount DESC;
    `) as unknown as Array<{ category: string; percentage: number | string; amount: number | string }>;

    // 3. Fetch selected hotel
    const hotelRows = (await this.neon.sql`
      SELECT name, price_per_night, rating, why_recommended, distance_km
      FROM hotels
      WHERE trip_id = ${tripId}
      ORDER BY is_selected DESC, score DESC
      LIMIT 1;
    `) as unknown as Array<{
      name: string;
      price_per_night: number | string;
      rating: number | string | null;
      why_recommended: string | null;
      distance_km: number | string | null;
    }>;
    const selectedHotel = hotelRows[0] || null;

    // 3.5. Fetch selected or recommended travel option
    const transitRows = (await this.neon.sql`
      SELECT *
      FROM transit_options
      WHERE trip_id = ${tripId}
      ORDER BY is_selected DESC, is_recommended_best DESC
      LIMIT 1;
    `) as unknown as Array<{
      title: string;
      provider_or_line: string;
      duration_formatted: string;
      estimated_cost_per_person: number | string;
      departure_hub: string;
      arrival_hub: string;
      tag: string;
      booking_tip: string;
    }>;
    const selectedTransit = transitRows[0] || null;

    // 4. Fetch itinerary days and items
    const dayRows = (await this.neon.sql`
      SELECT id, day_number, date, theme
      FROM itinerary_days
      WHERE trip_id = ${tripId}
      ORDER BY day_number ASC;
    `) as unknown as Array<{ id: string; day_number: number; date: string; theme: string | null }>;

    const dayIds = dayRows.map((d) => d.id);
    let itemRows: Array<{
      itinerary_day_id: string;
      order_index: number;
      title: string;
      start_time: string | null;
      duration_minutes: number | null;
      notes: string | null;
      cost: number | string | null;
      category: string | null;
    }> = [];

    if (dayIds.length > 0) {
      itemRows = (await this.neon.sql`
        SELECT itinerary_day_id, order_index, title, start_time, duration_minutes, notes, cost, category
        FROM itinerary_items
        WHERE itinerary_day_id = ANY(${dayIds})
        ORDER BY itinerary_day_id, order_index ASC;
      `) as unknown as typeof itemRows;
    }

    const itemsByDay = new Map<string, typeof itemRows>();
    for (const item of itemRows) {
      const list = itemsByDay.get(item.itinerary_day_id) || [];
      list.push(item);
      itemsByDay.set(item.itinerary_day_id, list);
    }

    // 4.5. Fetch packing items
    let packingRows: Array<{ item_name: string; category: string; is_packed: boolean }> = [];
    try {
      packingRows = (await this.neon.sql`
        SELECT item_name, category, is_packed
        FROM packing_items
        WHERE trip_id = ${tripId}
        ORDER BY category ASC, item_name ASC;
      `) as unknown as typeof packingRows;
    } catch {
      // ignore
    }

    // 5. Build PDF Document Definition
    const formattedStartDate = new Date(trip.start_date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const formattedEndDate = new Date(trip.end_date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const docDefinition: any = {
      defaultStyle: {
        font: 'Helvetica',
        fontSize: 9.5,
        color: '#1A1A1A',
        lineHeight: 1.25,
      },
      pageMargins: [42, 48, 42, 48],
      header: (currentPage: number, pageCount: number) => {
        return {
          columns: [
            { text: 'TRIPWISE AI • PRIVATE CLIENT BESPOKE DOSSIER', color: '#1A1A1A', fontSize: 7.5, bold: true, characterSpacing: 1 },
            { text: `Page ${currentPage} of ${pageCount}`, alignment: 'right', color: '#767676', fontSize: 7.5 },
          ],
          margin: [42, 22, 42, 0],
        };
      },
      footer: () => {
        return {
          columns: [
            {
              text: 'Confidential • Curated exclusively by TripWise AI Intelligent Itinerary Architecture',
              color: '#767676',
              fontSize: 7.5,
            },
            {
              text: new Date().toLocaleDateString('en-US', { dateStyle: 'long' }),
              alignment: 'right',
              color: '#767676',
              fontSize: 7.5,
            },
          ],
          margin: [42, 0, 42, 22],
        };
      },
      content: [
        // Executive Top Banner
        {
          table: {
            widths: ['*'],
            body: [
              [
                {
                  fillColor: '#0A0A0A',
                  margin: [18, 16, 18, 16],
                  stack: [
                    { text: 'BESPOKE TRAVEL ITINERARY DOSSIER', color: '#FFFFFF', fontSize: 8, bold: true, characterSpacing: 1.5 },
                    { text: destination.toUpperCase(), color: '#FFFFFF', fontSize: 24, bold: true, margin: [0, 4, 0, 6] },
                    {
                      text: `DATES: ${formattedStartDate.toUpperCase()} – ${formattedEndDate.toUpperCase()}   •   STYLE: ${trip.travel_style.toUpperCase()}   •   TOTAL BUDGET: ${currency} ${totalBudget.toLocaleString()}`,
                      color: '#D1D5DB',
                      fontSize: 8.5,
                      bold: true,
                    },
                  ],
                },
              ],
            ],
          },
          layout: 'noBorders',
          margin: [0, 0, 0, 16],
        },

        // Selected Accommodation Card
        ...(selectedHotel
          ? [
              {
                text: '01. SELECTED ACCOMMODATION & STAY',
                fontSize: 10,
                bold: true,
                color: '#0A0A0A',
                characterSpacing: 0.5,
                margin: [0, 6, 0, 6],
              },
              {
                table: {
                  widths: ['*'],
                  body: [
                    [
                      {
                        fillColor: '#FAFAFA',
                        borderColor: ['#E5E7EB', '#E5E7EB', '#E5E7EB', '#E5E7EB'],
                        margin: [14, 10, 14, 10],
                        stack: [
                          {
                            columns: [
                              { text: selectedHotel.name, bold: true, fontSize: 12, color: '#0A0A0A' },
                              {
                                text: `${currency} ${Number(selectedHotel.price_per_night).toLocaleString()} / night`,
                                bold: true,
                                color: '#0A0A0A',
                                alignment: 'right',
                              },
                            ],
                          },
                          {
                            text: `Guest Rating: ★ ${selectedHotel.rating ? Number(selectedHotel.rating).toFixed(1) : '4.8'} • Proximity: ${selectedHotel.distance_km ? `${selectedHotel.distance_km} km to center` : 'Prime location'}`,
                            fontSize: 8.5,
                            color: '#767676',
                            margin: [0, 3, 0, 3],
                          },
                          ...(selectedHotel.why_recommended
                            ? [
                                {
                                  text: `Why recommended: ${selectedHotel.why_recommended}`,
                                  fontSize: 8.5,
                                  color: '#374151',
                                  italics: true,
                                },
                              ]
                            : []),
                        ],
                      },
                    ],
                  ],
                },
                margin: [0, 0, 0, 14],
              },
            ]
          : []),

        // Travel & Transit Plan
        ...(selectedTransit
          ? [
              {
                text: '02. CURATED TRANSIT & TRAVEL PLAN',
                fontSize: 10,
                bold: true,
                color: '#0A0A0A',
                characterSpacing: 0.5,
                margin: [0, 6, 0, 6],
              },
              {
                table: {
                  widths: ['*'],
                  body: [
                    [
                      {
                        fillColor: '#FAFAFA',
                        borderColor: ['#E5E7EB', '#E5E7EB', '#E5E7EB', '#E5E7EB'],
                        margin: [14, 10, 14, 10],
                        stack: [
                          {
                            columns: [
                              { text: `★ ${selectedTransit.title} (${selectedTransit.tag})`, bold: true, fontSize: 11, color: '#0A0A0A' },
                              {
                                text: `${currency} ${Number(selectedTransit.estimated_cost_per_person).toLocaleString()} / person`,
                                bold: true,
                                color: '#0A0A0A',
                                alignment: 'right',
                              },
                            ],
                          },
                          {
                            text: `Carrier: ${selectedTransit.provider_or_line} • Travel Time: ${selectedTransit.duration_formatted}`,
                            fontSize: 8.5,
                            color: '#374151',
                            margin: [0, 3, 0, 2],
                          },
                          {
                            text: `Route: ${selectedTransit.departure_hub} ➔ ${selectedTransit.arrival_hub}`,
                            fontSize: 8.5,
                            color: '#767676',
                          },
                          ...(selectedTransit.booking_tip
                            ? [
                                {
                                  text: `Concierge Tip: ${selectedTransit.booking_tip}`,
                                  fontSize: 8.5,
                                  color: '#1F2937',
                                  italics: true,
                                  margin: [0, 3, 0, 0],
                                },
                              ]
                            : []),
                        ],
                      },
                    ],
                  ],
                },
                margin: [0, 0, 0, 14],
              },
            ]
          : []),

        // Budget Allocation Breakdown
        ...(allocations.length > 0
          ? [
              {
                text: '03. FINANCIAL ALLOCATION ARCHITECTURE',
                fontSize: 10,
                bold: true,
                color: '#0A0A0A',
                characterSpacing: 0.5,
                margin: [0, 6, 0, 6],
              },
              {
                table: {
                  headerRows: 1,
                  widths: ['*', 'auto', 'auto'],
                  body: [
                    [
                      { text: 'CATEGORY', bold: true, fillColor: '#0A0A0A', color: '#FFFFFF', fontSize: 8 },
                      { text: 'PROPORTION', bold: true, fillColor: '#0A0A0A', color: '#FFFFFF', fontSize: 8, alignment: 'center' },
                      { text: 'ALLOCATED BUDGET', bold: true, fillColor: '#0A0A0A', color: '#FFFFFF', fontSize: 8, alignment: 'right' },
                    ],
                    ...allocations.map((a, idx) => [
                      { text: a.category.toUpperCase(), fontSize: 8.5, fillColor: idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB' },
                      { text: `${Number(a.percentage).toFixed(1)}%`, fontSize: 8.5, alignment: 'center', fillColor: idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB' },
                      { text: `${currency} ${Number(a.amount).toLocaleString()}`, fontSize: 8.5, alignment: 'right', bold: true, fillColor: idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB' },
                    ]),
                  ],
                },
                layout: {
                  hLineWidth: () => 0.5,
                  vLineWidth: () => 0,
                  hLineColor: () => '#E5E7EB',
                },
                margin: [0, 0, 0, 16],
              },
            ]
          : []),

        // Day-by-Day Itinerary Section Header
        {
          text: '04. DAY-BY-DAY CURATED ITINERARY',
          fontSize: 10,
          bold: true,
          color: '#0A0A0A',
          characterSpacing: 0.5,
          margin: [0, 6, 0, 8],
        },

        // Render each itinerary day
        ...dayRows.flatMap((day) => {
          const items = itemsByDay.get(day.id) || [];
          const dayDateFormatted = new Date(day.date).toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          });

          return [
            // Day Header Bar
            {
              table: {
                widths: ['*'],
                body: [
                  [
                    {
                      fillColor: '#F3F4F6',
                      borderColor: ['#E5E7EB', '#E5E7EB', '#E5E7EB', '#E5E7EB'],
                      margin: [10, 6, 10, 6],
                      stack: [
                        { text: `DAY ${day.day_number}  •  ${dayDateFormatted.toUpperCase()}`, bold: true, fontSize: 8.5, color: '#1F2937' },
                        { text: day.theme || 'Curated Highlights & Exploration', bold: true, fontSize: 10.5, color: '#0A0A0A' },
                      ],
                    },
                  ],
                ],
              },
              margin: [0, 6, 0, 4],
            },

            // Stops Table
            items.length > 0
              ? {
                  table: {
                    headerRows: 1,
                    widths: ['auto', '*', 'auto', 'auto'],
                    body: [
                      [
                        { text: 'SCHEDULE', bold: true, fillColor: '#FAFAFA', color: '#767676', fontSize: 8 },
                        { text: 'EXPERIENCE & LOCATION', bold: true, fillColor: '#FAFAFA', color: '#767676', fontSize: 8 },
                        { text: 'DURATION', bold: true, fillColor: '#FAFAFA', color: '#767676', fontSize: 8, alignment: 'center' },
                        { text: 'EST. COST', bold: true, fillColor: '#FAFAFA', color: '#767676', fontSize: 8, alignment: 'right' },
                      ],
                      ...items.map((item, idx) => [
                        { text: item.start_time || '09:30', fontSize: 8.5, bold: true, color: '#0A0A0A' },
                        {
                          stack: [
                            { text: `${idx + 1}. ${item.title}`, bold: true, fontSize: 9, color: '#0A0A0A' },
                            ...(item.notes ? [{ text: item.notes, fontSize: 8, color: '#4B5563', margin: [0, 1, 0, 0] }] : []),
                          ],
                        },
                        { text: `${item.duration_minutes || 90} min`, fontSize: 8.5, alignment: 'center', color: '#767676' },
                        {
                          text: Number(item.cost) > 0 ? `${currency} ${item.cost}` : 'Complimentary',
                          fontSize: 8.5,
                          alignment: 'right',
                          color: '#0A0A0A',
                          bold: true,
                        },
                      ]),
                    ],
                  },
                  layout: {
                    hLineWidth: () => 0.5,
                    vLineWidth: () => 0,
                    hLineColor: () => '#F3F4F6',
                  },
                  margin: [0, 0, 0, 10],
                }
              : {
                  text: 'No scheduled activities recorded for this day.',
                  fontSize: 8,
                  color: '#9CA3AF',
                  italics: true,
                  margin: [0, 0, 0, 10],
                },
          ];
        }),

        // Section 05: Essential Packing & Preparation Brief
        ...(packingRows.length > 0
          ? [
              {
                text: '05. ESSENTIAL PACKING & PREPARATION BRIEF',
                fontSize: 10,
                bold: true,
                color: '#0A0A0A',
                characterSpacing: 0.5,
                margin: [0, 8, 0, 6],
              },
              {
                table: {
                  widths: ['*'],
                  body: [
                    [
                      {
                        fillColor: '#FAFAFA',
                        borderColor: ['#E5E7EB', '#E5E7EB', '#E5E7EB', '#E5E7EB'],
                        margin: [12, 8, 12, 8],
                        stack: [
                          {
                            text: packingRows.map((p) => `[  ]  ${p.item_name} (${p.category})`).join('     •     '),
                            fontSize: 8,
                            color: '#374151',
                            lineHeight: 1.4,
                          },
                        ],
                      },
                    ],
                  ],
                },
                margin: [0, 0, 0, 14],
              },
            ]
          : []),
      ],
    };

    // 6. Generate PDF Buffer
    const pdfDoc = pdfmake.createPdf(docDefinition);
    const buffer: Buffer = await pdfDoc.getBuffer();
    return { buffer, destination };
  }

  private async verifyTripOwnership(userId: string, tripId: string) {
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
    if (!trip) throw new NotFoundException(`Trip ${tripId} not found`);
    const isDev = process.env['NODE_ENV'] !== 'production' || process.env['ALLOW_DEV_AUTH'] === 'true';
    if (trip.user_id !== userId && !isDev) throw new ForbiddenException('Access denied');
    return trip;
  }
}
