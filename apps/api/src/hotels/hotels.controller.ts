import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { HotelsService } from './hotels.service';

@Controller('trips/:id/hotels')
@UseGuards(NeonAuthGuard)
export class HotelsController {
  constructor(private readonly hotelsService: HotelsService) {}

  /**
   * GET /trips/:id/hotels
   * Returns AI-ranked hotel recommendations for the trip.
   */
  @Get()
  async getTripHotels(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    return this.hotelsService.getRankedHotelsForTrip(user.id, tripId);
  }

  /**
   * POST /trips/:id/hotels/select
   * Selects a single hotel for the trip itinerary.
   */
  @Post('select')
  async selectHotel(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Body('hotelId') hotelId: string,
  ) {
    return this.hotelsService.selectHotel(user.id, tripId, hotelId);
  }
}
