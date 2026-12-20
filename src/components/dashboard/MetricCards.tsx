import { TrendingUp, BarChart3, Percent, CalendarDays } from 'lucide-react';
import { formatINR, cn } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { DashboardMetrics } from '../../types';

interface MetricCardsProps {
  metrics: DashboardMetrics;
  isLoading: boolean;
}

interface CardData {
  label: string;
  value: string;
  icon: typeof TrendingUp;
  gradient: string;
  textColor: string;
}

const GOLD_DIGITS_CLASS =
  'bg-gradient-to-r from-[#9A6B08] via-[#C98F14] to-[#E0A82E] dark:from-[#F7D774] dark:via-[#E0A82E] dark:to-[#C98F14] bg-clip-text text-transparent';

export function MetricCards({ metrics, isLoading }: MetricCardsProps) {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  const cards: CardData[] = [
    {
      label: 'Total Profit',
      value: profitsVisible ? formatINR(metrics.total_profit) : '₹******',
      icon: TrendingUp,
      gradient: metrics.total_profit >= 0
        ? 'from-profit to-profit/80'
        : 'from-loss to-loss/80',
      textColor: metrics.total_profit >= 0 ? GOLD_DIGITS_CLASS : 'text-loss',
    },
    {
      label: 'Total IPOs',
      value: String(metrics.total_ipos),
      icon: BarChart3,
      gradient: 'from-chart-3 to-chart-3/80',
      textColor: GOLD_DIGITS_CLASS,
    },
    {
      label: 'Win Rate',
      value: `${metrics.overall_win_rate}%`,
      icon: Percent,
      gradient: 'from-chart-4 to-chart-4/80',
      textColor: GOLD_DIGITS_CLASS,
    },
    {
      label: 'Best Month',
      value: metrics.best_month || '—',
      icon: CalendarDays,
      gradient: 'from-chart-gold to-gold-dark',
      textColor: GOLD_DIGITS_CLASS,
    },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-5 h-28 skeleton"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="relative overflow-hidden bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-5 transition-smooth hover:shadow-lg hover:-translate-y-0.5 group"
        >
          {/* Background gradient accent */}
          <div
            className={cn(
              'absolute top-0 right-0 w-24 h-24 rounded-full bg-gradient-to-br opacity-10 -translate-y-8 translate-x-8 group-hover:opacity-20 transition-smooth',
              card.gradient,
            )}
          />

          <div className="relative">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono font-medium uppercase tracking-wider text-text-dim">
                {card.label}
              </span>
              <div
                className={cn(
                  'w-8 h-8 rounded-lg bg-gradient-to-br flex items-center justify-center',
                  card.gradient,
                )}
              >
                <card.icon size={16} className="text-white" />
              </div>
            </div>
            <p className={cn('text-xl font-serif font-bold truncate tabular-nums', card.textColor)}>
              {card.value}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
