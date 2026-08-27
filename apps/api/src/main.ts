import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS — allow frontend origin
  app.enableCors({
    origin: process.env['CORS_ORIGIN'] ?? 'http://localhost:3000',
  });

  const port = process.env['PORT'] ?? 3001;
  await app.listen(port);

  // TODO: Add Swagger, validation pipes, logging, etc.
  console.warn(`🚀 TripWise API running on http://localhost:${port}/api`);
}

bootstrap();
