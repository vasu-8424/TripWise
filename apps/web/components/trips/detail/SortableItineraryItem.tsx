'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ItineraryItem } from '@tripwise/types';

interface SortableItineraryItemProps {
  item: ItineraryItem;
  index: number;
  currency: string;
}

export function SortableItineraryItem({
  item,
  index,
  currency,
}: SortableItineraryItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
    opacity: isDragging ? 0.75 : 1,
  };

  const getCategoryIcon = (cat?: string) => {
    const lower = (cat || '').toLowerCase();
    if (lower.includes('temple') || lower.includes('shrine') || lower.includes('heritage')) return '⛩️';
    if (lower.includes('food') || lower.includes('dining') || lower.includes('culinary')) return '🍜';
    if (lower.includes('nature') || lower.includes('park') || lower.includes('views')) return '🏔️';
    if (lower.includes('museum') || lower.includes('art')) return '🏛️';
    if (lower.includes('nightlife') || lower.includes('drink')) return '🍸';
    return '📍';
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative flex items-start gap-4 rounded-3xl border bg-white p-4 sm:p-5 shadow-soft transition-all duration-200 ${
        isDragging
          ? 'border-coral-500 shadow-soft-xl scale-[1.02] ring-2 ring-coral-500/20'
          : 'border-sand-200/90 hover:border-sand-300 hover:shadow-soft-md'
      }`}
    >
      {/* Left: Drag Handle & Numbered Step Badge */}
      <div className="flex flex-col items-center gap-2 pt-0.5 shrink-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing p-1 text-slate-300 hover:text-slate-600 transition-colors"
          title="Drag to reorder"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>

        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-coral-500 to-amber-500 text-xs font-black text-white shadow-sm">
          {index + 1}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 space-y-2 min-w-0">
        {/* Top Header: Time, Category, Duration, Cost */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-xl bg-sand-100 px-2.5 py-1 text-xs font-bold text-slate-800">
              ⏰ {item.startTime || '09:30 AM'}
            </span>

            {item.category && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-coral-50 border border-coral-200/60 px-2.5 py-1 text-[11px] font-bold text-coral-800">
                <span>{getCategoryIcon(item.category)}</span>
                <span>{item.category}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              ⏱️ {item.durationMinutes ? `${Math.round(item.durationMinutes / 60)}h ${item.durationMinutes % 60 ? `${item.durationMinutes % 60}m` : ''}` : '90 min'}
            </span>

            {item.cost && item.cost > 0 ? (
              <span className="rounded-lg bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                {currency} {item.cost}
              </span>
            ) : (
              <span className="rounded-lg bg-sand-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                Free
              </span>
            )}
          </div>
        </div>

        {/* Title */}
        <h4 className="font-display text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-coral-600 transition-colors">
          {item.title}
        </h4>

        {/* Description / Notes */}
        {item.notes && (
          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
            {item.notes}
          </p>
        )}
      </div>
    </div>
  );
}
