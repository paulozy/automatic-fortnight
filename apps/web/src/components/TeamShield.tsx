import { cn } from '../lib/utils';

interface TeamShieldProps {
  letter: string;
  gradient: string;
  size?: 'sm' | 'md' | 'lg';
}

export function TeamShield({ letter, gradient, size = 'md' }: TeamShieldProps) {
  const sizes = { sm: 'w-10 h-12', md: 'w-14 h-16', lg: 'w-20 h-24' };
  const fonts = { sm: 'text-lg', md: 'text-2xl', lg: 'text-4xl' };

  return (
    <div
      className={cn(
        sizes[size],
        'flex items-center justify-center font-display font-black',
        fonts[size],
        gradient,
      )}
      style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}
    >
      {letter}
    </div>
  );
}
