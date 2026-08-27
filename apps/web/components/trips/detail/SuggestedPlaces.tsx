'use client';

import type { Place } from '@tripwise/types';
import { useMemo, useState } from 'react';

import { FilterBar } from './FilterBar';
import { PlaceCard } from './PlaceCard';

interface SuggestedPlacesProps {
  places: Place[];
  destination: string;
  travelStyle: string;
  onAddToItinerary: (place: Place) => void;
  addedPlaceIds: Set<string>;
}

const CATEGORIES = [
  'All',
  'Food & Dining',
  'Museum & Art',
  'Nature & Outdoors',
  'Historical Sites',
  'Scenic Viewpoints',
  'Nightlife & Drinks',
  'Shopping',
];

const PAGE_SIZE = 12;

export function SuggestedPlaces({
  places,
  destination,
  travelStyle,
  onAddToItinerary,
  addedPlaceIds,
}: SuggestedPlacesProps) {
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // Filter places based on Category and Search Query
  const filteredPlaces = useMemo(() => {
    return places.filter((p) => {
      // Category check
      if (activeCategory !== 'All') {
        const catLower = (p.category || '').toLowerCase();
        const activeLower = activeCategory.toLowerCase();
        const firstWord = activeLower.split(' ')[0]!;
        if (!catLower.includes(firstWord) && !catLower.includes(activeLower)) {
          return false;
        }
      }

      // Search Query check
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesDesc = (p.description || '').toLowerCase().includes(q);
        const matchesCat = (p.category || '').toLowerCase().includes(q);
        if (!matchesName && !matchesDesc && !matchesCat) {
          return false;
        }
      }

      return true;
    });
  }, [places, activeCategory, searchQuery]);

  const displayedPlaces = filteredPlaces.slice(0, visibleCount);
  const hasMore = visibleCount < filteredPlaces.length;

  const handleLoadMore = () => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-stone-50 px-3.5 py-1 text-[11px] font-bold text-black uppercase tracking-wider mb-2">
            <span>✨ Curated Discoveries</span> • <span className="capitalize">{travelStyle} Focus</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Must-Visit Places & Sights in {destination}
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 max-w-2xl leading-relaxed mt-1">
            Explore verified cultural landmarks, Michelin-rated dining, viewpoint lookouts, and hidden gems in {destination}. Add any spot directly into your itinerary.
          </p>
        </div>

        {/* Added to Itinerary Summary Pill */}
        {addedPlaceIds.size > 0 && (
          <div className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-stone-50 px-4 py-2 text-xs font-semibold text-black shadow-2xs whitespace-nowrap">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>{addedPlaceIds.size} {addedPlaceIds.size === 1 ? 'place' : 'places'} added to itinerary</span>
          </div>
        )}
      </div>

      {/* Sticky Filter Bar with Search & Category Chips */}
      <FilterBar
        mode="places"
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setVisibleCount(PAGE_SIZE);
        }}
        totalResults={places.length}
        filteredCount={filteredPlaces.length}
        entityName="places"
        destination={destination}
        categories={CATEGORIES}
        activeCategory={activeCategory}
        onCategoryChange={(cat) => {
          setActiveCategory(cat);
          setVisibleCount(PAGE_SIZE);
        }}
      />

      {/* Places Card Grid (1 col mobile, 2 col tablet, 3-4 col desktop) */}
      {displayedPlaces.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {displayedPlaces.map((place) => (
            <PlaceCard
              key={place.id}
              place={place}
              destination={destination}
              isAdded={addedPlaceIds.has(place.id)}
              onToggleAdd={onAddToItinerary}
            />
          ))}
        </div>
      ) : (
        /* Empty State with Contextual Guidance */
        <div className="rounded-3xl border border-black/10 bg-stone-50/70 p-12 text-center space-y-4 shadow-2xs">
          <div className="text-4xl">🔍</div>
          <h3 className="font-serif text-lg font-bold text-black">
            No places found matching your filter
          </h3>
          <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">
            {searchQuery
              ? `No attractions in ${destination} matched "${searchQuery}". Try searching for a broader term or reset your search.`
              : `No ${activeCategory.toLowerCase()} spots found in this region. Try selecting "All" to browse all curated landmarks.`}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('All');
              setSearchQuery('');
              setVisibleCount(PAGE_SIZE);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/20 bg-white px-5 py-2.5 text-xs font-semibold text-black shadow-2xs hover:border-black hover:bg-stone-50 transition-all cursor-pointer"
          >
            <span>↺</span>
            <span>Reset All Filters</span>
          </button>
        </div>
      )}

      {/* Load More Pagination Button */}
      {hasMore && (
        <div className="flex flex-col items-center justify-center pt-8 pb-4 space-y-2">
          <button
            type="button"
            onClick={handleLoadMore}
            className="inline-flex items-center gap-2 rounded-full border border-black/20 bg-white px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.04em] text-black shadow-2xs hover:border-black hover:bg-stone-50 transition-all active:scale-95 cursor-pointer"
          >
            <span>+ Load More Places</span>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-normal text-stone-600">
              {filteredPlaces.length - visibleCount} remaining
            </span>
          </button>
          <span className="text-[11px] text-stone-500">
            Showing {displayedPlaces.length} of {filteredPlaces.length} results
          </span>
        </div>
      )}
    </div>
  );
}
