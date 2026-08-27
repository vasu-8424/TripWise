import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { PackingService } from './packing.service';

@Controller('trips/:id/packing-list')
@UseGuards(NeonAuthGuard)
export class PackingController {
  constructor(private readonly packingService: PackingService) {}

  /**
   * GET /trips/:id/packing-list
   * Returns saved packing items with checked status.
   */
  @Get()
  async getPackingList(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    return this.packingService.getPackingList(user.id, tripId);
  }

  /**
   * POST /trips/:id/packing-list/generate
   * Prompts Gemini to generate / regenerate tailored packing checklist.
   */
  @Post('generate')
  async generatePackingList(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Body('weatherSummary') weatherSummary?: string,
  ) {
    return this.packingService.generatePackingList(user.id, tripId, weatherSummary);
  }

  /**
   * PATCH /trips/:id/packing-list/items/:itemId/toggle
   * Toggles packed state for a specific item.
   */
  @Patch('items/:itemId/toggle')
  async toggleItem(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Param('itemId') itemId: string,
    @Body('isPacked') isPacked?: boolean,
  ) {
    return this.packingService.toggleItemPacked(user.id, tripId, itemId, isPacked);
  }
}
