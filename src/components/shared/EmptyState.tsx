import { type ElementType, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ElementType;
  className?: string;
  action?: ReactNode;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, icon: Icon, className, action, actionLabel, actionHref, onAction }: EmptyStateProps) {
  const renderedAction = action ?? (actionLabel ? (
    actionHref ? (
      <Button variant="outline" size="sm" asChild>
        <a href={actionHref}>{actionLabel}</a>
      </Button>
    ) : (
      <Button variant="outline" size="sm" onClick={onAction}>
        {actionLabel}
      </Button>
    )
  ) : null);

  return (
    <div className={cn('flex flex-col items-center justify-center py-16 px-4 text-center', className)}>
      <div className="relative mb-4">
        <div className="h-16 w-16 rounded-full bg-muted/70" />
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          {Icon ? <Icon className="h-7 w-7" /> : null}
        </div>
      </div>

      <h3 className="text-base font-semibold text-foreground mb-1">{title}</h3>
      {description ? <p className="text-sm text-muted-foreground max-w-sm mb-4">{description}</p> : null}
      {renderedAction ? <div>{renderedAction}</div> : null}
    </div>
  );
}
