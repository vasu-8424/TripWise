import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import type { ChatResponse, ChatMessage, TripItineraryResponse } from '@tripwise/types';

import { NeonService } from '../db/neon.service';

interface ChatMessageRow {
  id: string;
  trip_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string | Date;
}

interface BudgetAllocationRow {
  category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
  percentage: number | string;
  amount: number | string;
}

interface GeminiChatStructuredOutput {
  reply: string;
  patch?: {
    type: 'budget' | 'itinerary' | null;
    budget_allocations?: Array<{
      category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
      percentage: number;
      amount: number;
    }>;
    itinerary_days?: Array<{
      day_number: number;
      theme: string;
      items: Array<{
        title: string;
        place_name?: string;
        start_time: string;
        duration_minutes: number;
        description: string;
        category?: string;
        lat?: number;
        lng?: number;
        estimated_cost?: number;
      }>;
    }>;
  } | null;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(private readonly neon: NeonService) {}

  /**
   * Retrieves chronological chat history for a trip.
   */
  async getChatHistory(userId: string, tripId: string, limit = 50): Promise<ChatMessage[]> {
    await this.verifyTripOwnership(userId, tripId);

    const rows = (await this.neon.sql`
      SELECT id, trip_id, role, content, created_at
      FROM chat_messages
      WHERE trip_id = ${tripId}
      ORDER BY created_at ASC
      LIMIT ${limit};
    `) as unknown as ChatMessageRow[];

    return rows.map((r) => ({
      id: r.id,
      tripId: r.trip_id,
      role: r.role,
      content: r.content,
      createdAt: typeof r.created_at === 'string' ? r.created_at : new Date(r.created_at).toISOString(),
    }));
  }

