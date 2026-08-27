import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';

import { NeonAuthGuard, CurrentUser } from '../common';
import type { NeonUser } from '../common';
import { TripsService } from '../trips/trips.service';
import { PlacesService } from './places.service';

@Controller()
export class PlacesController {
  constructor(
    private readonly placesService: PlacesService,
    private readonly tripsService: TripsService,
  ) {}

  /**
   * GET /trips/:id/places/suggestions
   * Returns AI & Google Places suggestions for the trip's destination,
   * filtered by travel style and cached in PostgreSQL for 30 days.
   */
  @Get('trips/:id/places/suggestions')
  @UseGuards(NeonAuthGuard)
  async getTripPlacesSuggestions(
    @CurrentUser() user: NeonUser,
    @Param('id') tripId: string,
  ) {
    const trip = await this.tripsService.findOne(user.id, tripId);
    return this.placesService.getSuggestedPlacesForTrip(
      trip.id,
      trip.destination_location,
      trip.travel_style,
    );
  }

  /**
   * GET /places/autocomplete
   * Live Google Places Autocomplete (types=(cities)) with real lat/lng & place_id.
   */
  @Get('places/autocomplete')
  async autocompletePlaces(
    @Query('input') input?: string,
    @Query('query') query?: string,
  ) {
    const searchTerm = input || query || '';
    return this.placesService.searchLocations(searchTerm);
  }

  /**
   * GET /places/destination-photo
   * Returns a high-resolution Google Places photo for the destination, cached in PostgreSQL.
   */
  @Get('places/destination-photo')
  async getDestinationPhoto(
    @Query('destination') destination: string,
    @Query('placeId') placeId?: string,
  ) {
    const photoUrl = await this.placesService.getDestinationPhoto(destination, placeId);
    return { destination, photoUrl };
  }

  /**
   * GET /places/suggestions
   * Generic destination places query.
   */
  @Get('places/suggestions')
  async getGenericPlacesSuggestions(
    @Query('destination') destination: string,
    @Query('travel_style') travelStyle?: string,
  ) {
    return this.placesService.getSuggestedPlacesForTrip(
      'generic',
      destination || 'Kyoto, Japan',
      travelStyle || 'mixed',
    );
  }
}
