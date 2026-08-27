'use client';

import type { PackingItem } from '@tripwise/types';
import { useState, useMemo } from 'react';

interface PackingListSectionProps {
  items: PackingItem[];
  destination: string;
  isGenerating: boolean;
  onGenerate: () => void;
  onToggleItem: (itemId: string) => void;
}

const CATEGORY_META: Record<string, { label: string; icon: string }> = {
  all: { label: 'All Items', icon: '📋' },
  clothing: { label: 'Clothing & Attire', icon: '👕' },
  documents: { label: 'Passports & Docs', icon: '🛂' },
  electronics: { label: 'Electronics & Gear', icon: '🔌' },
  toiletries: { label: 'Toiletries & Health', icon: '🧴' },
  misc: { label: 'Daypack & Essentials', icon: '🎒' },
};

export function PackingListSection({
  items,
  destination,
  isGenerating,
  onGenerate,
  onToggleItem,
}: PackingListSectionProps) {
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const packedCount = useMemo(() => items.filter((i) => i.isPacked).length, [items]);
  const progressPercent = items.length > 0 ? Math.round((packedCount / items.length) * 100) : 0;

  const filteredItems = useMemo(() => {
    if (activeCategory === 'all') return items;
    return items.filter((i) => i.category.toLowerCase() === activeCategory.toLowerCase());
  }, [items, activeCategory]);

  const categoriesWithCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    items.forEach((i) => {
      const cat = i.category.toLowerCase();
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [items]);

  return (
    <section className="rounded-3xl border border-sand-200/90 bg-white p-6 sm:p-8 shadow-soft space-y-6">
      {/* Header & Generate Button */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/60 px-3 py-1 text-xs font-bold text-emerald-800 mb-2">
            <span>🎒 AI Packing Assistant</span> • <span>Weather-Tailored</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Trip Packing Checklist
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xl">
            Customized essentials based on destination climate, trip duration, and activities.
          </p>
        </div>

        <button
          type="button"
          disabled={isGenerating}
          onClick={onGenerate}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3 text-xs font-bold text-white shadow-soft transition-all hover:brightness-110 active:scale-98 disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              <span>Curating checklist with Gemini…</span>
            </>
          ) : (
            <>
              <span>✨</span>
              <span>{items.length > 0 ? 'Regenerate Checklist' : 'Generate AI Packing List'}</span>
            </>
          )}
        </button>
      </div>

      {items.length > 0 ? (
        <div className="space-y-6">
          {/* Progress Bar */}
          <div className="rounded-2xl bg-sand-50 border border-sand-200/80 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-700">Packing Progress</span>
              <span className="text-emerald-700">
                {packedCount} of {items.length} packed ({progressPercent}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-sand-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Category Tabs */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {Object.keys(CATEGORY_META).map((catKey) => {
              const count = categoriesWithCounts[catKey] || 0;
              if (catKey !== 'all' && count === 0) return null;
              const isActive = activeCategory === catKey;
              const meta = CATEGORY_META[catKey]!;

              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setActiveCategory(catKey)}
                  className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-soft-sm'
                      : 'border border-sand-200 bg-sand-50/60 text-slate-600 hover:bg-sand-100 hover:text-slate-900'
                  }`}
                >
                  <span>{meta.icon}</span>
                  <span>{meta.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      isActive ? 'bg-white/20 text-white' : 'bg-sand-200 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Checklist Items Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredItems.map((item) => {
              const catMeta = CATEGORY_META[item.category.toLowerCase()] || { label: item.category, icon: '📍' };
              return (
                <div
                  key={item.id}
                  onClick={() => onToggleItem(item.id)}
                  className={`group flex items-center justify-between gap-3 rounded-2xl border p-3.5 cursor-pointer select-none transition-all ${
                    item.isPacked
                      ? 'border-emerald-200 bg-emerald-50/40 opacity-75'
                      : 'border-sand-200 bg-white hover:border-sand-300 hover:shadow-soft-sm'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Custom Styled Checkbox */}
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border transition-all ${
                        item.isPacked
                          ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm'
                          : 'border-sand-300 bg-white group-hover:border-emerald-400'
                      }`}
                    >
                      {item.isPacked && (
                        <svg className="h-3.5 w-3.5 stroke-[3]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                        </svg>
                      )}
                    </div>

                    <span
                      className={`text-xs font-semibold truncate ${
                        item.isPacked ? 'text-slate-400 line-through' : 'text-slate-800'
                      }`}
                    >
                      {item.itemName}
                    </span>
                  </div>

                  <span className="rounded-lg bg-sand-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 shrink-0">
                    {catMeta.icon} {item.category}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="rounded-3xl border border-dashed border-sand-300 bg-sand-50/50 p-8 sm:p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-2xl shadow-soft">
            🎒
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="font-display text-lg font-bold text-slate-900">
              No Packing Checklist Yet
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Generate an intelligent packing list tailored for {destination}&apos;s weather, gear requirements, and your travel style.
            </p>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={onGenerate}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-xs font-bold text-white shadow-soft hover:bg-emerald-700 disabled:opacity-50 transition-all"
          >
            <span>✨ Generate AI Packing Checklist</span>
          </button>
        </div>
      )}
    </section>
  );
}
