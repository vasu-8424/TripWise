'use client';

import Image from 'next/image';
import { useState } from 'react';

import { type Trip, getDynamicImageForDestination } from '@/lib/trips/types';

interface TripCardProps {
  trip: Trip;
  onSelectTrip?: (trip: Trip) => void;
}

export function TripCard({ trip, onSelectTrip }: TripCardProps) {
  const [imgError, setImgError] = useState(false);

  // Format date range
  const formatDates = (startStr: string, endStr: string) => {
    try {
      const start = new Date(startStr);
      const end = new Date(endStr);
      const startFmt = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const endFmt = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      return `${startFmt} – ${endFmt}`;
    } catch {
      return `${startStr} – ${endStr}`;
    }
  };

  // Calculate days duration
  const getDaysCount = (startStr: string, endStr: string) => {
    try {
      const start = new Date(startStr);
      const end = new Date(endStr);
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays > 0 ? diffDays : 1;
    } catch {
      return trip.itineraryDaysCount || 5;
    }
  };

  const days = getDaysCount(trip.startDate, trip.endDate);

  // Format currency
  const formatCurrency = (amount: number, currency: string) => {
    const symbolMap: Record<string, string> = {
      USD: '$',
      EUR: '€',
      GBP: '£',
      JPY: '¥',
      CHF: 'CHF ',
      AUD: 'A$',
      CAD: 'C$',
      INR: '₹',
    };
    const symbol = symbolMap[currency.toUpperCase()] || `${currency} `;
    return `${symbol}${amount.toLocaleString()}`;
  };

  const landmarkImage = getDynamicImageForDestination(trip.destination);
  const displayImage = imgError ? landmarkImage : (landmarkImage || trip.imageUrl);

  return (
    <div
      onClick={() => onSelectTrip?.(trip)}
      className="group relative flex flex-col overflow-hidden rounded-[32px] border border-black/10 bg-white shadow-soft transition-all duration-300 hover:-translate-y-1.5 hover:border-black/30 hover:shadow-soft-xl cursor-pointer"
    >
      {/* Cover Image Container */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <Image
          src={displayImage}
          alt={trip.destination}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          onError={() => setImgError(true)}
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />

        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/10 opacity-80 group-hover:opacity-70 transition-opacity" />

        {/* Top Badges */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-black shadow-soft-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span className="capitalize">{trip.status}</span>
          </span>

          <span className="inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white shadow-soft-sm">
            <span>{days} {days === 1 ? 'day' : 'days'}</span>
          </span>
        </div>

        {/* Bottom Destination Title & Country on Image */}
        <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 text-white">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-white/80">
            {trip.country}
          </p>
          <h3 className="font-sans text-xl sm:text-2xl font-medium tracking-tight text-white truncate mt-0.5">
            {trip.destination}
          </h3>
        </div>
      </div>

      {/* Card Body Details */}
      <div className="flex flex-1 flex-col justify-between p-6 space-y-4">
        {/* Date Info */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-tripwise-muted">
            <span>📅</span>
            <span>{formatDates(trip.startDate, trip.endDate)}</span>
          </div>

          <span className="rounded-full bg-black/5 px-2.5 py-0.5 font-semibold text-black text-[11px] uppercase tracking-[0.02em]">
            {trip.travelStyle}
          </span>
        </div>

        {/* Budget & Action Row */}
        <div className="pt-4 border-t border-black/5 flex items-center justify-between gap-4">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-tripwise-muted">
              Total Budget
            </span>
            <span className="font-sans text-lg font-bold tracking-tight text-tripwise-text">
              {formatCurrency(trip.totalBudget, trip.currency)}
            </span>
          </div>

          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full bg-tripwise-dark text-[#fafafa] px-4 py-2 text-xs font-medium uppercase tracking-[0.04em] transition-all duration-200 hover:bg-[#333] active:scale-95 shadow-soft-sm"
          >
            <span>View Plan</span>
            <span>→</span>
          </button>
        </div>
      </div>
    </div>
  );
}
