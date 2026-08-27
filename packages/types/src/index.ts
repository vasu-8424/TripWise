/**
 * @tripwise/types
 *
 * Shared TypeScript interfaces and types used across the TripWise AI monorepo.
 */

// ─── Common ──────────────────────────────────────────────────────────────────

export type ISODateString = string;
export type MonetaryAmount = number;
export type Currency = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CHF' | 'INR' | 'AUD' | 'CAD' | string;

// ─── User ─────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
  travelPreferences?: Record<string, unknown>;
  createdAt: ISODateString;
}

// ─── Trip ─────────────────────────────────────────────────────────────────────

export type TripStatus = 'draft' | 'planned' | 'completed';
export type TravelStyle = 'adventure' | 'relaxation' | 'culture' | 'food' | 'mixed';

export interface TripRecord {
  id: string;
  userId: string;
  sourceLocation: string;
  destinationLocation: string;
  startDate: string;
  endDate: string;
  totalBudget: number;
  currency: Currency;
  travelStyle: TravelStyle;
  status: TripStatus;
  createdAt: ISODateString;
  allocations?: BudgetAllocation[];
  sourceLat?: number;
  sourceLng?: number;
  sourcePlaceId?: string;
  destinationLat?: number;
  destinationLng?: number;
  destinationPlaceId?: string;
  coverPhotoUrl?: string;
}

export interface CreateTripRequest {
  sourceLocation: string;
  destinationLocation: string;
  startDate: string;
  endDate: string;
  totalBudget: number;
  currency: Currency;
  travelStyle: TravelStyle;
  travelersCount?: number;
  status?: TripStatus;
  sourceLat?: number;
  sourceLng?: number;
  sourcePlaceId?: string;
  destinationLat?: number;
  destinationLng?: number;
  destinationPlaceId?: string;
  coverPhotoUrl?: string;
}

// ─── Budget Allocation ────────────────────────────────────────────────────────

export type BudgetCategory = 'transport' | 'stay' | 'food' | 'activities' | 'buffer';

export interface BudgetAllocation {
  id: string;
  tripId: string;
  category: BudgetCategory;
  amount: number;
  percentage: number;
}

// ─── Hotel ────────────────────────────────────────────────────────────────────

export interface Hotel {
  id: string;
  tripId?: string;
  externalId?: string;
  name: string;
  pricePerNight: number;
  rating?: number;
  amenities: string[];
  score?: number;
  photoUrl?: string;
  isSelected?: boolean;
  whyRecommended?: string;
  distanceKm?: number;
  rawData?: Record<string, unknown>;
}

export interface TripHotelsResponse {
  tripId: string;
  destination: string;
  targetPricePerNight: number;
  totalStayBudget: number;
  tripDurationDays: number;
  hotels: Hotel[];
}

export interface Place {
  id: string;
  destinationName: string;
  name: string;
  category: string;
  description?: string;
  avgVisitMinutes?: number;
  lat?: number;
  lng?: number;
  source?: string;
  photoUrl?: string;
  rating?: number;
  userRatingsTotal?: number;
  placeId?: string;
  createdAt?: string;
}

export interface PlaceSuggestionsResponse {
  tripId: string;
  destination: string;
  travelStyle: string;
  places: Place[];
  fromCache: boolean;
}

export interface ItineraryDay {
  id: string;
  tripId: string;
  dayNumber: number;
  date: string;
  theme?: string;
  items?: ItineraryItem[];
}

export interface ItineraryItem {
  id: string;
  itineraryDayId: string;
  placeId?: string;
  orderIndex: number;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  title: string;
  notes?: string;
  cost?: number;
  lat?: number;
  lng?: number;
  category?: string;
  place?: Place;
}

export interface TripItineraryResponse {
  tripId: string;
  destination: string;
  days: ItineraryDay[];
}

// ─── ML Service Contracts ─────────────────────────────────────────────────────

export interface BudgetScoreRequest {
  tripId: string;
  totalBudget: number;
  destination: string;
  durationDays: number;
  currency: Currency;
}

export interface BudgetScoreResponse {
  tripId: string;
  score: number;
  breakdown: Record<string, number>;
}

export interface HotelRankingRequest {
  hotels: Hotel[];
  preferences: {
    maxBudgetPerNight: number;
    currency: Currency;
    requiredAmenities?: string[];
  };
}

export interface HotelRankingResponse {
  ranked: Array<Hotel & { rankingScore: number }>;
}

export interface ChatMessage {
  id: string;
  tripId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ChatResponse {
  message: ChatMessage;
  patchApplied: boolean;
  patchType?: 'budget' | 'itinerary' | null;
  updatedBudget?: Array<{
    category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
    percentage: number;
    amount: number;
  }>;
  updatedItinerary?: TripItineraryResponse;
}

// ─── Weather & Packing Contracts ──────────────────────────────────────────────

export interface WeatherForecastDay {
  date: string;
  dayOfWeek: string;
  tempMax: number;
  tempMin: number;
  condition: string;
  icon: string;
  rainProbability: number;
}

export interface TripWeatherResponse {
  destination: string;
  forecast: WeatherForecastDay[];
  aiAdvisoryNote?: string;
}

export interface PackingItem {
  id: string;
  tripId: string;
  category: 'clothing' | 'documents' | 'electronics' | 'toiletries' | 'misc' | string;
  itemName: string;
  isPacked: boolean;
  createdAt?: string;
}

export interface PackingListResponse {
  tripId: string;
  totalCount: number;
  packedCount: number;
  items: PackingItem[];
}

// ─── Group Trip & Presence Contracts ─────────────────────────────────────────

export interface TripMember {
  id: string;
  tripId: string;
  userId: string;
  userEmail: string;
  userName?: string;
  role: 'owner' | 'member';
  individualBudgetContribution: number;
  inviteStatus: 'pending' | 'accepted' | 'declined';
  createdAt?: string;
}

export interface TripMembersResponse {
  tripId: string;
  members: TripMember[];
  combinedBudget: number;
  currency: string;
}

export interface MemberPresence {
  userId: string;
  userName: string;
  userAvatar?: string;
  activeDay: number;
  activeDayId?: string;
  lastActive: number;
  color: string;
}

// ─── API Common ───────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  message?: string;
}
