import { cn } from '../../lib/utils';

interface PanelProps {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function Panel({ title, action, children, className }: PanelProps) {
  return (
    <div className={cn('bg-bg1 border border-line2 rounded-card p-4', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-3">
          {title && <h3 className="font-display font-black text-lg">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}
