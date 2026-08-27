import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS — allow frontend origins
  const allowedOrigin = process.env['CORS_ORIGIN'];
  app.enableCors({
    origin: allowedOrigin ? [allowedOrigin, 'http://localhost:3000', /\.vercel\.app$/] : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const port = process.env['PORT'] ? parseInt(process.env['PORT'], 10) : 3001;
  await app.listen(port, '0.0.0.0');

  console.log(`🚀 TripWise API running on port ${port}`);
}

bootstrap();
