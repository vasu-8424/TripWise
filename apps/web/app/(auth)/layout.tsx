import type { Metadata } from 'next';
import Image from 'next/image';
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
    <div className="relative min-h-screen flex flex-col justify-between overflow-hidden antialiased selection:bg-white selection:text-black">
      {/* Full-bleed high-res travel landscape background */}
      <div className="absolute inset-0 z-0">
        <Image
          src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=2000&auto=format&fit=crop"
          alt="Scenic Mountain Travel Background"
          fill
          priority
          className="object-cover scale-105 filter brightness-[0.82] transition-transform duration-1000"
        />
        {/* Cinematic dark gradient vignette overlay for maximum contrast & legibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/30 to-black/70 backdrop-blur-[2px]" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-8 flex items-center justify-between">
        <Link
          href="/"
          className="font-display text-[36px] text-white leading-none select-none tracking-tight no-underline drop-shadow-md hover:opacity-90 transition-opacity"
        >
          tripwise
        </Link>

        <Link
          href="/"
          className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 font-sans text-xs font-semibold uppercase tracking-[0.04em] text-white backdrop-blur-md hover:bg-white/20 transition-all no-underline shadow-sm"
        >
          ← Back to Home
        </Link>
      </header>

      {/* Main Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-6 sm:px-6">
        {children}
      </main>

      {/* Bottom Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-6 text-center text-xs font-medium text-white/70 drop-shadow-sm">
        TripWise AI &copy; {new Date().getFullYear()} &bull; Where will you go next?
      </footer>
    </div>
  );
}
