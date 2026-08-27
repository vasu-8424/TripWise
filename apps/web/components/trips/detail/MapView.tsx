'use client';

import type { Hotel, ItineraryItem, Place } from '@tripwise/types';
import type * as Leaflet from 'leaflet';
import { useEffect, useRef, useState } from 'react';

export interface MapMarkerItem {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  type: 'place' | 'hotel' | 'itinerary';
  address?: string | null;
  rating?: number | null;
  photoUrl?: string | null;
  price?: number | null;
  isSelected?: boolean;
  rawPlace?: Place;
  rawHotel?: Hotel;
}

interface MapViewProps {
  tripId: string;
  destinationName: string;
  places: Place[];
  hotels: Hotel[];
  itineraryItems: ItineraryItem[];
  selectedHotelId?: string;
  onSelectHotel?: (hotel: Hotel) => void;
  onAddPlace?: (place: Place) => void;
}

// Known regional coordinates fallback dictionary
const DESTINATION_CENTERS: Record<string, [number, number]> = {
  tokyo: [35.6762, 139.6503],
  kyoto: [35.0116, 135.7681],
  paris: [48.8566, 2.3522],
  london: [51.5074, -0.1278],
  'new york': [40.7128, -74.006],
  nyc: [40.7128, -74.006],
  rome: [41.9028, 12.4964],
  delhi: [28.6139, 77.209],
  'new delhi': [28.6139, 77.209],
  bali: [-8.4095, 115.1889],
  amalfi: [40.634, 14.6027],
  santorini: [36.3932, 25.4615],
  agra: [27.1767, 78.0081],
  jaipur: [26.9124, 75.7873],
  dubai: [25.2048, 55.2708],
  singapore: [1.3521, 103.8198],
  barcelona: [41.3879, 2.1699],
  'san francisco': [37.7749, -122.4194],
  sydney: [-33.8688, 151.2093],
  bangkok: [13.7563, 100.5018],
  amsterdam: [52.3676, 4.9041],
};

function getDestinationCenter(dest: string): [number, number] {
  if (!dest) return [35.6762, 139.6503];
  const d = dest.toLowerCase();
  for (const [key, coords] of Object.entries(DESTINATION_CENTERS)) {
    if (d.includes(key)) return coords;
  }
  return [35.6762, 139.6503];
}

