'use client';

export type FilterTab = 'all' | 'upcoming' | 'completed' | 'draft';
export type SortOption = 'date-asc' | 'date-desc' | 'budget-desc' | 'budget-asc' | 'destination-asc';

interface FilterBarProps {
  activeTab: FilterTab;
  onTabChange: (tab: FilterTab) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  counts: {
    all: number;
    upcoming: number;
    completed: number;
    draft: number;
  };
}

export function FilterBar({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  counts,
}: FilterBarProps) {
  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: 'all', label: 'All Trips', count: counts.all },
    { key: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { key: 'completed', label: 'Completed', count: counts.completed },
    { key: 'draft', label: 'Drafts', count: counts.draft },
  ];

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pt-2">
      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-full border border-black/10 bg-white p-1.5 shadow-soft-sm">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.04em] transition-all duration-200 whitespace-nowrap ${
                isActive
                  ? 'bg-tripwise-dark text-[#fafafa] shadow-soft-sm'
                  : 'text-tripwise-muted hover:text-black hover:bg-black/5'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-black/10 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Right Controls: Search Input & Sort Dropdown */}
      <div className="flex items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 sm:w-64">
          <input
            type="text"
            placeholder="Search destination…"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full rounded-full border border-black/10 bg-white px-4 py-2 text-xs text-tripwise-text placeholder:text-tripwise-muted/60 transition-colors focus:border-black focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-tripwise-muted hover:text-black"
            >
              ✕
            </button>
          )}
        </div>

        {/* Sort Select */}
        <div className="relative shrink-0">
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label="Sort trips by"
            className="rounded-full border border-black/10 bg-white px-3.5 py-2 text-xs font-semibold text-tripwise-text transition-colors focus:border-black focus:outline-none cursor-pointer"
          >
            <option value="date-asc">Date: Soonest First</option>
            <option value="date-desc">Date: Latest First</option>
            <option value="budget-desc">Budget: High to Low</option>
            <option value="budget-asc">Budget: Low to High</option>
            <option value="destination-asc">Destination: A–Z</option>
          </select>
        </div>
      </div>
    </div>
  );
}
