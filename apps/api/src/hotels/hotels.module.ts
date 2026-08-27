import { Module } from '@nestjs/common';

import { HotelsController } from './hotels.controller';
import { HotelsService } from './hotels.service';
import { HotelsFetcherService } from './hotels-fetcher.service';
import { TripsModule } from '../trips/trips.module';

@Module({
  imports: [TripsModule],
  controllers: [HotelsController],
  providers: [HotelsService, HotelsFetcherService],
  exports: [HotelsService, HotelsFetcherService],
})
export class HotelsModule {}
