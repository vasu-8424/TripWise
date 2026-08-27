import { Module } from '@nestjs/common';

import { TransitController } from './transit.controller';
import { TransitService } from './transit.service';
import { TransportService } from './transport.service';

@Module({
  controllers: [TransitController],
  providers: [TransitService, TransportService],
  exports: [TransitService, TransportService],
})
export class TransitModule {}
