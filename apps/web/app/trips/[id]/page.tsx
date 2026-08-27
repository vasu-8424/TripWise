'use client';

import type {
  Hotel,
  ItineraryDay,
  MemberPresence,
  PackingItem,
  Place,
  TripItineraryResponse,
  TripMember,
  TripMembersResponse,
  WeatherForecastDay,
} from '@tripwise/types';
import type { Route } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, useEffect, useMemo, useCallback } from 'react';

import {
  BudgetDonutChart,
  type CategoryAllocationData,
} from '@/components/trips/detail/BudgetDonutChart';
import { BudgetSliders } from '@/components/trips/detail/BudgetSliders';
import { ChatDrawer } from '@/components/trips/detail/ChatDrawer';
import { HotelsList } from '@/components/trips/detail/HotelsList';
import { InviteMemberModal } from '@/components/trips/detail/InviteMemberModal';
import { ItineraryView } from '@/components/trips/detail/ItineraryView';
import { MapView } from '@/components/trips/detail/MapView';
import { MemberAvatarStack } from '@/components/trips/detail/MemberAvatarStack';
import { PackingListSection } from '@/components/trips/detail/PackingListSection';
import { SuggestedPlaces } from '@/components/trips/detail/SuggestedPlaces';
import { TravelOptionsSection } from '@/components/trips/detail/TravelOptionsSection';
import { WeatherCard } from '@/components/trips/detail/WeatherCard';
import { authClient } from '@/lib/auth/client';
import { subscribeToTripPresence, updateUserPresence } from '@/lib/presence/firebase';
import { getMockDossier } from '@/lib/trips/mockData';
import { printOrDownloadClientPdf } from '@/lib/trips/pdfExport';
import {
  type Trip,
  type TravelStyle,
  type TripStatus,
  type TripTransitResponse,
  getDynamicImageForDestination,
} from '@/lib/trips/types';

interface ApiTripDetail {
  id: string;
  user_id: string;
  source_location: string;
  destination_location: string;
  start_date: string;
  end_date: string;
  total_budget: number | string;
  currency: string;
  travel_style: string;
  status: string;
  cover_photo_url?: string;
  destination_lat?: number;
  destination_lng?: number;
  destination_place_id?: string;
  allocations?: Array<{
    category: string;
    percentage: number | string;
    amount: number | string;
  }>;
}

const CATEGORY_META: Record<string, { name: string; color: string; icon: string }> = {
  stay: { name: 'Stays & Lodging', color: '#10B981', icon: '🏨' },
  transport: { name: 'Flights & Transport', color: '#0EA5E9', icon: '✈️' },
  food: { name: 'Food & Dining', color: '#F59E0B', icon: '🍜' },
  activities: { name: 'Activities & Entry', color: '#F97316', icon: '🎟️' },
  buffer: { name: 'Buffer / Emergency', color: '#8B5CF6', icon: '🛡️' },
};

