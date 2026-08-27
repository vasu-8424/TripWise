import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Request, Response, NextFunction } from 'express';

import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('HTTP');
  const app = await NestFactory.create(AppModule);

  // Request duration logging middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    const { method, originalUrl } = req;

    res.on('finish', () => {
      const duration = Date.now() - start;
      const { statusCode } = res;
      logger.log(`[HTTP] ${method} ${originalUrl} ${statusCode} - ${duration}ms`);
    });

    next();
  });

  // CORS — allow frontend origins
  const allowedOrigin = process.env['CORS_ORIGIN'];
  app.enableCors({
    origin: allowedOrigin ? [allowedOrigin, 'http://localhost:3000', /\.vercel\.app$/] : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id'],
  });

  const port = process.env['PORT'] ? parseInt(process.env['PORT'], 10) : 3001;
  await app.listen(port, '0.0.0.0');

  console.log(`🚀 TripWise API running on port ${port}`);
}

bootstrap();
