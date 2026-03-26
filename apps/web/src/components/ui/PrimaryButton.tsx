import { cn } from '../../lib/utils';

interface PrimaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export function PrimaryButton({ children, size = 'md', className, ...props }: PrimaryButtonProps) {
  const sizes = {
    sm: 'px-4 py-1.5 text-sm',
    md: 'px-6 py-2.5 text-base',
    lg: 'px-8 py-3.5 text-lg',
  };

  return (
    <button
      className={cn(
        'font-display font-black tracking-wider uppercase',
        'bg-gradient-to-r from-[#2563EB] to-blue rounded-btn',
        'shadow-[0_4px_18px_rgba(88,166,255,.35),inset_0_1px_0_rgba(255,255,255,.15)]',
        'hover:shadow-[0_8px_28px_rgba(88,166,255,.5)] hover:-translate-y-0.5',
        'transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed',
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
