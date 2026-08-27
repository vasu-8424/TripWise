'use client';

interface StepProgressProps {
  currentStep: number;
  totalSteps: number;
  onStepClick?: (step: number) => void;
}

export function StepProgress({ currentStep, totalSteps, onStepClick }: StepProgressProps) {
  const steps = [
    { number: 1, label: 'Locations', subtitle: 'Where & From' },
    { number: 2, label: 'Dates & Travelers', subtitle: 'When & Who' },
    { number: 3, label: 'Budget & Style', subtitle: 'Cost & Vibe' },
    { number: 4, label: 'Review & Plan', subtitle: 'AI Generation' },
  ];

  const progressPercentage = ((currentStep - 1) / (totalSteps - 1)) * 100;

  return (
    <div className="w-full max-w-3xl mx-auto py-4 px-4">
      {/* Progress Bar Background & Active Fill */}
      <div className="relative mb-6">
        <div className="h-1 w-full rounded-full bg-black/10" />
        <div
          className="absolute top-0 left-0 h-1 rounded-full bg-black transition-all duration-500 ease-out"
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      {/* Stepper Nodes */}
      <div className="grid grid-cols-4 gap-2">
        {steps.map((step) => {
          const isCompleted = step.number < currentStep;
          const isCurrent = step.number === currentStep;
          const isUpcoming = step.number > currentStep;

          return (
            <button
              key={step.number}
              type="button"
              disabled={isUpcoming}
              onClick={() => onStepClick && isCompleted && onStepClick(step.number)}
              className={`flex flex-col items-center text-center transition-all duration-200 group ${
                isUpcoming ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              {/* Circle Badge */}
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-all duration-300 shadow-soft-sm ${
                  isCompleted
                    ? 'bg-black text-white'
                    : isCurrent
                    ? 'bg-black text-white ring-4 ring-black/10 scale-105'
                    : 'border border-black/15 bg-white text-tripwise-muted'
                }`}
              >
                {isCompleted ? (
                  <svg className="h-4 w-4 stroke-[3]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                ) : (
                  <span>{step.number}</span>
                )}
              </div>

              {/* Step Labels */}
              <div className="mt-2 hidden sm:block">
                <p
                  className={`font-sans text-xs font-semibold ${
                    isCurrent ? 'text-black' : isCompleted ? 'text-black/80' : 'text-tripwise-muted'
                  }`}
                >
                  {step.label}
                </p>
                <p className="text-[10px] text-tripwise-muted/70">{step.subtitle}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
