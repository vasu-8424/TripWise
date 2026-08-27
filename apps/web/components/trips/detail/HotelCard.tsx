'use client';

import type { Hotel } from '@tripwise/types';
import Image from 'next/image';
import { useState } from 'react';

interface HotelCardProps {
  hotel: Hotel;
  currency: string;
  tripDurationDays: number;
  isSelected: boolean;
  onSelect: (hotel: Hotel) => void;
  isSelecting: boolean;
}

export function HotelCard({
  hotel,
  currency,
  tripDurationDays,
  isSelected,
  onSelect,
  isSelecting,
}: HotelCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const fallbackPhoto = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800&auto=format&fit=crop';
  const photoSrc = imgError || !hotel.photoUrl ? fallbackPhoto : hotel.photoUrl;

  const totalCost = Math.round(hotel.pricePerNight * tripDurationDays);

  return (
    <div
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-300 ${
        isSelected
          ? 'border-black ring-2 ring-black bg-stone-50/60 shadow-md'
          : 'border-black/10 bg-white shadow-xs hover:border-black/25 hover:shadow-xl hover:-translate-y-1'
      }`}
    >
      {/* 1. Hotel Photo Container with Skeleton Loader */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100">
        {!imgLoaded && (
          <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-stone-200 via-stone-100 to-stone-200" />
        )}
        <Image
          src={photoSrc}
          alt={hotel.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className={`object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={() => setImgLoaded(true)}
          onError={() => {
            setImgError(true);
            setImgLoaded(true);
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-35 group-hover:opacity-10 transition-opacity" />

        {/* Top Badges: Selection Status / ML Match Score & Star Rating */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none gap-2">
          {isSelected ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black text-white px-3 py-1 text-[11px] font-bold shadow-md tracking-wider uppercase border border-white/20">
              <span className="text-emerald-400">✓</span>
              <span>Selected Stay</span>
            </span>
          ) : hotel.score ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs">
              <span className="text-amber-300">★</span>
              <span>{Math.round(hotel.score)}% Match</span>
            </span>
          ) : (
            <div />
          )}

          {hotel.rating ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-md px-2.5 py-1 text-[11px] font-bold text-black shadow-2xs">
              <span className="text-amber-500">★</span>
              <span>{hotel.rating.toFixed(1)}</span>
            </span>
          ) : null}
        </div>

        {/* Distance from Center Badge (Bottom Left) */}
        {hotel.distanceKm !== undefined && hotel.distanceKm !== null ? (
          <div className="absolute bottom-2.5 left-3 pointer-events-none">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/65 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-medium text-white/90 shadow-2xs">
              <span>📍</span>
              <span>{hotel.distanceKm.toFixed(1)} km from city center</span>
            </span>
          </div>
        ) : null}
      </div>

      {/* 2. Hotel Details Body */}
      <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
        <div className="space-y-2.5">
          {/* Hotel Name */}
          <h3
            className="font-serif text-lg font-bold tracking-tight text-black line-clamp-1 group-hover:text-black transition-colors"
            title={hotel.name}
          >
            {hotel.name}
          </h3>

          {/* Pricing Row: Prominent Price per Night & Total Trip Cost */}
          <div className="flex items-baseline justify-between border-b border-black/5 pb-3">
            <div className="flex items-baseline gap-1.5">
              <span className="font-serif text-2xl font-bold text-black tracking-tight">
                {currency} {hotel.pricePerNight.toLocaleString()}
              </span>
              <span className="text-xs text-stone-500 font-medium">/ night</span>
            </div>

            <div className="text-right">
              <span className="text-xs text-stone-500 font-medium">
                {currency} {totalCost.toLocaleString()} ({tripDurationDays} nights)
              </span>
            </div>
          </div>

          {/* Why Recommended / Tagline */}
          {hotel.whyRecommended ? (
            <p className="text-xs text-stone-600 line-clamp-1 italic leading-relaxed">
              &ldquo;{hotel.whyRecommended}&rdquo;
            </p>
          ) : null}

          {/* Amenities Chips */}
          <div className="flex flex-wrap gap-1 pt-0.5">
            {hotel.amenities?.slice(0, 3).map((amenity, idx) => (
              <span
                key={idx}
                className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-medium text-stone-700"
              >
                {amenity}
              </span>
            ))}
            {hotel.amenities && hotel.amenities.length > 3 ? (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-stone-500">
                +{hotel.amenities.length - 3} more
              </span>
            ) : null}
          </div>
        </div>

        {/* 3. Action Button (Single Select Across Whole List) */}
        <div className="pt-2 border-t border-black/5">
          <button
            type="button"
            disabled={isSelecting}
            onClick={() => onSelect(hotel)}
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
                <span>Current Selected Stay</span>
              </>
            ) : (
              <>
                <span>Select This Stay</span>
                <span className="text-xs">→</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
