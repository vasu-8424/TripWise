'use client';

import type { WeatherForecastDay } from '@tripwise/types';

interface WeatherCardProps {
  destination: string;
  forecast: WeatherForecastDay[];
  aiAdvisoryNote?: string;
  isLoading?: boolean;
}

export function WeatherCard({
  destination,
  forecast,
  aiAdvisoryNote,
  isLoading,
}: WeatherCardProps) {
  if (isLoading) {
    return (
      <div className="rounded-[32px] border border-black/10 bg-white p-6 shadow-sm animate-pulse">
        <div className="h-4 w-40 bg-black/10 rounded-full mb-4" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 bg-black/5 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!forecast || forecast.length === 0) {
    return null;
  }

  return (
    <section className="rounded-[32px] border border-black/10 bg-white p-6 sm:p-8 shadow-[0_2px_16px_rgba(0,0,0,0.04)] space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/5 text-xl">
            ⛅
          </div>
          <div>
            <h3 className="text-lg font-semibold text-black">
              5-Day Meteorological Conditions
            </h3>
            <p className="text-xs text-tripwise-muted">
              Live climate forecast and packing indicators for {destination}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#fafafa] px-3.5 py-1 text-[11px] font-semibold text-black uppercase tracking-wider">
          <span>Live Radar</span> • <span>5 Days</span>
        </div>
      </div>

      {/* 5-Day Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {forecast.map((day, idx) => (
          <div
            key={day.date}
            className={`flex flex-col items-center justify-between rounded-2xl p-4 text-center transition-all ${
              idx === 0
                ? 'bg-black text-white shadow-md'
                : 'border border-black/10 bg-[#fafafa] hover:border-black/30'
            }`}
          >
            <div>
              <span className={`text-xs font-semibold block ${idx === 0 ? 'text-white' : 'text-black'}`}>
                {idx === 0 ? 'Today' : day.dayOfWeek}
              </span>
              <span className={`text-[10px] ${idx === 0 ? 'text-white/70' : 'text-tripwise-muted'}`}>
                {day.date.split('-').slice(1).join('/')}
              </span>
            </div>

            <div className="my-2.5 text-2xl" title={day.condition}>
              {day.icon || '☀️'}
            </div>

            <div className="space-y-1">
              <div className="flex items-baseline justify-center gap-1.5">
                <span className={`text-sm font-bold ${idx === 0 ? 'text-white' : 'text-black'}`}>
                  {day.tempMax}°
                </span>
                <span className={`text-xs ${idx === 0 ? 'text-white/60' : 'text-tripwise-muted'}`}>
                  {day.tempMin}°
                </span>
              </div>

              {day.rainProbability > 0 && (
                <div className={`flex items-center justify-center gap-0.5 text-[10px] font-medium ${idx === 0 ? 'text-sky-300' : 'text-sky-600'}`}>
                  <span>💧</span>
                  <span>{day.rainProbability}%</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* AI Weather Advisory Note */}
      {aiAdvisoryNote && (
        <div className="flex items-start gap-3 rounded-2xl border border-black/10 bg-[#fafafa] p-4 text-xs text-black leading-relaxed">
          <span className="text-base shrink-0 mt-0.5">💡</span>
          <div>
            <strong className="font-semibold text-black uppercase tracking-wider text-[11px] block mb-0.5">
              Meteorological Advisory:
            </strong>
            <span className="text-tripwise-muted">{aiAdvisoryNote}</span>
          </div>
        </div>
      )}
    </section>
  );
}