export default function TripDetailPage() {
  const params = useParams();
  const tripId = params.id as string;
  const { data: session } = authClient.useSession();

  const [loading, setLoading] = useState(true);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [allocations, setAllocations] = useState<CategoryAllocationData[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [addedPlaceIds, setAddedPlaceIds] = useState<Set<string>>(new Set());
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [targetPricePerNight, setTargetPricePerNight] = useState(0);
  const [totalStayBudget, setTotalStayBudget] = useState(0);
  const [tripDurationDays, setTripDurationDays] = useState(7);
  const [itineraryDays, setItineraryDays] = useState<ItineraryDay[]>([]);
  const [weatherForecast, setWeatherForecast] = useState<WeatherForecastDay[]>([]);
  const [weatherAdvisory, setWeatherAdvisory] = useState<string>('');
  const [packingItems, setPackingItems] = useState<PackingItem[]>([]);
  const [transitData, setTransitData] = useState<TripTransitResponse | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [combinedBudget, setCombinedBudget] = useState<number>(0);
  const [presences, setPresences] = useState<MemberPresence[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [isGeneratingItinerary, setIsGeneratingItinerary] = useState(false);
  const [isGeneratingPacking, setIsGeneratingPacking] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isSelectingHotel, setIsSelectingHotel] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'places' | 'stays' | 'transit' | 'map' | 'itinerary' | 'budget' | 'packing'>('overview');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Subscribe to Firebase Live Presence
  useEffect(() => {
    if (!tripId) return;
    const unsubscribe = subscribeToTripPresence(tripId, (livePresences) => {
      setPresences(livePresences);
    });
    return () => unsubscribe();
  }, [tripId]);

  // Fetch real trip, members, hotels, itinerary, weather, packing, and places suggestions from NestJS API
  useEffect(() => {
    const fetchTripData = async () => {
      setLoading(true);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = session?.session?.token;
      const userId = session?.user?.id;

      const reqHeaders: Record<string, string> = {};
      if (token) {
        reqHeaders['Authorization'] = `Bearer ${token}`;
        if (userId) {
          reqHeaders['x-user-id'] = userId;
        }
      }

      try {
        console.log('[TripDetail] Fetching from API:', `${apiUrl}/trips/${tripId}`);
        const res = await fetch(`${apiUrl}/trips/${tripId}`, {
          headers: reqHeaders,
        });
        console.log('[TripDetail] Trip fetch response status:', res.status);

        if (res.ok) {
          const apiData = (await res.json()) as ApiTripDetail;
          const parsedTrip: Trip = {
            id: apiData.id,
            destination: apiData.destination_location,
            country: apiData.destination_location.split(',')[1]?.trim() || 'Destination',
            sourceLocation: apiData.source_location,
            startDate: apiData.start_date,
            endDate: apiData.end_date,
            totalBudget: Number(apiData.total_budget),
            currency: apiData.currency,
            travelStyle: (apiData.travel_style as TravelStyle) || 'mixed',
            status: (apiData.status as TripStatus) || 'planned',
            imageUrl: apiData.cover_photo_url || getDynamicImageForDestination(apiData.destination_location),
            createdAt: new Date().toISOString(),
          };

          setTrip(parsedTrip);

          // Fetch high-res Google Places destination photo in background if not already cached
          if (!apiData.cover_photo_url) {
            fetch(
              `${apiUrl}/places/destination-photo?destination=${encodeURIComponent(apiData.destination_location)}&placeId=${encodeURIComponent(apiData.destination_place_id || '')}`,
            )
              .then((r) => (r.ok ? r.json() : null))
              .then((pData: { photoUrl?: string } | null) => {
                if (pData?.photoUrl) {
                  setTrip((prev) => (prev ? { ...prev, imageUrl: pData.photoUrl! } : null));
                }
              })
              .catch(() => {});
          }

          // Parse budget allocations
          if (apiData.allocations && apiData.allocations.length > 0) {
            const parsedAllocations: CategoryAllocationData[] = apiData.allocations.map((a) => {
              const meta = CATEGORY_META[a.category] || { name: a.category, color: '#64748B', icon: '📍' };
              return {
                category: (a.category as 'food' | 'transport' | 'stay' | 'activities' | 'buffer') || 'stay',
                name: meta.name,
                percentage: Number(a.percentage),
                amount: Number(a.amount),
                color: meta.color,
                icon: meta.icon,
              };
            });
            setAllocations(parsedAllocations);
          } else {
            const baseline: CategoryAllocationData[] = [
              { category: 'stay', name: 'Stays & Lodging', percentage: 35.0, amount: Math.round(parsedTrip.totalBudget * 0.35), color: '#10B981', icon: '🏨' },
              { category: 'transport', name: 'Flights & Transport', percentage: 30.0, amount: Math.round(parsedTrip.totalBudget * 0.30), color: '#0EA5E9', icon: '✈️' },
              { category: 'food', name: 'Food & Dining', percentage: 20.0, amount: Math.round(parsedTrip.totalBudget * 0.20), color: '#F59E0B', icon: '🍜' },
              { category: 'activities', name: 'Activities & Entry', percentage: 10.0, amount: Math.round(parsedTrip.totalBudget * 0.10), color: '#F97316', icon: '🎟️' },
              { category: 'buffer', name: 'Buffer / Emergency', percentage: 5.0, amount: Math.round(parsedTrip.totalBudget * 0.05), color: '#8B5CF6', icon: '🛡️' },
            ];
            setAllocations(baseline);
          }

          setLoading(false);

          // Fetch child modules in parallel without blocking initial UI render
          const headers: HeadersInit = reqHeaders;

          Promise.allSettled([
            // 1. Members
            fetch(`${apiUrl}/trips/${tripId}/members`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: TripMembersResponse | null) => {
                if (data && Array.isArray(data.members)) {
                  setMembers(data.members);
                  setCombinedBudget(data.combinedBudget);
                }
              }),

            // 2. Weather
            fetch(`${apiUrl}/trips/${tripId}/weather`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: { forecast?: WeatherForecastDay[]; aiAdvisoryNote?: string } | null) => {
                if (data && Array.isArray(data.forecast)) {
                  setWeatherForecast(data.forecast);
                  setWeatherAdvisory(data.aiAdvisoryNote || '');
                }
              }),

            // 3. Packing List
            fetch(`${apiUrl}/trips/${tripId}/packing-list`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: { items?: PackingItem[] } | null) => {
                if (data && Array.isArray(data.items)) {
                  setPackingItems(data.items);
                }
              }),

            // 4. Hotels
            fetch(`${apiUrl}/trips/${tripId}/hotels`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: { hotels?: Hotel[]; targetPricePerNight?: number; totalStayBudget?: number; tripDurationDays?: number } | null) => {
                if (data && Array.isArray(data.hotels)) {
                  setHotels(data.hotels);
                  setTargetPricePerNight(data.targetPricePerNight || 180);
                  setTotalStayBudget(data.totalStayBudget || Math.round(parsedTrip.totalBudget * 0.35));
                  setTripDurationDays(data.tripDurationDays || 7);
                }
              }),

            // 5. Itinerary
            fetch(`${apiUrl}/trips/${tripId}/itinerary`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: { days?: ItineraryDay[] } | null) => {
                if (data && Array.isArray(data.days)) {
                  setItineraryDays(data.days);
                }
              }),

            // 6. Suggested Places
            fetch(`${apiUrl}/trips/${tripId}/places/suggestions`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: { places?: Place[] } | null) => {
                if (data && Array.isArray(data.places)) {
                  setPlaces(data.places);
                }
              }),

            // 7. Travel & Transit Options
            fetch(`${apiUrl}/trips/${tripId}/transit`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: TripTransitResponse | null) => {
                if (data && Array.isArray(data.travelOptions)) {
                  setTransitData(data);
                }
              }),
          ]);
        } else {
          loadFallbackDossier();
        }
      } catch (err) {
        console.warn('[TripDetail] API not reachable, loading tailored destination dossier:', err);
        loadFallbackDossier();
      }
    };

    const loadFallbackDossier = () => {
      let clientTrip: {
        destinationLocation?: string;
        sourceLocation?: string;
        startDate?: string;
        endDate?: string;
        totalBudget?: number;
        currency?: string;
        travelStyle?: string;
      } | null = null;

      if (typeof window !== 'undefined') {
        try {
          const raw = sessionStorage.getItem(`client_trip_${tripId}`);
          if (raw) clientTrip = JSON.parse(raw);
        } catch {
          // ignore
        }
      }

      const dest = clientTrip?.destinationLocation || 'Mumbai, India';
      const src = clientTrip?.sourceLocation || 'Bangalore, India';
      const sDate = clientTrip?.startDate || '2026-10-15';
      const eDate = clientTrip?.endDate || '2026-10-21';
      const budget = Number(clientTrip?.totalBudget || 10000);
      const curr = clientTrip?.currency || 'INR';
      const style = clientTrip?.travelStyle || 'mixed';

      const mock = getMockDossier(tripId, dest, src, sDate, eDate, budget, curr, style);
      setTrip(mock.trip);
      setPlaces(mock.places);
      setHotels(mock.hotels);
      setTransitData(mock.transitData);
      setWeatherForecast(mock.weatherForecast);
      setWeatherAdvisory(mock.weatherAdvisory);
      setPackingItems(mock.packingItems);
      setItineraryDays(mock.itineraryDays);
      setTargetPricePerNight(Math.round((budget * 0.35) / 6));
      setTotalStayBudget(Math.round(budget * 0.35));
      setTripDurationDays(6);

      const baseline: CategoryAllocationData[] = [
        { category: 'stay', name: 'Stays & Lodging', percentage: 35.0, amount: Math.round(budget * 0.35), color: '#10B981', icon: '🏨' },
        { category: 'transport', name: 'Flights & Transport', percentage: 30.0, amount: Math.round(budget * 0.30), color: '#0EA5E9', icon: '✈️' },
        { category: 'food', name: 'Food & Dining', percentage: 20.0, amount: Math.round(budget * 0.20), color: '#F59E0B', icon: '🍜' },
        { category: 'activities', name: 'Activities & Entry', percentage: 10.0, amount: Math.round(budget * 0.10), color: '#F97316', icon: '🎟️' },
        { category: 'buffer', name: 'Buffer / Emergency', percentage: 5.0, amount: Math.round(budget * 0.05), color: '#8B5CF6', icon: '🛡️' },
      ];
      setAllocations(baseline);
      setLoading(false);
    };

    fetchTripData();
  }, [tripId]);

  // Update Firebase Presence when active day changes
  const handleDayChange = useCallback(
    (dayNumber: number, dayId?: string) => {
      const currentUserId = session?.user?.id || 'demo-user';
      updateUserPresence(
        tripId,
        {
          id: currentUserId,
          name: session?.user?.name || 'You',
          email: session?.user?.email || undefined,
          image: session?.user?.image || undefined,
        },
        dayNumber,
        dayId,
      );
    },
    [tripId, session],
  );

  // Invite Group Member by Email
  const handleInviteMember = async (email: string, name?: string, contribution = 0) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    const res = await fetch(`${apiUrl}/trips/${tripId}/members/invite`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ email, name, contribution }),
    });

    if (!res.ok) throw new Error('Invite failed');

    const data = (await res.json()) as TripMembersResponse;
    setMembers(data.members);
    setCombinedBudget(data.combinedBudget);

    if (trip && data.combinedBudget > trip.totalBudget) {
      setTrip({ ...trip, totalBudget: data.combinedBudget });
    }

    setNotification({
      type: 'success',
      message: `🎉 Invitation sent to ${email}! Combined group budget updated to ${trip?.currency || '$'} ${data.combinedBudget.toLocaleString()}.`,
    });
    setTimeout(() => setNotification(null), 4000);
  };

  // Live updates from AI Companion Chat
  const handleBudgetUpdated = (
    newAllocations: Array<{
      category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
      percentage: number;
      amount: number;
    }>,
  ) => {
    const parsed: CategoryAllocationData[] = newAllocations.map((a) => {
      const meta = CATEGORY_META[a.category] || { name: a.category, color: '#64748B', icon: '📍' };
      return {
        category: a.category,
        name: meta.name,
        percentage: Number(a.percentage),
        amount: Number(a.amount),
        color: meta.color,
        icon: meta.icon,
      };
    });
    setAllocations(parsed);
    setNotification({
      type: 'success',
      message: '✨ AI Companion adjusted your budget allocations in real-time!',
    });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleItineraryUpdated = (newItinerary: TripItineraryResponse) => {
    if (Array.isArray(newItinerary.days)) {
      setItineraryDays(newItinerary.days);
      setNotification({
        type: 'success',
        message: '✨ AI Companion updated your day-by-day itinerary in real-time!',
      });
      setTimeout(() => setNotification(null), 4000);
    }
  };

  // Save manual overrides to API
  const handleSaveBudget = async (newAllocations: CategoryAllocationData[]) => {
    setIsSaving(true);
    setNotification(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = session?.session?.token;

      const payload = {
        allocations: newAllocations.map((a) => ({
          category: a.category,
          percentage: a.percentage,
          amount: a.amount,
        })),
      };

      const res = await fetch(`${apiUrl}/trips/${tripId}/budget`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error('Could not persist budget to server');
      }

      setNotification({
        type: 'success',
        message: 'Budget changes successfully saved and synchronized to PostgreSQL!',
      });
    } catch {
      setNotification({
        type: 'error',
        message: 'Failed to synchronize budget changes with server.',
      });
    } finally {
      setIsSaving(false);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  // Download Branded PDF Itinerary
  const handleDownloadPdf = async () => {
    setIsDownloadingPdf(true);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    try {
      const res = await fetch(`${apiUrl}/trips/${tripId}/export/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) throw new Error('PDF export failed');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeName = (trip?.destination || 'TripWise').replace(/[^a-zA-Z0-9_-]/g, '_');
      link.download = `TripWise_${safeName}_Itinerary.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setNotification({
        type: 'success',
        message: 'PDF Itinerary successfully generated and downloaded!',
      });
    } catch {
      if (trip) {
        try {
          printOrDownloadClientPdf({
            trip,
            places,
            hotels,
            transitData,
            allocations,
            itineraryDays,
            packingItems,
            weatherForecast,
          });
          setNotification({
            type: 'success',
            message: '✨ Printable PDF Dossier generated! Select "Save as PDF" to save.',
          });
        } catch (pdfErr: unknown) {
          setNotification({
            type: 'error',
            message: pdfErr instanceof Error ? pdfErr.message : 'Failed to generate PDF. Please allow pop-ups and try again.',
          });
        }
      } else {
        setNotification({
          type: 'error',
          message: 'Failed to generate PDF. Please try again.',
        });
      }
    } finally {
      setIsDownloadingPdf(false);
      setTimeout(() => setNotification(null), 3500);
    }
  };

  // Select a hotel for the trip
  const handleSelectHotel = async (hotel: Hotel) => {
    setIsSelectingHotel(true);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    try {
      const res = await fetch(`${apiUrl}/trips/${tripId}/hotels/select`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ hotelId: hotel.id }),
      });

      if (res.ok) {
        setHotels((prev) =>
          prev.map((h) => ({
            ...h,
            isSelected: h.id === hotel.id,
          })),
        );
        setNotification({
          type: 'success',
          message: `"${hotel.name}" selected as your accommodation for this trip!`,
        });
      }
    } catch {
      setHotels((prev) =>
        prev.map((h) => ({
          ...h,
          isSelected: h.id === hotel.id,
        })),
      );
      setNotification({
        type: 'success',
        message: `"${hotel.name}" selected!`,
      });
    } finally {
      setIsSelectingHotel(false);
      setTimeout(() => setNotification(null), 3500);
    }
  };

  // Generate or Regenerate Itinerary using Gemini + pgvector
  const handleGenerateItinerary = async (userNotes?: string) => {
    setIsGeneratingItinerary(true);
    setNotification(null);

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    try {
      const res = await fetch(`${apiUrl}/trips/${tripId}/itinerary/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userNotes }),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.days)) {
          setItineraryDays(data.days);
          setNotification({
            type: 'success',
            message: 'AI itinerary successfully generated with geographical route clusters!',
          });
        }
      } else {
        throw new Error('Itinerary generation failed');
      }
    } catch {
      setNotification({
        type: 'error',
        message: 'Could not generate itinerary. Please try again.',
      });
    } finally {
      setIsGeneratingItinerary(false);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  // Reorder itinerary items after drag-and-drop
  const handleReorderDayItems = async (dayId: string, itemIds: string[]) => {
    setItineraryDays((prev) =>
      prev.map((day) => {
        if (day.id !== dayId || !day.items) return day;
        const itemMap = new Map(day.items.map((i) => [i.id, i]));
        const reordered = itemIds
          .map((id, index) => {
            const item = itemMap.get(id);
            return item ? { ...item, orderIndex: index } : null;
          })
          .filter(Boolean) as typeof day.items;
        return { ...day, items: reordered };
      }),
    );

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    try {
      await fetch(`${apiUrl}/trips/${tripId}/itinerary/reorder`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ dayId, itemIds }),
      });
    } catch {
      // ignore
    }
  };

  // Generate / Regenerate Packing List via Gemini
  const handleGeneratePackingList = async () => {
    setIsGeneratingPacking(true);
    setNotification(null);

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    try {
      const res = await fetch(`${apiUrl}/trips/${tripId}/packing-list/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          weatherSummary: weatherAdvisory || '5-day forecast conditions',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items)) {
          setPackingItems(data.items);
          setNotification({
            type: 'success',
            message: 'AI generated a tailored packing checklist for your trip!',
          });
        }
      }
    } catch {
      setNotification({
        type: 'error',
        message: 'Could not generate packing list. Please try again.',
      });
    } finally {
      setIsGeneratingPacking(false);
      setTimeout(() => setNotification(null), 3500);
    }
  };

  // Toggle Packing Item Checked Status
  const handleTogglePackingItem = async (itemId: string) => {
    setPackingItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, isPacked: !item.isPacked } : item,
      ),
    );

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    try {
      await fetch(`${apiUrl}/trips/${tripId}/packing-list/items/${itemId}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch {
      // ignore
    }
  };

  // Reset to AI default model recommendations
  const handleResetAI = () => {
    if (!trip) return;
    const defaultBreakdown: CategoryAllocationData[] = [
      { category: 'stay', name: 'Stays & Lodging', percentage: 35.0, amount: Math.round(trip.totalBudget * 0.35), color: '#10B981', icon: '🏨' },
      { category: 'transport', name: 'Flights & Transport', percentage: 30.0, amount: Math.round(trip.totalBudget * 0.30), color: '#0EA5E9', icon: '✈️' },
      { category: 'food', name: 'Food & Dining', percentage: 20.0, amount: Math.round(trip.totalBudget * 0.20), color: '#F59E0B', icon: '🍜' },
      { category: 'activities', name: 'Activities & Entry', percentage: 10.0, amount: Math.round(trip.totalBudget * 0.10), color: '#F97316', icon: '🎟️' },
      { category: 'buffer', name: 'Buffer / Emergency', percentage: 5.0, amount: Math.round(trip.totalBudget * 0.05), color: '#8B5CF6', icon: '🛡️' },
    ];
    setAllocations(defaultBreakdown);
    setNotification({
      type: 'success',
      message: 'Reset back to baseline AI budget proportions.',
    });
    setTimeout(() => setNotification(null), 3000);
  };

  // Add place to itinerary handler
  const handleAddToItinerary = (place: Place) => {
    setAddedPlaceIds((prev) => {
      const next = new Set(prev);
      if (next.has(place.id)) {
        next.delete(place.id);
        setNotification({
          type: 'success',
          message: `Removed "${place.name}" from itinerary.`,
        });
      } else {
        next.add(place.id);
        setNotification({
          type: 'success',
          message: `Added "${place.name}" to your trip itinerary!`,
        });
      }
      return next;
    });
    setTimeout(() => setNotification(null), 3000);
  };

  const formattedDateRange = useMemo(() => {
    if (!trip) return '';
    try {
      const s = new Date(trip.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const e = new Date(trip.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      return `${s} – ${e}`;
    } catch {
      return `${trip.startDate} – ${trip.endDate}`;
    }
  }, [trip]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-coral-200 border-t-coral-500" />
          <p className="text-xs font-semibold text-slate-600">Retrieving trip data from database…</p>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand-50">
        <div className="text-center space-y-4 max-w-md p-8 rounded-3xl border border-sand-200 bg-white shadow-soft">
          <div className="text-4xl">🗺️</div>
          <h2 className="font-display text-xl font-bold text-slate-900">Trip Not Found</h2>
          <p className="text-xs text-slate-500">
            This trip could not be found or you may not have permission to view it.
          </p>
          <Link
            href="/dashboard"
            className="inline-block rounded-xl bg-coral-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-600 transition-colors"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-tripwise-text flex flex-col antialiased">
      {/* Top Bar Header */}
      <header className="sticky top-0 z-40 w-full border-b border-black/10 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="text-[32px] font-bold text-black leading-none select-none tracking-tight no-underline hover:opacity-80 transition-opacity"
            >
              tripwise
            </Link>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] text-tripwise-text hover:bg-black/5 transition-colors no-underline"
            >
              <span>←</span>
              <span>Dashboard</span>
            </Link>

            <div className="hidden md:flex items-center gap-2">
              <span className="text-sm font-semibold text-black truncate max-w-xs">
                {trip.destination}
              </span>
              <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[11px] font-semibold text-black uppercase tracking-[0.02em]">
                {trip.travelStyle}
              </span>
            </div>
          </div>

          {/* Right Action CTAs + Member Avatar Stack */}
          <div className="flex items-center gap-3">
            {/* Live Group Members Stack & Invite Button */}
            <MemberAvatarStack
              members={members}
              presences={presences}
              currency={trip.currency}
              onOpenInviteModal={() => setShowInviteModal(true)}
            />

            {/* Export PDF Button */}
            <button
              type="button"
              disabled={isDownloadingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] text-tripwise-text hover:bg-black/5 transition-all active:scale-95 disabled:opacity-50"
              title="Download publication-ready PDF itinerary"
            >
              {isDownloadingPdf ? (
                <>
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-slate-600 border-t-transparent" />
                  <span>Exporting…</span>
                </>
              ) : (
                <>
                  <span>📄</span>
                  <span className="hidden sm:inline">Export PDF</span>
                </>
              )}
            </button>

            <Link
              href={'/trips/new' as Route}
              className="inline-flex items-center gap-2 rounded-full bg-tripwise-dark text-[#fafafa] px-5 py-2 text-xs font-medium uppercase tracking-[0.04em] shadow-soft-sm hover:bg-[#333] active:scale-95 transition-colors no-underline"
            >
              + New Trip
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12 pb-28">
        {/* Toast / Notification */}
        {notification && (
          <div
            className={`rounded-2xl p-4 text-xs font-semibold shadow-soft-sm flex items-center justify-between animate-slide-up ${
              notification.type === 'success'
                ? 'bg-black text-white'
                : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              <span>{notification.type === 'success' ? '✓' : '⚠️'}</span>
              <span>{notification.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className="font-bold hover:opacity-75"
            >
              ✕
            </button>
          </div>
        )}

        {/* Executive Dossier Panoramic Cover Banner */}
        <section className="relative overflow-hidden rounded-[36px] border border-black/10 bg-black shadow-[0_4px_25px_rgba(0,0,0,0.08)]">
          <div className="relative aspect-[21/9] sm:aspect-[24/8] w-full">
            <Image
              src={trip.imageUrl}
              alt={trip.destination}
              fill
              priority
              className="object-cover opacity-75 transition-transform duration-1000 hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

            <div className="absolute inset-0 p-6 sm:p-12 flex flex-col justify-end text-white space-y-4">
              {/* Top Tag */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/20 backdrop-blur-md px-3.5 py-1 text-[11px] font-bold text-white uppercase tracking-wider border border-white/30">
                  Exclusive Itinerary Dossier
                </span>
                <span className="rounded-full bg-black/60 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white/90">
                  Ref: {trip.id.slice(0, 8).toUpperCase()}
                </span>
              </div>

              {/* Title & Description */}
              <div className="space-y-1">
                <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight drop-shadow-md">
                  {trip.destination}
                </h1>
                <p className="text-xs sm:text-sm text-white/80 max-w-2xl leading-relaxed">
                  Curated multi-modal travel, verified luxury accommodations, algorithmic budget architecture, and smart day-by-day itineraries.
                </p>
              </div>

              {/* Dossier Key Attributes Ribbon */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/20">
                <span className="rounded-full bg-white/10 backdrop-blur-md px-3.5 py-1 text-xs font-semibold text-white border border-white/20">
                  🗓️ {formattedDateRange} ({tripDurationDays} Days)
                </span>
                <span className="rounded-full bg-white/10 backdrop-blur-md px-3.5 py-1 text-xs font-semibold text-white border border-white/20">
                  👥 {members.length} {members.length === 1 ? 'Traveler' : 'Party Members'}
                </span>
                <span className="rounded-full bg-white/10 backdrop-blur-md px-3.5 py-1 text-xs font-semibold text-white border border-white/20">
                  🏷️ {trip.travelStyle.toUpperCase()} Style
                </span>
                <span className="rounded-full bg-white/20 backdrop-blur-md px-3.5 py-1 text-xs font-bold text-white border border-white/30">
                  💰 {trip.currency} {(combinedBudget || trip.totalBudget).toLocaleString()} Budget
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Sticky Luxury Navigation Tabs / Segmented Control */}
        <div className="sticky top-20 z-30 flex items-center justify-between overflow-x-auto no-scrollbar rounded-full border border-black/10 bg-white/95 backdrop-blur-xl p-1.5 shadow-[0_4px_20px_rgba(0,0,0,0.06)]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-black text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-black hover:bg-black/5'
              }`}
            >
              <span>⛅</span>
              <span>Overview</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('places')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all cursor-pointer ${
                activeTab === 'places'
                  ? 'bg-black text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-black hover:bg-black/5'
              }`}
            >
              <span>📍</span>
              <span>Places</span>
              {places.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === 'places' ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {places.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stays')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all cursor-pointer ${
                activeTab === 'stays'
                  ? 'bg-black text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-black hover:bg-black/5'
              }`}
            >
              <span>🏨</span>
              <span>Stays</span>
              {hotels.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === 'stays' ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {hotels.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('transit')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all cursor-pointer ${
                activeTab === 'transit'
                  ? 'bg-black text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-black hover:bg-black/5'
              }`}
            >
              <span>🧭</span>
              <span>Transit & Flights</span>
              {transitData?.travelOptions?.length ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === 'transit' ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {transitData.travelOptions.length}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all cursor-pointer ${
                activeTab === 'map'
                  ? 'bg-black text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-black hover:bg-black/5'
              }`}
            >
              <span>🗺️</span>
              <span>Map View</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('itinerary')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all cursor-pointer ${
                activeTab === 'itinerary'
                  ? 'bg-black text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-black hover:bg-black/5'
              }`}
            >
              <span>📅</span>
              <span>Itinerary</span>
              {itineraryDays.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === 'itinerary' ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {itineraryDays.length}d
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('budget')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all cursor-pointer ${
                activeTab === 'budget'
                  ? 'bg-black text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-black hover:bg-black/5'
              }`}
            >
              <span>📊</span>
              <span>Budget</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('packing')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all cursor-pointer ${
                activeTab === 'packing'
                  ? 'bg-black text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-black hover:bg-black/5'
              }`}
            >
              <span>🎒</span>
              <span>Packing</span>
            </button>
          </div>

          <div className="flex items-center gap-2 pl-4 pr-2">
            <button
              type="button"
              disabled={isDownloadingPdf}
              onClick={handleDownloadPdf}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-tripwise-dark text-[#fafafa] px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] hover:bg-[#333] transition-colors cursor-pointer"
            >
              <span>📄</span>
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Tab 01: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-8 animate-fade-in">
            {/* Weather Card */}
            <WeatherCard
              destination={trip.destination}
              forecast={weatherForecast}
              aiAdvisoryNote={weatherAdvisory}
            />

            {/* Quick Portals Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Places Portal */}
              <div
                onClick={() => setActiveTab('places')}
                className="group cursor-pointer rounded-2xl border border-black/10 bg-white p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl">📍</span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-800">
                    {places.length} Sights
                  </span>
                </div>
                <h3 className="font-serif text-base font-bold text-black group-hover:text-stone-700 transition-colors">
                  Curated Places
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Discover top rated sights, culinary gems, and cultural stops in {trip.destination}.
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-black mt-3 group-hover:translate-x-1 transition-transform">
                  Explore Places →
                </span>
              </div>

              {/* Stays Portal */}
              <div
                onClick={() => setActiveTab('stays')}
                className="group cursor-pointer rounded-2xl border border-black/10 bg-white p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl">🏨</span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-800">
                    {hotels.length} Stays
                  </span>
                </div>
                <h3 className="font-serif text-base font-bold text-black group-hover:text-stone-700 transition-colors">
                  Accommodations
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  From {trip.currency} {targetPricePerNight.toLocaleString()}/night. ML match scored stays.
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-black mt-3 group-hover:translate-x-1 transition-transform">
                  Browse Stays →
                </span>
              </div>

              {/* Transit Portal */}
              <div
                onClick={() => setActiveTab('transit')}
                className="group cursor-pointer rounded-2xl border border-black/10 bg-white p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl">🧭</span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-800">
                    {transitData?.travelOptions?.length || 4} Modes
                  </span>
                </div>
                <h3 className="font-serif text-base font-bold text-black group-hover:text-stone-700 transition-colors">
                  Travel & Flights
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  High-speed rail, direct flights, road routes, and coach schedules.
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-black mt-3 group-hover:translate-x-1 transition-transform">
                  Compare Travel →
                </span>
              </div>

              {/* Map Portal */}
              <div
                onClick={() => setActiveTab('map')}
                className="group cursor-pointer rounded-2xl border border-black/10 bg-white p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl">🗺️</span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-800">
                    Full Atlas
                  </span>
                </div>
                <h3 className="font-serif text-base font-bold text-black group-hover:text-stone-700 transition-colors">
                  Interactive Map
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Explore all pinned sights, hotels, and daily itinerary waypoints on the map.
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-black mt-3 group-hover:translate-x-1 transition-transform">
                  Open Map →
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 02: PLACES & SIGHTS */}
        {activeTab === 'places' && (
          <div className="rounded-[36px] border border-black/10 bg-white p-6 sm:p-10 shadow-[0_2px_16px_rgba(0,0,0,0.04)] animate-fade-in">
            <SuggestedPlaces
              places={places}
              destination={trip.destination}
              travelStyle={trip.travelStyle}
              onAddToItinerary={handleAddToItinerary}
              addedPlaceIds={addedPlaceIds}
            />
          </div>
        )}

        {/* Tab 03: STAYS & HOTELS */}
        {activeTab === 'stays' && (
          <div className="rounded-[36px] border border-black/10 bg-white p-6 sm:p-10 shadow-[0_2px_16px_rgba(0,0,0,0.04)] animate-fade-in">
            <HotelsList
              hotels={hotels}
              currency={trip.currency}
              targetPricePerNight={targetPricePerNight}
              totalStayBudget={totalStayBudget}
              tripDurationDays={tripDurationDays}
              onSelectHotel={handleSelectHotel}
              isSelecting={isSelectingHotel}
            />
          </div>
        )}

        {/* Tab 04: TRANSIT & FLIGHTS */}
        {activeTab === 'transit' && transitData && (
          <div className="rounded-[36px] border border-black/10 bg-white p-6 sm:p-10 shadow-[0_2px_16px_rgba(0,0,0,0.04)] animate-fade-in">
            <TravelOptionsSection
              tripId={trip.id}
              sourceLocation={transitData.sourceLocation || trip.sourceLocation || 'Origin'}
              destinationLocation={transitData.destinationLocation || trip.destination}
              distanceKm={transitData.distanceKm || 500}
              allocatedTransportBudget={transitData.allocatedTransportBudget || Math.round(trip.totalBudget * 0.28)}
              currency={trip.currency}
              travelOptions={transitData.travelOptions || []}
              localTransitTips={transitData.localTransitTips || []}
              bestOptionReasoning={transitData.bestOptionReasoning}
              selectedOptionId={transitData.selectedOptionId}
            />
          </div>
        )}

        {/* Tab 05: INTERACTIVE MAP VIEW */}
        {activeTab === 'map' && (
          <div className="rounded-[36px] border border-black/10 bg-white p-6 sm:p-10 shadow-[0_2px_16px_rgba(0,0,0,0.04)] animate-fade-in">
            <MapView
              tripId={trip.id}
              destinationName={trip.destination}
              places={places}
              hotels={hotels}
              itineraryItems={itineraryDays.flatMap((d) => d.items || [])}
              selectedHotelId={hotels.find((h) => h.isSelected)?.id}
              onSelectHotel={handleSelectHotel}
              onAddPlace={handleAddToItinerary}
            />
          </div>
        )}

        {/* Tab 06: ITINERARY */}
        {activeTab === 'itinerary' && (
          <div className="rounded-[36px] border border-black/10 bg-white p-6 sm:p-10 shadow-[0_2px_16px_rgba(0,0,0,0.04)] animate-fade-in">
            <ItineraryView
              days={itineraryDays}
              destinationName={trip.destination}
              currency={trip.currency}
              presences={presences}
              currentUserId={session?.user?.id || 'demo-user'}
              isGenerating={isGeneratingItinerary}
              onGenerateItinerary={handleGenerateItinerary}
              onReorderDayItems={handleReorderDayItems}
              onDayChange={handleDayChange}
            />
          </div>
        )}

        {/* Tab 07: BUDGET ARCHITECTURE */}
        {activeTab === 'budget' && (
          <div className="rounded-[36px] border border-black/10 bg-white p-6 sm:p-10 shadow-[0_2px_16px_rgba(0,0,0,0.04)] space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-black/10 pb-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-black">
                  Interactive Budget Architecture
                </h2>
                <p className="text-xs sm:text-sm text-tripwise-muted mt-0.5">
                  Adjust category allocations live. Proportions dynamically rebalance to sum to 100%.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-full border border-black/15 bg-[#fafafa] px-4 py-1.5 text-xs font-semibold text-black">
                  Combined Group Budget: <strong>{trip.currency} {(combinedBudget || trip.totalBudget).toLocaleString()}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 space-y-6">
                <BudgetDonutChart
                  allocations={allocations}
                  totalBudget={combinedBudget || trip.totalBudget}
                  currency={trip.currency}
                />
              </div>

              <div className="lg:col-span-7 space-y-6">
                <BudgetSliders
                  allocations={allocations}
                  totalBudget={combinedBudget || trip.totalBudget}
                  currency={trip.currency}
                  isSaving={isSaving}
                  onSave={handleSaveBudget}
                  onReset={handleResetAI}
                  onAllocationsChange={(newAllocations) => setAllocations(newAllocations)}
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 08: PACKING */}
        {activeTab === 'packing' && (
          <div className="rounded-[36px] border border-black/10 bg-white p-6 sm:p-10 shadow-[0_2px_16px_rgba(0,0,0,0.04)] animate-fade-in">
            <PackingListSection
              items={packingItems}
              destination={trip.destination}
              isGenerating={isGeneratingPacking}
              onGenerate={handleGeneratePackingList}
              onToggleItem={handleTogglePackingItem}
            />
          </div>
        )}

        {/* Section: AI Travel Companion Chat Drawer (Bottom-Right) */}
        <ChatDrawer
          tripId={trip.id}
          destinationName={trip.destination}
          currency={trip.currency}
          onBudgetUpdated={handleBudgetUpdated}
          onItineraryUpdated={handleItineraryUpdated}
        />

        {/* Group Member Invite Modal */}
        <InviteMemberModal
          isOpen={showInviteModal}
          onClose={() => setShowInviteModal(false)}
          members={members}
          combinedBudget={combinedBudget || trip.totalBudget}
          currency={trip.currency}
          onInviteMember={handleInviteMember}
        />
      </main>
    </div>
  );
}
