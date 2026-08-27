import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { NeonAuthGuard } from '../common/guards/neon-auth.guard';
import type { NeonUser } from '../common/interfaces/neon-user.interface';
import { SelectTransitDto } from './dto/select-transit.dto';
import { TransitService } from './transit.service';

@Controller('trips/:id/transit')
@UseGuards(NeonAuthGuard)
export class TransitController {
  constructor(private readonly transitService: TransitService) {}

  @Get()
  async getTravelOptions(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    return this.transitService.getTravelOptionsForTrip(user.id, tripId);
  }

  @Post('select')
  async selectTravelOption(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Body() dto: SelectTransitDto,
  ) {
    return this.transitService.selectTravelOption(
      user.id,
      tripId,
      dto.transitOptionId,
    );
  }
}
