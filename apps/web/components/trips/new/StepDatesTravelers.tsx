'use client';

interface StepDatesTravelersProps {
  startDate: string;
  endDate: string;
  travelersCount: number;
  onUpdate: (data: { startDate?: string; endDate?: string; travelersCount?: number }) => void;
  onNext: () => void;
  onBack: () => void;
}

export function StepDatesTravelers({
  startDate,
  endDate,
  travelersCount,
  onUpdate,
  onNext,
  onBack,
}: StepDatesTravelersProps) {
  // Calculate total days
  const calculateDays = (startStr: string, endStr: string) => {
    try {
      const start = new Date(startStr);
      const end = new Date(endStr);
      const diffTime = end.getTime() - start.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return diffDays > 0 ? diffDays : 1;
    } catch {
      return 1;
    }
  };

  const daysCount = calculateDays(startDate, endDate);

  const travelerPresets = [
    { label: 'Solo Explorer', count: 1, icon: '🎒', desc: '1 Traveler' },
    { label: 'Couple / Duo', count: 2, icon: '🥂', desc: '2 Travelers' },
    { label: 'Small Group', count: 4, icon: '👨‍👩‍👧‍👦', desc: '4 Travelers' },
    { label: 'Friends Group', count: 6, icon: '🎉', desc: '6+ Travelers' },
  ];

  const quickDatePresets = [
    { label: '1 Week (7 Days)', days: 7 },
    { label: '10 Days Journey', days: 10 },
    { label: '2 Weeks (14 Days)', days: 14 },
    { label: 'Long Weekend (4 Days)', days: 4 },
  ];

  const handleQuickDays = (numDays: number) => {
    const start = new Date(startDate || Date.now());
    const end = new Date(start);
    end.setDate(start.getDate() + (numDays - 1));
    const endFormatted = end.toISOString().split('T')[0]!;
    onUpdate({ endDate: endFormatted });
  };

  const isValid = Boolean(startDate) && Boolean(endDate) && new Date(endDate) >= new Date(startDate) && travelersCount >= 1;

  return (
    <div className="space-y-8 animate-slide-up">
      {/* Title & Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/60 px-3 py-1 text-xs font-bold text-amber-800">
          <span>Step 2</span> • <span>Dates & Group Size</span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          When are you traveling, and who is joining?
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          We&apos;ll optimize daily itinerary pace and stay sizes based on your travel dates and party size.
        </p>
      </div>

      <div className="rounded-3xl border border-sand-200/90 bg-white p-6 sm:p-8 shadow-soft space-y-8">
        {/* Date Selection Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Trip Dates & Duration
            </label>
            <span className="rounded-full bg-amber-100/80 px-3 py-1 text-xs font-extrabold text-amber-900 shadow-soft-sm">
              🗓️ {daysCount} {daysCount === 1 ? 'Day' : 'Days'} ({daysCount - 1 > 0 ? daysCount - 1 : 1} Nights)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Start Date */}
            <div>
              <span className="text-[11px] font-semibold text-slate-500 mb-1.5 block">Start / Departure Date</span>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => onUpdate({ startDate: e.target.value })}
                className="w-full rounded-2xl border border-sand-200 bg-sand-50/50 p-3.5 text-sm font-semibold text-slate-900 shadow-soft-sm focus:border-coral-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-coral-500/10 cursor-pointer"
              />
            </div>

            {/* End Date */}
            <div>
              <span className="text-[11px] font-semibold text-slate-500 mb-1.5 block">End / Return Date</span>
              <input
                type="date"
                required
                value={endDate}
                min={startDate}
                onChange={(e) => onUpdate({ endDate: e.target.value })}
                className="w-full rounded-2xl border border-sand-200 bg-sand-50/50 p-3.5 text-sm font-semibold text-slate-900 shadow-soft-sm focus:border-coral-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-coral-500/10 cursor-pointer"
              />
            </div>
          </div>

          {/* Quick Date Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-semibold text-slate-400">Duration Presets:</span>
            {quickDatePresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleQuickDays(preset.days)}
                className="rounded-full border border-sand-200 bg-sand-50/60 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-amber-400 hover:bg-white transition-all active:scale-95"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-sand-200/80 pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Number of Travelers
            </label>
            <span className="text-xs font-bold text-slate-800">
              {travelersCount} {travelersCount === 1 ? 'Traveler' : 'Travelers'}
            </span>
          </div>

          {/* Preset Buttons Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {travelerPresets.map((preset) => {
              const isSelected = travelersCount === preset.count;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onUpdate({ travelersCount: preset.count })}
                  className={`flex flex-col items-center justify-center p-3.5 rounded-2xl border text-center transition-all ${
                    isSelected
                      ? 'border-coral-500 bg-coral-50 text-coral-950 shadow-soft-sm ring-2 ring-coral-500/20'
                      : 'border-sand-200 bg-sand-50/50 text-slate-700 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <span className="text-2xl mb-1">{preset.icon}</span>
                  <span className="font-bold text-xs">{preset.label}</span>
                  <span className="text-[10px] text-slate-400 mt-0.5">{preset.desc}</span>
                </button>
              );
            })}
          </div>

          {/* Stepper counter */}
          <div className="flex items-center justify-between rounded-2xl border border-sand-200 bg-sand-50/50 p-3 sm:px-5">
            <span className="text-xs font-semibold text-slate-700">Adjust custom headcount:</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={travelersCount <= 1}
                onClick={() => onUpdate({ travelersCount: Math.max(1, travelersCount - 1) })}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-sand-200 text-slate-700 font-bold shadow-soft-sm hover:bg-slate-100 active:scale-95 disabled:opacity-40"
              >
                -
              </button>
              <span className="font-display text-base font-extrabold text-slate-900 w-6 text-center">
                {travelersCount}
              </span>
              <button
                type="button"
                onClick={() => onUpdate({ travelersCount: travelersCount + 1 })}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-sand-200 text-slate-700 font-bold shadow-soft-sm hover:bg-slate-100 active:scale-95"
              >
                +
              </button>
            </div>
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
          <span>Continue to Budget & Style</span>
          <span>→</span>
        </button>
      </div>
    </div>
  );
}
