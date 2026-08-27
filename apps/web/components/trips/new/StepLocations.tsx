'use client';

import { useState, useRef, useEffect, useMemo, useCallback } from 'react';

export interface LocationResult {
  id: string;
  placeId?: string;
  name: string;
  city: string;
  country: string;
  countryCode?: string;
  region?: string;
  flag?: string;
  airportCode?: string;
  lat?: number;
  lng?: number;
  photoUrl?: string;
}

interface StepLocationsProps {
  sourceLocation: string;
  destinationLocation: string;
  onUpdate: (data: {
    sourceLocation?: string;
    sourceLat?: number;
    sourceLng?: number;
    sourcePlaceId?: string;
    destinationLocation?: string;
    destinationLat?: number;
    destinationLng?: number;
    destinationPlaceId?: string;
    coverPhotoUrl?: string;
  }) => void;
  onNext: () => void;
}

const GLOBAL_LOCATIONS: LocationResult[] = [
  // North America
  { id: 'sfo-us', placeId: 'ChIJIQBpAG2ahYAR_6128GcTUEo', name: 'San Francisco, USA', city: 'San Francisco', country: 'United States', countryCode: 'US', region: 'California', flag: '🇺🇸', airportCode: 'SFO', lat: 37.7749, lng: -122.4194 },
  { id: 'jfk-us', placeId: 'ChIJOwg_06VPwokRYv534QaPC8g', name: 'New York, USA', city: 'New York', country: 'United States', countryCode: 'US', region: 'New York', flag: '🇺🇸', airportCode: 'JFK', lat: 40.7128, lng: -74.006 },
  { id: 'lax-us', placeId: 'ChIJE9on3F3HwoAR9AhGJW_fL-I', name: 'Los Angeles, USA', city: 'Los Angeles', country: 'United States', countryCode: 'US', region: 'California', flag: '🇺🇸', airportCode: 'LAX', lat: 34.0522, lng: -118.2437 },
  { id: 'ord-us', placeId: 'ChIJ7cv00DwsDogRAMDACa2m4K8', name: 'Chicago, USA', city: 'Chicago', country: 'United States', countryCode: 'US', region: 'Illinois', flag: '🇺🇸', airportCode: 'ORD', lat: 41.8781, lng: -87.6298 },
  { id: 'mia-us', placeId: 'ChIJEcHIDqKw2YgRZUflxGQaqus', name: 'Miami, USA', city: 'Miami', country: 'United States', countryCode: 'US', region: 'Florida', flag: '🇺🇸', airportCode: 'MIA', lat: 25.7617, lng: -80.1918 },
  { id: 'sea-us', placeId: 'ChIJVTPokGroUQ0RtHPmQAtOWnw', name: 'Seattle, USA', city: 'Seattle', country: 'United States', countryCode: 'US', region: 'Washington', flag: '🇺🇸', airportCode: 'SEA', lat: 47.6062, lng: -122.3321 },
  { id: 'bos-us', placeId: 'ChIJGzEwwFq444kNhw2huvzkIQM', name: 'Boston, USA', city: 'Boston', country: 'United States', countryCode: 'US', region: 'Massachusetts', flag: '🇺🇸', airportCode: 'BOS', lat: 42.3601, lng: -71.0589 },
  { id: 'yyz-ca', placeId: 'ChIJpTvG15DL1IkRd8S0KlBVNTI', name: 'Toronto, Canada', city: 'Toronto', country: 'Canada', countryCode: 'CA', region: 'Ontario', flag: '🇨🇦', airportCode: 'YYZ', lat: 43.6532, lng: -79.3832 },
  { id: 'yvr-ca', placeId: 'ChIJs0-pQ_FzhlQRi_YMo-d9yYV', name: 'Vancouver, Canada', city: 'Vancouver', country: 'Canada', countryCode: 'CA', region: 'British Columbia', flag: '🇨🇦', airportCode: 'YVR', lat: 49.2827, lng: -123.1207 },
  { id: 'mex-mx', placeId: 'ChIJU1NoiS_60YURmSmwZgfdPoU', name: 'Mexico City, Mexico', city: 'Mexico City', country: 'Mexico', countryCode: 'MX', region: 'CDMX', flag: '🇲🇽', airportCode: 'MEX', lat: 19.4326, lng: -99.1332 },

  // Europe
  { id: 'lhr-gb', placeId: 'ChIJdd4hrwug2EcRmSrV3Vo6llI', name: 'London, United Kingdom', city: 'London', country: 'United Kingdom', countryCode: 'GB', region: 'Greater London', flag: '🇬🇧', airportCode: 'LHR', lat: 51.5074, lng: -0.1278 },
  { id: 'cdg-fr', placeId: 'ChIJD7fiBh9u5kcRYJSMaMOCCwQ', name: 'Paris, France', city: 'Paris', country: 'France', countryCode: 'FR', region: 'Île-de-France', flag: '🇫🇷', airportCode: 'CDG', lat: 48.8566, lng: 2.3522 },
  { id: 'fco-it', placeId: 'ChIJu46S-ZZhLxMROG5lkwZ3D7k', name: 'Rome, Italy', city: 'Rome', country: 'Italy', countryCode: 'IT', region: 'Lazio', flag: '🇮🇹', airportCode: 'FCO', lat: 41.9028, lng: 12.4964 },
  { id: 'bcn-es', placeId: 'ChIJ5TCOcRaYpBIRCmZHTogUn8Q', name: 'Barcelona, Spain', city: 'Barcelona', country: 'Spain', countryCode: 'ES', region: 'Catalonia', flag: '🇪🇸', airportCode: 'BCN', lat: 41.3879, lng: 2.1699 },
  { id: 'mad-es', placeId: 'ChIJgTWjAleExport0_M31g7w3', name: 'Madrid, Spain', city: 'Madrid', country: 'Spain', countryCode: 'ES', region: 'Madrid', flag: '🇪🇸', airportCode: 'MAD', lat: 40.4168, lng: -3.7038 },
  { id: 'ams-nl', placeId: 'ChIJVXealLU_xkcRja_At0z9AGY', name: 'Amsterdam, Netherlands', city: 'Amsterdam', country: 'Netherlands', countryCode: 'NL', region: 'North Holland', flag: '🇳🇱', airportCode: 'AMS', lat: 52.3676, lng: 4.9041 },
  { id: 'ber-de', placeId: 'ChIJAVkDP2tqhkcRrwSpMdelqUQ', name: 'Berlin, Germany', city: 'Berlin', country: 'Germany', countryCode: 'DE', region: 'Berlin', flag: '🇩🇪', airportCode: 'BER', lat: 52.52, lng: 13.405 },
  { id: 'muc-de', placeId: 'ChIJ2V-Mo_l1nkcRfZixaa6UC4w', name: 'Munich, Germany', city: 'Munich', country: 'Germany', countryCode: 'DE', region: 'Bavaria', flag: '🇩🇪', airportCode: 'MUC', lat: 48.1351, lng: 11.582 },
  { id: 'zrh-ch', placeId: 'ChIJGaK-SZcLkEcRA9wf5_GNbuY', name: 'Zurich, Switzerland', city: 'Zurich', country: 'Switzerland', countryCode: 'CH', region: 'Zurich', flag: '🇨🇭', airportCode: 'ZRH', lat: 47.3769, lng: 8.5417 },
  { id: 'vie-at', placeId: 'ChIJn8o2UZ4HbUcRR-L_YkQ1EbE', name: 'Vienna, Austria', city: 'Vienna', country: 'Austria', countryCode: 'AT', region: 'Vienna', flag: '🇦🇹', airportCode: 'VIE', lat: 48.2082, lng: 16.3738 },
  { id: 'ath-gr', placeId: 'ChIJ8UNwBh-9oRQR3Y1mdkU1Nic', name: 'Athens, Greece', city: 'Athens', country: 'Greece', countryCode: 'GR', region: 'Attica', flag: '🇬🇷', airportCode: 'ATH', lat: 37.9838, lng: 23.7275 },
  { id: 'jtr-gr', placeId: 'ChIJ-WbW0_L_F0i0R7y0Uq-1mYV4', name: 'Santorini, Greece', city: 'Santorini', country: 'Greece', countryCode: 'GR', region: 'Cyclades', flag: '🇬🇷', airportCode: 'JTR', lat: 36.3932, lng: 25.4615 },
  { id: 'nap-it', placeId: 'ChIJp3Z0J5m9OhMR66p_dD0JqYg', name: 'Amalfi Coast, Italy', city: 'Amalfi', country: 'Italy', countryCode: 'IT', region: 'Campania', flag: '🇮🇹', airportCode: 'NAP', lat: 40.634, lng: 14.6027 },
  { id: 'kef-is', placeId: 'ChIJd_om0ul1O0gR_J0W2l3XqYw', name: 'Reykjavik, Iceland', city: 'Reykjavik', country: 'Iceland', countryCode: 'IS', region: 'Capital Region', flag: '🇮🇸', airportCode: 'KEF', lat: 64.1466, lng: -21.9426 },

  // Asia & Middle East
  { id: 'hnd-jp', placeId: 'ChIJ513Oi1bOGGARaFGWMrqIOrc', name: 'Tokyo, Japan', city: 'Tokyo', country: 'Japan', countryCode: 'JP', region: 'Kanto', flag: '🇯🇵', airportCode: 'HND', lat: 35.6762, lng: 139.6503 },
  { id: 'kix-jp', placeId: 'ChIJ8S5-5X_6AWARJ3v8dJc9_8o', name: 'Kyoto, Japan', city: 'Kyoto', country: 'Japan', countryCode: 'JP', region: 'Kansai', flag: '🇯🇵', airportCode: 'KIX', lat: 35.0116, lng: 135.7681 },
  { id: 'itm-jp', placeId: 'ChIJ0T6JtM7hAGARd8LpIqC6pT8', name: 'Osaka, Japan', city: 'Osaka', country: 'Japan', countryCode: 'JP', region: 'Kansai', flag: '🇯🇵', airportCode: 'ITM', lat: 34.6937, lng: 135.5023 },
  { id: 'icn-kr', placeId: 'ChIJzWXFYYuifDUR64Pq5TNQybU', name: 'Seoul, South Korea', city: 'Seoul', country: 'South Korea', countryCode: 'KR', region: 'Seoul', flag: '🇰🇷', airportCode: 'ICN', lat: 37.5665, lng: 126.978 },
  { id: 'sin-sg', placeId: 'ChIJdZOLii5a2jER7jP_V5q1wV0', name: 'Singapore, Singapore', city: 'Singapore', country: 'Singapore', countryCode: 'SG', region: 'Central', flag: '🇸🇬', airportCode: 'SIN', lat: 1.3521, lng: 103.8198 },
  { id: 'bkk-th', placeId: 'ChIJ82ENKDJgHTERaILRkgL_cPQ', name: 'Bangkok, Thailand', city: 'Bangkok', country: 'Thailand', countryCode: 'TH', region: 'Central Thailand', flag: '🇹🇭', airportCode: 'BKK', lat: 13.7563, lng: 100.5018 },
  { id: 'dps-id', placeId: 'ChIJ-b-0_L_F0i0R7y0Uq-1mYV4', name: 'Bali, Indonesia', city: 'Denpasar', country: 'Indonesia', countryCode: 'ID', region: 'Bali', flag: '🇮🇩', airportCode: 'DPS', lat: -8.4095, lng: 115.1889 },
  { id: 'del-in', placeId: 'ChIJL_P_CXMEDTkRw0ZiFAILAAk', name: 'Delhi, India', city: 'New Delhi', country: 'India', countryCode: 'IN', region: 'NCR', flag: '🇮🇳', airportCode: 'DEL', lat: 28.6139, lng: 77.209 },
  { id: 'bom-in', placeId: 'ChIJwe1EZjDG5zsRaYxkjYnFYrc', name: 'Mumbai, India', city: 'Mumbai', country: 'India', countryCode: 'IN', region: 'Maharashtra', flag: '🇮🇳', airportCode: 'BOM', lat: 19.076, lng: 72.8777 },
  { id: 'blr-in', placeId: 'ChIJbU60yXAWrjsR4E9-UejD3_g', name: 'Bangalore, India', city: 'Bangalore', country: 'India', countryCode: 'IN', region: 'Karnataka', flag: '🇮🇳', airportCode: 'BLR', lat: 12.9716, lng: 77.5946 },
  { id: 'jai-in', placeId: 'ChIJ0VqYn1LwbTkRkxJ0B84D350', name: 'Jaipur, India', city: 'Jaipur', country: 'India', countryCode: 'IN', region: 'Rajasthan', flag: '🇮🇳', airportCode: 'JAI', lat: 26.9124, lng: 75.7873 },
  { id: 'agr-in', placeId: 'ChIJxT7K01dxdTkRjH0_b0f3QpQ', name: 'Agra, India', city: 'Agra', country: 'India', countryCode: 'IN', region: 'Uttar Pradesh', flag: '🇮🇳', airportCode: 'AGR', lat: 27.1767, lng: 78.0081 },
  { id: 'dxb-ae', placeId: 'ChIJRcbZaklDXz4RYlEphFBu5r0', name: 'Dubai, UAE', city: 'Dubai', country: 'United Arab Emirates', countryCode: 'AE', region: 'Dubai', flag: '🇦🇪', airportCode: 'DXB', lat: 25.2048, lng: 55.2708 },
  { id: 'doh-qa', placeId: 'ChIJc3U9K_94RT4R6s3F7_yJqYc', name: 'Doha, Qatar', city: 'Doha', country: 'Qatar', countryCode: 'QA', region: 'Ad-Dawhah', flag: '🇶🇦', airportCode: 'DOH', lat: 25.2854, lng: 51.531 },
  { id: 'ist-tr', placeId: 'ChIJ53fdD2_OyhQRmE8BpxkYgFs', name: 'Istanbul, Turkey', city: 'Istanbul', country: 'Turkey', countryCode: 'TR', region: 'Marmara', flag: '🇹🇷', airportCode: 'IST', lat: 41.0082, lng: 28.9784 },
  { id: 'cai-eg', placeId: 'ChIJw0tdwp9_WBQRVflx05F4_8o', name: 'Cairo, Egypt', city: 'Cairo', country: 'Egypt', countryCode: 'EG', region: 'Cairo', flag: '🇪🇬', airportCode: 'CAI', lat: 30.0444, lng: 31.2357 },

  // Oceania & South America
  { id: 'syd-au', placeId: 'ChIJP3Sa8ziYEmsRUKgyFmh9AQM', name: 'Sydney, Australia', city: 'Sydney', country: 'Australia', countryCode: 'AU', region: 'NSW', flag: '🇦🇺', airportCode: 'SYD', lat: -33.8688, lng: 151.2093 },
  { id: 'mel-au', placeId: 'ChIJ90260rVG1moRkM2MIXVWBAQ', name: 'Melbourne, Australia', city: 'Melbourne', country: 'Australia', countryCode: 'AU', region: 'Victoria', flag: '🇦🇺', airportCode: 'MEL', lat: -37.8136, lng: 144.9631 },
  { id: 'akl-nz', placeId: 'ChIJ--yEWt1vDW0RUI6h_501-c8', name: 'Auckland, New Zealand', city: 'Auckland', country: 'New Zealand', countryCode: 'NZ', region: 'North Island', flag: '🇳🇿', airportCode: 'AKL', lat: -36.8485, lng: 174.7633 },
  { id: 'gig-br', placeId: 'ChIJW6AIkVXemwARTtIvK2nnUk0', name: 'Rio de Janeiro, Brazil', city: 'Rio de Janeiro', country: 'Brazil', countryCode: 'BR', region: 'Rio', flag: '🇧🇷', airportCode: 'GIG', lat: -22.9068, lng: -43.1729 },
  { id: 'eze-ar', placeId: 'ChIJvQz5T0xKvJURg_w3LqT9AGY', name: 'Buenos Aires, Argentina', city: 'Buenos Aires', country: 'Argentina', countryCode: 'AR', region: 'Capital', flag: '🇦🇷', airportCode: 'EZE', lat: -34.6037, lng: -58.3816 },
];

