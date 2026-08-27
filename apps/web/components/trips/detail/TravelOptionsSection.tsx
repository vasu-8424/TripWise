'use client';

import { useMemo, useState } from 'react';
import type { TravelOption, LocalTransitTip } from '@/lib/trips/types';

import { FilterBar } from './FilterBar';
import { TransportCard } from './TransportCard';

interface TravelOptionsSectionProps {
  tripId: string;
  sourceLocation: string;
  destinationLocation: string;
  distanceKm: number;
  allocatedTransportBudget: number;
  currency: string;
  travelOptions: TravelOption[];
  localTransitTips: LocalTransitTip[];
  bestOptionReasoning: string;
  selectedOptionId?: string;
  onSelectOption?: (optionId: string) => void;
}

const MODES = ['All', 'Flights', 'Trains', 'Buses', 'Driving'];

export function TravelOptionsSection({
  tripId,
  sourceLocation,
  destinationLocation,
  distanceKm,
  allocatedTransportBudget,
  currency,
  travelOptions,
  localTransitTips,
  bestOptionReasoning,
  selectedOptionId,
  onSelectOption,
}: TravelOptionsSectionProps) {
  const [selectedId, setSelectedId] = useState<string | undefined>(
    selectedOptionId ||
      travelOptions.find((o) => o.is_selected)?.id ||
      travelOptions.find((o) => o.is_recommended_best)?.id ||
      travelOptions[0]?.id,
  );
  const [isSelecting, setIsSelecting] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeType, setActiveType] = useState<string>('All');
  const [sortOption, setSortOption] = useState<'cheapest' | 'fastest' | 'stops'>('cheapest');
  const [activeView, setActiveView] = useState<'intercity' | 'local'>('intercity');
  const [notification, setNotification] = useState<string | null>(null);

  const handleSelect = async (option: TravelOption) => {
    setSelectedId(option.id);
    setIsSelecting(option.id);
    setNotification(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${apiUrl}/trips/${tripId}/transit/select`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transitOptionId: option.id }),
      });

      if (res.ok) {
        setNotification(`Selected ${option.title} as your primary travel mode!`);
        if (onSelectOption) {
          onSelectOption(option.id);
        }
      }
    } catch {
      // ignore
    } finally {
      setIsSelecting(null);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  // Filter and Sort travel options
  const processedOptions = useMemo(() => {
    const filtered = travelOptions.filter((opt) => {
      // Type filter
      if (activeType !== 'All') {
        const typeMap: Record<string, string> = {
          Flights: 'flight',
          Trains: 'train',
          Buses: 'bus',
          Driving: 'driving',
        };
        const targetType = typeMap[activeType];
        if (targetType && opt.transit_type !== targetType) {
          return false;
        }
      }

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = opt.title.toLowerCase().includes(q);
        const matchesProvider = (opt.provider_or_line || '').toLowerCase().includes(q);
        const matchesHub =
          (opt.departure_hub || '').toLowerCase().includes(q) ||
          (opt.arrival_hub || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesProvider && !matchesHub) {
          return false;
        }
      }

      return true;
    });

    // Sorting
    return [...filtered].sort((a, b) => {
      if (sortOption === 'cheapest') {
        return Number(a.estimated_cost_per_person || 0) - Number(b.estimated_cost_per_person || 0);
      }
      if (sortOption === 'fastest') {
        return Number(a.duration_hours || 0) - Number(b.duration_hours || 0);
      }
      if (sortOption === 'stops') {
        const aStops = a.transit_type === 'flight' && a.title.toLowerCase().includes('1-stop') ? 1 : 0;
        const bStops = b.transit_type === 'flight' && b.title.toLowerCase().includes('1-stop') ? 1 : 0;
        return aStops - bStops;
      }
      return 0;
    });
  }, [travelOptions, activeType, searchQuery, sortOption]);

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-stone-50 px-3.5 py-1 text-[11px] font-bold text-black uppercase tracking-wider mb-2">
            <span>🧭 Multi-Modal Transit</span> • <span>Speed & Cost Optimized</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Transit & Intercity Route Options
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 max-w-2xl leading-relaxed mt-1">
            Comparing direct flights, high-speed rail, regional coaches, and driving itineraries between{' '}
            <strong className="text-black font-semibold">{sourceLocation}</strong> and{' '}
            <strong className="text-black font-semibold">{destinationLocation}</strong> (~{distanceKm.toLocaleString()} km).
          </p>
        </div>

        {/* View Switcher: Intercity vs Local Transit */}
        <div className="flex items-center gap-1 rounded-full border border-black/10 bg-stone-50 p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveView('intercity')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'intercity' ? 'bg-black text-white shadow-2xs' : 'text-stone-600 hover:text-black'
            }`}
          >
            Intercity ({travelOptions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveView('local')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'local' ? 'bg-black text-white shadow-2xs' : 'text-stone-600 hover:text-black'
            }`}
          >
            Local Guide ({localTransitTips.length})
          </button>
        </div>
      </div>

      {/* AI Recommendation Reasoning Banner */}
      {bestOptionReasoning ? (
        <div className="rounded-2xl border border-black/10 bg-stone-50/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-black">
                ★ AI Recommendation Analysis
              </span>
              <span className="rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2.5 py-0.5">
                Optimal Match
              </span>
            </div>
            <p className="text-xs text-stone-700 leading-relaxed">{bestOptionReasoning}</p>
          </div>

          <div className="whitespace-nowrap text-right text-xs text-stone-500 font-medium border-t sm:border-t-0 sm:border-l border-black/10 pt-2 sm:pt-0 sm:pl-4">
            Allocated Budget:{' '}
            <strong className="text-black font-serif">
              {currency} {allocatedTransportBudget.toLocaleString()}
            </strong>
          </div>
        </div>
      ) : null}

      {/* Action Notification Banner */}
      {notification && (
        <div className="rounded-xl bg-black text-white px-4 py-2.5 text-xs font-semibold shadow-xs flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="text-emerald-400">✓</span>
            <span>{notification}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-white/70 hover:text-white font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Intercity View vs Local Transit View */}
      {activeView === 'intercity' ? (
        <>
          {/* Sticky Filter Bar with Sort Controls */}
          <FilterBar
            mode="transport"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            totalResults={travelOptions.length}
            filteredCount={processedOptions.length}
            entityName="modes"
            transportTypes={MODES}
            activeTransportType={activeType}
            onTransportTypeChange={setActiveType}
            sortOption={sortOption}
            onSortChange={setSortOption}
          />

          {/* Cards Grid */}
          {processedOptions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {processedOptions.map((option) => (
                <TransportCard
                  key={option.id}
                  option={option}
                  currency={currency}
                  isSelected={option.id === selectedId}
                  onSelect={handleSelect}
                  isSelecting={isSelecting === option.id}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-black/10 bg-stone-50/70 p-12 text-center space-y-4 shadow-2xs">
              <div className="text-4xl">✈️</div>
              <h3 className="font-serif text-lg font-bold text-black">
                No transit options match your filter
              </h3>
              <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">
                Try selecting &ldquo;All&rdquo; modes or clearing your search filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveType('All');
                  setSearchQuery('');
                  setSortOption('cheapest');
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/20 bg-white px-5 py-2.5 text-xs font-semibold text-black shadow-2xs hover:border-black hover:bg-stone-50 transition-all cursor-pointer"
              >
                <span>↺</span>
                <span>Reset Transit Filters</span>
              </button>
            </div>
          )}
        </>
      ) : (
        /* Local Transit Tips Guide Cards */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {localTransitTips.map((tip, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-black/10 bg-white p-5 space-y-3 shadow-2xs hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-xl">
                  {tip.icon}
                </span>
                <div>
                  <h4 className="font-serif text-sm font-bold text-black">{tip.title}</h4>
                  <span className="text-[11px] font-semibold text-stone-500">{tip.avgCost}</span>
                </div>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">{tip.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
