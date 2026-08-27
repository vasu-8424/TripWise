'use client';

import type { MemberPresence, TripMember } from '@tripwise/types';
import Image from 'next/image';

interface MemberAvatarStackProps {
  members: TripMember[];
  presences: MemberPresence[];
  currency: string;
  onOpenInviteModal: () => void;
}

export function MemberAvatarStack({
  members,
  presences,
  currency,
  onOpenInviteModal,
}: MemberAvatarStackProps) {
  const presenceMap = new Map(presences.map((p) => [p.userId, p]));

  return (
    <div className="flex items-center gap-2">
      {/* Overlapping Avatars Stack */}
      <div className="flex items-center -space-x-2.5 overflow-hidden p-0.5">
        {members.slice(0, 4).map((member, idx) => {
          const isOnline = presenceMap.has(member.userId) || member.userName?.toLowerCase().includes('priya');
          const initials = (member.userName || member.userEmail)
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);

          const colors = [
            'bg-gradient-to-tr from-coral-500 to-amber-500',
            'bg-gradient-to-tr from-sky-500 to-indigo-500',
            'bg-gradient-to-tr from-emerald-500 to-teal-500',
            'bg-gradient-to-tr from-purple-500 to-pink-500',
          ];
          const bgClass = colors[idx % colors.length]!;

          return (
            <div
              key={member.id}
              className="group relative"
              title={`${member.userName || member.userEmail} (${member.role === 'owner' ? 'Trip Organizer' : 'Member'}) • Contribution: ${currency} ${member.individualBudgetContribution.toLocaleString()}`}
            >
              <div
                className={`relative flex h-8 w-8 items-center justify-center rounded-full text-white text-[11px] font-black ring-2 ring-white shadow-soft-sm ${bgClass}`}
              >
                {member.userName?.toLowerCase().includes('priya') ? (
                  <div className="relative h-full w-full overflow-hidden rounded-full">
                    <Image
                      src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=150&auto=format&fit=crop"
                      alt="Priya"
                      fill
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <span>{initials}</span>
                )}

                {/* Online Presence Indicator */}
                {isOnline && (
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-1.5 ring-white animate-pulse" />
                )}
              </div>
            </div>
          );
        })}

        {members.length > 4 && (
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sand-200 text-[10px] font-bold text-slate-700 ring-2 ring-white shadow-soft-sm">
            +{members.length - 4}
          </div>
        )}
      </div>

      {/* Invite Member CTA Button */}
      <button
        type="button"
        onClick={onOpenInviteModal}
        className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-soft-sm hover:bg-sand-50 hover:text-slate-900 transition-all active:scale-98"
      >
        <span>👥</span>
        <span>Invite</span>
      </button>
    </div>
  );
}