export function MapView({
  destinationName,
  places,
  hotels,
  itineraryItems,
  selectedHotelId,
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<Leaflet.Map | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'places' | 'hotels' | 'itinerary'>('all');
  const [markerCount, setMarkerCount] = useState(0);

  const center = getDestinationCenter(destinationName);

  useEffect(() => {
    let isMounted = true;

    // Dynamically import Leaflet on client side
    import('leaflet').then((L) => {
      if (!isMounted || !mapContainerRef.current) return;

      try {
        // Clean up previous instance if exists
        if (mapInstanceRef.current) {
          try {
            mapInstanceRef.current.off();
            mapInstanceRef.current.remove();
          } catch {
            // ignore
          }
          mapInstanceRef.current = null;
        }

        // Assemble unified markers list using real database coordinates whenever available
        const markers: MapMarkerItem[] = [];

        // 1. Hotels
        hotels.forEach((h, idx) => {
          const isSelected = h.id === selectedHotelId || Boolean(h.isSelected);
          const rawLat = (h as unknown as { lat?: number }).lat;
          const rawLng = (h as unknown as { lng?: number }).lng;
          const hasRealCoords = typeof rawLat === 'number' && typeof rawLng === 'number' && (Math.abs(rawLat) > 0.01 || Math.abs(rawLng) > 0.01);

          let lat = rawLat;
          let lng = rawLng;

          if (!hasRealCoords) {
            const angle = (idx / Math.max(hotels.length, 1)) * 2 * Math.PI;
            const distance = 0.02 + (idx % 3) * 0.012;
            lat = center[0] + Math.sin(angle) * distance;
            lng = center[1] + Math.cos(angle) * distance;
          }

          markers.push({
            id: h.id,
            name: h.name,
            category: isSelected ? 'Selected Stay' : 'Accommodation',
            lat: lat!,
            lng: lng!,
            type: 'hotel',
            rating: h.rating,
            photoUrl: h.photoUrl,
            price: h.pricePerNight,
            isSelected,
            rawHotel: h,
          });
        });

        // 2. Places & Sights
        places.forEach((p, idx) => {
          const hasRealCoords = typeof p.lat === 'number' && typeof p.lng === 'number' && (Math.abs(p.lat) > 0.01 || Math.abs(p.lng) > 0.01);

          let lat = p.lat;
          let lng = p.lng;

          if (!hasRealCoords) {
            const angle = ((idx + 0.5) / Math.max(places.length, 1)) * 2 * Math.PI;
            const distance = 0.015 + (idx % 4) * 0.015;
            lat = center[0] + Math.cos(angle) * distance;
            lng = center[1] + Math.sin(angle) * distance;
          }

          markers.push({
            id: p.id,
            name: p.name,
            category: p.category || 'Attraction',
            lat: lat!,
            lng: lng!,
            type: 'place',
            rating: p.rating,
            photoUrl: p.photoUrl,
            address: p.description,
            rawPlace: p,
          });
        });

        // 3. Itinerary Stops
        itineraryItems.forEach((item, idx) => {
          const hasRealCoords = typeof item.lat === 'number' && typeof item.lng === 'number' && (Math.abs(item.lat) > 0.01 || Math.abs(item.lng) > 0.01);

          let lat = item.lat;
          let lng = item.lng;

          if (!hasRealCoords) {
            const angle = (idx / Math.max(itineraryItems.length, 1)) * 2 * Math.PI;
            const distance = 0.01 + (idx % 2) * 0.008;
            lat = center[0] + Math.sin(angle) * distance;
            lng = center[1] + Math.cos(angle) * distance;
          }

          markers.push({
            id: item.id,
            name: `Stop ${idx + 1}: ${item.title}`,
            category: item.category || 'Itinerary Stop',
            lat: lat!,
            lng: lng!,
            type: 'itinerary',
          });
        });

        // Filter based on user toggle
        const filtered = markers.filter((m) => {
          if (filterType === 'all') return true;
          if (filterType === 'places') return m.type === 'place';
          if (filterType === 'hotels') return m.type === 'hotel';
          if (filterType === 'itinerary') return m.type === 'itinerary';
          return true;
        });

        setMarkerCount(filtered.length);

        const defaultCenter: [number, number] = filtered[0]
          ? [filtered[0].lat, filtered[0].lng]
          : center;

        // Initialize Leaflet map
        const map = L.map(mapContainerRef.current, {
          center: defaultCenter,
          zoom: 13,
          zoomControl: false,
          attributionControl: false,
        });
        mapInstanceRef.current = map;

        // Standard OpenStreetMap public tile server (100% free, zero watermarks, no API key required)
        const osmTileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
        console.log('[MapView] Using OSM Tile Layer:', osmTileUrl);
        L.tileLayer(osmTileUrl, {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);

        L.control.zoom({ position: 'bottomright' }).addTo(map);

        if (filtered.length > 0) {
          const latLngBounds: [number, number][] = [];

          filtered.forEach((m) => {
            const latLng: [number, number] = [m.lat, m.lng];
            latLngBounds.push(latLng);

            // Distinct marker styling per type
            let markerBg = 'bg-stone-900 text-white';
            let markerIcon = '📍';
            const markerBorder = 'border-white';
            let ringClass = '';

            if (m.type === 'hotel') {
              if (m.isSelected) {
                markerBg = 'bg-black text-white';
                markerIcon = '🏨';
                ringClass = 'ring-4 ring-emerald-400 ring-offset-1 scale-110';
              } else {
                markerBg = 'bg-emerald-600 text-white';
                markerIcon = '🏨';
              }
            } else if (m.type === 'itinerary') {
              markerBg = 'bg-indigo-600 text-white';
              markerIcon = '🎯';
              ringClass = 'ring-2 ring-indigo-300';
            } else {
              const cat = m.category.toLowerCase();
              if (cat.includes('food') || cat.includes('dining')) {
                markerBg = 'bg-amber-600 text-white';
                markerIcon = '🍜';
              } else if (cat.includes('museum') || cat.includes('art')) {
                markerBg = 'bg-purple-600 text-white';
                markerIcon = '🏛️';
              } else if (cat.includes('nature') || cat.includes('outdoor')) {
                markerBg = 'bg-teal-600 text-white';
                markerIcon = '🏔️';
              } else if (cat.includes('nightlife') || cat.includes('bar')) {
                markerBg = 'bg-rose-600 text-white';
                markerIcon = '🍸';
              } else if (cat.includes('shopping')) {
                markerBg = 'bg-sky-600 text-white';
                markerIcon = '🛍️';
              }
            }

            const iconHtml = `
              <div class="flex items-center justify-center h-8 w-8 rounded-full ${markerBg} border-2 ${markerBorder} shadow-lg transform transition-all hover:scale-125 cursor-pointer text-xs font-bold ${ringClass}">
                ${markerIcon}
              </div>
            `;

            const customIcon = L.divIcon({
              className: 'custom-map-marker',
              html: iconHtml,
              iconSize: [32, 32],
              iconAnchor: [16, 16],
              popupAnchor: [0, -18],
            });

            // Rich Popup Card with photo thumbnail, rating, price, and category tag
            const popupHtml = `
              <div class="p-2 space-y-2 min-w-[210px] max-w-[260px] font-sans antialiased">
                ${
                  m.photoUrl
                    ? `<div class="relative h-28 w-full overflow-hidden rounded-xl bg-stone-100 mb-2">
                        <img src="${m.photoUrl}" alt="${m.name}" class="h-full w-full object-cover" />
                       </div>`
                    : ''
                }
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    <span class="rounded-full bg-stone-100 px-2 py-0.5">${m.category}</span>
                    ${m.rating ? `<span class="text-amber-600 font-bold">★ ${m.rating.toFixed(1)}</span>` : ''}
                  </div>
                  <h4 class="font-serif text-sm font-bold text-black leading-tight">${m.name}</h4>
                  ${
                    m.price
                      ? `<p class="text-xs font-bold text-black">$${m.price.toLocaleString()} <span class="text-stone-500 font-normal text-[11px]">/ night</span></p>`
                      : ''
                  }
                  ${
                    m.address
                      ? `<p class="text-[11px] text-stone-600 line-clamp-2 leading-relaxed">${m.address}</p>`
                      : ''
                  }
                </div>
              </div>
            `;

            L.marker(latLng, { icon: customIcon })
              .addTo(map)
              .bindPopup(popupHtml, { closeButton: false, offset: [0, -10] });
          });

          // Draw dashed polyline connecting itinerary waypoints
          const itineraryPoints = filtered
            .filter((m) => m.type === 'itinerary')
            .map((m) => [m.lat, m.lng] as [number, number]);

          if (itineraryPoints.length > 1) {
            L.polyline(itineraryPoints, {
              color: '#4f46e5',
              weight: 3.5,
              opacity: 0.8,
              dashArray: '6, 8',
              lineCap: 'round',
            }).addTo(map);
          }

          // Fit bounds
          if (latLngBounds.length > 0) {
            map.fitBounds(latLngBounds, { padding: [50, 50], maxZoom: 15 });
          }
        }
      } catch (err) {
        console.error('[MapView] Leaflet map init error:', err);
      }
    });

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.off();
          mapInstanceRef.current.remove();
        } catch {
          // ignore
        }
        mapInstanceRef.current = null;
      }
    };
  }, [places, hotels, itineraryItems, selectedHotelId, filterType, center]);

  return (
    <div className="space-y-4">
      {/* Map Control Header Bar: Category Toggle & Live Counts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white p-3.5 sm:p-4 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="font-serif text-sm font-bold text-black">
            🗺️ {destinationName} Interactive Atlas
          </span>
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">
            {markerCount} Pinned Locations
          </span>
        </div>

        {/* Marker Type Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all cursor-pointer ${
              filterType === 'all'
                ? 'bg-black text-white shadow-2xs font-semibold'
                : 'border border-black/10 bg-stone-50 text-stone-700 hover:bg-stone-100'
            }`}
          >
            All Pins
          </button>
          <button
            type="button"
            onClick={() => setFilterType('places')}
            className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all cursor-pointer ${
              filterType === 'places'
                ? 'bg-black text-white shadow-2xs font-semibold'
                : 'border border-black/10 bg-stone-50 text-stone-700 hover:bg-stone-100'
            }`}
          >
            📍 Places ({places.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('hotels')}
            className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all cursor-pointer ${
              filterType === 'hotels'
                ? 'bg-black text-white shadow-2xs font-semibold'
                : 'border border-black/10 bg-stone-50 text-stone-700 hover:bg-stone-100'
            }`}
          >
            🏨 Stays ({hotels.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('itinerary')}
            className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all cursor-pointer ${
              filterType === 'itinerary'
                ? 'bg-black text-white shadow-2xs font-semibold'
                : 'border border-black/10 bg-stone-50 text-stone-700 hover:bg-stone-100'
            }`}
          >
            🎯 Itinerary ({itineraryItems.length})
          </button>
        </div>
      </div>

      {/* Map Canvas Container */}
      <div className="relative h-[640px] w-full overflow-hidden rounded-3xl border border-black/10 bg-stone-100 shadow-sm">
        <div ref={mapContainerRef} className="h-full w-full z-10" />

        {/* Floating Luxury Legend */}
        <div className="absolute bottom-5 left-5 z-20 hidden md:flex items-center gap-4 rounded-full border border-black/15 bg-white/95 backdrop-blur-md px-4 py-2 text-xs font-medium text-black shadow-md">
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-emerald-600 ring-2 ring-emerald-300" />
            <span>Accommodations</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-stone-900" />
            <span>Places & Sights</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-indigo-600" />
            <span>Itinerary Stops</span>
          </div>
        </div>
      </div>
    </div>
  );
}
