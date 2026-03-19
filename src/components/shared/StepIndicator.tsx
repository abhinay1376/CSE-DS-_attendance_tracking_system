import { Fragment } from 'react';
import { cn } from '@/lib/utils';

interface StepIndicatorProps {
  steps: string[];
  currentStep: number;
  className?: string;
}

export function StepIndicator({ steps, currentStep, className }: StepIndicatorProps) {
  return (
    <div className={cn('flex items-center gap-2 mb-4', className)}>
      {steps.map((step, i) => {
        const done = i < currentStep;
        const active = i === currentStep;

        return (
          <Fragment key={step}>
            <div
              className={cn(
                'flex items-center gap-2 text-sm',
                done ? 'text-green-600' : active ? 'text-teal-600 font-medium' : 'text-muted-foreground'
              )}
            >
              <div
                className={cn(
                  'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border-2',
                  done
                    ? 'bg-green-600 border-green-600 text-white'
                    : active
                      ? 'border-teal-600 text-teal-600'
                      : 'border-gray-300 text-muted-foreground'
                )}
              >
                {done ? '✓' : i + 1}
              </div>
              <span className="hidden sm:block">{step}</span>
            </div>
            {i < steps.length - 1 && (
              <div className={cn('flex-1 h-0.5', done ? 'bg-green-600' : 'bg-gray-200')} />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
