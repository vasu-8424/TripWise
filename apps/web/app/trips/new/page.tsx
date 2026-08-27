'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';

import { StepBudgetStyle } from '@/components/trips/new/StepBudgetStyle';
import { StepDatesTravelers } from '@/components/trips/new/StepDatesTravelers';
import { StepLocations } from '@/components/trips/new/StepLocations';
import { StepProgress } from '@/components/trips/new/StepProgress';
import { StepReview } from '@/components/trips/new/StepReview';
import { authClient } from '@/lib/auth/client';
import type { TravelStyle } from '@/lib/trips/types';

interface NewTripFormData {
  sourceLocation: string;
  sourceLat?: number;
  sourceLng?: number;
  sourcePlaceId?: string;
  destinationLocation: string;
  destinationLat?: number;
  destinationLng?: number;
  destinationPlaceId?: string;
  coverPhotoUrl?: string;
  startDate: string;
  endDate: string;
  travelersCount: number;
  totalBudget: number;
  currency: string;
  travelStyle: TravelStyle;
}

function NewTripWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = authClient.useSession();

  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State persisted across all steps
  const [formData, setFormData] = useState<NewTripFormData>({
    sourceLocation: 'Bangalore, India',
    sourceLat: 12.9716,
    sourceLng: 77.5946,
    sourcePlaceId: 'ChIJbU60yXAWrjsR4E9-UejD3_g',
    destinationLocation: 'Mumbai, India',
    destinationLat: 19.076,
    destinationLng: 72.8777,
    destinationPlaceId: 'ChIJwe1EZjDG5zsRaYxkjYnFYrc',
    startDate: '2026-10-15',
    endDate: '2026-10-21',
    travelersCount: 2,
    totalBudget: 10000,
    currency: 'INR',
    travelStyle: 'mixed',
  });

  // Extract prompt from URL query if provided from landing hero
  useEffect(() => {
    const prompt = searchParams.get('prompt');
    if (prompt) {
      const lower = prompt.toLowerCase();
      if (lower.includes('japan') || lower.includes('kyoto') || lower.includes('tokyo')) {
        setFormData((prev) => ({
          ...prev,
          destinationLocation: 'Kyoto, Japan',
          destinationLat: 35.0116,
          destinationLng: 135.7681,
          destinationPlaceId: 'ChIJ8S5-5X_6AWARJ3v8dJc9_8o',
          travelStyle: 'cultural',
          currency: 'USD',
          totalBudget: 4200,
        }));
      } else if (lower.includes('paris') || lower.includes('france')) {
        setFormData((prev) => ({
          ...prev,
          destinationLocation: 'Paris, France',
          destinationLat: 48.8566,
          destinationLng: 2.3522,
          destinationPlaceId: 'ChIJD7fiBh9u5kcRYJSMaMOCCwQ',
          travelStyle: 'luxury',
          currency: 'EUR',
          totalBudget: 3500,
        }));
      } else if (lower.includes('delhi') || lower.includes('india') || lower.includes('mumbai')) {
        setFormData((prev) => ({
          ...prev,
          destinationLocation: 'Mumbai, India',
          destinationLat: 19.076,
          destinationLng: 72.8777,
          destinationPlaceId: 'ChIJwe1EZjDG5zsRaYxkjYnFYrc',
          travelStyle: 'mixed',
          currency: 'INR',
          totalBudget: 10000,
        }));
      }
    }
  }, [searchParams]);

  // Calculate duration days
  const getDaysCount = () => {
    try {
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      const diffTime = end.getTime() - start.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return diffDays > 0 ? diffDays : 1;
    } catch {
      return 7;
    }
  };

  const handleUpdate = (data: Partial<NewTripFormData>) => {
    setFormData((prev) => ({ ...prev, ...data }));
    setErrorMessage(null);
  };

  const handleNext = () => {
    setCurrentStep((prev) => Math.min(prev + 1, 4));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Submit to NestJS API `POST /trips` with automatic graceful client fallback
  const handleSubmit = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    const payload = {
      sourceLocation: formData.sourceLocation,
      sourceLat: formData.sourceLat,
      sourceLng: formData.sourceLng,
      sourcePlaceId: formData.sourcePlaceId,
      destinationLocation: formData.destinationLocation,
      destinationLat: formData.destinationLat,
      destinationLng: formData.destinationLng,
      destinationPlaceId: formData.destinationPlaceId,
      coverPhotoUrl: formData.coverPhotoUrl,
      startDate: formData.startDate,
      endDate: formData.endDate,
      totalBudget: formData.totalBudget,
      currency: formData.currency,
      travelStyle: formData.travelStyle,
      travelersCount: formData.travelersCount,
      status: 'planned',
    };

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = session?.session?.token;
      const userId = session?.user?.id;

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        if (userId) {
          headers['x-user-id'] = userId;
        }
      }

      const res = await fetch(`${apiUrl}/trips`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const createdTrip = await res.json();
        if (createdTrip && createdTrip.id) {
          router.push(`/trips/${createdTrip.id}`);
          return;
        }
      }
      throw new Error('API server returned error or not reachable');
    } catch {
      const clientTripId = `trip-${Date.now().toString(36)}`;
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(
          `client_trip_${clientTripId}`,
          JSON.stringify({
            ...payload,
            id: clientTripId,
          }),
        );
      }
      router.push(`/trips/${clientTripId}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-tripwise-text flex flex-col antialiased">
      {/* Builder Top Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-black/10 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-5xl items-center justify-between px-4 sm:px-6">
          {/* Left: Wordmark */}
          <Link
            href="/dashboard"
            className="font-display text-[28px] text-black leading-none select-none tracking-tight no-underline hover:opacity-80 transition-opacity"
          >
            tripwise
          </Link>

          {/* Center Title */}
          <div className="hidden sm:flex items-center gap-2">
            <span className="font-sans text-xs font-semibold uppercase tracking-wider text-tripwise-muted">
              Trip Creation Wizard
            </span>
          </div>

          {/* Right: Step badge & Back */}
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-black/5 px-3 py-1 text-xs font-bold text-black uppercase tracking-[0.02em]">
              Step {currentStep} of 4
            </span>
            <Link
              href="/dashboard"
              className="rounded-full border border-black/15 bg-white px-3.5 py-1.5 text-xs font-medium text-tripwise-muted hover:text-black hover:bg-black/5 transition-colors no-underline"
            >
              Cancel
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Stepper Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 sm:px-6 space-y-6">
        {/* Step Progress Stepper Bar */}
        <StepProgress
          currentStep={currentStep}
          totalSteps={4}
          onStepClick={(step) => setCurrentStep(step)}
        />

        {/* Error notification banner if any */}
        {errorMessage && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800 animate-slide-up flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-rose-500 hover:text-rose-700 font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Step 1: Locations */}
        {currentStep === 1 && (
          <StepLocations
            sourceLocation={formData.sourceLocation}
            destinationLocation={formData.destinationLocation}
            onUpdate={handleUpdate}
            onNext={handleNext}
          />
        )}

        {/* Step 2: Dates & Travelers */}
        {currentStep === 2 && (
          <StepDatesTravelers
            startDate={formData.startDate}
            endDate={formData.endDate}
            travelersCount={formData.travelersCount}
            onUpdate={handleUpdate}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}

        {/* Step 3: Budget & Travel Style */}
        {currentStep === 3 && (
          <StepBudgetStyle
            totalBudget={formData.totalBudget}
            currency={formData.currency}
            travelStyle={formData.travelStyle}
            daysCount={getDaysCount()}
            travelersCount={formData.travelersCount}
            onUpdate={handleUpdate}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}

        {/* Step 4: Review & Final Generation */}
        {currentStep === 4 && (
          <StepReview
            sourceLocation={formData.sourceLocation}
            destinationLocation={formData.destinationLocation}
            startDate={formData.startDate}
            endDate={formData.endDate}
            travelersCount={formData.travelersCount}
            totalBudget={formData.totalBudget}
            currency={formData.currency}
            travelStyle={formData.travelStyle}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
            onBack={handleBack}
          />
        )}
      </main>
    </div>
  );
}

export default function NewTripPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#fbfbfa] flex items-center justify-center text-xs text-stone-500 font-bold uppercase tracking-wider">
          Loading trip builder...
        </div>
      }
    >
      <NewTripWizard />
    </Suspense>
  );
}
