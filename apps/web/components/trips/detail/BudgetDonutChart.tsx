'use client';

import { useMemo, useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export interface CategoryAllocationData {
  category: 'transport' | 'stay' | 'food' | 'activities' | 'buffer';
  name: string;
  percentage: number;
  amount: number;
  color: string;
  icon: string;
}

interface BudgetDonutChartProps {
  allocations: CategoryAllocationData[];
  totalBudget: number;
  currency: string;
}

export function BudgetDonutChart({
  allocations,
  totalBudget,
  currency,
}: BudgetDonutChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | undefined>(undefined);

  const formattedTotal = useMemo(() => {
    const symbolMap: Record<string, string> = {
      USD: '$',
      EUR: '€',
      GBP: '£',
      JPY: '¥',
      CHF: 'CHF ',
      AUD: 'A$',
      CAD: 'C$',
      INR: '₹',
    };
    const sym = symbolMap[currency.toUpperCase()] || `${currency} `;
    return `${sym}${totalBudget.toLocaleString()}`;
  }, [totalBudget, currency]);

  const activeItem = hoveredIndex !== undefined ? allocations[hoveredIndex] : undefined;

  return (
    <div className="flex flex-col items-center justify-between rounded-3xl border border-sand-200/90 bg-white p-6 sm:p-8 shadow-soft">
      <div className="w-full flex items-center justify-between mb-2">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900">
            Budget Distribution
          </h3>
          <p className="text-xs text-slate-500">Live AI & User allocation breakdown</p>
        </div>
        <span className="rounded-full bg-sand-100 px-3 py-1 text-xs font-bold text-slate-700">
          Total: <strong className="text-slate-900">{formattedTotal}</strong>
        </span>
      </div>

      {/* Donut Chart Container */}
      <div className="relative h-64 w-full max-w-xs mx-auto">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={allocations}
              cx="50%"
              cy="50%"
              innerRadius={70}
              outerRadius={95}
              paddingAngle={3}
              dataKey="percentage"
              animationDuration={800}
              onMouseEnter={(_, idx) => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(undefined)}
            >
              {allocations.map((entry, idx) => (
                <Cell
                  key={`cell-${entry.category}`}
                  fill={entry.color}
                  stroke={hoveredIndex === idx ? '#0F172A' : 'transparent'}
                  strokeWidth={hoveredIndex === idx ? 2 : 0}
                  className="transition-all duration-300 cursor-pointer"
                />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length && payload[0]?.payload) {
                  const data = payload[0].payload as CategoryAllocationData;
                  return (
                    <div className="rounded-2xl border border-sand-200 bg-white/95 p-3 shadow-soft-xl backdrop-blur-md text-xs">
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <span>{data.icon}</span>
                        <span>{data.name}</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-4 text-slate-600">
                        <span>Share:</span>
                        <strong className="text-slate-900">{data.percentage.toFixed(1)}%</strong>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-slate-600">
                        <span>Amount:</span>
                        <strong className="text-coral-600">{currency} {data.amount.toLocaleString()}</strong>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* Center label */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {activeItem ? (
            <>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {activeItem.icon} {activeItem.name}
              </span>
              <span className="font-display text-xl font-black text-slate-900">
                {activeItem.percentage.toFixed(1)}%
              </span>
              <span className="text-[10px] font-semibold text-coral-600">
                {currency} {activeItem.amount.toLocaleString()}
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Total Budget
              </span>
              <span className="font-display text-xl font-black text-slate-900">
                {formattedTotal}
              </span>
              <span className="text-[10px] font-semibold text-emerald-600">
                100% Allocated
              </span>
            </>
          )}
        </div>
      </div>

      {/* Legend list below */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full pt-4 border-t border-sand-200/80">
        {allocations.map((item, idx) => (
          <div
            key={item.category}
            onMouseEnter={() => setHoveredIndex(idx)}
            onMouseLeave={() => setHoveredIndex(undefined)}
            className={`flex items-center gap-2 rounded-xl p-2 transition-all cursor-pointer ${
              hoveredIndex === idx ? 'bg-sand-100 shadow-soft-sm' : 'hover:bg-sand-50'
            }`}
          >
            <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
            <div className="truncate">
              <p className="truncate text-xs font-bold text-slate-800">{item.name}</p>
              <p className="text-[10px] font-semibold text-slate-500">
                {item.percentage.toFixed(1)}% • {currency} {item.amount.toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
