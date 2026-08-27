import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { WeatherService } from './weather.service';

@Controller('trips/:id/weather')
@UseGuards(NeonAuthGuard)
export class WeatherController {
  constructor(private readonly weatherService: WeatherService) {}

  /**
   * GET /trips/:id/weather
   * Returns 5-day daily forecast and short AI travel advisory note.
   */
  @Get()
  async getTripWeather(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    return this.weatherService.getTripWeather(user.id, tripId);
  }
}
