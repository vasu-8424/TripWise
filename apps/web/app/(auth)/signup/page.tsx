'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { authClient } from '@/lib/auth/client';

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please provide an email and password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await authClient.signUp.email({
        email,
        password,
        name: name.trim() || email.split('@')[0] || 'Traveler',
        callbackURL: '/dashboard',
      });

      if (res.error) {
        setError(res.error.message || 'Could not create account.');
      } else {
        router.push('/dashboard');
        router.refresh();
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred during registration.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    setError(null);

    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/dashboard',
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not connect to Google authentication.',
      );
      setGoogleLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-[36px] border border-white/60 bg-white/95 backdrop-blur-2xl p-8 sm:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.35)] animate-slide-up">
      {/* Title & Subtitle */}
      <div className="text-center space-y-2 mb-8">
        <h1 className="font-sans text-2xl font-medium tracking-[-0.03em] text-tripwise-text">
          Create an Account
        </h1>
        <p className="font-sans text-sm text-tripwise-muted">
          Join TripWise to begin planning personalized trips
        </p>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <span className="shrink-0 text-rose-600 font-bold">✕</span>
          <div className="flex-1">{error}</div>
        </div>
      )}

      {/* Google OAuth Button */}
      <button
        type="button"
        onClick={handleGoogleSignup}
        disabled={googleLoading || loading}
        className="w-full flex items-center justify-center gap-3 rounded-full border border-black/15 bg-white px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-tripwise-text transition-all hover:bg-black/5 active:scale-95 disabled:opacity-50"
      >
        {googleLoading ? (
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-black" />
        ) : (
          <svg className="h-4 w-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
        )}
        <span>Sign up with Google</span>
      </button>

      {/* Divider */}
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-black/10" />
        </div>
        <div className="relative flex justify-center text-[11px] uppercase">
          <span className="bg-white px-3 text-tripwise-muted font-medium tracking-wider">
            or register with email
          </span>
        </div>
      </div>

      {/* Registration Form */}
      <form onSubmit={handleEmailSignup} className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="block text-xs font-semibold text-tripwise-text uppercase tracking-wider mb-1.5"
          >
            Your Name
          </label>
          <input
            id="name"
            type="text"
            placeholder="Alex Morgan"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-2xl border border-black/15 bg-[#fafafa] px-4 py-3 text-sm text-tripwise-text placeholder:text-tripwise-muted/60 transition-colors focus:border-black focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-xs font-semibold text-tripwise-text uppercase tracking-wider mb-1.5"
          >
            Email Address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-2xl border border-black/15 bg-[#fafafa] px-4 py-3 text-sm text-tripwise-text placeholder:text-tripwise-muted/60 transition-colors focus:border-black focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-xs font-semibold text-tripwise-text uppercase tracking-wider mb-1.5"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="Min 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-2xl border border-black/15 bg-[#fafafa] px-4 py-3 text-sm text-tripwise-text placeholder:text-tripwise-muted/60 transition-colors focus:border-black focus:bg-white focus:outline-none"
          />
        </div>

        {/* Submit CTA Button */}
        <button
          type="submit"
          disabled={loading || googleLoading}
          className="w-full flex items-center justify-center gap-2 rounded-full bg-tripwise-dark text-[#fafafa] py-3.5 text-sm font-medium uppercase tracking-[0.04em] shadow-soft-sm transition-all hover:bg-[#333] active:scale-95 disabled:opacity-50 mt-2"
        >
          {loading ? (
            <>
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-white" />
              <span>Creating Account…</span>
            </>
          ) : (
            <span>Get Started</span>
          )}
        </button>
      </form>

      {/* Switch to Sign In */}
      <div className="mt-8 text-center text-xs text-tripwise-muted">
        Already have an account?{' '}
        <Link
          href="/login"
          className="font-bold text-black hover:underline"
        >
          Sign In
        </Link>
      </div>
    </div>
  );
}
