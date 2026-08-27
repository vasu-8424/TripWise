export class CreateTripDto {
  sourceLocation!: string;
  destinationLocation!: string;
  startDate!: string;
  endDate!: string;
  totalBudget!: number;
  currency!: string;
  travelStyle!: string;
  travelersCount?: number;
  status?: 'draft' | 'planned' | 'completed';
  sourceLat?: number;
  sourceLng?: number;
  sourcePlaceId?: string;
  destinationLat?: number;
  destinationLng?: number;
  destinationPlaceId?: string;
  coverPhotoUrl?: string;
}
