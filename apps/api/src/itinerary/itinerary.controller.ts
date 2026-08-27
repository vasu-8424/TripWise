import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { ItineraryService } from './itinerary.service';

@Controller('trips/:id/itinerary')
@UseGuards(NeonAuthGuard)
export class ItineraryController {
  constructor(private readonly itineraryService: ItineraryService) {}

  /**
   * GET /trips/:id/itinerary
   * Returns current day-by-day itinerary.
   */
  @Get()
  async getItinerary(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    return this.itineraryService.getTripItinerary(user.id, tripId);
  }

  /**
   * POST /trips/:id/itinerary/generate
   * Generates or regenerates an AI structured itinerary using Gemini + pgvector retrieved context.
   */
  @Post('generate')
  async generateItinerary(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Body('userNotes') userNotes?: string,
  ) {
    return this.itineraryService.generateTripItinerary(user.id, tripId, userNotes);
  }

  /**
   * PUT /trips/:id/itinerary/reorder
   * Reorders items within an itinerary day following drag-and-drop.
   */
  @Put('reorder')
  async reorderItems(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Body() body: { dayId: string; itemIds: string[] },
  ) {
    return this.itineraryService.reorderItineraryItems(
      user.id,
      tripId,
      body.dayId,
      body.itemIds,
    );
  }
}
