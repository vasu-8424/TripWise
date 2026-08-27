import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'TripWise AI — Sign In / Sign Up',
  description: 'Access your AI-powered travel workspace.',
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen flex flex-col justify-between bg-[#fbfbfa] text-tripwise-text antialiased selection:bg-sand-200 selection:text-slate-900">
      {/* Top Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-8 flex items-center justify-between">
        <Link
          href="/"
          className="font-display text-[36px] text-black leading-none select-none tracking-tight no-underline hover:opacity-80 transition-opacity"
        >
          tripwise
        </Link>

        <Link
          href="/"
          className="font-sans text-[13px] font-medium uppercase tracking-[0.04em] text-tripwise-muted hover:text-black transition-colors"
        >
          ← Back to Home
        </Link>
      </header>

      {/* Main Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:px-6">
        {children}
      </main>

      {/* Bottom Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-6 text-center text-xs font-medium text-tripwise-muted/80">
        TripWise AI &copy; {new Date().getFullYear()} &bull; Where will you go next?
      </footer>
    </div>
  );
}
