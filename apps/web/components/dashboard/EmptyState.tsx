interface EmptyStateProps {
  isSearchFiltered?: boolean;
  onNewTripClick: (prefilledDestination?: string) => void;
  onClearFilter?: () => void;
}

export function EmptyState({
  isSearchFiltered,
  onNewTripClick,
  onClearFilter,
}: EmptyStateProps) {
  const suggestions = [
    { name: 'Kyoto, Japan', style: 'Cultural Journey', icon: '⛩️' },
    { name: 'Amalfi Coast, Italy', style: 'Coastal Escape', icon: '🍋' },
    { name: 'Santorini, Greece', style: 'Sun & Architecture', icon: '🏛️' },
    { name: 'Banff, Canada', style: 'Alpine Adventures', icon: '🏔️' },
    { name: 'Reykjavik, Iceland', style: 'Northern Lights', icon: '✨' },
  ];

  if (isSearchFiltered) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[32px] border border-dashed border-black/15 bg-white p-12 text-center shadow-soft-sm">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-black/5 text-tripwise-muted mb-4">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>
        </div>
        <h3 className="font-sans text-lg font-medium text-tripwise-text">No matching trips found</h3>
        <p className="mt-1 max-w-sm text-xs text-tripwise-muted leading-relaxed">
          We couldn&apos;t find any journeys matching your search query or filter criteria.
        </p>
        <button
          type="button"
          onClick={onClearFilter}
          className="mt-5 rounded-full border border-black/15 bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-tripwise-text hover:bg-black/5 transition-colors"
        >
          Reset Filters
        </button>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[40px] border border-black/10 bg-white p-8 sm:p-14 text-center shadow-[0_0_4px_0_rgba(0,0,0,0.08)]">
      {/* Icon Badge */}
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-tripwise-dark text-[#fafafa] shadow-soft-sm mb-6 text-2xl">
        🧭
      </div>

      <h3 className="font-sans text-2xl sm:text-3xl font-medium tracking-tight text-tripwise-text">
        Where will you go next?
      </h3>
      <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm text-tripwise-muted leading-relaxed">
        You haven&apos;t planned any trips yet. Tell our AI your destination, style, and budget to generate a custom itinerary.
      </p>

      {/* Main CTA Button */}
      <div className="mt-8">
        <button
          type="button"
          onClick={() => onNewTripClick()}
          className="inline-flex items-center gap-2 rounded-full bg-tripwise-dark text-[#fafafa] px-8 py-4 text-xs font-medium uppercase tracking-[0.04em] shadow-soft transition-all hover:bg-[#333] active:scale-95"
        >
          <span>✨</span>
          <span>Plan Your First Trip</span>
        </button>
      </div>

      {/* Popular inspiration chips */}
      <div className="mt-12 pt-8 border-t border-black/5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-tripwise-muted mb-4">
          Popular Inspirations to Explore:
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {suggestions.map((dest) => (
            <button
              key={dest.name}
              type="button"
              onClick={() => onNewTripClick(dest.name)}
              className="group flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-medium text-tripwise-text transition-all hover:border-black hover:bg-black/5"
            >
              <span>{dest.icon}</span>
              <span>{dest.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
