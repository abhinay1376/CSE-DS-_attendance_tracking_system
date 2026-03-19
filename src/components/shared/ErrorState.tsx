import type { ElementType } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  icon?: ElementType;
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this data right now. Please try again.',
  onRetry,
  retryLabel = 'Retry',
  icon: Icon = AlertTriangle,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="mb-4 h-16 w-16 rounded-full bg-red-50 flex items-center justify-center">
        <Icon className="h-7 w-7 text-red-600" />
      </div>
      <h3 className="text-base font-semibold text-foreground mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm mb-4">{description}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
