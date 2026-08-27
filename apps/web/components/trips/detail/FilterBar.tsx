'use client';

import { useState, useMemo } from 'react';

export interface FilterBarProps {
  mode: 'places' | 'hotels' | 'transport';
  searchQuery: string;
  onSearchChange: (query: string) => void;
  totalResults: number;
  filteredCount: number;
  entityName: string;
  destination?: string;
  // Places filters
  categories?: string[];
  activeCategory?: string;
  onCategoryChange?: (category: string) => void;
  // Hotels filters
  priceRange?: { min: number; max: number; current: number };
  onPriceChange?: (val: number) => void;
  currency?: string;
  minRating?: number;
  onRatingChange?: (rating: number) => void;
  // Transport filters
  transportTypes?: string[];
  activeTransportType?: string;
  onTransportTypeChange?: (type: string) => void;
  sortOption?: 'cheapest' | 'fastest' | 'stops';
  onSortChange?: (sort: 'cheapest' | 'fastest' | 'stops') => void;
}

export function FilterBar({
  mode,
  searchQuery,
  onSearchChange,
  totalResults: _totalResults,
  filteredCount,
  entityName,
  destination,
  categories,
  activeCategory,
  onCategoryChange,
  priceRange,
  onPriceChange,
  currency = 'USD',
  minRating,
  onRatingChange,
  transportTypes,
  activeTransportType,
  onTransportTypeChange,
  sortOption,
  onSortChange,
}: FilterBarProps) {
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Count active filters for badge
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim()) count++;
    if (mode === 'places' && activeCategory && activeCategory !== 'All') count++;
    if (mode === 'hotels') {
      if (priceRange && priceRange.current < priceRange.max) count++;
      if (minRating && minRating > 0) count++;
    }
    if (mode === 'transport') {
      if (activeTransportType && activeTransportType !== 'All') count++;
      if (sortOption && sortOption !== 'cheapest') count++;
    }
    return count;
  }, [mode, searchQuery, activeCategory, priceRange, minRating, activeTransportType, sortOption]);

  const handleResetFilters = () => {
    onSearchChange('');
    if (mode === 'places' && onCategoryChange) onCategoryChange('All');
    if (mode === 'hotels') {
      if (onPriceChange && priceRange) onPriceChange(priceRange.max);
      if (onRatingChange) onRatingChange(0);
    }
    if (mode === 'transport') {
      if (onTransportTypeChange) onTransportTypeChange('All');
      if (onSortChange) onSortChange('cheapest');
    }
  };

  const getCategoryIcon = (cat: string) => {
    const c = cat.toLowerCase();
    if (c.includes('food') || c.includes('dining')) return '🍜';
    if (c.includes('museum') || c.includes('art') || c.includes('culture')) return '🏛️';
    if (c.includes('nature') || c.includes('outdoor')) return '🏔️';
    if (c.includes('nightlife') || c.includes('bar')) return '🍸';
    if (c.includes('shopping')) return '🛍️';
    if (c.includes('historic')) return '🏰';
    if (c.includes('scenic') || c.includes('view')) return '🌅';
    if (c.includes('beach')) return '🏖️';
    return '📍';
  };

  const getTransportIcon = (type: string) => {
    const t = type.toLowerCase();
    if (t.includes('flight')) return '✈️';
    if (t.includes('train')) return '🚆';
    if (t.includes('bus')) return '🚌';
    if (t.includes('driv')) return '🚗';
    if (t.includes('ferry')) return '⛴️';
    return '🧭';
  };

  return (
    <div className="sticky top-20 z-20 w-full rounded-2xl border border-black/10 bg-white/95 backdrop-blur-xl p-4 sm:p-5 shadow-xs space-y-3.5 transition-all">
      {/* Top Row: Search Input, Results Header & Mobile Filters Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-lg">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 text-sm select-none pointer-events-none">
            🔍
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`Search ${entityName} by name or keywords…`}
            className="w-full rounded-full border border-black/15 bg-stone-50/70 pl-10 pr-9 py-2.5 text-xs text-black placeholder:text-stone-400 focus:border-black focus:bg-white focus:outline-hidden transition-all shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-4 w-4 items-center justify-center rounded-full bg-stone-200 text-[10px] font-bold text-stone-600 hover:bg-stone-300 hover:text-black transition-colors"
            >
              ✕
            </button>
          )}
        </div>

        {/* Results Counter & Actions */}
        <div className="flex items-center justify-between sm:justify-end gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-stone-50 px-3.5 py-1.5 text-xs font-semibold text-stone-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              {filteredCount} {filteredCount === 1 ? entityName.slice(0, -1) : entityName} found
              {destination ? ` in ${destination}` : ''}
            </span>
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="hidden lg:inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-black underline underline-offset-2 transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          )}

          {/* Mobile Filter Toggle Button */}
          <button
            type="button"
            onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
            className="sm:hidden inline-flex items-center gap-1.5 rounded-full border border-black/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-black shadow-2xs active:scale-95 transition-all"
          >
            <span>⚙️</span>
            <span>Filters</span>
            {activeFiltersCount > 0 && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-black text-[10px] font-bold text-white">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Desktop Filter Row / Mobile Expandable Drawer */}
      <div
        className={`space-y-3.5 pt-3 border-t border-black/5 ${
          isMobileFiltersOpen ? 'block' : 'hidden sm:block'
        }`}
      >
        {/* Mode 1: Places Category Chips */}
        {mode === 'places' && categories && onCategoryChange && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mr-1 hidden sm:inline">
              Category:
            </span>
            {categories.map((cat) => {
              const isActive = (activeCategory || 'All').toLowerCase() === cat.toLowerCase();
              const icon = cat === 'All' ? '✨' : getCategoryIcon(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onCategoryChange(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-95 cursor-pointer ${
                    isActive
                      ? 'bg-black text-white shadow-2xs font-semibold ring-1 ring-black'
                      : 'border border-black/10 bg-white text-stone-700 hover:border-black/30 hover:bg-stone-50'
                  }`}
                >
                  <span className="text-xs">{icon}</span>
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Mode 2: Hotels Filters (Price Slider & Star Rating) */}
        {mode === 'hotels' && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Price Slider */}
            {priceRange && onPriceChange && (
              <div className="flex items-center gap-3 flex-1 max-w-md bg-stone-50/80 rounded-full px-4 py-2 border border-black/5">
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider whitespace-nowrap">
                  Max / Night:
                </span>
                <input
                  type="range"
                  min={priceRange.min}
                  max={priceRange.max}
                  step={10}
                  value={priceRange.current}
                  onChange={(e) => onPriceChange(Number(e.target.value))}
                  className="w-full accent-black h-1.5 bg-stone-200 rounded-lg cursor-pointer"
                />
                <span className="text-xs font-bold text-black min-w-[75px] text-right whitespace-nowrap">
                  {currency} {priceRange.current.toLocaleString()}
                </span>
              </div>
            )}

            {/* Star Rating Pills */}
            {onRatingChange && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mr-1 hidden sm:inline">
                  Rating:
                </span>
                {[0, 4.0, 4.5, 4.8].map((stars) => {
                  const isActive = (minRating || 0) === stars;
                  return (
                    <button
                      key={stars}
                      type="button"
                      onClick={() => onRatingChange(stars)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-95 cursor-pointer ${
                        isActive
                          ? 'bg-black text-white shadow-2xs font-semibold'
                          : 'border border-black/10 bg-white text-stone-700 hover:border-black/30 hover:bg-stone-50'
                      }`}
                    >
                      {stars === 0 ? 'All Ratings' : `★ ${stars}+`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Mode 3: Transport Filters (Type Pills & Sort Control) */}
        {mode === 'transport' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Type Pills */}
            {transportTypes && onTransportTypeChange && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mr-1 hidden sm:inline">
                  Type:
                </span>
                {transportTypes.map((type) => {
                  const isActive = (activeTransportType || 'All').toLowerCase() === type.toLowerCase();
                  const icon = type === 'All' ? '🧭' : getTransportIcon(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onTransportTypeChange(type)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-95 cursor-pointer ${
                        isActive
                          ? 'bg-black text-white shadow-2xs font-semibold'
                          : 'border border-black/10 bg-white text-stone-700 hover:border-black/30 hover:bg-stone-50'
                      }`}
                    >
                      <span>{icon}</span>
                      <span>{type}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Sort Control Fixed at Top */}
            {sortOption && onSortChange && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider whitespace-nowrap hidden sm:inline">
                  Sort:
                </span>
                <div className="flex items-center gap-1 rounded-full border border-black/15 bg-stone-50 p-1">
                  <button
                    type="button"
                    onClick={() => onSortChange('cheapest')}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                      sortOption === 'cheapest'
                        ? 'bg-black text-white shadow-2xs font-semibold'
                        : 'text-stone-600 hover:text-black'
                    }`}
                  >
                    💰 Cheapest
                  </button>
                  <button
                    type="button"
                    onClick={() => onSortChange('fastest')}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                      sortOption === 'fastest'
                        ? 'bg-black text-white shadow-2xs font-semibold'
                        : 'text-stone-600 hover:text-black'
                    }`}
                  >
                    ⚡ Fastest
                  </button>
                  <button
                    type="button"
                    onClick={() => onSortChange('stops')}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                      sortOption === 'stops'
                        ? 'bg-black text-white shadow-2xs font-semibold'
                        : 'text-stone-600 hover:text-black'
                    }`}
                  >
                    🛑 Fewest Stops
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mobile Reset Action inside open drawer */}
        {isMobileFiltersOpen && activeFiltersCount > 0 && (
          <div className="pt-2 flex justify-end sm:hidden">
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-stone-600 hover:text-black underline"
            >
              Reset all active filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
