import {
  Controller,
  Get,
  Param,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { ExportService } from './export.service';

@Controller('trips/:id/export')
@UseGuards(NeonAuthGuard)
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  /**
   * GET /trips/:id/export/pdf
   * Generates and downloads a clean, publication-ready PDF itinerary document.
   */
  @Get('pdf')
  async exportTripPdf(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
    @Res() res: Response,
  ) {
    const { buffer, destination } = await this.exportService.generateTripPdf(
      user.id,
      tripId,
    );

    const safeDestName = destination
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 30);
    const filename = `TripWise_${safeDestName}_Itinerary.pdf`;

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });

    res.end(buffer);
  }
}
