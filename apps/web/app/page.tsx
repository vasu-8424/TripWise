'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ChangeEvent, useState, useRef } from 'react';
import { Upload } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [videoSrc, setVideoSrc] = useState<string>('/intro_video.mp4');
  const [promptText, setPromptText] = useState(
    "I'm planning a 7-day trip to Japan in October. I love food, hidden cafes, scenic hikes, and want to avoid crowds...."
  );
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      setVideoSrc(url);
      setUploadFeedback(`Playing uploaded video: "${file.name}"`);
    } else {
      setUploadFeedback(`Inspiration attached: "${file.name}"`);
    }
    setTimeout(() => setUploadFeedback(null), 4000);
  };

  const handlePlanMyTrip = () => {
    // Navigate directly to trip wizard with prompt query
    const encoded = encodeURIComponent(promptText.trim());
    router.push(`/trips/new?prompt=${encoded}`);
  };

  return (
    <section className="relative min-h-svh w-full overflow-hidden bg-white">
      {/* Background video (z-0) */}
      <video
        key={videoSrc}
        autoPlay
        muted
        loop
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0"
        src={videoSrc}
      >
        <source src={videoSrc} type="video/mp4" />
        <source src="/intro_video.mp4" type="video/mp4" />
      </video>

      {/* Top gradient overlay (z-1) */}
      <div
        className="absolute inset-x-0 top-0 h-[687px] pointer-events-none z-[1]"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(255,255,255,0) 100%)',
        }}
      />

      {/* Content wrapper (z-2) */}
      <div className="relative z-[2] max-w-[1360px] mx-auto min-h-svh flex flex-col justify-between">
        {/* Navigation bar */}
        <nav className="flex items-center justify-between px-20 pt-6 pb-4 max-md:px-6 max-md:pt-5">
          {/* Left: Wordmark */}
          <Link
            href="/"
            className="font-display text-[40px] max-md:text-[32px] text-black leading-none select-none tracking-tight no-underline hover:opacity-80 transition-opacity"
          >
            tripwise
          </Link>

          {/* Center: Absolutely centered links */}
          <div className="absolute left-1/2 -translate-x-1/2 flex gap-8 max-md:hidden">
            <Link
              href="/dashboard"
              className="bg-transparent border-none cursor-pointer font-sans text-[15px] font-medium uppercase text-tripwise-text tracking-[0.04em] transition-opacity hover:opacity-55 no-underline"
            >
              Discover
            </Link>
            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              className="bg-transparent border-none cursor-pointer font-sans text-[15px] font-medium uppercase text-tripwise-text tracking-[0.04em] transition-opacity hover:opacity-55"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              className="bg-transparent border-none cursor-pointer font-sans text-[15px] font-medium uppercase text-tripwise-text tracking-[0.04em] transition-opacity hover:opacity-55"
            >
              FAQs
            </button>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-8">
            <Link
              href="/login"
              className="bg-transparent border-none cursor-pointer font-sans text-[15px] font-semibold uppercase text-[#292929] tracking-[0.04em] transition-opacity hover:opacity-55 max-md:hidden no-underline"
            >
              Login
            </Link>
            <Link
              href="/trips/new"
              className="bg-tripwise-dark text-[#fafafa] border-none cursor-pointer font-sans text-[15px] font-medium uppercase tracking-[0.04em] px-5 py-3.5 rounded-full transition-all hover:bg-[#333] active:scale-95 no-underline inline-flex items-center justify-center shadow-soft-sm"
            >
              Plan My Trip
            </Link>
          </div>
        </nav>

        {/* Hero body */}
        <div className="flex flex-col items-center px-6 pt-12 pb-20 text-center my-auto">
          {/* Upload feedback toast */}
          {uploadFeedback && (
            <div className="mb-4 rounded-full bg-white/90 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-tripwise-text shadow-soft-sm animate-fade-in border border-white">
              {uploadFeedback}
            </div>
          )}

          {/* Headline <h1> */}
          <h1 className="font-sans text-[clamp(40px,6vw,68px)] font-medium text-tripwise-text leading-[1.05] tracking-[-0.04em] max-w-[820px] mb-5">
            Where will you go next?
          </h1>

          {/* Subtitle <p> */}
          <p className="font-sans text-xl font-medium text-tripwise-muted leading-relaxed max-w-[500px] mb-10">
            Tell our AI where you&apos;re going and what you love. We&apos;ll create a personalized itinerary for you.
          </p>

          {/* Liquid glass prompt card */}
          <div className="relative w-[701px] max-md:w-[calc(100vw-48px)] min-h-[208px] bg-white/[0.06] border-[3px] border-white rounded-[44px] shadow-[0_0_4px_0_rgba(0,0,0,0.15)] overflow-hidden backdrop-blur-[20px] transition-all">
            {/* Prompt editable textarea / text */}
            <textarea
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              rows={2}
              aria-label="Trip inspiration prompt"
              className="absolute left-[29px] top-[24px] w-[609px] max-md:w-[calc(100%-58px)] font-sans text-xl max-md:text-[17px] font-medium text-tripwise-prompt leading-relaxed break-words text-left bg-transparent border-none outline-none resize-none placeholder:text-tripwise-prompt/60"
            />

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,image/*,.pdf"
              onChange={handleFileUpload}
              className="hidden"
            />

            {/* Upload button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload inspiration or video"
              title="Upload inspiration image or custom background video"
              className="absolute left-[21px] top-[137px] w-11 h-11 bg-transparent border border-white/70 rounded-full cursor-pointer flex items-center justify-center backdrop-blur-[14px] transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
            >
              <Upload className="w-[18px] h-[18px] text-tripwise-text flex-shrink-0" />
            </button>

            {/* "Plan My Trip" CTA button inside card */}
            <button
              type="button"
              onClick={handlePlanMyTrip}
              className="absolute bottom-[21px] right-[21px] w-[156px] h-14 bg-black border-none rounded-[44px] shadow-[0_0_2px_0_rgba(0,0,0,0.05)] cursor-pointer flex items-center justify-center font-sans text-base font-medium text-[#fafafa] uppercase tracking-[0.02em] transition-all hover:bg-[#333] active:scale-95"
            >
              Plan My Trip
            </button>
          </div>
        </div>

        {/* Footer */}
        <footer className="px-6 py-6 text-center text-xs font-medium text-tripwise-muted/80">
          TripWise AI &copy; {new Date().getFullYear()} &bull; Where will you go next?
        </footer>
      </div>
    </section>
  );
}
