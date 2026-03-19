import type { ReactNode } from 'react';

interface PageHeaderProps {
  breadcrumb: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ breadcrumb, title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
      <div>
        <nav className="text-xs text-muted-foreground mb-1">{breadcrumb}</nav>
        <h1 className="text-2xl font-bold text-foreground">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground mt-1">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
