import { Controller, Get } from '@nestjs/common';

import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  root(): { name: string; status: string; timestamp: string } {
    return {
      name: 'TripWise AI Backend API',
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('health')
  health(): { status: string; timestamp: string } {
    return this.appService.health();
  }
}
