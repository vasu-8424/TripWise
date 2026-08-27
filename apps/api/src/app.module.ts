import { Module } from '@nestjs/common';

import { NeonModule } from './db/neon.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { TripsModule } from './trips/trips.module';
import { PlacesModule } from './places/places.module';
import { HotelsModule } from './hotels/hotels.module';
import { ItineraryModule } from './itinerary/itinerary.module';
import { ChatModule } from './chat/chat.module';
import { WeatherModule } from './weather/weather.module';
import { PackingModule } from './packing/packing.module';
import { ExportModule } from './export/export.module';
import { MembersModule } from './members/members.module';
import { TransitModule } from './transit/transit.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    // Database — globally available via @Global() on NeonModule
    NeonModule,
    // Auth — /auth/signup, /auth/login proxy endpoints
    AuthModule,
    // Users — /users/me profile with first-login DB sync
    UsersModule,
    // Trips — /trips endpoints & budget allocation
    TripsModule,
    // Places — Google Places search & 30-day PostgreSQL caching
    PlacesModule,
    // Hotels — Multi-factor ML ranking and selection
    HotelsModule,
    // Itinerary — Gemini AI structured planning with pgvector context
    ItineraryModule,
    // Chat — Conversational companion with live trip patching
    ChatModule,
    // Weather — Open-Meteo 5-day daily forecast & Gemini AI weather advisories
    WeatherModule,
    // Packing — Weather-aware AI packing checklist generator
    PackingModule,
    // Export — PDF itinerary generator
    ExportModule,
    // Members — Group trips, invitations & combined budgets
    MembersModule,
    // Transit — Multi-modal travel options & best option recommendations
    TransitModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

