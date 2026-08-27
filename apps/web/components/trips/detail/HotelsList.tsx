'use client';

import type { Hotel } from '@tripwise/types';
import { useMemo, useState } from 'react';

import { FilterBar } from './FilterBar';
import { HotelCard } from './HotelCard';

interface HotelsListProps {
  hotels: Hotel[];
  currency: string;
  targetPricePerNight: number;
  totalStayBudget: number;
  tripDurationDays: number;
  onSelectHotel: (hotel: Hotel) => void;
  isSelecting: boolean;
}

const PAGE_SIZE = 12;

export function HotelsList({
  hotels,
  currency,
  targetPricePerNight,
  totalStayBudget,
  tripDurationDays,
  onSelectHotel,
  isSelecting,
}: HotelsListProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [minRating, setMinRating] = useState<number>(0);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // Derive price bounds from hotel list
  const { minPrice, maxPrice } = useMemo(() => {
    if (hotels.length === 0) return { minPrice: 50, maxPrice: 600 };
    const prices = hotels.map((h) => h.pricePerNight);
    return {
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
    };
  }, [hotels]);

  const [userMaxPrice, setUserMaxPrice] = useState<number | null>(null);
  const currentMaxPrice = userMaxPrice !== null ? userMaxPrice : (maxPrice || 600);

  // Filter hotels based on Search, Max Price, and Minimum Rating
  const filteredHotels = useMemo(() => {
    return hotels.filter((hotel) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = hotel.name.toLowerCase().includes(q);
        const matchesAmenities = hotel.amenities?.some((a) => a.toLowerCase().includes(q));
        const matchesWhy = (hotel.whyRecommended || '').toLowerCase().includes(q);
        if (!matchesName && !matchesAmenities && !matchesWhy) return false;
      }

      // Price filter
      if (hotel.pricePerNight > currentMaxPrice) {
        return false;
      }

      // Rating filter
      if (minRating > 0 && (hotel.rating || 0) < minRating) {
        return false;
      }

      return true;
    });
  }, [hotels, searchQuery, currentMaxPrice, minRating]);

  const displayedHotels = filteredHotels.slice(0, visibleCount);
  const hasMore = visibleCount < filteredHotels.length;

  const handleLoadMore = () => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  };

  const selectedHotel = hotels.find((h) => h.isSelected);

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-stone-50 px-3.5 py-1 text-[11px] font-bold text-black uppercase tracking-wider mb-2">
            <span>🏨 Verified Accommodations</span> • <span>ML Match Ranked</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Handpicked Stays & Accommodations
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 max-w-2xl leading-relaxed mt-1">
            Algorithmic hotel matching scored by budget feasibility, distance from sights, and guest satisfaction ratings. Choose one primary stay to anchor your trip.
          </p>
        </div>

        {/* Budget Target Summary Ribbon */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-full border border-black/10 bg-stone-50 px-4 py-1.5 text-xs font-medium text-black shadow-2xs">
            <span className="text-stone-500">Target / Night: </span>
            <strong className="text-black font-serif">
              {currency} {targetPricePerNight.toLocaleString()}
            </strong>
          </div>
          <div className="rounded-full border border-black/10 bg-stone-50 px-4 py-1.5 text-xs font-medium text-black shadow-2xs">
            <span className="text-stone-500">Stay Budget: </span>
            <strong className="text-black font-serif">
              {currency} {totalStayBudget.toLocaleString()}
            </strong>
          </div>
        </div>
      </div>

      {/* Selected Stay Notice */}
      {selectedHotel && (
        <div className="rounded-2xl border border-black/10 bg-stone-50/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-white text-base">
              ✓
            </span>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                Active Selection
              </span>
              <h4 className="font-serif text-sm font-bold text-black">{selectedHotel.name}</h4>
            </div>
          </div>
          <div className="text-xs font-medium text-stone-600">
            {currency} {selectedHotel.pricePerNight.toLocaleString()} / night •{' '}
            <span className="font-semibold text-black">
              {currency} {Math.round(selectedHotel.pricePerNight * tripDurationDays).toLocaleString()} total
            </span>
          </div>
        </div>
      )}

      {/* Sticky Filter Bar with Price Slider & Rating Pills */}
      <FilterBar
        mode="hotels"
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setVisibleCount(PAGE_SIZE);
        }}
        totalResults={hotels.length}
        filteredCount={filteredHotels.length}
        entityName="stays"
        currency={currency}
        priceRange={{ min: minPrice, max: maxPrice, current: currentMaxPrice }}
        onPriceChange={(val) => {
          setUserMaxPrice(val);
          setVisibleCount(PAGE_SIZE);
        }}
        minRating={minRating}
        onRatingChange={(r) => {
          setMinRating(r);
          setVisibleCount(PAGE_SIZE);
        }}
      />

      {/* Hotels Card Grid */}
      {displayedHotels.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedHotels.map((hotel) => (
            <HotelCard
              key={hotel.id}
              hotel={hotel}
              currency={currency}
              tripDurationDays={tripDurationDays}
              isSelected={Boolean(hotel.isSelected)}
              onSelect={onSelectHotel}
              isSelecting={isSelecting}
            />
          ))}
        </div>
      ) : (
        /* Empty State with Helpful Guidance */
        <div className="rounded-3xl border border-black/10 bg-stone-50/70 p-12 text-center space-y-4 shadow-2xs">
          <div className="text-4xl">🏨</div>
          <h3 className="font-serif text-lg font-bold text-black">
            No accommodations match your criteria
          </h3>
          <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">
            {currentMaxPrice < maxPrice
              ? `No accommodations found under ${currency} ${currentMaxPrice.toLocaleString()}/night with rating ★${minRating || 0}+. Try sliding your maximum budget higher or clearing search filters.`
              : 'Try broadening your search term or reducing minimum rating requirements.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setUserMaxPrice(null);
              setMinRating(0);
              setSearchQuery('');
              setVisibleCount(PAGE_SIZE);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/20 bg-white px-5 py-2.5 text-xs font-semibold text-black shadow-2xs hover:border-black hover:bg-stone-50 transition-all cursor-pointer"
          >
            <span>↺</span>
            <span>Reset Hotel Filters</span>
          </button>
        </div>
      )}

      {/* Load More Pagination */}
      {hasMore && (
        <div className="flex flex-col items-center justify-center pt-8 pb-4 space-y-2">
          <button
            type="button"
            onClick={handleLoadMore}
            className="inline-flex items-center gap-2 rounded-full border border-black/20 bg-white px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.04em] text-black shadow-2xs hover:border-black hover:bg-stone-50 transition-all active:scale-95 cursor-pointer"
          >
            <span>+ Load More Stays</span>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-normal text-stone-600">
              {filteredHotels.length - visibleCount} remaining
            </span>
          </button>
          <span className="text-[11px] text-stone-500">
            Showing {displayedHotels.length} of {filteredHotels.length} stays
          </span>
        </div>
      )}
    </div>
  );
}
