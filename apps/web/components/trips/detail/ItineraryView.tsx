'use client';

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { ItineraryDay, MemberPresence } from '@tripwise/types';
import dynamic from 'next/dynamic';
import { useState, useMemo, useEffect } from 'react';

import { SortableItineraryItem } from './SortableItineraryItem';

const ItineraryMap = dynamic(
  () => import('./ItineraryMap').then((mod) => mod.ItineraryMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-full min-h-[380px] w-full rounded-3xl bg-[#fafafa] border border-black/10 flex items-center justify-center text-xs text-tripwise-muted">
        Loading route preview…
      </div>
    ),
  },
);

interface ItineraryViewProps {
  days: ItineraryDay[];
  destinationName: string;
  currency: string;
  isGenerating: boolean;
  presences?: MemberPresence[];
  currentUserId?: string;
  onGenerateItinerary: (userNotes?: string) => void;
  onReorderDayItems: (dayId: string, itemIds: string[]) => void;
  onDayChange?: (dayNumber: number, dayId?: string) => void;
}

export function ItineraryView({
  days,
  destinationName,
  currency,
  isGenerating,
  presences = [],
  currentUserId,
  onGenerateItinerary,
  onReorderDayItems,
  onDayChange,
}: ItineraryViewProps) {
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [userNotes, setUserNotes] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const activeDay = days[activeDayIndex] || days[0];

  useEffect(() => {
    if (activeDay && onDayChange) {
      onDayChange(activeDay.dayNumber, activeDay.id);
    }
  }, [activeDay, onDayChange]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !activeDay || !activeDay.items) return;

    const oldIndex = activeDay.items.findIndex((item) => item.id === active.id);
    const newIndex = activeDay.items.findIndex((item) => item.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const newItems = arrayMove(activeDay.items, oldIndex, newIndex);
      const itemIds = newItems.map((i) => i.id);
      onReorderDayItems(activeDay.id, itemIds);
    }
  };

  // Find other members currently viewing this day
  const otherViewersOnThisDay = useMemo(() => {
    if (!activeDay) return [];
    return presences.filter(
      (p) => p.activeDay === activeDay.dayNumber && p.userId !== currentUserId,
    );
  }, [activeDay, presences, currentUserId]);

  const formattedDayDate = useMemo(() => {
    if (!activeDay) return '';
    try {
      return new Date(activeDay.date).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return activeDay.date;
    }
  }, [activeDay]);

  return (
    <section className="space-y-6 pt-6 border-t border-sand-200/80">
      {/* Section Title & Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/60 px-3 py-1 text-xs font-bold text-amber-800 mb-2">
            <span>🗺️ AI Day-by-Day Schedule</span> • <span>Live Group Presence</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Trip Itinerary & Route
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xl">
            Optimized schedule with estimated durations and transit times. Drag any stop to reorder your day.
          </p>
        </div>

        <button
          type="button"
          disabled={isGenerating}
          onClick={() => setShowNotesModal(true)}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-coral-500 via-coral-600 to-amber-500 px-6 py-3 text-xs font-bold text-white shadow-glow-coral transition-all hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              <span>Synthesizing with Gemini…</span>
            </>
          ) : (
            <>
              <span>✨</span>
              <span>{days.length > 0 ? 'Regenerate AI Schedule' : 'Generate AI Itinerary'}</span>
            </>
          )}
        </button>
      </div>

      {days.length > 0 && activeDay ? (
        <div className="space-y-6">
          {/* Day Tabs Navigation with Live Presence Badges */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {days.map((day, idx) => {
              const isActive = idx === activeDayIndex;
              const viewersOnDay = presences.filter(
                (p) => p.activeDay === day.dayNumber && p.userId !== currentUserId,
              );

              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => {
                    setActiveDayIndex(idx);
                    if (onDayChange) onDayChange(day.dayNumber, day.id);
                  }}
                  className={`relative flex flex-col items-start rounded-2xl px-4 py-2.5 transition-all whitespace-nowrap text-left ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-soft'
                      : 'border border-sand-200 bg-white text-slate-600 hover:bg-sand-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold">Day {day.dayNumber}</span>
                    {viewersOnDay.length > 0 && (
                      <span
                        className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse"
                        title={`${viewersOnDay.map((v) => v.userName).join(', ')} viewing this day`}
                      />
                    )}
                  </div>
                  <span className={`text-[10px] ${isActive ? 'text-slate-300' : 'text-slate-400'}`}>
                    {day.date.split('T')[0]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Co-Planner Viewing Banner */}
          {otherViewersOnThisDay.length > 0 && (
            <div className="flex items-center gap-2 rounded-2xl bg-amber-50 border border-amber-200/80 px-4 py-2.5 text-xs text-amber-900 shadow-soft-sm">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping" />
              <span className="font-extrabold text-amber-950">
                👀 {otherViewersOnThisDay.map((v) => v.userName).join(', ')}{' '}
                {otherViewersOnThisDay.length === 1 ? 'is' : 'are'} viewing Day {activeDay.dayNumber} right now
              </span>
            </div>
          )}

          {/* Day Theme Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-5 rounded-3xl bg-sand-100/70 border border-sand-200/80">
            <div>
              <span className="text-xs font-bold text-coral-600 uppercase tracking-wider block">
                Day {activeDay.dayNumber} • {formattedDayDate}
              </span>
              <h3 className="font-display text-lg sm:text-xl font-black text-slate-900">
                {activeDay.theme || `Exploring ${destinationName}`}
              </h3>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <span className="rounded-xl bg-white px-3 py-1 shadow-soft-sm">
                📍 {activeDay.items?.length || 0} Planned Stops
              </span>
            </div>
          </div>

          {/* 2-Column Layout: Left Vertical Timeline + Right Leaflet Route Map */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Sortable Timeline (lg:col-span-7) */}
            <div className="lg:col-span-7 space-y-3">
              {activeDay.items && activeDay.items.length > 0 ? (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={activeDay.items.map((i) => i.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-3">
                      {activeDay.items.map((item, idx) => (
                        <SortableItineraryItem
                          key={item.id}
                          item={item}
                          index={idx}
                          currency={currency}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              ) : (
                <div className="rounded-3xl border border-dashed border-sand-300 p-8 text-center text-xs text-slate-500">
                  No stops planned for this day yet. Click &quot;Regenerate AI Schedule&quot; to build your day.
                </div>
              )}
            </div>

            {/* Right Column: Sticky Leaflet Map Route Preview (lg:col-span-5) */}
            <div className="lg:col-span-5 sticky top-24">
              <ItineraryMap
                items={activeDay.items || []}
                destinationName={destinationName}
              />
            </div>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="rounded-3xl border border-dashed border-sand-300 bg-sand-50/50 p-10 sm:p-14 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-coral-100 text-3xl shadow-soft">
            🗺️
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="font-display text-xl font-bold text-slate-900">
              No Itinerary Generated Yet
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Use our AI to assemble a geographically clustered schedule with exact travel durations, activities, and scenic routes.
            </p>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => setShowNotesModal(true)}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-coral-500 to-amber-500 px-8 py-3.5 text-xs font-bold text-white shadow-glow-coral hover:brightness-110 disabled:opacity-50 transition-all"
          >
            <span>✨ Generate AI Itinerary</span>
          </button>
        </div>
      )}

      {/* User Notes Prompt Modal */}
      {showNotesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setShowNotesModal(false)}
          />

          <div className="relative w-full max-w-lg rounded-3xl border border-sand-200 bg-white p-6 sm:p-8 shadow-soft-xl z-10 space-y-5">
            <div className="flex items-center justify-between border-b border-sand-200 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Generate AI Itinerary
                </h3>
                <p className="text-xs text-slate-500">
                  Tailor your day-by-day route with custom preferences.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-sand-100 transition-colors"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Special Requests & Notes (Optional)
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Include morning visits to historic shrines, early tea house ceremonies, and vegetarian dining options."
                value={userNotes}
                onChange={(e) => setUserNotes(e.target.value)}
                className="w-full rounded-2xl border border-sand-200 bg-sand-50/60 p-3.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-coral-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-sand-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  setShowNotesModal(false);
                  onGenerateItinerary(userNotes);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-coral-500 to-amber-500 px-6 py-2.5 text-xs font-bold text-white shadow-glow-coral hover:brightness-110 disabled:opacity-50 transition-all"
              >
                <span>Generate Route</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
