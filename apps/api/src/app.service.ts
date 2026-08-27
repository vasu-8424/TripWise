import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  health(): { status: string; timestamp: string } {
    // TODO: Add deeper health checks (DB connectivity, ML service ping, etc.)
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
