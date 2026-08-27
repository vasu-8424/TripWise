import { Module } from '@nestjs/common';

import { PackingController } from './packing.controller';
import { PackingService } from './packing.service';
import { TripsModule } from '../trips/trips.module';

@Module({
  imports: [TripsModule],
  controllers: [PackingController],
  providers: [PackingService],
  exports: [PackingService],
})
export class PackingModule {}
