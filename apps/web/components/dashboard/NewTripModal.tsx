'use client';

import { useState, useEffect } from 'react';

import { authClient } from '@/lib/auth/client';
import { type Trip, type TravelStyle, type TripStatus, getDynamicImageForDestination } from '@/lib/trips/types';

interface NewTripModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveTrip: (trip: Trip) => void;
  prefilledDestination?: string;
}

export function NewTripModal({
  isOpen,
  onClose,
  onSaveTrip,
  prefilledDestination,
}: NewTripModalProps) {
  const { data: session } = authClient.useSession();
  const [destination, setDestination] = useState('');
  const [country, setCountry] = useState('');
  const [sourceLocation, setSourceLocation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [totalBudget, setTotalBudget] = useState('2500');
  const [currency, setCurrency] = useState('USD');
  const [travelStyle, setTravelStyle] = useState<TravelStyle>('cultural');
  const [status, setStatus] = useState<TripStatus>('planned');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (prefilledDestination) {
      const parts = prefilledDestination.split(',');
      setDestination(prefilledDestination);
      if (parts.length > 1 && parts[1]) {
        setCountry(parts[1].trim());
      }
    }
  }, [prefilledDestination]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination) return;

    setLoading(true);
    setErrorMsg(null);

    const sDate = startDate || new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0]!;
    const eDate = endDate || new Date(Date.now() + 86400000 * 21).toISOString().split('T')[0]!;
    const budgetNum = parseFloat(totalBudget) || 2500;

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = session?.session?.token;

    try {
      const res = await fetch(`${apiUrl}/trips`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          sourceLocation: sourceLocation.trim() || 'Origin City',
          destinationLocation: destination.trim(),
          startDate: sDate,
          endDate: eDate,
          totalBudget: budgetNum,
          currency,
          travelStyle,
          numTravelers: 2,
        }),
      });

      if (res.ok) {
        const savedData = await res.json();
        const newTrip: Trip = {
          id: savedData.id || `trip-${Date.now()}`,
          destination: destination.trim(),
          country: country.trim() || destination.split(',')[1]?.trim() || 'Destination',
          sourceLocation: sourceLocation.trim() || undefined,
          startDate: sDate,
          endDate: eDate,
          totalBudget: budgetNum,
          currency,
          travelStyle,
          status,
          imageUrl: getDynamicImageForDestination(destination),
          highlight: `AI Curated itinerary for ${destination}`,
          createdAt: new Date().toISOString(),
        };

        onSaveTrip(newTrip);
        onClose();
        return;
      }
    } catch {
      // fallback local save if network error
    }

    const fallbackTrip: Trip = {
      id: `trip-${Date.now()}`,
      destination: destination.trim(),
      country: country.trim() || destination.split(',')[1]?.trim() || 'Destination',
      sourceLocation: sourceLocation.trim() || undefined,
      startDate: sDate,
      endDate: eDate,
      totalBudget: budgetNum,
      currency,
      travelStyle,
      status,
      imageUrl: getDynamicImageForDestination(destination),
      highlight: `AI Curated itinerary for ${destination}`,
      createdAt: new Date().toISOString(),
    };

    onSaveTrip(fallbackTrip);
    setLoading(false);
    onClose();
  };

  const travelStyles: { key: TravelStyle; label: string; icon: string }[] = [
    { key: 'cultural', label: 'Cultural & Historic', icon: '⛩️' },
    { key: 'relaxed', label: 'Relaxed Leisure', icon: '🏖️' },
    { key: 'adventure', label: 'Outdoor Adventure', icon: '🏔️' },
    { key: 'luxury', label: 'Luxury & Comfort', icon: '✨' },
    { key: 'budget', label: 'Budget Explorer', icon: '🎒' },
    { key: 'fast-paced', label: 'Fast Paced', icon: '⚡' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-fade-in">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-sand-200 bg-white p-6 sm:p-8 shadow-soft-xl z-10 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sand-200 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Create a New Trip
            </h2>
            <p className="text-xs text-slate-500">
              Enter your journey details to calculate budgets and generate your itinerary.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-sand-100 hover:text-slate-600 transition-colors"
          >
            ✕
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Destination */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Destination City & Country <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Kyoto, Japan or Florence, Italy"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full rounded-xl border border-sand-200 bg-sand-50/60 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-coral-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Departure */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Departure Origin
            </label>
            <input
              type="text"
              placeholder="e.g. San Francisco (SFO) or London (LHR)"
              value={sourceLocation}
              onChange={(e) => setSourceLocation(e.target.value)}
              className="w-full rounded-xl border border-sand-200 bg-sand-50/60 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-coral-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-sand-200 bg-sand-50/60 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-coral-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-sand-200 bg-sand-50/60 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-coral-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Budget & Currency */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Total Budget
              </label>
              <input
                type="number"
                min="100"
                step="50"
                value={totalBudget}
                onChange={(e) => setTotalBudget(e.target.value)}
                className="w-full rounded-xl border border-sand-200 bg-sand-50/60 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-coral-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-sand-200 bg-sand-50/60 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-coral-500 focus:bg-white focus:outline-none"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="JPY">JPY (¥)</option>
                <option value="CHF">CHF</option>
                <option value="AUD">AUD (A$)</option>
                <option value="CAD">CAD (C$)</option>
              </select>
            </div>
          </div>

          {/* Travel Style */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Travel Style
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {travelStyles.map((style) => (
                <button
                  key={style.key}
                  type="button"
                  onClick={() => setTravelStyle(style.key)}
                  className={`flex items-center gap-2 rounded-xl p-2.5 text-left text-xs font-bold transition-all ${
                    travelStyle === style.key
                      ? 'border border-coral-500 bg-coral-50/60 text-coral-900 shadow-soft-sm'
                      : 'border border-sand-200 bg-white text-slate-700 hover:bg-sand-50'
                  }`}
                >
                  <span>{style.icon}</span>
                  <span className="truncate">{style.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Trip Status
            </label>
            <div className="flex gap-2">
              {(['planned', 'completed', 'draft'] as TripStatus[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold capitalize transition-all ${
                    status === s
                      ? 'bg-slate-900 text-white shadow-soft-sm'
                      : 'border border-sand-200 bg-sand-50/50 text-slate-600 hover:bg-sand-100'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-sand-200">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-sand-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !destination.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-coral-500 to-amber-500 px-6 py-2.5 text-xs font-bold text-white shadow-glow-coral hover:brightness-110 disabled:opacity-50 transition-all"
            >
              {loading ? (
                <>
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Creating Trip…</span>
                </>
              ) : (
                <span>Create Trip</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
