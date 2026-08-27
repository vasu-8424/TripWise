'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useRef, useEffect } from 'react';

import { authClient } from '@/lib/auth/client';

interface TopNavProps {
  userName?: string | null;
  userEmail?: string | null;
  avatarUrl?: string | null;
  onNewTripClick: () => void;
}

export function TopNav({
  userName,
  userEmail,
  avatarUrl,
  onNewTripClick,
}: TopNavProps) {
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            router.push('/');
            router.refresh();
          },
        },
      });
    } catch {
      router.push('/');
    } finally {
      setSigningOut(false);
    }
  };

  const displayName = userName || userEmail?.split('@')[0] || 'Traveler';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-black/10 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Wordmark & Navigation Links */}
        <div className="flex items-center gap-10">
          <Link
            href="/"
            className="font-display text-[36px] max-md:text-[28px] text-black leading-none select-none tracking-tight no-underline hover:opacity-80 transition-opacity"
          >
            tripwise
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6">
            <Link
              href="/dashboard"
              className="font-sans text-[13px] font-medium uppercase tracking-[0.04em] text-black transition-opacity hover:opacity-55 no-underline"
            >
              My Trips
            </Link>
            <button
              type="button"
              onClick={onNewTripClick}
              className="bg-transparent border-none cursor-pointer font-sans text-[13px] font-medium uppercase tracking-[0.04em] text-tripwise-muted transition-opacity hover:opacity-55"
            >
              Plan Trip
            </button>
            <Link
              href="/dashboard"
              className="font-sans text-[13px] font-medium uppercase tracking-[0.04em] text-tripwise-muted transition-opacity hover:opacity-55 no-underline"
            >
              Explore
            </Link>
          </nav>
        </div>

        {/* Right: Actions & User Avatar */}
        <div className="flex items-center gap-4">
          {/* New Trip Pill CTA Button */}
          <button
            type="button"
            onClick={onNewTripClick}
            className="flex items-center gap-2 rounded-full bg-tripwise-dark text-[#fafafa] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.04em] shadow-soft-sm transition-all hover:bg-[#333] active:scale-95"
          >
            <span>+</span>
            <span>New Trip</span>
          </button>

          {/* User Profile Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-black/15 bg-white text-xs font-bold text-tripwise-text shadow-soft-sm transition-transform hover:scale-105 active:scale-95 focus:outline-none"
              aria-label="User menu"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span>{initial}</span>
              )}
            </button>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-3 w-56 rounded-2xl border border-black/10 bg-white p-2 shadow-[0_10px_30px_rgba(0,0,0,0.12)] animate-slide-up z-50">
                <div className="border-b border-black/5 px-3 py-2.5 mb-1">
                  <p className="font-sans text-xs font-bold text-tripwise-text truncate">
                    {displayName}
                  </p>
                  <p className="font-sans text-[11px] text-tripwise-muted truncate mt-0.5">
                    {userEmail || 'traveler@tripwise.ai'}
                  </p>
                </div>

                <Link
                  href="/dashboard"
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-tripwise-text transition-colors hover:bg-black/5 no-underline"
                >
                  <span>📋</span>
                  <span>My Trips</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onNewTripClick();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-tripwise-text transition-colors hover:bg-black/5 text-left"
                >
                  <span>✨</span>
                  <span>Create Trip Plan</span>
                </button>

                <div className="my-1 border-t border-black/5" />

                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 text-left disabled:opacity-50"
                >
                  <span>🚪</span>
                  <span>{signingOut ? 'Signing out…' : 'Sign Out'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 bg-white text-tripwise-text md:hidden"
            aria-label="Toggle navigation menu"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-black/10 bg-white px-4 py-4 md:hidden space-y-2 animate-slide-up">
          <Link
            href="/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.04em] text-tripwise-text hover:bg-black/5 no-underline"
          >
            My Trips
          </Link>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNewTripClick();
            }}
            className="w-full text-left rounded-xl px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.04em] text-tripwise-text hover:bg-black/5"
          >
            Plan Trip
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              handleLogout();
            }}
            className="w-full text-left rounded-xl px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.04em] text-rose-600 hover:bg-rose-50"
          >
            Sign Out
          </button>
        </div>
      )}
    </header>
  );
}
