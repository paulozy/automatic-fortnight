import { cn } from '../../lib/utils';

interface GoldButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export function GoldButton({ children, className, ...props }: GoldButtonProps) {
  return (
    <button
      className={cn(
        'font-display font-black tracking-wider uppercase',
        'bg-gradient-to-br from-gold2 to-gold text-[#1A1000] rounded-btn',
        'shadow-[0_4px_14px_rgba(240,192,64,.25)]',
        'hover:shadow-[0_8px_24px_rgba(240,192,64,.4)] hover:-translate-y-0.5',
        'transition-all duration-150 px-6 py-2.5',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
