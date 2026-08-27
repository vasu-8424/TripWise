'use client';

import type { Place } from '@tripwise/types';
import Image from 'next/image';
import { useState } from 'react';

interface PlaceCardProps {
  place: Place;
  destination: string;
  isAdded: boolean;
  onToggleAdd: (place: Place) => void;
}

export function PlaceCard({
  place,
  destination,
  isAdded,
  onToggleAdd,
}: PlaceCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isJustAdded, setIsJustAdded] = useState(false);

  const fallbackPhoto = `https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=800&auto=format&fit=crop&sig=${encodeURIComponent(
    (destination + place.name).toLowerCase().replace(/[^a-z0-9]/g, ''),
  )}`;

  const photoSrc = imgError || !place.photoUrl ? fallbackPhoto : place.photoUrl;

  const getCategoryTheme = (category: string) => {
    const lower = (category || '').toLowerCase();
    if (lower.includes('food') || lower.includes('dining') || lower.includes('restaurant') || lower.includes('cafe')) {
      return { label: 'Food & Dining', bg: 'bg-amber-50/90 text-amber-900 border-amber-200/80', icon: '🍜' };
    }
    if (lower.includes('museum') || lower.includes('art') || lower.includes('culture')) {
      return { label: 'Museum & Art', bg: 'bg-purple-50/90 text-purple-900 border-purple-200/80', icon: '🏛️' };
    }
    if (lower.includes('nature') || lower.includes('park') || lower.includes('trail') || lower.includes('outdoor')) {
      return { label: 'Nature & Outdoors', bg: 'bg-emerald-50/90 text-emerald-900 border-emerald-200/80', icon: '🏔️' };
    }
    if (lower.includes('nightlife') || lower.includes('bar') || lower.includes('club')) {
      return { label: 'Nightlife & Drinks', bg: 'bg-rose-50/90 text-rose-900 border-rose-200/80', icon: '🍸' };
    }
    if (lower.includes('shopping') || lower.includes('mall') || lower.includes('market')) {
      return { label: 'Shopping', bg: 'bg-sky-50/90 text-sky-900 border-sky-200/80', icon: '🛍️' };
    }
    if (lower.includes('view') || lower.includes('lookout') || lower.includes('scenic')) {
      return { label: 'Scenic Viewpoint', bg: 'bg-indigo-50/90 text-indigo-900 border-indigo-200/80', icon: '🌅' };
    }
    if (lower.includes('beach') || lower.includes('coast')) {
      return { label: 'Beach & Coast', bg: 'bg-teal-50/90 text-teal-900 border-teal-200/80', icon: '🏖️' };
    }
    return { label: place.category || 'Historic Landmark', bg: 'bg-stone-100/90 text-stone-900 border-stone-200', icon: '🏰' };
  };

  const catTheme = getCategoryTheme(place.category);

  const handleActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdded) {
      setIsJustAdded(true);
      setTimeout(() => setIsJustAdded(false), 1200);
    }
    onToggleAdd(place);
  };

  return (
    <div
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-300 ${
        isAdded
          ? 'border-black/30 bg-stone-50/40 shadow-sm ring-1 ring-black/10'
          : 'border-black/10 bg-white shadow-xs hover:border-black/25 hover:shadow-xl hover:-translate-y-1'
      }`}
    >
      {/* 1. Photo Container with Lazy Loading & Skeleton */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100">
        {!imgLoaded && (
          <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-stone-200 via-stone-100 to-stone-200" />
        )}
        <Image
          src={photoSrc}
          alt={place.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
          className={`object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={() => setImgLoaded(true)}
          onError={() => {
            setImgError(true);
            setImgLoaded(true);
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-30 group-hover:opacity-10 transition-opacity" />

        {/* Top Badges: Category Tag & Star Rating */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border backdrop-blur-md shadow-2xs ${catTheme.bg}`}
          >
            <span>{catTheme.icon}</span>
            <span className="truncate max-w-[120px]">{catTheme.label}</span>
          </span>

          {place.rating ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-md px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs">
              <span className="text-amber-400">★</span>
              <span>{place.rating.toFixed(1)}</span>
              {place.userRatingsTotal ? (
                <span className="text-white/70 text-[10px] font-normal">
                  ({place.userRatingsTotal > 999 ? `${(place.userRatingsTotal / 1000).toFixed(1)}k` : place.userRatingsTotal})
                </span>
              ) : null}
            </span>
          ) : null}
        </div>

        {/* Estimated Visit Time (Bottom Left of Photo) */}
        {place.avgVisitMinutes ? (
          <div className="absolute bottom-2.5 left-3 pointer-events-none">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-medium text-white/90 shadow-2xs">
              <span>⏱️</span>
              <span>~{Math.round(place.avgVisitMinutes / 60)}h visit</span>
            </span>
          </div>
        ) : null}
      </div>

      {/* 2. Card Content Body */}
      <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
        <div className="space-y-1.5">
          {/* Place Title */}
          <h3
            className="font-serif text-lg font-bold tracking-tight text-black line-clamp-1 group-hover:text-black transition-colors"
            title={place.name}
          >
            {place.name}
          </h3>

          {/* One-line Description or Why Recommended */}
          <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
            {place.description ||
              `Top rated ${catTheme.label.toLowerCase()} in ${destination}, popular for high traveler reviews and regional cultural appeal.`}
          </p>
        </div>

        {/* 3. Action Footer */}
        <div className="pt-3 border-t border-black/5 flex items-center justify-between gap-2">
          <span className="text-[11px] text-stone-500 font-medium truncate">
            {place.source === 'google_places' ? 'Verified Attraction' : 'Curated Spot'}
          </span>

          {/* Add to Itinerary Button with Micro-Animation & Clear Feedback */}
          <button
            type="button"
            onClick={handleActionClick}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-[0.02em] transition-all duration-200 active:scale-95 cursor-pointer select-none ${
              isAdded
                ? 'bg-black text-white shadow-2xs hover:bg-stone-800'
                : 'border border-black/20 bg-white text-black hover:border-black hover:bg-stone-50'
            } ${isJustAdded ? 'ring-2 ring-emerald-400 scale-105' : ''}`}
          >
            {isAdded ? (
              <>
                <svg
                  className="h-3.5 w-3.5 text-emerald-400 animate-fade-in"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={3}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>In Itinerary</span>
              </>
            ) : (
              <>
                <span className="text-sm leading-none font-bold">+</span>
                <span>Add to Itinerary</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
