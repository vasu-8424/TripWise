export type TripStatus = 'planned' | 'completed' | 'draft';
export type TravelStyle =
  | 'adventure'
  | 'relaxation'
  | 'culture'
  | 'food'
  | 'mixed'
  | 'relaxed'
  | 'cultural'
  | 'luxury'
  | 'budget'
  | 'fast-paced';

export interface Trip {
  id: string;
  destination: string;
  country: string;
  sourceLocation?: string;
  startDate: string; // ISO or formatted YYYY-MM-DD
  endDate: string;   // ISO or formatted YYYY-MM-DD
  totalBudget: number;
  currency: string;
  travelStyle: TravelStyle;
  status: TripStatus;
  imageUrl: string;
  itineraryDaysCount?: number;
  highlight?: string;
  createdAt: string;
}

// Curated mapping of verified, high-resolution iconic landmark photos for global destinations
const FAMOUS_LANDMARK_IMAGES: Record<string, string> = {
  // Delhi (India Gate / Humayun's Tomb)
  delhi: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?q=80&w=1200&auto=format&fit=crop',
  'new delhi': 'https://images.unsplash.com/photo-1587474260584-136574528ed5?q=80&w=1200&auto=format&fit=crop',
  // Kyoto (Fushimi Inari Torii / Pagoda)
  kyoto: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=1200&auto=format&fit=crop',
  // Tokyo (Shibuya / Tokyo Tower)
  tokyo: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?q=80&w=1200&auto=format&fit=crop',
  // Paris (Eiffel Tower)
  paris: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=1200&auto=format&fit=crop',
  // Rome (Colosseum)
  rome: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?q=80&w=1200&auto=format&fit=crop',
  // London (Tower Bridge / Big Ben)
  london: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?q=80&w=1200&auto=format&fit=crop',
  // New York (Manhattan Skyline)
  'new york': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?q=80&w=1200&auto=format&fit=crop',
  nyc: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?q=80&w=1200&auto=format&fit=crop',
  // Bali (Pura Ulun Danu Temple)
  bali: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?q=80&w=1200&auto=format&fit=crop',
  // Amalfi Coast (Cliffside coastal view)
  amalfi: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?q=80&w=1200&auto=format&fit=crop',
  'amalfi coast': 'https://images.unsplash.com/photo-1533105079780-92b9be482077?q=80&w=1200&auto=format&fit=crop',
  // Santorini (Oia whitewashed blue domes)
  santorini: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?q=80&w=1200&auto=format&fit=crop',
  // Agra (Taj Mahal)
  agra: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?q=80&w=1200&auto=format&fit=crop',
  // Mumbai (Gateway of India)
  mumbai: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?q=80&w=1200&auto=format&fit=crop',
  // Jaipur (Hawa Mahal)
  jaipur: 'https://images.unsplash.com/photo-1609946850403-100236a28292?q=80&w=1200&auto=format&fit=crop',
  // Dubai (Burj Khalifa)
  dubai: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?q=80&w=1200&auto=format&fit=crop',
  // Singapore (Marina Bay Sands)
  singapore: 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?q=80&w=1200&auto=format&fit=crop',
  // Barcelona (Sagrada Familia)
  barcelona: 'https://images.unsplash.com/photo-1583422409516-2895a77efded?q=80&w=1200&auto=format&fit=crop',
  // San Francisco (Golden Gate Bridge)
  'san francisco': 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?q=80&w=1200&auto=format&fit=crop',
  // Cairo (Pyramids of Giza)
  cairo: 'https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?q=80&w=1200&auto=format&fit=crop',
  egypt: 'https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?q=80&w=1200&auto=format&fit=crop',
  // Sydney (Opera House)
  sydney: 'https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?q=80&w=1200&auto=format&fit=crop',
  // Bangkok (Wat Arun)
  bangkok: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?q=80&w=1200&auto=format&fit=crop',
  // Venice (Grand Canal)
  venice: 'https://images.unsplash.com/photo-1514890547357-a9ee288728e0?q=80&w=1200&auto=format&fit=crop',
  // Amsterdam (Canals)
  amsterdam: 'https://images.unsplash.com/photo-1534351590666-13e3e96b5017?q=80&w=1200&auto=format&fit=crop',
  // Banff (Lake Louise)
  banff: 'https://images.unsplash.com/photo-1503614472-8c93d56e92ce?q=80&w=1200&auto=format&fit=crop',
  // Reykjavik / Iceland (Waterfall)
  reykjavik: 'https://images.unsplash.com/photo-1504893524553-b855bce32c67?q=80&w=1200&auto=format&fit=crop',
  iceland: 'https://images.unsplash.com/photo-1504893524553-b855bce32c67?q=80&w=1200&auto=format&fit=crop',
};

// Curated pool of iconic cityscapes as diverse fallbacks
const FALLBACK_LANDMARK_POOL = [
  'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=1200&auto=format&fit=crop', // Kyoto
  'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=1200&auto=format&fit=crop', // Paris
  'https://images.unsplash.com/photo-1552832230-c0197dd311b5?q=80&w=1200&auto=format&fit=crop', // Rome
  'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?q=80&w=1200&auto=format&fit=crop', // London
  'https://images.unsplash.com/photo-1587474260584-136574528ed5?q=80&w=1200&auto=format&fit=crop', // Delhi
  'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?q=80&w=1200&auto=format&fit=crop', // Santorini
];

export function getDynamicImageForDestination(destination: string): string {
  if (!destination) {
    return FAMOUS_LANDMARK_IMAGES['kyoto']!;
  }

  const clean = destination.trim().toLowerCase();

  // 1. Direct match or substring match in our famous landmarks dictionary
  for (const [key, url] of Object.entries(FAMOUS_LANDMARK_IMAGES)) {
    if (clean.includes(key) || key.includes(clean)) {
      return url;
    }
  }

  // 2. Deterministic hash selector from our landmark pool so each city gets a distinct iconic cityscape
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash << 5) - hash + clean.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % FALLBACK_LANDMARK_POOL.length;
  return FALLBACK_LANDMARK_POOL[index] || FAMOUS_LANDMARK_IMAGES['paris']!;
}

export type TransitType = 'flight' | 'train' | 'driving' | 'bus' | 'ferry';

export interface TravelOption {
  id: string;
  trip_id?: string;
  transit_type: TransitType;
  title: string;
  provider_or_line: string;
  duration_hours: number;
  duration_formatted: string;
  estimated_cost_per_person: number;
  estimated_cost_total: number;
  currency: string;
  is_recommended_best: boolean;
  tag: string;
  comfort_rating: number;
  co2_kg: number;
  departure_hub: string;
  arrival_hub: string;
  summary: string;
  booking_tip: string;
  is_selected?: boolean;
}

export interface LocalTransitTip {
  title: string;
  icon: string;
  description: string;
  avgCost: string;
}

export interface TripTransitResponse {
  tripId: string;
  sourceLocation: string;
  destinationLocation: string;
  distanceKm: number;
  allocatedTransportBudget: number;
  travelOptions: TravelOption[];
  localTransitTips: LocalTransitTip[];
  bestOptionReasoning: string;
  selectedOptionId?: string;
}

