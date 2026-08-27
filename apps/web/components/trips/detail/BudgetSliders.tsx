'use client';

import { useState } from 'react';

import type { CategoryAllocationData } from './BudgetDonutChart';

interface BudgetSlidersProps {
  allocations: CategoryAllocationData[];
  totalBudget: number;
  currency: string;
  isSaving: boolean;
  onSave: (allocations: CategoryAllocationData[]) => void;
  onReset: () => void;
  onAllocationsChange: (newAllocations: CategoryAllocationData[]) => void;
}

export function BudgetSliders({
  allocations,
  totalBudget,
  currency,
  isSaving,
  onSave,
  onReset,
  onAllocationsChange,
}: BudgetSlidersProps) {
  const [hasChanges, setHasChanges] = useState(false);

  // Proportional redistribution algorithm:
  // When category i changes to newPercentage, the difference (newPercentage - oldPercentage)
  // is proportionally subtracted from (or added to) all other 4 categories, guaranteeing sum = 100.0%
  const handleSliderChange = (targetCategory: string, newPercentage: number) => {
    const clampedNewVal = Math.min(100, Math.max(0, newPercentage));
    const targetIdx = allocations.findIndex((a) => a.category === targetCategory);
    if (targetIdx === -1) return;

    const oldVal = allocations[targetIdx]!.percentage;
    const delta = clampedNewVal - oldVal;

    if (Math.abs(delta) < 0.01) return;

    const otherIndices = allocations
      .map((_, i) => i)
      .filter((i) => i !== targetIdx);

    const otherSum = otherIndices.reduce((sum, i) => sum + allocations[i]!.percentage, 0);

    const newPercentages = [...allocations.map((a) => a.percentage)];
    newPercentages[targetIdx] = clampedNewVal;

    if (clampedNewVal >= 100) {
      // Maxed out target category
      otherIndices.forEach((i) => {
        newPercentages[i] = 0;
      });
    } else if (otherSum > 0.01) {
      // Distribute delta proportionally based on other categories' current shares
      otherIndices.forEach((i) => {
        const share = allocations[i]!.percentage / otherSum;
        const rawNewVal = allocations[i]!.percentage - delta * share;
        newPercentages[i] = Math.max(0, rawNewVal);
      });
    } else {
      // If other categories were all 0, distribute equally
      const equalShare = (100 - clampedNewVal) / otherIndices.length;
      otherIndices.forEach((i) => {
        newPercentages[i] = equalShare;
      });
    }

    // Normalize to exact 100.0% sum
    const totalSum = newPercentages.reduce((sum, val) => sum + val, 0);
    const normalized = newPercentages.map((val) =>
      totalSum > 0 ? (val / totalSum) * 100 : 20,
    );

    // Round to 1 decimal place and correct any float precision remainder
    const rounded = normalized.map((val) => Math.round(val * 10) / 10);
    const sumRounded = rounded.reduce((acc, v) => acc + v, 0);
    const diff = Math.round((100 - sumRounded) * 10) / 10;
    rounded[targetIdx] = Math.round((rounded[targetIdx]! + diff) * 10) / 10;

    // Recalculate monetary amounts
    const updated = allocations.map((item, idx) => {
      const pct = rounded[idx]!;
      const amount = Math.round(((totalBudget * pct) / 100) * 100) / 100;
      return {
        ...item,
        percentage: pct,
        amount,
      };
    });

    setHasChanges(true);
    onAllocationsChange(updated);
  };

  const totalPercentage = allocations.reduce((sum, item) => sum + item.percentage, 0);

  return (
    <div className="rounded-3xl border border-sand-200/90 bg-white p-6 sm:p-8 shadow-soft space-y-6">
      {/* Header & Status Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-sand-200/80">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900">
            Manual Budget Sliders
          </h3>
          <p className="text-xs text-slate-500">
            Drag to adjust categories. Values automatically balance to 100.0%.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              Math.abs(totalPercentage - 100) < 0.2
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                : 'bg-amber-50 text-amber-700 border border-amber-200/60'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Total: {totalPercentage.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Sliders List */}
      <div className="space-y-5">
        {allocations.map((item) => (
          <div key={item.category} className="space-y-2 group">
            <div className="flex items-center justify-between">
              {/* Category Info */}
              <div className="flex items-center gap-2">
                <span className="text-lg">{item.icon}</span>
                <div>
                  <span className="text-xs font-bold text-slate-900 block">{item.name}</span>
                </div>
              </div>

              {/* Live Values */}
              <div className="text-right flex items-center gap-3">
                <span className="font-display text-xs font-bold text-slate-900">
                  {currency} {item.amount.toLocaleString()}
                </span>
                <span
                  className="rounded-lg px-2 py-0.5 text-xs font-black text-white"
                  style={{ backgroundColor: item.color }}
                >
                  {item.percentage.toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Slider Track */}
            <div className="relative flex items-center">
              <input
                type="range"
                min="0"
                max="80"
                step="0.5"
                value={item.percentage}
                onChange={(e) => handleSliderChange(item.category, parseFloat(e.target.value))}
                className="h-2 w-full appearance-none rounded-lg bg-sand-200 cursor-pointer accent-coral-500 transition-all focus:outline-none"
                style={{
                  background: `linear-gradient(to right, ${item.color} 0%, ${item.color} ${item.percentage}%, #E2E8F0 ${item.percentage}%, #E2E8F0 100%)`,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-sand-200/80 gap-3">
        <button
          type="button"
          onClick={() => {
            setHasChanges(false);
            onReset();
          }}
          className="rounded-xl border border-sand-200 bg-sand-50/80 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-sand-100 transition-colors"
        >
          Reset AI Defaults
        </button>

        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            onSave(allocations);
            setHasChanges(false);
          }}
          className={`inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-coral-500 via-coral-600 to-amber-500 px-6 py-2.5 text-xs font-bold text-white shadow-glow-coral transition-all hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 ${
            hasChanges ? 'animate-pulse' : ''
          }`}
        >
          {isSaving ? (
            <>
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              <span>Saving Changes…</span>
            </>
          ) : (
            <>
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
              </svg>
              <span>Save Budget Changes</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
