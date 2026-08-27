'use client';

import type { TravelOption } from '@/lib/trips/types';

interface TransportCardProps {
  option: TravelOption;
  currency: string;
  isSelected: boolean;
  onSelect: (option: TravelOption) => void;
  isSelecting: boolean;
}

export function TransportCard({
  option,
  currency,
  isSelected,
  onSelect,
  isSelecting,
}: TransportCardProps) {
  const getIcon = (type: string) => {
    switch (type) {
      case 'flight':
        return '✈️';
      case 'train':
        return '🚆';
      case 'bus':
        return '🚌';
      case 'driving':
        return '🚗';
      case 'ferry':
        return '⛴️';
      default:
        return '🧭';
    }
  };

  const getTypeName = (type: string) => {
    switch (type) {
      case 'flight':
        return 'Flight';
      case 'train':
        return 'Express Rail';
      case 'bus':
        return 'Intercity Coach';
      case 'driving':
        return 'Road Trip / Driving';
      default:
        return 'Transit';
    }
  };

  const costNumber = Number(option.estimated_cost_per_person || 0);

  return (
    <div
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-300 ${
        isSelected
          ? 'border-black ring-2 ring-black bg-stone-50/60 shadow-md'
          : 'border-black/10 bg-white shadow-xs hover:border-black/25 hover:shadow-xl hover:-translate-y-1'
      }`}
    >
      {/* 1. Header Banner */}
      <div className="p-6 pb-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-2xl shadow-2xs">
              {getIcon(option.transit_type)}
            </span>
            <div>
              <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                {getTypeName(option.transit_type)}
              </span>
              <h3 className="font-serif text-base font-bold text-black line-clamp-1" title={option.title}>
                {option.title}
              </h3>
            </div>
          </div>

          {/* Badges: Recommended or Tag */}
          {option.is_recommended_best ? (
            <span className="rounded-full bg-black text-white px-3 py-1 text-[10px] font-bold uppercase tracking-wider shadow-2xs border border-white/20 whitespace-nowrap">
              ★ Best Choice
            </span>
          ) : option.tag ? (
            <span className="rounded-full bg-stone-100 border border-black/10 px-2.5 py-0.5 text-[10px] font-semibold text-stone-700 whitespace-nowrap">
              {option.tag}
            </span>
          ) : null}
        </div>

        {/* Carrier / Operator Subtitle */}
        {option.provider_or_line ? (
          <p className="text-xs text-stone-500 font-medium">
            Operated by: <span className="text-black font-semibold">{option.provider_or_line}</span>
          </p>
        ) : null}
      </div>

      {/* 2. Key Stats Matrix: Prominent Duration & Price Numbers */}
      <div className="mx-6 grid grid-cols-2 gap-4 rounded-xl bg-stone-50 p-4 border border-black/5">
        <div>
          <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
            Travel Time
          </span>
          <p className="font-serif text-2xl font-bold text-black tracking-tight mt-0.5">
            {option.duration_formatted}
          </p>
          <span className="text-[11px] text-stone-500">
            {option.transit_type === 'flight' && option.title.toLowerCase().includes('1-stop')
              ? '1 Layover'
              : 'Direct connection'}
          </span>
        </div>

        <div className="text-right">
          <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
            Est. Cost / Person
          </span>
          <p className="font-serif text-2xl font-bold text-black tracking-tight mt-0.5">
            {currency} {costNumber.toLocaleString()}
          </p>
          <span className="text-[11px] text-stone-500">
            {option.co2_kg ? `🌱 ${option.co2_kg} kg CO₂` : 'All taxes incl.'}
          </span>
        </div>
      </div>

      {/* 3. Hub Details, Summary & Action Button */}
      <div className="p-6 pt-4 space-y-3.5 flex-1 flex flex-col justify-between">
        <div className="space-y-2.5">
          {/* Departure & Arrival Hubs */}
          <div className="flex items-center justify-between text-xs text-stone-600 pt-1">
            <span className="truncate max-w-[45%]" title={option.departure_hub}>
              🛫 {option.departure_hub}
            </span>
            <span className="text-stone-300">→</span>
            <span className="truncate max-w-[45%] text-right" title={option.arrival_hub}>
              🛬 {option.arrival_hub}
            </span>
          </div>

          {/* Description / Summary */}
          {option.summary ? (
            <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
              {option.summary}
            </p>
          ) : null}

          {/* Pro Booking Tip */}
          {option.booking_tip ? (
            <div className="rounded-lg bg-stone-100/80 p-2.5 text-[11px] text-stone-700 leading-snug">
              <span className="font-semibold text-black">💡 Pro Tip: </span>
              <span>{option.booking_tip}</span>
            </div>
          ) : null}
        </div>

        {/* 4. Action Button */}
        <div className="pt-3 border-t border-black/5">
          <button
            type="button"
            disabled={isSelecting}
            onClick={() => onSelect(option)}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold uppercase tracking-[0.03em] transition-all duration-200 active:scale-98 disabled:opacity-50 cursor-pointer ${
              isSelected
                ? 'bg-black text-white shadow-2xs hover:bg-stone-800 ring-1 ring-black'
                : 'border border-black/20 bg-white text-black hover:border-black hover:bg-stone-50'
            }`}
          >
            {isSelected ? (
              <>
                <svg
                  className="h-4 w-4 text-emerald-400 animate-fade-in"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>Primary Travel Mode</span>
              </>
            ) : (
              <>
                <span>Select This Mode</span>
                <span className="text-xs">→</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
