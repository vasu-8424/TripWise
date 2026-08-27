import { Module } from '@nestjs/common';

import { PlacesController } from './places.controller';
import { PlacesService } from './places.service';
import { PlacesFetcherService } from './places-fetcher.service';
import { TripsModule } from '../trips/trips.module';

@Module({
  imports: [TripsModule],
  controllers: [PlacesController],
  providers: [PlacesService, PlacesFetcherService],
  exports: [PlacesService, PlacesFetcherService],
})
export class PlacesModule {}
