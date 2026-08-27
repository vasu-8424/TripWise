import type {
  Hotel,
  ItineraryDay,
  PackingItem,
  Place,
  WeatherForecastDay,
} from '@tripwise/types';

import { type Trip, type TripTransitResponse, getDynamicImageForDestination } from './types';

// Destination-specific curated databases for offline / standalone preview
const DESTINATION_MOCK_DATA: Record<
  string,
  {
    places: Array<Omit<Place, 'id' | 'destinationName'>>;
    hotels: Array<Omit<Hotel, 'id'>>;
  }
> = {
  mumbai: {
    places: [
      { name: 'Gateway of India', category: 'Historical Sites', description: 'Iconic 20th-century basalt arch monument overlooking the Arabian Sea in South Mumbai.', rating: 4.8, userRatingsTotal: 45200, avgVisitMinutes: 60, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?q=80&w=800&auto=format&fit=crop' },
      { name: 'Marine Drive Promenade', category: 'Scenic Viewpoints', description: 'Curving 3.6-kilometer boulevard and seawall along the Arabian coast, known as the Queen’s Necklace.', rating: 4.9, userRatingsTotal: 38900, avgVisitMinutes: 90, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1567157577867-05ccb1388e66?q=80&w=800&auto=format&fit=crop' },
      { name: 'Chhatrapati Shivaji Maharaj Terminus', category: 'Museum & Art', description: 'UNESCO World Heritage historic railway terminal showcasing Victorian Gothic Revival architecture.', rating: 4.7, userRatingsTotal: 29800, avgVisitMinutes: 75, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?q=80&w=800&auto=format&fit=crop' },
      { name: 'Elephanta Caves', category: 'Historical Sites', description: 'Island cave temples dedicated to Shiva carved out of rock dating back to the 5th to 7th centuries.', rating: 4.7, userRatingsTotal: 18400, avgVisitMinutes: 180, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1609946850403-100236a28292?q=80&w=800&auto=format&fit=crop' },
      { name: 'Colaba Causeway & Cafe Mondegar', category: 'Food & Dining', description: 'Bustling commercial street lined with antique boutiques, street fashion, and classic heritage bistros.', rating: 4.6, userRatingsTotal: 21500, avgVisitMinutes: 120, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?q=80&w=800&auto=format&fit=crop' },
      { name: 'Bandra Bandstand & Fort', category: 'Scenic Viewpoints', description: 'Coastal promenade featuring the ruins of Castella de Aguada and sunset views over the Sea Link.', rating: 4.7, userRatingsTotal: 16400, avgVisitMinutes: 90, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?q=80&w=800&auto=format&fit=crop' },
      { name: 'Kala Ghoda Art Precinct', category: 'Museum & Art', description: 'Crescent-shaped arts district filled with contemporary galleries, artisan cafes, and heritage museums.', rating: 4.8, userRatingsTotal: 14200, avgVisitMinutes: 110, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?q=80&w=800&auto=format&fit=crop' },
      { name: 'Juhu Beach Street Food Alley', category: 'Food & Dining', description: 'Lively public beach famous for authentic pav bhaji, bhelpuri, and coastal Mumbai street snacks.', rating: 4.5, userRatingsTotal: 31000, avgVisitMinutes: 80, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=800&auto=format&fit=crop' },
    ],
    hotels: [
      { name: 'The Taj Mahal Palace, Mumbai', pricePerNight: 28000, rating: 4.9, score: 98, distanceKm: 0.1, whyRecommended: 'Legendary 5-star flagship opposite the Gateway of India with panoramic harbor vistas.', amenities: ['Harbor View', 'Infinity Pool', 'Fine Dining', 'Luxury Spa', 'Butler Service'], photoUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800&auto=format&fit=crop' },
      { name: 'Trident Hotel Nariman Point', pricePerNight: 14500, rating: 4.8, score: 94, distanceKm: 1.2, whyRecommended: 'Overlooking Marine Drive with skyline sunset views and premier business lounge.', amenities: ['Marine Drive View', 'Outdoor Pool', '24/7 Dining', 'Spa', 'Valet Parking'], photoUrl: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?q=80&w=800&auto=format&fit=crop' },
      { name: 'Taj Lands End, Bandra', pricePerNight: 16200, rating: 4.8, score: 92, distanceKm: 4.5, whyRecommended: 'Seaside luxury perched above the Arabian Sea near Bandra Fort.', amenities: ['Sea View', 'Landscaped Gardens', 'Multiple Restaurants', 'Spa'], photoUrl: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=800&auto=format&fit=crop' },
      { name: 'Residency Hotel Fort', pricePerNight: 5800, rating: 4.6, score: 88, distanceKm: 0.8, whyRecommended: 'Boutique heritage value stay within walking distance of Victoria Terminus.', amenities: ['Free WiFi', 'Breakfast Included', 'Concierge', 'City Center'], photoUrl: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?q=80&w=800&auto=format&fit=crop' },
    ],
  },
  kyoto: {
    places: [
      { name: 'Fushimi Inari Taisha', category: 'Historical Sites', description: 'Shinto shrine famed for its thousands of vermilion torii gates winding up sacred Mount Inari.', rating: 4.9, userRatingsTotal: 62000, avgVisitMinutes: 150, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=800&auto=format&fit=crop' },
      { name: 'Kinkaku-ji (Golden Pavilion)', category: 'Historical Sites', description: 'Zen Buddhist temple whose top two floors are completely covered in gleaming gold leaf.', rating: 4.8, userRatingsTotal: 48000, avgVisitMinutes: 75, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?q=80&w=800&auto=format&fit=crop' },
      { name: 'Arashiyama Bamboo Grove', category: 'Nature & Outdoors', description: 'Towering natural forest of bamboo stalks creating an otherworldly auditory walking trail.', rating: 4.7, userRatingsTotal: 41000, avgVisitMinutes: 90, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?q=80&w=800&auto=format&fit=crop' },
      { name: 'Kiyomizu-dera Temple', category: 'Scenic Viewpoints', description: 'Historic wooden temple perched on Mount Otowa with sweeping panoramic views of Kyoto.', rating: 4.9, userRatingsTotal: 52000, avgVisitMinutes: 120, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=800&auto=format&fit=crop' },
      { name: 'Nishiki Market Arcade', category: 'Food & Dining', description: 'Five-block long shopping street with over a hundred lively food stalls and regional delicacies.', rating: 4.6, userRatingsTotal: 28000, avgVisitMinutes: 90, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=800&auto=format&fit=crop' },
      { name: 'Gion Historic Geisha District', category: 'Museum & Art', description: 'Preserved cobblestone streets and wooden machiya merchant houses in Kyoto’s traditional center.', rating: 4.8, userRatingsTotal: 34000, avgVisitMinutes: 100, source: 'google_places', photoUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?q=80&w=800&auto=format&fit=crop' },
    ],
    hotels: [
      { name: 'Hoshinoya Kyoto', pricePerNight: 650, rating: 4.9, score: 98, distanceKm: 2.1, whyRecommended: 'Riverside luxury ryokan accessible exclusively by traditional wooden boat.', amenities: ['River View', 'Traditional Kaiseki', 'Private Garden', 'Tea Ceremony'], photoUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800&auto=format&fit=crop' },
      { name: 'Kyoto Granbell Hotel', pricePerNight: 165, rating: 4.7, score: 92, distanceKm: 0.4, whyRecommended: 'Contemporary boutique hotel blending modern design with traditional Japanese elements.', amenities: ['Gion Location', 'Public Onsen Bath', 'Lounge Bar', 'Free WiFi'], photoUrl: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?q=80&w=800&auto=format&fit=crop' },
      { name: 'The Thousand Kyoto', pricePerNight: 240, rating: 4.8, score: 95, distanceKm: 0.1, whyRecommended: 'Minimalist sustainable architecture located steps from Kyoto Station.', amenities: ['Station Adjacent', 'Tea Pavilion', 'Spa & Wellness', 'Fine Dining'], photoUrl: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=800&auto=format&fit=crop' },
    ],
  },
};

export function getMockDossier(
  tripId: string,
  destination: string,
  sourceLocation = 'Origin',
  startDate = '2026-10-15',
  endDate = '2026-10-21',
  totalBudget = 5000,
  currency = 'USD',
  travelStyle = 'mixed',
) {
  const destLower = destination.toLowerCase();
  let data = DESTINATION_MOCK_DATA['mumbai'];
  for (const [key, val] of Object.entries(DESTINATION_MOCK_DATA)) {
    if (destLower.includes(key)) {
      data = val;
      break;
    }
  }

  const places: Place[] = data!.places.map((p, idx) => ({
    id: `place-${tripId}-${idx + 1}`,
    destinationName: destination,
    name: p.name,
    category: p.category,
    description: p.description,
    avgVisitMinutes: p.avgVisitMinutes,
    rating: p.rating,
    userRatingsTotal: p.userRatingsTotal,
    source: p.source,
    photoUrl: p.photoUrl,
    lat: 18.922 + (idx * 0.015),
    lng: 72.834 + (idx * 0.012),
  }));

  const hotels: Hotel[] = data!.hotels.map((h, idx) => ({
    id: `hotel-${tripId}-${idx + 1}`,
    tripId,
    name: h.name,
    pricePerNight: h.pricePerNight,
    rating: h.rating,
    score: h.score,
    distanceKm: h.distanceKm,
    whyRecommended: h.whyRecommended,
    amenities: h.amenities,
    photoUrl: h.photoUrl,
    isSelected: idx === 0,
  }));

  const travelOptions = [
    {
      id: `transit-1-${tripId}`,
      trip_id: tripId,
      transit_type: 'flight' as const,
      title: 'Direct Non-Stop Flight',
      provider_or_line: 'IndiGo / Air India Express',
      duration_hours: 1.75,
      duration_formatted: '1h 45m',
      estimated_cost_per_person: currency === 'INR' ? 4200 : 65,
      estimated_cost_total: currency === 'INR' ? 8400 : 130,
      currency,
      is_recommended_best: true,
      tag: 'Fastest',
      comfort_rating: 4.8,
      co2_kg: 85,
      departure_hub: `${sourceLocation} Int'l Airport`,
      arrival_hub: `${destination} Airport (T2)`,
      summary: `Fastest connection between ${sourceLocation} and ${destination} with multiple daily departures.`,
      booking_tip: 'Morning flights offer best on-time reliability and least arrival traffic.',
      is_selected: true,
    },
    {
      id: `transit-2-${tripId}`,
      trip_id: tripId,
      transit_type: 'train' as const,
      title: 'Vande Bharat / Express Rail',
      provider_or_line: 'Indian Railways Express',
      duration_hours: 6.5,
      duration_formatted: '6h 30m',
      estimated_cost_per_person: currency === 'INR' ? 1800 : 25,
      estimated_cost_total: currency === 'INR' ? 3600 : 50,
      currency,
      is_recommended_best: false,
      tag: 'Eco Friendly',
      comfort_rating: 4.6,
      co2_kg: 22,
      departure_hub: `${sourceLocation} City Central`,
      arrival_hub: `${destination} Terminus`,
      summary: 'Scenic and sustainable overland journey with modern executive chair cars and meal service.',
      booking_tip: 'Reserve Executive Class for panoramic windows and complimentary gourmet meals.',
    },
    {
      id: `transit-3-${tripId}`,
      trip_id: tripId,
      transit_type: 'bus' as const,
      title: 'Luxury Sleeper Coach',
      provider_or_line: 'Intercity Premium Bus',
      duration_hours: 9.0,
      duration_formatted: '9h 00m',
      estimated_cost_per_person: currency === 'INR' ? 1200 : 18,
      estimated_cost_total: currency === 'INR' ? 2400 : 36,
      currency,
      is_recommended_best: false,
      tag: 'Cheapest',
      comfort_rating: 4.2,
      co2_kg: 35,
      departure_hub: `${sourceLocation} Bus Terminal`,
      arrival_hub: `${destination} Suburban Drop`,
      summary: 'Overnight AC sleeper coach service with charging ports and onboard entertainment.',
      booking_tip: 'Choose lower deck berths for the smoothest ride over highway stretches.',
    },
    {
      id: `transit-4-${tripId}`,
      trip_id: tripId,
      transit_type: 'driving' as const,
      title: 'Private Road Trip / Cab',
      provider_or_line: 'National Highway Route',
      duration_hours: 7.5,
      duration_formatted: '7h 30m',
      estimated_cost_per_person: currency === 'INR' ? 6500 : 95,
      estimated_cost_total: currency === 'INR' ? 13000 : 190,
      currency,
      is_recommended_best: false,
      tag: 'Scenic Freedom',
      comfort_rating: 4.5,
      co2_kg: 95,
      departure_hub: `${sourceLocation} Doorstep`,
      arrival_hub: `${destination} Hotel`,
      summary: 'Flexible private drive with opportunities to stop at countryside viewpoints and roadside dhabas.',
      booking_tip: 'Start early before 6:00 AM to avoid metropolitan highway congestion.',
    },
  ];

  const transitData: TripTransitResponse = {
    tripId,
    sourceLocation,
    destinationLocation: destination,
    distanceKm: 840,
    allocatedTransportBudget: Math.round(totalBudget * 0.28),
    travelOptions,
    localTransitTips: [
      { title: 'Local Suburban Rail & Metro', icon: '🚆', description: 'Fastest way to bypass traffic across north and south zones during peak hours.', avgCost: `${currency} 20–80 / trip` },
      { title: 'App-Based Cabs (Uber / Ola)', icon: '🚗', description: 'Convenient AC rides available 24/7 across the entire metropolitan area.', avgCost: `${currency} 150–500 / trip` },
      { title: 'Metered Auto Rickshaws', icon: '🛺', description: 'Quick short-distance transit in suburban districts using official digital meters.', avgCost: `${currency} 30–120 / trip` },
      { title: 'Harbor Ferries', icon: '⛴️', description: 'Scenic ferry connections from the waterfront to nearby island monuments.', avgCost: `${currency} 100–250 / trip` },
    ],
    bestOptionReasoning: `Direct flight is the top recommended choice for speed and comfort, consuming less than 2 hours of travel time while staying within your ${currency} ${(totalBudget * 0.28).toLocaleString()} transport budget allocation.`,
    selectedOptionId: `transit-1-${tripId}`,
  };

  const weatherForecast: WeatherForecastDay[] = [
    { date: '2026-10-15', dayOfWeek: 'Thu', tempMax: 32, tempMin: 24, condition: 'Sunny & Warm', icon: '☀️', rainProbability: 5 },
    { date: '2026-10-16', dayOfWeek: 'Fri', tempMax: 31, tempMin: 24, condition: 'Clear Skies', icon: '☀️', rainProbability: 10 },
    { date: '2026-10-17', dayOfWeek: 'Sat', tempMax: 30, tempMin: 23, condition: 'Partly Cloudy', icon: '⛅', rainProbability: 15 },
    { date: '2026-10-18', dayOfWeek: 'Sun', tempMax: 31, tempMin: 24, condition: 'Breezy & Pleasant', icon: '🌤️', rainProbability: 10 },
    { date: '2026-10-19', dayOfWeek: 'Mon', tempMax: 32, tempMin: 25, condition: 'Sunny', icon: '☀️', rainProbability: 5 },
  ];

  const packingItems: PackingItem[] = [
    { id: 'pack-1', tripId, category: 'clothing', itemName: 'Lightweight breathable cotton shirts', isPacked: true },
    { id: 'pack-2', tripId, category: 'clothing', itemName: 'Comfortable walking sneakers / sandals', isPacked: true },
    { id: 'pack-3', tripId, category: 'clothing', itemName: 'Light evening jacket / shawl', isPacked: false },
    { id: 'pack-4', tripId, category: 'electronics', itemName: 'Universal power adapter & portable power bank', isPacked: true },
    { id: 'pack-5', tripId, category: 'documents', itemName: 'Government ID / Passport & Flight e-Tickets', isPacked: false },
    { id: 'pack-6', tripId, category: 'toiletries', itemName: 'Sunscreen (SPF 50+) & hydrating mist', isPacked: false },
    { id: 'pack-7', tripId, category: 'toiletries', itemName: 'Insect repellent & basic travel meds', isPacked: false },
  ];

  const itineraryDays: ItineraryDay[] = [
    {
      id: `day-${tripId}-1`,
      tripId,
      dayNumber: 1,
      date: startDate,
      theme: 'Arrival & Waterfront Heritage',
      items: [
        { id: `item-${tripId}-101`, itineraryDayId: `day-${tripId}-1`, orderIndex: 0, title: 'Arrival & Hotel Check-in', startTime: '14:00', durationMinutes: 60, cost: 0, category: 'Hotel' },
        { id: `item-${tripId}-102`, itineraryDayId: `day-${tripId}-1`, orderIndex: 1, title: places[0]?.name || 'Gateway of India', startTime: '16:00', durationMinutes: 90, cost: 0, category: places[0]?.category, place: places[0] },
        { id: `item-${tripId}-103`, itineraryDayId: `day-${tripId}-1`, orderIndex: 2, title: places[1]?.name || 'Marine Drive Sunset', startTime: '18:00', durationMinutes: 90, cost: 0, category: places[1]?.category, place: places[1] },
      ],
    },
    {
      id: `day-${tripId}-2`,
      tripId,
      dayNumber: 2,
      date: '2026-10-16',
      theme: 'Arts, Culture & Culinary Journey',
      items: [
        { id: `item-${tripId}-201`, itineraryDayId: `day-${tripId}-2`, orderIndex: 0, title: places[2]?.name || 'Historic Terminal & Museum', startTime: '10:00', durationMinutes: 120, cost: 150, category: places[2]?.category, place: places[2] },
        { id: `item-${tripId}-202`, itineraryDayId: `day-${tripId}-2`, orderIndex: 1, title: places[4]?.name || 'Heritage Dining & Shopping', startTime: '13:00', durationMinutes: 90, cost: 800, category: places[4]?.category, place: places[4] },
        { id: `item-${tripId}-203`, itineraryDayId: `day-${tripId}-2`, orderIndex: 2, title: places[6]?.name || 'Art Precinct Exploration', startTime: '15:30', durationMinutes: 120, cost: 200, category: places[6]?.category, place: places[6] },
      ],
    },
    {
      id: `day-${tripId}-3`,
      tripId,
      dayNumber: 3,
      date: '2026-10-17',
      theme: 'Coastal Vistas & Street Food Trails',
      items: [
        { id: `item-${tripId}-301`, itineraryDayId: `day-${tripId}-3`, orderIndex: 0, title: places[3]?.name || 'Island Cave Excursion', startTime: '09:30', durationMinutes: 180, cost: 500, category: places[3]?.category, place: places[3] },
        { id: `item-${tripId}-302`, itineraryDayId: `day-${tripId}-3`, orderIndex: 1, title: places[5]?.name || 'Coastal Fort & Bandstand', startTime: '15:00', durationMinutes: 90, cost: 0, category: places[5]?.category, place: places[5] },
        { id: `item-${tripId}-303`, itineraryDayId: `day-${tripId}-3`, orderIndex: 2, title: places[7]?.name || 'Beachside Street Food Feast', startTime: '18:00', durationMinutes: 90, cost: 400, category: places[7]?.category, place: places[7] },
      ],
    },
  ];

  const parsedTrip: Trip = {
    id: tripId,
    destination,
    country: destination.split(',')[1]?.trim() || 'Destination',
    sourceLocation,
    startDate,
    endDate,
    totalBudget,
    currency,
    travelStyle: travelStyle as Trip['travelStyle'],
    status: 'planned',
    imageUrl: getDynamicImageForDestination(destination),
    createdAt: new Date().toISOString(),
  };

  return {
    trip: parsedTrip,
    places,
    hotels,
    transitData,
    weatherForecast,
    weatherAdvisory: `Pleasant tropical conditions expected throughout ${destination}. Light cotton wear and sun protection recommended for daytime excursions.`,
    packingItems,
    itineraryDays,
  };
}
