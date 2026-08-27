import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { TripsService } from './trips.service';
import { CreateTripDto } from './dto/create-trip.dto';
import { UpdateBudgetAllocationsDto } from './dto/update-budget.dto';

@Controller('trips')
@UseGuards(NeonAuthGuard)
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  /**
   * POST /trips
   * Creates a new trip and computes ML-based budget allocations.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() user: NeonUser,
    @Body() dto: CreateTripDto,
  ) {
    return this.tripsService.create(user.id, dto);
  }

  /**
   * GET /trips
   * Returns all trips for the authenticated user.
   */
  @Get()
  findAll(@CurrentUser() user: NeonUser) {
    return this.tripsService.findAll(user.id);
  }

  /**
   * GET /trips/:id
   * Returns a specific trip by ID for the authenticated user.
   */
  @Get(':id')
  findOne(
    @CurrentUser() user: NeonUser,
    @Param('id') id: string,
  ) {
    return this.tripsService.findOne(user.id, id);
  }

  /**
   * GET /trips/:id/map-data
   * Returns all selected/suggested places and hotel location together,
   * structured for direct use with a map library (array of {id, name, category, lat, lng, type: 'place'|'hotel'}).
   */
  @Get(':id/map-data')
  getMapData(
    @CurrentUser() user: NeonUser,
    @Param('id') id: string,
  ) {
    return this.tripsService.getMapData(user.id, id);
  }

  /**
   * PATCH /trips/:id/budget
   * Overrides/updates budget category allocations for a specific trip.
   */
  @Patch(':id/budget')
  updateBudget(
    @CurrentUser() user: NeonUser,
    @Param('id') id: string,
    @Body() dto: UpdateBudgetAllocationsDto,
  ) {
    return this.tripsService.updateBudgetAllocations(user.id, id, dto);
  }
}
