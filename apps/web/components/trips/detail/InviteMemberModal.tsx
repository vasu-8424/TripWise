'use client';

import type { TripMember } from '@tripwise/types';
import { useState } from 'react';

interface InviteMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: TripMember[];
  combinedBudget: number;
  currency: string;
  onInviteMember: (email: string, name?: string, contribution?: number) => Promise<void>;
}

export function InviteMemberModal({
  isOpen,
  onClose,
  members,
  combinedBudget,
  currency,
  onInviteMember,
}: InviteMemberModalProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [contribution, setContribution] = useState('1500');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMsg('Please enter a valid email address');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await onInviteMember(
        email.trim(),
        name.trim() || undefined,
        Number(contribution) || 0,
      );
      setEmail('');
      setName('');
      setContribution('1500');
    } catch {
      setErrorMsg('Failed to send invitation. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-fade-in">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-lg rounded-3xl border border-sand-200 bg-white p-6 sm:p-8 shadow-soft-xl z-10 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sand-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral-100 text-xl shadow-sm">
              👥
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Group Trip Members & Budget
              </h3>
              <p className="text-xs text-slate-500">
                Collaborate in real-time and track individual budget contributions.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-sand-100 hover:text-slate-700 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Invite Form */}
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl bg-sand-50/80 border border-sand-200/80 p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">
            Invite New Co-Planner
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Member Email *
              </label>
              <input
                type="email"
                required
                placeholder="priya@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-sand-200 bg-white p-2.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-coral-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Name (Optional)
              </label>
              <input
                type="text"
                placeholder="Priya Patel"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-sand-200 bg-white p-2.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-coral-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Individual Budget Contribution ({currency})
            </label>
            <input
              type="number"
              min="0"
              step="50"
              value={contribution}
              onChange={(e) => setContribution(e.target.value)}
              className="w-full rounded-xl border border-sand-200 bg-white p-2.5 text-xs font-bold text-slate-900 focus:border-coral-500 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-coral-500 to-amber-500 px-5 py-2 text-xs font-bold text-white shadow-soft transition-all hover:brightness-110 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Adding…</span>
                </>
              ) : (
                <span>+ Send Invitation</span>
              )}
            </button>
          </div>
        </form>

        {/* Current Members List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>Joined Trip Members ({members.length})</span>
            <span className="text-slate-400">Contribution</span>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-sand-200 bg-white p-3 shadow-soft-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sand-100 text-xs font-bold text-slate-700">
                    {(member.userName || member.userEmail)[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-slate-900 block truncate">
                      {member.userName || member.userEmail}
                    </span>
                    <span className="text-[10px] text-slate-500 block truncate">
                      {member.userEmail} •{' '}
                      <span className="font-semibold text-coral-600">
                        {member.role === 'owner' ? 'Trip Organizer' : 'Member'}
                      </span>
                    </span>
                  </div>
                </div>

                <span className="text-xs font-black text-slate-900 shrink-0">
                  {currency} {member.individualBudgetContribution.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          {/* Combined Group Budget Banner */}
          <div className="flex items-center justify-between rounded-2xl bg-slate-900 p-4 text-white shadow-soft">
            <div>
              <span className="text-[11px] font-semibold text-slate-300 block">
                Total Combined Group Budget
              </span>
              <span className="text-xs text-amber-300">
                Sum of all member contributions
              </span>
            </div>

            <span className="font-display text-lg font-black text-white">
              {currency} {combinedBudget.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
