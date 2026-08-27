'use client';

import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';

import { EmptyState } from '@/components/dashboard/EmptyState';
import { FilterBar, type FilterTab, type SortOption } from '@/components/dashboard/FilterBar';
import { NewTripModal } from '@/components/dashboard/NewTripModal';
import { TopNav } from '@/components/dashboard/TopNav';
import { TripCard } from '@/components/dashboard/TripCard';
import { authClient } from '@/lib/auth/client';
import { type Trip, type TravelStyle, type TripStatus, getDynamicImageForDestination } from '@/lib/trips/types';

interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  travel_preferences: Record<string, unknown>;
  created_at: string;
}

interface ApiTripRow {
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
  created_at: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending: sessionLoading } = authClient.useSession();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('date-asc');
  const [isNewTripModalOpen, setIsNewTripModalOpen] = useState(false);
  const [prefilledDestination] = useState<string | undefined>();

  // Fetch real trips and user profile from NestJS API
  useEffect(() => {
    if (sessionLoading) return;

    const fetchUserData = async () => {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = session?.session?.token;
      const userId = session?.user?.id;
      const headers: Record<string, string> = {};

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        if (userId) {
          headers['x-user-id'] = userId;
        }
      }

      // 1. Fetch user profile
      if (token) {
        try {
          const profileRes = await fetch(`${apiUrl}/users/me`, { headers });
          if (profileRes.ok) {
            const data = await profileRes.json();
            setProfile(data);
          }
        } catch {
          // ignore profile error
        }
      }

      // 2. Fetch real user trips from database
      try {
        setTripsLoading(true);
        const tripsRes = await fetch(`${apiUrl}/trips`, { headers });
        if (tripsRes.ok) {
          const data = (await tripsRes.json()) as ApiTripRow[];
          if (Array.isArray(data)) {
            const mapped: Trip[] = data.map((t) => ({
              id: t.id,
              destination: t.destination_location,
              country: t.destination_location.split(',')[1]?.trim() || 'Destination',
              sourceLocation: t.source_location,
              startDate: t.start_date,
              endDate: t.end_date,
              totalBudget: Number(t.total_budget),
              currency: t.currency,
              travelStyle: (t.travel_style as TravelStyle) || 'mixed',
              status: (t.status as TripStatus) || 'planned',
              imageUrl: getDynamicImageForDestination(t.destination_location),
              createdAt: t.created_at,
            }));
            setTrips(mapped);
          }
        }
      } catch {
        // No trips found
      } finally {
        setTripsLoading(false);
      }
    };

    fetchUserData();
  }, [session?.session?.token, session?.user?.id, sessionLoading]);

  // Filter & sort trips
  const filteredTrips = useMemo(() => {
    return trips
      .filter((trip) => {
        // Status filter
        if (activeTab === 'upcoming' && trip.status !== 'planned') return false;
        if (activeTab === 'completed' && trip.status !== 'completed') return false;
        if (activeTab === 'draft' && trip.status !== 'draft') return false;

        // Search query filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesDest = trip.destination.toLowerCase().includes(q);
          const matchesCountry = trip.country.toLowerCase().includes(q);
          const matchesHighlight = trip.highlight?.toLowerCase().includes(q);
          if (!matchesDest && !matchesCountry && !matchesHighlight) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date-asc') {
          return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
        }
        if (sortBy === 'date-desc') {
          return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
        }
        if (sortBy === 'budget-desc') {
          return b.totalBudget - a.totalBudget;
        }
        if (sortBy === 'budget-asc') {
          return a.totalBudget - b.totalBudget;
        }
        if (sortBy === 'destination-asc') {
          return a.destination.localeCompare(b.destination);
        }
        return 0;
      });
  }, [trips, activeTab, searchQuery, sortBy]);

  // Counts for tabs
  const tabCounts = useMemo(() => {
    return {
      all: trips.length,
      upcoming: trips.filter((t) => t.status === 'planned').length,
      completed: trips.filter((t) => t.status === 'completed').length,
      draft: trips.filter((t) => t.status === 'draft').length,
    };
  }, [trips]);

  const handleOpenNewTrip = (destinationSuggestion?: string) => {
    if (destinationSuggestion) {
      router.push(`/trips/new?prompt=${encodeURIComponent(`Trip to ${destinationSuggestion}`)}`);
    } else {
      router.push('/trips/new');
    }
  };

  const handleSaveTrip = (newTrip: Trip) => {
    setTrips((prev) => [newTrip, ...prev]);
  };

  if (sessionLoading || tripsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fbfbfa]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-black" />
          <p className="font-sans text-xs font-semibold text-tripwise-muted uppercase tracking-wider">
            Loading your journeys…
          </p>
        </div>
      </div>
    );
  }

  const displayName = profile?.name || session?.user?.name || session?.user?.email?.split('@')[0] || 'Traveler';
  const displayEmail = profile?.email || session?.user?.email;
  const avatarUrl = profile?.avatar_url || session?.user?.image;

  // Stats calculation
  const totalBudgetSum = trips.reduce((acc, t) => acc + t.totalBudget, 0);

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-tripwise-text flex flex-col antialiased">
      {/* Top Navigation */}
      <TopNav
        userName={displayName}
        userEmail={displayEmail}
        avatarUrl={avatarUrl}
        onNewTripClick={() => handleOpenNewTrip()}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Hero Welcome & Quick Stats */}
        <section className="relative overflow-hidden rounded-[36px] border border-black/10 bg-white p-6 sm:p-10 shadow-[0_0_4px_0_rgba(0,0,0,0.06)]">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-[#fafafa] px-3.5 py-1 text-[11px] font-bold text-tripwise-text uppercase tracking-wider">
                <span className="h-1.5 w-1.5 rounded-full bg-black animate-pulse" />
                AI Travel Hub
              </div>
              <h1 className="font-sans text-3xl sm:text-4xl font-medium tracking-tight text-tripwise-text">
                Welcome back, {displayName}
              </h1>
              <p className="font-sans text-xs sm:text-sm text-tripwise-muted leading-relaxed">
                Manage your itineraries, dynamic budget allocations, and explore upcoming journeys.
              </p>
            </div>

            {/* Quick Stat Chips */}
            <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:w-auto">
              <div className="rounded-[24px] border border-black/10 bg-[#fafafa] p-4 text-center">
                <span className="block font-sans text-2xl font-bold text-tripwise-text">
                  {trips.length}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-tripwise-muted">
                  Total Trips
                </span>
              </div>

              <div className="rounded-[24px] border border-black/10 bg-[#fafafa] p-4 text-center">
                <span className="block font-sans text-2xl font-bold text-tripwise-text">
                  {tabCounts.upcoming}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-tripwise-muted">
                  Upcoming
                </span>
              </div>

              <div className="rounded-[24px] border border-black/10 bg-[#fafafa] p-4 text-center">
                <span className="block font-sans text-2xl font-bold text-tripwise-text">
                  {totalBudgetSum > 0 ? `$${(totalBudgetSum / 1000).toFixed(1)}k` : '$0'}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-tripwise-muted">
                  Total Budget
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Filter & Search Bar */}
        <FilterBar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          counts={tabCounts}
        />

        {/* Trips Grid or Empty State */}
        {filteredTrips.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 pt-2">
            {filteredTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onSelectTrip={(t) => router.push(`/trips/${t.id}` as Route)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            isSearchFiltered={Boolean(searchQuery.trim()) || activeTab !== 'all'}
            onNewTripClick={handleOpenNewTrip}
            onClearFilter={() => {
              setActiveTab('all');
              setSearchQuery('');
            }}
          />
        )}
      </main>

      {/* New Trip Modal */}
      <NewTripModal
        isOpen={isNewTripModalOpen}
        onClose={() => setIsNewTripModalOpen(false)}
        onSaveTrip={handleSaveTrip}
        prefilledDestination={prefilledDestination}
      />

      {/* Footer */}
      <footer className="w-full border-t border-black/10 bg-white py-6 text-center text-xs text-tripwise-muted mt-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>&copy; {new Date().getFullYear()} TripWise AI &bull; Where will you go next?</span>
          <span className="text-[11px] text-tripwise-muted/70">Powered by Next.js, NestJS & Neon pgvector</span>
        </div>
      </footer>
    </div>
  );
}
