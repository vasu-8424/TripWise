import { useRef } from 'react';
import { Upload } from 'lucide-react';

interface NavButtonProps {
  label: string;
  onClick?: () => void;
}

export function NavButton({ label, onClick }: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-transparent border-none cursor-pointer font-sans text-[15px] font-medium uppercase text-tripwise-text tracking-[0.04em] transition-opacity hover:opacity-55"
    >
      {label}
    </button>
  );
}

export function Hero() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <section className="relative min-h-svh w-full overflow-hidden">
      {/* Background video (z-0) */}
      <video
        autoPlay
        muted
        loop
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0"
        src="https://assets.mixkit.co/videos/preview/mixkit-aerial-view-of-a-mountain-valley-during-sunset-41444-large.mp4"
      />

      {/* Top gradient overlay (z-1) */}
      <div
        className="absolute inset-x-0 top-0 h-[687px] pointer-events-none z-[1]"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(255,255,255,0) 100%)',
        }}
      />

      {/* Content wrapper (z-2) */}
      <div className="relative z-[2] max-w-[1360px] mx-auto">
        {/* Navigation bar */}
        <nav className="flex items-center justify-between px-20 pt-6 pb-4 max-md:px-6 max-md:pt-5">
          {/* Left: Wordmark */}
          <span className="font-display text-[40px] max-md:text-[32px] text-black leading-none select-none">
            tripwise
          </span>

          {/* Center: Absolutely centered links */}
          <div className="absolute left-1/2 -translate-x-1/2 flex gap-8 max-md:hidden">
            <NavButton label="Discover" />
            <NavButton label="Pricing" />
            <NavButton label="FAQs" />
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-8">
            <button
              type="button"
              className="bg-transparent border-none cursor-pointer font-sans text-[15px] font-semibold uppercase text-[#292929] tracking-[0.04em] transition-opacity hover:opacity-55 max-md:hidden"
            >
              Login
            </button>
            <button
              type="button"
              className="bg-tripwise-dark text-[#fafafa] border-none cursor-pointer font-sans text-[15px] font-medium uppercase tracking-[0.04em] px-5 py-3.5 rounded-full transition-all hover:bg-[#333] active:scale-95"
            >
              Plan My Trip
            </button>
          </div>
        </nav>

        {/* Hero body */}
        <div className="flex flex-col items-center px-6 pt-16 pb-24 text-center">
          {/* Headline <h1> */}
          <h1 className="font-sans text-[clamp(40px,6vw,68px)] font-medium text-tripwise-text leading-[1.05] tracking-[-0.04em] max-w-[820px] mb-5">
            Where will you go next?
          </h1>

          {/* Subtitle <p> */}
          <p className="font-sans text-xl font-medium text-tripwise-muted leading-relaxed max-w-[500px] mb-10">
            Tell our AI where you&apos;re going and what you love. We&apos;ll create a personalized itinerary for you.
          </p>

          {/* Liquid glass prompt card */}
          <div className="relative w-[701px] max-md:w-[calc(100vw-48px)] min-h-[208px] bg-white/[0.06] border-[3px] border-white rounded-[44px] shadow-[0_0_4px_0_rgba(0,0,0,0.15)] overflow-hidden backdrop-blur-[20px]">
            {/* Prompt text <p> */}
            <p className="absolute left-[29px] top-[57px] -translate-y-1/2 w-[609px] max-md:w-[calc(100%-58px)] font-sans text-xl max-md:text-[17px] font-medium text-tripwise-prompt leading-relaxed break-words text-left">
              I&apos;m planning a 7-day trip to Japan in October. I love food, hidden cafes, scenic hikes, and want to avoid crowds....
            </p>

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              className="hidden"
            />

            {/* Upload button */}
            <button
              type="button"
              onClick={handleUploadClick}
              aria-label="Upload inspiration"
              className="absolute left-[21px] top-[137px] w-11 h-11 bg-transparent border border-white/70 rounded-full cursor-pointer flex items-center justify-center backdrop-blur-[14px] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
            >
              <Upload className="w-[18px] h-[18px] text-tripwise-text flex-shrink-0" />
            </button>

            {/* "Plan My Trip" CTA button inside card */}
            <button
              type="button"
              className="absolute bottom-[21px] right-[21px] w-[156px] h-14 bg-black border-none rounded-[44px] shadow-[0_0_2px_0_rgba(0,0,0,0.05)] cursor-pointer flex items-center justify-center font-sans text-base font-medium text-[#fafafa] uppercase tracking-[0.02em] transition-all hover:bg-[#333] active:scale-95"
            >
              Plan My Trip
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
