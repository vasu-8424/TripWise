'use client';

import Image from 'next/image';
import { useState } from 'react';

import type { TravelStyle } from '@/lib/trips/types';

interface StepReviewProps {
  sourceLocation: string;
  destinationLocation: string;
  startDate: string;
  endDate: string;
  travelersCount: number;
  totalBudget: number;
  currency: string;
  travelStyle: TravelStyle;
  isSubmitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
}

export function StepReview({
  sourceLocation,
  destinationLocation,
  startDate,
  endDate,
  travelersCount,
  totalBudget,
  currency,
  travelStyle,
  isSubmitting,
  onSubmit,
  onBack,
}: StepReviewProps) {
  const [imgError, setImgError] = useState(false);

  // Format dates
  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  // Calculate days duration
  const getDaysCount = () => {
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffTime = end.getTime() - start.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return diffDays > 0 ? diffDays : 1;
    } catch {
      return 7;
    }
  };

  const days = getDaysCount();

  const styleDetails: Record<string, { label: string; icon: string; focus: string }> = {
    adventure: { label: 'Adventure & Nature', icon: '🏔️', focus: 'High outdoor & activity allocation' },
    relaxation: { label: 'Relaxation & Wellness', icon: '🏖️', focus: 'Premium stay & leisurely dining allocation' },
    culture: { label: 'Culture & Heritage', icon: '🏛️', focus: 'Museums, historic landmarks & guides' },
    food: { label: 'Foodie & Culinary', icon: '🍜', focus: 'Culinary tours & restaurant experiences' },
    mixed: { label: 'Balanced & Mixed', icon: '✨', focus: 'Equal distribution across stays, food & sights' },
  };

  const currentStyle = styleDetails[travelStyle] || { label: travelStyle, icon: '✈️', focus: 'Balanced travel plan' };

  // Generate dynamic Unsplash photo
  const query = encodeURIComponent(destinationLocation.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const destinationImage = `https://images.unsplash.com/photo-1488646953014-85cb44e25828?q=80&w=1200&auto=format&fit=crop&sig=${query}`;
  const fallbackImage = `https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=1200&auto=format&fit=crop`;

  // Estimated budget allocation breakdown preview
  const breakdown = [
    { name: 'Stays & Hotels', percent: 35, amount: Math.round(totalBudget * 0.35), color: 'bg-emerald-500' },
    { name: 'Transport & Flights', percent: 25, amount: Math.round(totalBudget * 0.25), color: 'bg-sky-500' },
    { name: 'Food & Dining', percent: 20, amount: Math.round(totalBudget * 0.2), color: 'bg-amber-500' },
    { name: 'Experiences & Entry', percent: 12, amount: Math.round(totalBudget * 0.12), color: 'bg-coral-500' },
    { name: 'Safety Buffer', percent: 8, amount: Math.round(totalBudget * 0.08), color: 'bg-purple-500' },
  ];

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title & Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/60 px-3 py-1 text-xs font-bold text-emerald-800">
          <span>Step 4</span> • <span>Final Review</span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Ready to generate your AI itinerary?
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          Review your journey parameters below. Our AI engine will allocate categories and score recommendations.
        </p>
      </div>

      {/* Review Card */}
      <div className="overflow-hidden rounded-3xl border border-sand-200/90 bg-white shadow-soft">
        {/* Cover Destination Image Banner */}
        <div className="relative aspect-[21/9] sm:aspect-[24/8] w-full bg-slate-100 overflow-hidden">
          <Image
            src={imgError ? fallbackImage : destinationImage}
            alt={destinationLocation}
            fill
            onError={() => setImgError(true)}
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />

          <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 text-white flex items-end justify-between">
            <div>
              <span className="text-xs font-bold tracking-wider uppercase text-amber-300 drop-shadow-sm">
                Target Destination
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-black text-white drop-shadow-md">
                {destinationLocation}
              </h3>
              <p className="text-xs text-white/80 font-medium">
                Departing from: <strong className="text-white">{sourceLocation}</strong>
              </p>
            </div>

            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-xs font-bold text-white border border-white/30">
              <span>{currentStyle.icon}</span>
              <span>{currentStyle.label}</span>
            </span>
          </div>
        </div>

        {/* Detailed Spec Grid */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-sand-50/80 border border-sand-200/80 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Dates</span>
              <span className="font-bold text-xs text-slate-900 mt-1 block truncate">
                {formatDate(startDate)}
              </span>
              <span className="text-[11px] text-slate-500">to {formatDate(endDate)}</span>
            </div>

            <div className="rounded-2xl bg-sand-50/80 border border-sand-200/80 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Duration</span>
              <span className="font-display text-lg font-black text-slate-900 mt-0.5 block">
                {days} Days
              </span>
              <span className="text-[11px] text-slate-500">{days - 1} Nights</span>
            </div>

            <div className="rounded-2xl bg-sand-50/80 border border-sand-200/80 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Travelers</span>
              <span className="font-display text-lg font-black text-slate-900 mt-0.5 block">
                {travelersCount}
              </span>
              <span className="text-[11px] text-slate-500">{travelersCount === 1 ? 'Solo Trip' : 'Party Members'}</span>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-coral-50 to-amber-50 border border-coral-200/70 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-coral-800 block">Total Budget</span>
              <span className="font-display text-lg font-black text-coral-950 mt-0.5 block">
                {currency} {totalBudget.toLocaleString()}
              </span>
              <span className="text-[11px] text-coral-700 font-medium">
                ~{currency} {Math.round(totalBudget / (days * travelersCount))}/day/person
              </span>
            </div>
          </div>

          {/* Budget Allocation Breakdown Preview Bar */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Estimated AI Budget Allocations
              </span>
              <span className="text-[11px] font-semibold text-coral-600">
                Optimized for {currentStyle.label}
              </span>
            </div>

            {/* Segmented Multi-color progress bar */}
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-sand-100 flex p-0.5 gap-0.5">
              {breakdown.map((item) => (
                <div
                  key={item.name}
                  style={{ width: `${item.percent}%` }}
                  className={`h-full first:rounded-l-full last:rounded-r-full ${item.color} transition-all`}
                  title={`${item.name}: ${currency} ${item.amount}`}
                />
              ))}
            </div>

            {/* Allocation Pill Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
              {breakdown.map((item) => (
                <div key={item.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                  <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                  <div className="truncate">
                    <p className="font-bold text-[11px] text-slate-800 truncate">{item.name}</p>
                    <p className="text-[10px] text-slate-400">{currency} {item.amount} ({item.percent}%)</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Actions & Generate CTA */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-tripwise-text hover:bg-black/5 transition-colors disabled:opacity-50"
        >
          <span>←</span>
          <span>Back</span>
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSubmit}
          className="inline-flex items-center gap-2.5 rounded-full bg-tripwise-dark text-[#fafafa] px-9 py-4 text-xs font-medium uppercase tracking-[0.04em] shadow-soft-sm transition-all hover:bg-[#333] active:scale-95 disabled:opacity-75"
        >
          {isSubmitting ? (
            <>
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              <span>Generating AI Itinerary…</span>
            </>
          ) : (
            <>
              <span>✨</span>
              <span>Generate My Trip</span>
              <span>→</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
