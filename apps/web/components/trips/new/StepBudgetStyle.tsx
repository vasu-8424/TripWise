'use client';

import type { TravelStyle } from '@/lib/trips/types';

interface StepBudgetStyleProps {
  totalBudget: number;
  currency: string;
  travelStyle: TravelStyle;
  daysCount: number;
  travelersCount: number;
  onUpdate: (data: { totalBudget?: number; currency?: string; travelStyle?: TravelStyle }) => void;
  onNext: () => void;
  onBack: () => void;
}

export function StepBudgetStyle({
  totalBudget,
  currency,
  travelStyle,
  daysCount,
  travelersCount,
  onUpdate,
  onNext,
  onBack,
}: StepBudgetStyleProps) {
  const stylesList: {
    key: TravelStyle;
    title: string;
    icon: string;
    tagline: string;
    description: string;
    vibeColor: string;
    badge: string;
  }[] = [
    {
      key: 'adventure',
      title: 'Adventure & Nature',
      icon: '🏔️',
      tagline: 'High energy & outdoors',
      description: 'Mountain treks, scenic trails, national parks & active outdoor excursions.',
      vibeColor: 'from-emerald-500/10 to-teal-500/10 border-emerald-500',
      badge: 'Active & Thrilling',
    },
    {
      key: 'relaxation',
      title: 'Relaxation & Wellness',
      icon: '🏖️',
      tagline: 'Slow travel & recovery',
      description: 'Sun-drenched beaches, boutique resorts, spa rituals & leisurely cafe hopping.',
      vibeColor: 'from-sky-500/10 to-cyan-500/10 border-sky-500',
      badge: 'Unwind & Recharge',
    },
    {
      key: 'culture',
      title: 'Culture & Heritage',
      icon: '🏛️',
      tagline: 'History & architecture',
      description: 'Historic temples, museum galleries, UNESCO landmarks & local crafts.',
      vibeColor: 'from-amber-500/10 to-orange-500/10 border-amber-500',
      badge: 'Immersive Discovery',
    },
    {
      key: 'food',
      title: 'Foodie & Culinary',
      icon: '🍜',
      tagline: 'Taste & street eats',
      description: 'Night markets, regional wine tastings, cooking classes & chef tasting menus.',
      vibeColor: 'from-coral-500/10 to-rose-500/10 border-coral-500',
      badge: 'Gastronomy Focus',
    },
    {
      key: 'mixed',
      title: 'Balanced & Mixed',
      icon: '✨',
      tagline: 'Best of everything',
      description: 'Harmonious blend of signature sights, culinary highlights, and relaxed downtime.',
      vibeColor: 'from-purple-500/10 to-indigo-500/10 border-purple-500',
      badge: 'Popular Choice',
    },
  ];

  const currencies = [
    { code: 'USD', label: 'USD ($)', symbol: '$' },
    { code: 'EUR', label: 'EUR (€)', symbol: '€' },
    { code: 'GBP', label: 'GBP (£)', symbol: '£' },
    { code: 'JPY', label: 'JPY (¥)', symbol: '¥' },
    { code: 'CHF', label: 'CHF (Fr)', symbol: 'Fr' },
    { code: 'INR', label: 'INR (₹)', symbol: '₹' },
    { code: 'AUD', label: 'AUD (A$)', symbol: 'A$' },
    { code: 'CAD', label: 'CAD (C$)', symbol: 'C$' },
  ];

  const currentSymbol = currencies.find((c) => c.code === currency)?.symbol || '$';

  // Calculate daily budget per person
  const safeDays = daysCount > 0 ? daysCount : 1;
  const safeTravelers = travelersCount > 0 ? travelersCount : 1;
  const dailyPerPerson = Math.round(totalBudget / (safeDays * safeTravelers));

  const budgetTiers = [
    { label: 'Budget', amount: 1800 },
    { label: 'Comfortable', amount: 3500 },
    { label: 'Premium', amount: 6000 },
    { label: 'Luxury', amount: 10000 },
  ];

  const isValid = totalBudget > 0 && Boolean(travelStyle);

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title & Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-coral-50 border border-coral-200/60 px-3 py-1 text-xs font-bold text-coral-800">
          <span>Step 3</span> • <span>Budget & Travel Style</span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Define your budget & ideal journey style
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          TripWise AI will dynamically balance allocations across transport, stays, food, and activities.
        </p>
      </div>

      <div className="space-y-6">
        {/* Total Budget Card */}
        <div className="rounded-3xl border border-sand-200/90 bg-white p-6 sm:p-8 shadow-soft space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Total Budget for the Journey <span className="text-rose-500">*</span>
              </label>
              <p className="text-xs text-slate-400">Total estimated spend for all travelers combined</p>
            </div>

            {/* Daily estimate pill */}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sand-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700 border border-sand-200">
              <span className="text-coral-600 font-bold">~{currentSymbol}{dailyPerPerson}</span> / day per traveler
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {/* Amount input */}
            <div className="col-span-2 sm:col-span-3 relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-lg font-extrabold text-slate-400">
                {currentSymbol}
              </span>
              <input
                type="number"
                min="100"
                step="50"
                required
                value={totalBudget || ''}
                onChange={(e) => onUpdate({ totalBudget: parseFloat(e.target.value) || 0 })}
                className="w-full rounded-2xl border border-sand-200 bg-sand-50/50 py-3.5 pl-9 pr-4 font-display text-xl font-extrabold text-slate-900 shadow-soft-sm focus:border-coral-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-coral-500/10"
              />
            </div>

            {/* Currency selector */}
            <div className="relative">
              <select
                value={currency}
                onChange={(e) => onUpdate({ currency: e.target.value })}
                className="w-full appearance-none rounded-2xl border border-sand-200 bg-sand-50/50 py-3.5 pl-3.5 pr-8 text-xs font-bold text-slate-900 shadow-soft-sm focus:border-coral-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-coral-500/10 cursor-pointer"
              >
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <svg
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
              </svg>
            </div>
          </div>

          {/* Quick budget tier buttons */}
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="text-[11px] font-semibold text-slate-400 py-1">Quick Budget Presets:</span>
            {budgetTiers.map((tier) => (
              <button
                key={tier.label}
                type="button"
                onClick={() => onUpdate({ totalBudget: tier.amount })}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                  totalBudget === tier.amount
                    ? 'border-coral-500 bg-coral-50 text-coral-900 shadow-soft-sm'
                    : 'border-sand-200 bg-white text-slate-600 hover:bg-sand-50'
                }`}
              >
                {tier.label} ({currentSymbol}{tier.amount.toLocaleString()})
              </button>
            ))}
          </div>
        </div>

        {/* Travel Style Selectable Cards Grid (NOT A DROPDOWN) */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Select Your Travel Style & Vibe <span className="text-rose-500">*</span>
            </label>
            <p className="text-xs text-slate-400">Choose the atmosphere that best reflects your dream itinerary</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {stylesList.map((item) => {
              const isSelected = travelStyle === item.key;
              return (
                <div
                  key={item.key}
                  onClick={() => onUpdate({ travelStyle: item.key })}
                  className={`group relative flex flex-col justify-between p-5 rounded-3xl border-2 transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? `border-coral-500 bg-gradient-to-br from-coral-50/80 via-white to-amber-50/50 shadow-soft-xl ring-2 ring-coral-500/20 scale-[1.02]`
                      : 'border-sand-200/90 bg-white hover:border-slate-300 hover:shadow-soft'
                  }`}
                >
                  <div>
                    {/* Top Row: Icon + Badge + Check */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sand-100 text-xl shadow-soft-sm group-hover:scale-110 transition-transform">
                        {item.icon}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-sand-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {item.badge}
                        </span>
                        <div
                          className={`flex h-5 w-5 items-center justify-center rounded-full transition-colors ${
                            isSelected ? 'bg-coral-500 text-white' : 'border border-sand-300 bg-transparent'
                          }`}
                        >
                          {isSelected && (
                            <svg className="h-3 w-3 stroke-[3]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                            </svg>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Title & Tagline */}
                    <h3 className="font-display text-base font-extrabold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-xs font-semibold text-coral-600 mt-0.5">
                      {item.tagline}
                    </p>

                    {/* Description */}
                    <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Navigation Actions */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-tripwise-text hover:bg-black/5 transition-colors"
        >
          <span>←</span>
          <span>Back</span>
        </button>

        <button
          type="button"
          disabled={!isValid}
          onClick={onNext}
          className="inline-flex items-center gap-2 rounded-full bg-tripwise-dark text-[#fafafa] px-8 py-3.5 text-xs font-medium uppercase tracking-[0.04em] shadow-soft-sm transition-all hover:bg-[#333] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span>Review & Generate Trip</span>
          <span>→</span>
        </button>
      </div>
    </div>
  );
}