function getCountryFlag(countryCode?: string): string {
  if (!countryCode || countryCode.length !== 2) return '📍';
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

export function StepLocations({
  sourceLocation,
  destinationLocation,
  onUpdate,
  onNext,
}: StepLocationsProps) {
  const [sourceQuery, setSourceQuery] = useState(sourceLocation);
  const [destQuery, setDestQuery] = useState(destinationLocation);
  const [showSourceDropdown, setShowSourceDropdown] = useState(false);
  const [showDestDropdown, setShowDestDropdown] = useState(false);
  const [remoteSourceResults, setRemoteSourceResults] = useState<LocationResult[]>([]);
  const [remoteDestResults, setRemoteDestResults] = useState<LocationResult[]>([]);
  const [loadingSource, setLoadingSource] = useState(false);
  const [loadingDest, setLoadingDest] = useState(false);

  const sourceRef = useRef<HTMLDivElement>(null);
  const destRef = useRef<HTMLDivElement>(null);

  // Synchronize internal state if parent props change externally
  useEffect(() => {
    setSourceQuery(sourceLocation);
  }, [sourceLocation]);

  useEffect(() => {
    setDestQuery(destinationLocation);
  }, [destinationLocation]);

  // Instant local search filter against built-in global hubs
  const filterLocal = useCallback((query: string): LocationResult[] => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return GLOBAL_LOCATIONS.slice(0, 8);
    }
    return GLOBAL_LOCATIONS.filter((loc) => {
      const matchName = loc.name.toLowerCase().includes(q);
      const matchCity = loc.city.toLowerCase().includes(q);
      const matchCountry = loc.country.toLowerCase().includes(q);
      const matchAirport = loc.airportCode?.toLowerCase().includes(q);
      const matchRegion = loc.region?.toLowerCase().includes(q);
      return matchName || matchCity || matchCountry || matchAirport || matchRegion;
    }).slice(0, 8);
  }, []);

  // Combined source results (local matches + live Google Places Autocomplete results)
  const sourceResults = useMemo(() => {
    const local = filterLocal(sourceQuery);
    if (!sourceQuery.trim() || remoteSourceResults.length === 0) {
      return local;
    }
    const seen = new Set(local.map((l) => l.name.toLowerCase()));
    const merged = [...local];
    for (const r of remoteSourceResults) {
      if (!seen.has(r.name.toLowerCase())) {
        seen.add(r.name.toLowerCase());
        merged.push(r);
      }
    }
    return merged.slice(0, 10);
  }, [sourceQuery, remoteSourceResults, filterLocal]);

  // Combined destination results
  const destResults = useMemo(() => {
    const local = filterLocal(destQuery);
    if (!destQuery.trim() || remoteDestResults.length === 0) {
      return local;
    }
    const seen = new Set(local.map((l) => l.name.toLowerCase()));
    const merged = [...local];
    for (const r of remoteDestResults) {
      if (!seen.has(r.name.toLowerCase())) {
        seen.add(r.name.toLowerCase());
        merged.push(r);
      }
    }
    return merged.slice(0, 10);
  }, [destQuery, remoteDestResults, filterLocal]);

  // Debounced (300ms) live autocomplete for Source
  useEffect(() => {
    if (!sourceQuery.trim() || sourceQuery.trim().length < 2) {
      setRemoteSourceResults([]);
      setLoadingSource(false);
      return;
    }

    let isCancelled = false;
    const fetchSource = async () => {
      setLoadingSource(true);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

      try {
        const res = await fetch(`${apiUrl}/places/autocomplete?input=${encodeURIComponent(sourceQuery)}`);
        if (res.ok) {
          const data = (await res.json()) as LocationResult[];
          if (!isCancelled && Array.isArray(data) && data.length > 0) {
            setRemoteSourceResults(data);
            setLoadingSource(false);
            return;
          }
        }
      } catch {
        // Backend unavailable, fallback
      }

      // Direct fallback to Open-Meteo worldwide geocoding
      try {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(sourceQuery)}&count=6&language=en&format=json`;
        const geoRes = await fetch(geoUrl);
        if (geoRes.ok) {
          const geoData = (await geoRes.json()) as {
            results?: Array<{
              id: number;
              name: string;
              latitude: number;
              longitude: number;
              country_code?: string;
              country?: string;
              admin1?: string;
            }>;
          };
          if (!isCancelled && Array.isArray(geoData.results)) {
            const mapped: LocationResult[] = geoData.results.map((r) => {
              const countryCode = (r.country_code || 'UN').toUpperCase();
              const flag = getCountryFlag(countryCode);
              const country = r.country || '';
              const region = r.admin1 || '';
              const name = country ? `${r.name}, ${country}` : r.name;
              return {
                id: `geo-${r.id}`,
                placeId: `geo-${r.id}`,
                name,
                city: r.name,
                country,
                countryCode,
                region,
                flag,
                lat: r.latitude,
                lng: r.longitude,
              };
            });
            setRemoteSourceResults(mapped);
          }
        }
      } catch {
        // Ignore fallback error
      } finally {
        if (!isCancelled) setLoadingSource(false);
      }
    };

    const timer = setTimeout(fetchSource, 300);
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [sourceQuery]);

  // Debounced (300ms) live autocomplete for Destination
  useEffect(() => {
    if (!destQuery.trim() || destQuery.trim().length < 2) {
      setRemoteDestResults([]);
      setLoadingDest(false);
      return;
    }

    let isCancelled = false;
    const fetchDest = async () => {
      setLoadingDest(true);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

      try {
        const res = await fetch(`${apiUrl}/places/autocomplete?input=${encodeURIComponent(destQuery)}`);
        if (res.ok) {
          const data = (await res.json()) as LocationResult[];
          if (!isCancelled && Array.isArray(data) && data.length > 0) {
            setRemoteDestResults(data);
            setLoadingDest(false);
            return;
          }
        }
      } catch {
        // Backend unavailable, fallback
      }

      try {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(destQuery)}&count=6&language=en&format=json`;
        const geoRes = await fetch(geoUrl);
        if (geoRes.ok) {
          const geoData = (await geoRes.json()) as {
            results?: Array<{
              id: number;
              name: string;
              latitude: number;
              longitude: number;
              country_code?: string;
              country?: string;
              admin1?: string;
            }>;
          };
          if (!isCancelled && Array.isArray(geoData.results)) {
            const mapped: LocationResult[] = geoData.results.map((r) => {
              const countryCode = (r.country_code || 'UN').toUpperCase();
              const flag = getCountryFlag(countryCode);
              const country = r.country || '';
              const region = r.admin1 || '';
              const name = country ? `${r.name}, ${country}` : r.name;
              return {
                id: `geo-${r.id}`,
                placeId: `geo-${r.id}`,
                name,
                city: r.name,
                country,
                countryCode,
                region,
                flag,
                lat: r.latitude,
                lng: r.longitude,
              };
            });
            setRemoteDestResults(mapped);
          }
        }
      } catch {
        // Ignore fallback error
      } finally {
        if (!isCancelled) setLoadingDest(false);
      }
    };

    const timer = setTimeout(fetchDest, 300);
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [destQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sourceRef.current && !sourceRef.current.contains(event.target as Node)) {
        setShowSourceDropdown(false);
      }
      if (destRef.current && !destRef.current.contains(event.target as Node)) {
        setShowDestDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSource = (place: LocationResult) => {
    setSourceQuery(place.name);
    onUpdate({
      sourceLocation: place.name,
      sourceLat: place.lat,
      sourceLng: place.lng,
      sourcePlaceId: place.placeId || place.id,
    });
    setShowSourceDropdown(false);
  };

  const handleSelectDest = (place: LocationResult) => {
    setDestQuery(place.name);
    onUpdate({
      destinationLocation: place.name,
      destinationLat: place.lat,
      destinationLng: place.lng,
      destinationPlaceId: place.placeId || place.id,
      coverPhotoUrl: place.photoUrl,
    });
    setShowDestDropdown(false);
  };

  const popularDestinations = [
    { name: 'Kyoto, Japan', flag: '🇯🇵', lat: 35.0116, lng: 135.7681, placeId: 'ChIJ8S5-5X_6AWARJ3v8dJc9_8o' },
    { name: 'Rome, Italy', flag: '🇮🇹', lat: 41.9028, lng: 12.4964, placeId: 'ChIJu46S-ZZhLxMROG5lkwZ3D7k' },
    { name: 'Paris, France', flag: '🇫🇷', lat: 48.8566, lng: 2.3522, placeId: 'ChIJD7fiBh9u5kcRYJSMaMOCCwQ' },
    { name: 'Tokyo, Japan', flag: '🇯🇵', lat: 35.6762, lng: 139.6503, placeId: 'ChIJ513Oi1bOGGARaFGWMrqIOrc' },
    { name: 'Bali, Indonesia', flag: '🇮🇩', lat: -8.4095, lng: 115.1889, placeId: 'ChIJ-b-0_L_F0i0R7y0Uq-1mYV4' },
    { name: 'San Francisco, USA', flag: '🇺🇸', lat: 37.7749, lng: -122.4194, placeId: 'ChIJIQBpAG2ahYAR_6128GcTUEo' },
    { name: 'London, United Kingdom', flag: '🇬🇧', lat: 51.5074, lng: -0.1278, placeId: 'ChIJdd4hrwug2EcRmSrV3Vo6llI' },
    { name: 'Santorini, Greece', flag: '🇬🇷', lat: 36.3932, lng: 25.4615, placeId: 'ChIJ-WbW0_L_F0i0R7y0Uq-1mYV4' },
  ];

  const isValid = sourceQuery.trim().length > 0 && destQuery.trim().length > 0;

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title & Description */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#fafafa] px-3.5 py-1 text-[11px] font-bold text-tripwise-text uppercase tracking-wider">
          <span>Step 1</span> • <span>Locations</span>
        </div>
        <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-tripwise-text">
          Where is your journey taking you?
        </h2>
        <p className="text-xs sm:text-sm text-tripwise-muted max-w-md mx-auto">
          Google Places Autocomplete for any town, city, or destination in the world.
        </p>
      </div>

      {/* Input Fields Container */}
      <div className="rounded-[36px] border border-black/10 bg-white p-6 sm:p-8 shadow-[0_0_4px_0_rgba(0,0,0,0.06)] space-y-6">
        {/* Source / Departure Location */}
        <div className="relative" ref={sourceRef}>
          <label className="block text-xs font-semibold uppercase tracking-wider text-tripwise-text mb-2">
            Where are you departing from? <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="e.g. San Francisco (SFO), New York, London, Delhi"
              value={sourceQuery}
              onFocus={() => setShowSourceDropdown(true)}
              onChange={(e) => {
                const val = e.target.value;
                setSourceQuery(val);
                onUpdate({ sourceLocation: val });
                setShowSourceDropdown(true);
              }}
              className="w-full rounded-2xl border border-black/15 bg-[#fafafa] py-3.5 pl-11 pr-10 text-sm text-tripwise-text placeholder:text-tripwise-muted/60 transition-colors focus:border-black focus:bg-white focus:outline-hidden"
            />
            {sourceQuery && (
              <button
                type="button"
                onClick={() => {
                  setSourceQuery('');
                  onUpdate({ sourceLocation: '' });
                  setShowSourceDropdown(true);
                }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-stone-200 text-[11px] font-bold text-stone-600 hover:bg-stone-300 transition-colors"
              >
                ✕
              </button>
            )}
          </div>

          {/* Autocomplete Dropdown */}
          {showSourceDropdown && (
            <div className="absolute left-0 right-0 top-full mt-2 max-h-64 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 shadow-[0_10px_35px_rgba(0,0,0,0.15)] z-40 animate-fade-in">
              <div className="flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-black/5 mb-1">
                <span>{sourceQuery.trim() ? 'Matching Locations' : 'Popular Departure Hubs'}</span>
                {loadingSource && <span className="text-stone-600 animate-pulse">Searching…</span>}
              </div>
              {sourceResults.length > 0 ? (
                sourceResults.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => handleSelectSource(place)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-tripwise-text hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 truncate pr-2">
                      <span className="text-lg shrink-0">{place.flag || '📍'}</span>
                      <div className="truncate">
                        <p className="font-bold text-tripwise-text truncate">{place.name}</p>
                        <p className="text-[11px] text-tripwise-muted truncate">{place.region || place.country}</p>
                      </div>
                    </div>
                    {place.airportCode && (
                      <span className="rounded-lg bg-black/5 px-2 py-0.5 text-[10px] font-bold text-tripwise-text font-mono shrink-0">
                        {place.airportCode}
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <div className="p-3 text-center text-xs text-stone-500">
                  No matching cities found. Type any custom location name.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Destination Location */}
        <div className="relative" ref={destRef}>
          <label className="block text-xs font-semibold uppercase tracking-wider text-tripwise-text mb-2">
            Where do you want to go? <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="e.g. Kyoto, Japan or Amalfi Coast, Italy"
              value={destQuery}
              onFocus={() => setShowDestDropdown(true)}
              onChange={(e) => {
                const val = e.target.value;
                setDestQuery(val);
                onUpdate({ destinationLocation: val });
                setShowDestDropdown(true);
              }}
              className="w-full rounded-2xl border border-black/15 bg-[#fafafa] py-3.5 pl-11 pr-10 text-sm text-tripwise-text placeholder:text-tripwise-muted/60 transition-colors focus:border-black focus:bg-white focus:outline-hidden"
            />
            {destQuery && (
              <button
                type="button"
                onClick={() => {
                  setDestQuery('');
                  onUpdate({ destinationLocation: '' });
                  setShowDestDropdown(true);
                }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-stone-200 text-[11px] font-bold text-stone-600 hover:bg-stone-300 transition-colors"
              >
                ✕
              </button>
            )}
          </div>

          {/* Autocomplete Dropdown */}
          {showDestDropdown && (
            <div className="absolute left-0 right-0 top-full mt-2 max-h-64 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 shadow-[0_10px_35px_rgba(0,0,0,0.15)] z-40 animate-fade-in">
              <div className="flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-black/5 mb-1">
                <span>{destQuery.trim() ? 'Matching Destinations' : 'Featured Global Destinations'}</span>
                {loadingDest && <span className="text-stone-600 animate-pulse">Searching…</span>}
              </div>
              {destResults.length > 0 ? (
                destResults.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => handleSelectDest(place)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-tripwise-text hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 truncate pr-2">
                      <span className="text-lg shrink-0">{place.flag || '📍'}</span>
                      <div className="truncate">
                        <p className="font-bold text-tripwise-text truncate">{place.name}</p>
                        <p className="text-[11px] text-tripwise-muted truncate">{place.region || place.country}</p>
                      </div>
                    </div>
                    {place.airportCode && (
                      <span className="rounded-lg bg-black/5 px-2 py-0.5 text-[10px] font-bold text-tripwise-text font-mono shrink-0">
                        {place.airportCode}
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <div className="p-3 text-center text-xs text-stone-500">
                  No matching cities found. Type any custom destination name.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick-Pick Popular Inspiration Chips */}
        <div className="pt-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-tripwise-muted mb-2.5 block">
            Popular Destinations for Inspiration
          </span>
          <div className="flex flex-wrap gap-2">
            {popularDestinations.map((d) => {
              const isCurrent = destQuery.toLowerCase().includes(d.name.toLowerCase().split(',')[0]!);
              return (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => {
                    setDestQuery(d.name);
                    onUpdate({
                      destinationLocation: d.name,
                      destinationLat: d.lat,
                      destinationLng: d.lng,
                      destinationPlaceId: d.placeId,
                    });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
                    isCurrent
                      ? 'bg-black text-white shadow-2xs'
                      : 'border border-black/10 bg-white text-tripwise-text hover:border-black hover:bg-black/5'
                  }`}
                >
                  <span>{d.flag}</span>
                  <span>{d.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Step Actions */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          disabled={!isValid}
          onClick={onNext}
          className="inline-flex items-center gap-2 rounded-full bg-tripwise-dark text-[#fafafa] px-8 py-3.5 text-xs font-medium uppercase tracking-[0.04em] transition-all hover:bg-[#333] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <span>Continue to Dates & Travelers</span>
          <span>→</span>
        </button>
      </div>
    </div>
  );
}
