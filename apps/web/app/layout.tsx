import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Outfit } from 'next/font/google';
import './globals.css';

const jakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
  weight: ['400', '500', '600', '700', '800'],
});

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  weight: ['500', '600', '700', '800', '900'],
});

export const metadata: Metadata = {
  title: 'TripWise AI — Where will you go next?',
  description: 'Tell our AI where you are going and what you love. We will create a personalized itinerary for you.',
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body
        className={`${jakartaSans.variable} ${outfit.variable} min-h-screen bg-white text-tripwise-text selection:bg-black selection:text-white overflow-x-hidden`}
        style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
      >
        {children}
      </body>
    </html>
  );
}
