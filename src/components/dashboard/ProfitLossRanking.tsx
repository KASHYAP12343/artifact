import { useEffect, useId, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';

export interface RankingItem {
  name: string;
  amount: number;
}

interface ProfitLossRankingProps {
  gains: RankingItem[];
  losses: RankingItem[];
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

function formatSignedINR(amount: number, kind: 'gain' | 'loss', visible: boolean): string {
  const prefix = kind === 'gain' ? '+' : '−';
  if (!visible) return `${prefix}₹******`;
  return `${prefix}₹${inrFormatter.format(Math.round(Math.abs(amount)))}`;
}

interface RankingPanelProps {
  title: string;
  subtitle: string;
  items: RankingItem[];
  kind: 'gain' | 'loss';
  emptyMessage: string;
  profitsVisible: boolean;
  mounted: boolean;
}

function RankingPanel({
  title,
  subtitle,
  items,
  kind,
  emptyMessage,
  profitsVisible,
  mounted,
}: RankingPanelProps) {
  const headingId = useId();
  const isGain = kind === 'gain';

  const normalized = items.map((item) => ({
    name: item.name,
    absAmount: Math.abs(Number(item.amount) || 0),
  }));

  const total = normalized.reduce((sum, item) => sum + item.absAmount, 0);
  const maxAmount = normalized.reduce(
    (max, item) => (item.absAmount > max ? item.absAmount : max),
    0,
  );

  const pillClasses = isGain
    ? 'bg-[#0f7b4f]/10 text-[#0f7b4f] dark:bg-[#3fc18a]/15 dark:text-[#3fc18a]'
    : 'bg-[#b3261e]/10 text-[#b3261e] dark:bg-[#ee7b72]/15 dark:text-[#ee7b72]';

  const amountClasses = isGain
    ? 'text-[#0f7b4f] dark:text-[#3fc18a]'
    : 'text-[#b3261e] dark:text-[#ee7b72]';

  const barClasses = isGain
    ? 'bg-[#0f7b4f] dark:bg-[#3fc18a]'
    : 'bg-[#b3261e] dark:bg-[#ee7b72]';

  return (
    <section
      aria-labelledby={headingId}
      className="bg-white dark:bg-[#171f1b] border border-[#dfe5e2] dark:border-[#26322c] rounded-[14px] p-5 sm:p-6 font-['IBM_Plex_Sans',system-ui,sans-serif] text-[#15211c] dark:text-[#eef3f0]"
    >
      {/* Panel Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3
            id={headingId}
            className="font-['Newsreader',Georgia,serif] text-[19px] sm:text-[20px] font-semibold leading-snug tracking-[-0.01em] text-[#15211c] dark:text-[#eef3f0]"
          >
            {title}
          </h3>
          <p className="text-[13px] text-[#5f6d66] dark:text-[#9aa8a1] mt-0.5 truncate">
            {subtitle}
          </p>
        </div>

        <span
          className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-[13px] font-semibold tabular-nums whitespace-nowrap ${pillClasses}`}
        >
          {formatSignedINR(total, kind, profitsVisible)}
        </span>
      </div>

      {/* Ordered List or Empty State */}
      {normalized.length === 0 ? (
        <div className="py-10 text-center text-[14px] text-[#5f6d66] dark:text-[#9aa8a1] border-t border-[#dfe5e2] dark:border-[#26322c]">
          {emptyMessage}
        </div>
      ) : (
        <ol className="divide-y divide-[#dfe5e2] dark:divide-[#26322c] border-t border-[#dfe5e2] dark:border-[#26322c]">
          {normalized.map((item, idx) => {
            const widthPct = maxAmount > 0 ? (item.absAmount / maxAmount) * 100 : 0;

            return (
              <li key={`${item.name}-${idx}`} className="py-3 first:pt-3.5 last:pb-0.5">
                <div className="flex items-baseline justify-between gap-4 mb-2">
                  <span
                    title={item.name}
                    className="text-[14px] font-medium text-[#15211c] dark:text-[#eef3f0] truncate min-w-0"
                  >
                    {item.name}
                  </span>
                  <span
                    className={`shrink-0 text-[14px] font-semibold tabular-nums whitespace-nowrap ${amountClasses}`}
                  >
                    {formatSignedINR(item.absAmount, kind, profitsVisible)}
                  </span>
                </div>

                {/* 8px rounded bar on light grey track */}
                <div className="w-full h-2 rounded-full bg-[#eef1f0] dark:bg-[#222c27] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${barClasses}`}
                    style={{ width: mounted ? `${widthPct}%` : '0%' }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function ProfitLossRanking({ gains, losses }: ProfitLossRankingProps) {
  const profitsVisible = useAppStore((s) => s.profitsVisible);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <RankingPanel
        title="Top 5 profit"
        subtitle="Highest realised gains across allotted IPOs"
        items={gains}
        kind="gain"
        emptyMessage="No profits yet"
        profitsVisible={profitsVisible}
        mounted={mounted}
      />
      <RankingPanel
        title="Bottom 5 losses"
        subtitle="Largest realised losses across allotted IPOs"
        items={losses}
        kind="loss"
        emptyMessage="No losses yet"
        profitsVisible={profitsVisible}
        mounted={mounted}
      />
    </div>
  );
}