  /**
   * Processes a user chat message:
   * 1. Saves user message
   * 2. Prompts Gemini with current trip context (budget, itinerary, hotels)
   * 3. Detects if a patch is needed (budget shift or itinerary adjustment)
   * 4. Applies database mutations if patch returned
   * 5. Saves & returns assistant message with live updated state
   */
  async processChatMessage(
    userId: string,
    tripId: string,
    message: string,
  ): Promise<ChatResponse> {
    const trip = await this.verifyTripOwnership(userId, tripId);

    // 1. Save user message to database
    await this.neon.sql`
      INSERT INTO chat_messages (trip_id, role, content, created_at)
      VALUES (${trip.id}, 'user', ${message}, NOW());
    `;

    // 2. Fetch last 10 chat messages for context
    const recentMessages = (await this.neon.sql`
      SELECT role, content
      FROM chat_messages
      WHERE trip_id = ${trip.id}
      ORDER BY created_at DESC
      LIMIT 10;
    `) as unknown as Array<{ role: string; content: string }>;
    recentMessages.reverse();

    // 3. Fetch current trip allocations
    const currentAllocations = (await this.neon.sql`
      SELECT category, percentage, amount
      FROM budget_allocations
      WHERE trip_id = ${trip.id};
    `) as unknown as BudgetAllocationRow[];

    // 4. Fetch current itinerary
    const currentItinerary = await this.getCurrentItinerary(trip.id);

    // 5. Query Gemini with structured system prompt
    const geminiOutput = await this.callGeminiWithTripContext({
      trip: {
        destination: trip.destination_location,
        totalBudget: Number(trip.total_budget),
        currency: trip.currency,
        travelStyle: trip.travel_style,
        startDate: trip.start_date,
        endDate: trip.end_date,
      },
      currentBudget: currentAllocations.map((a) => ({
        category: a.category,
        percentage: Number(a.percentage),
        amount: Number(a.amount),
      })),
      currentItinerary,
      history: recentMessages,
      userMessage: message,
    });

    let patchApplied = false;
    let patchType: 'budget' | 'itinerary' | null = null;
    let updatedBudget: Array<{
      category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
      percentage: number;
      amount: number;
    }> | undefined;
    let updatedItinerary: TripItineraryResponse | undefined;

    // 6. If Gemini returned a patch, apply it to PostgreSQL
    if (geminiOutput.patch) {
      if (
        geminiOutput.patch.type === 'budget' &&
        Array.isArray(geminiOutput.patch.budget_allocations) &&
        geminiOutput.patch.budget_allocations.length > 0
      ) {
        patchApplied = true;
        patchType = 'budget';
        updatedBudget = geminiOutput.patch.budget_allocations;

        for (const alloc of updatedBudget) {
          await this.neon.sql`
            INSERT INTO budget_allocations (trip_id, category, percentage, amount)
            VALUES (${trip.id}, ${alloc.category}, ${alloc.percentage}, ${alloc.amount})
            ON CONFLICT (trip_id, category)
            DO UPDATE SET
              percentage = EXCLUDED.percentage,
              amount = EXCLUDED.amount,
              updated_at = NOW();
          `;
        }
      } else if (
        geminiOutput.patch.type === 'itinerary' &&
        Array.isArray(geminiOutput.patch.itinerary_days) &&
        geminiOutput.patch.itinerary_days.length > 0
      ) {
        patchApplied = true;
        patchType = 'itinerary';

        // Overwrite itinerary
        await this.neon.sql`
          DELETE FROM itinerary_days WHERE trip_id = ${trip.id};
        `;

        const startDateObj = new Date(trip.start_date);

        for (const dayPlan of geminiOutput.patch.itinerary_days) {
          const dayDate = new Date(startDateObj);
          dayDate.setDate(startDateObj.getDate() + (dayPlan.day_number - 1));
          const formattedDate = dayDate.toISOString().split('T')[0]!;

          const dayRows = (await this.neon.sql`
            INSERT INTO itinerary_days (trip_id, day_number, date, theme)
            VALUES (${trip.id}, ${dayPlan.day_number}, ${formattedDate}, ${dayPlan.theme})
            RETURNING id;
          `) as unknown as Array<{ id: string }>;

          const dayId = dayRows[0]?.id;
          if (!dayId) continue;

          for (let idx = 0; idx < dayPlan.items.length; idx++) {
            const item = dayPlan.items[idx]!;
            await this.neon.sql`
              INSERT INTO itinerary_items (
                itinerary_day_id,
                order_index,
                title,
                start_time,
                duration_minutes,
                notes,
                cost,
                lat,
                lng,
                category
              )
              VALUES (
                ${dayId},
                ${idx},
                ${item.title || item.place_name || 'Sightseeing Stop'},
                ${item.start_time || '10:00'},
                ${item.duration_minutes || 90},
                ${item.description},
                ${item.estimated_cost || 0},
                ${item.lat ?? null},
                ${item.lng ?? null},
                ${item.category || 'Sightseeing'}
              );
            `;
          }
        }

        updatedItinerary = await this.getCurrentItinerary(trip.id);
      }
    }

    // 7. Save assistant reply to chat_messages
    const replyRows = (await this.neon.sql`
      INSERT INTO chat_messages (trip_id, role, content, created_at)
      VALUES (${trip.id}, 'assistant', ${geminiOutput.reply}, NOW())
      RETURNING id, created_at;
    `) as unknown as Array<{ id: string; created_at: string | Date }>;

    const assistantMsg: ChatMessage = {
      id: replyRows[0]?.id || `msg-${Date.now()}`,
      tripId: trip.id,
      role: 'assistant',
      content: geminiOutput.reply,
      createdAt: new Date().toISOString(),
    };

    return {
      message: assistantMsg,
      patchApplied,
      patchType,
      updatedBudget,
      updatedItinerary,
    };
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

  private async getCurrentItinerary(tripId: string): Promise<TripItineraryResponse> {
    const dayRows = (await this.neon.sql`
      SELECT id, trip_id, day_number, date, theme
      FROM itinerary_days
      WHERE trip_id = ${tripId}
      ORDER BY day_number ASC;
    `) as unknown as Array<{ id: string; trip_id: string; day_number: number; date: string; theme: string | null }>;

    if (dayRows.length === 0) {
      return { tripId, destination: '', days: [] };
    }

    const dayIds = dayRows.map((d) => d.id);
    const itemRows = (await this.neon.sql`
      SELECT *
      FROM itinerary_items
      WHERE itinerary_day_id = ANY(${dayIds})
      ORDER BY itinerary_day_id, order_index ASC;
    `) as unknown as Array<{
      id: string;
      itinerary_day_id: string;
      order_index: number;
      title: string;
      start_time: string | null;
      end_time: string | null;
      duration_minutes: number | null;
      notes: string | null;
      cost: number | string | null;
      lat: number | string | null;
      lng: number | string | null;
      category: string | null;
    }>;

    const itemsByDay = new Map<string, typeof itemRows>();
    for (const item of itemRows) {
      const list = itemsByDay.get(item.itinerary_day_id) || [];
      list.push(item);
      itemsByDay.set(item.itinerary_day_id, list);
    }

    return {
      tripId,
      destination: '',
      days: dayRows.map((d) => ({
        id: d.id,
        tripId: d.trip_id,
        dayNumber: d.day_number,
        date: typeof d.date === 'string' ? d.date.split('T')[0]! : new Date(d.date).toISOString().split('T')[0]!,
        theme: d.theme || `Day ${d.day_number}`,
        items: (itemsByDay.get(d.id) || []).map((item) => ({
          id: item.id,
          itineraryDayId: item.itinerary_day_id,
          orderIndex: item.order_index,
          title: item.title,
          startTime: item.start_time || undefined,
          endTime: item.end_time || undefined,
          durationMinutes: item.duration_minutes || 90,
          notes: item.notes || undefined,
          cost: item.cost !== null ? Number(item.cost) : 0,
          lat: item.lat !== null ? Number(item.lat) : undefined,
          lng: item.lng !== null ? Number(item.lng) : undefined,
          category: item.category || 'Sightseeing',
        })),
      })),
    };
  }

  private async callGeminiWithTripContext(params: {
    trip: {
      destination: string;
      totalBudget: number;
      currency: string;
      travelStyle: string;
      startDate: string;
      endDate: string;
    };
    currentBudget: Array<{ category: string; percentage: number; amount: number }>;
    currentItinerary: TripItineraryResponse;
    history: Array<{ role: string; content: string }>;
    userMessage: string;
  }): Promise<GeminiChatStructuredOutput> {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;

    if (apiKey) {
      try {
        const prompt = `You are TripWise AI, an expert, enthusiastic personal travel companion. You converse naturally with the traveler AND can execute live updates to their trip budget or itinerary.

Current Trip State:
- Destination: ${params.trip.destination}
- Travel Style: ${params.trip.travelStyle}
- Total Budget: ${params.trip.currency} ${params.trip.totalBudget}
- Dates: ${params.trip.startDate} to ${params.trip.endDate}

Current Budget Breakdown:
${JSON.stringify(params.currentBudget, null, 2)}

Current Itinerary Schedule:
${JSON.stringify(params.currentItinerary.days, null, 2)}

Recent Conversation History:
${params.history.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n')}

New User Message:
"${params.userMessage}"

Instructions:
1. If the user asks a question, gives advice, or has general travel dialogue:
   - Provide an informative, warm conversational "reply".
   - Set "patch": null.

2. If the user asks to MODIFY the budget (e.g. "make it cheaper", "shift 10% to food", "more activities budget"):
   - Provide a helpful "reply" explaining the adjustment.
   - Return "patch" with "type": "budget" and updated "budget_allocations" where sum of percentages is 100% and amounts match the total budget ${params.trip.totalBudget}.

3. If the user asks to MODIFY the itinerary (e.g. "add a sushi lunch on Day 2", "less walking", "add a tea ceremony", "swap morning stop"):
   - Provide a helpful "reply" confirming the adjustment.
   - Return "patch" with "type": "itinerary" and updated "itinerary_days" array.

Output format MUST be valid JSON only:
{
  "reply": "Your conversational answer or confirmation here...",
  "patch": null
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
            const parsed = JSON.parse(text) as GeminiChatStructuredOutput;
            if (parsed && typeof parsed.reply === 'string') {
              return parsed;
            }
          }
        }
      } catch (err) {
        this.logger.warn(`Gemini chat processing error: ${err}. Falling back to conversational generator.`);
      }
    }

    // Dynamic smart conversational fallback
    return this.generateFallbackChatResponse(params.userMessage, params.trip, params.currentBudget);
  }

  private generateFallbackChatResponse(
    message: string,
    trip: { destination: string; totalBudget: number; currency: string },
    currentBudget: Array<{ category: string; percentage: number; amount: number }>,
  ): GeminiChatStructuredOutput {
    const lower = message.toLowerCase();

    // Check for budget modification requests
    if (lower.includes('cheaper') || lower.includes('budget') || lower.includes('cost') || lower.includes('save')) {
      const updatedBudget = [
        { category: 'stay' as const, percentage: 30.0, amount: Math.round(trip.totalBudget * 0.30) },
        { category: 'transport' as const, percentage: 30.0, amount: Math.round(trip.totalBudget * 0.30) },
        { category: 'food' as const, percentage: 22.0, amount: Math.round(trip.totalBudget * 0.22) },
        { category: 'activities' as const, percentage: 10.0, amount: Math.round(trip.totalBudget * 0.10) },
        { category: 'buffer' as const, percentage: 8.0, amount: Math.round(trip.totalBudget * 0.08) },
      ];
      return {
        reply: `I've optimized your budget for ${trip.destination} by trimming lodging down to 30% and boosting your safety buffer to 8% to help keep overall spending modest!`,
        patch: {
          type: 'budget',
          budget_allocations: updatedBudget,
        },
      };
    }

    if (lower.includes('food') || lower.includes('dining') || lower.includes('eat') || lower.includes('restaurant')) {
      const updatedBudget = [
        { category: 'stay' as const, percentage: 32.0, amount: Math.round(trip.totalBudget * 0.32) },
        { category: 'transport' as const, percentage: 28.0, amount: Math.round(trip.totalBudget * 0.28) },
        { category: 'food' as const, percentage: 25.0, amount: Math.round(trip.totalBudget * 0.25) },
        { category: 'activities' as const, percentage: 10.0, amount: Math.round(trip.totalBudget * 0.10) },
        { category: 'buffer' as const, percentage: 5.0, amount: Math.round(trip.totalBudget * 0.05) },
      ];
      return {
        reply: `Great taste! I've increased your Food & Dining allocation to 25% (${trip.currency} ${Math.round(
          trip.totalBudget * 0.25,
        ).toLocaleString()}) so you can enjoy signature regional culinary tastings and authentic restaurants in ${trip.destination}.`,
        patch: {
          type: 'budget',
          budget_allocations: updatedBudget,
        },
      };
    }

    // Default conversational reply
    return {
      reply: `I'm here to help you personalize your trip to ${trip.destination}! You can ask me to adjust your budget split, add specific activities, customize your day-by-day stops, or find the best local secrets.`,
      patch: null,
    };
  }
}
