import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'profit' | 'loss' | 'retail' | 'bhni' | 'shni' | 'gold' | 'silver' | 'bronze';
  className?: string;
}

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  const variants = {
    default:
      'bg-surface-2 text-text border border-border',
    profit:
      'bg-profit-bg text-profit',
    loss:
      'bg-loss-bg text-loss',
    retail:
      'bg-chart-2/10 text-chart-2',
    bhni:
      'bg-chart-4/10 text-chart-4',
    shni:
      'bg-chart-3/10 text-chart-3',
    gold:
      'bg-gold/10 text-gold-dark',
    silver:
      'bg-surface-2 text-text-dim border border-border',
    bronze:
      'bg-chart-5/10 text-chart-5',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
