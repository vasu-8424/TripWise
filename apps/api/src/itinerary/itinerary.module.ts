import { Module } from '@nestjs/common';

import { ItineraryController } from './itinerary.controller';
import { ItineraryService } from './itinerary.service';
import { TripsModule } from '../trips/trips.module';

@Module({
  imports: [TripsModule],
  controllers: [ItineraryController],
  providers: [ItineraryService],
  exports: [ItineraryService],
})
export class ItineraryModule {}
