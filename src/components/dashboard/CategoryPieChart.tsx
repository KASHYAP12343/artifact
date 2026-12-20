import {
  PieChart,
  Pie,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { formatINR, cn } from '../../lib/utils';
import type { CategoryDataPoint, IpoWithTotals } from '../../types';

import {
  DashboardTooltipCard,
  DashboardTooltipTitle,
  DashboardTooltipValue,
  useTooltipOwner,
} from './DashboardTooltip';

interface CategoryPieChartProps {
  data: CategoryDataPoint[];
  ipos?: IpoWithTotals[];
}

const COLORS = {
  retail: 'var(--chart-gold)',
  bhni: 'var(--chart-2)',
  shni: 'var(--chart-3)',
  sme: 'var(--chart-4)',
};

const CustomTooltip = ({ active, payload, coordinate }: any) => {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const isProfit = data.value >= 0;
    const displayVal = profitsVisible ? formatINR(Math.abs(data.value)) : '₹******';
    const percent = data.total > 0 ? (data.value / data.total) * 100 : 0;
    
    return (
      <DashboardTooltipCard
        ownerId="category-pie"
        targetKey={String(data.name ?? '')}
        coordinate={coordinate}
      >
        <DashboardTooltipTitle>
          {data.name}
        </DashboardTooltipTitle>
        <DashboardTooltipValue
          label={isProfit ? 'Profit' : 'Loss'}
          valueStr={isProfit ? `+ ${displayVal}` : `- ${displayVal}`}
          isProfit={isProfit}
        />
        <p className="text-xs font-medium flex items-center justify-between gap-6 mt-1.5 pt-1.5 border-t border-slate-100" style={{ color: '#64748B' }}>
          <span>Share</span>
          <span className="font-semibold" style={{ color: '#0F172A' }}>{percent.toFixed(1)}%</span>
        </p>
      </DashboardTooltipCard>
    );
  }
  return null;
};

// ---------- Helpers ----------

const RADIAN = Math.PI / 180;

/**
 * Threshold (0-1) below which labels move outside the slice.
 * 8% gives comfortable room for the inside label text.
 */
const INSIDE_THRESHOLD = 0.08;

/**
 * Format a percentage value, using 1 decimal for small values
 * so we never misleadingly show "0%".
 */
function formatPercent(pct: number): string {
  if (pct <= 0) return '0%';
  if (pct >= 1) return `${Math.round(pct)}%`;
  return `${pct.toFixed(1)}%`;
}

export function CategoryPieChart({ data, ipos = [] }: CategoryPieChartProps) {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  const { triggerProps, isOwnerActive, rechartsActiveProp } = useTooltipOwner('category-pie');

  const { pieData, legendItems, totalProfit, totalAllotted } = useMemo(() => {
    let retail = 0;
    let bhni = 0;
    let shni = 0;
    let sme = 0;

    data.forEach(d => {
      retail += d.retail || 0;
      bhni += d.bhni || 0;
      shni += d.shni || 0;
      sme += d.sme || 0;
    });

    let retailAllotted = 0;
    let bhniAllotted = 0;
    let shniAllotted = 0;
    let smeAllotted = 0;

    for (const ipo of ipos) {
      if (ipo.ipo_type === 'SME') {
        smeAllotted += ipo.retail_alloted || 0;
      } else {
        retailAllotted += ipo.retail_alloted || 0;
        bhniAllotted += ipo.bhni_alloted || 0;
        shniAllotted += ipo.shni_alloted || 0;
      }
    }

    const total = retail + bhni + shni + sme;
    const allottedSum = retailAllotted + bhniAllotted + shniAllotted + smeAllotted;
    const allCategories = [
      { name: 'Retail', value: retail, allotted: retailAllotted, fill: COLORS.retail, total },
      { name: 'BHNI', value: bhni, allotted: bhniAllotted, fill: COLORS.bhni, total },
      { name: 'SHNI', value: shni, allotted: shniAllotted, fill: COLORS.shni, total },
      { name: 'SME', value: sme, allotted: smeAllotted, fill: COLORS.sme, total },
    ];
    const result = allCategories.filter((item) => item.value > 0);

    return {
      pieData: result,
      legendItems: allCategories,
      totalProfit: total,
      totalAllotted: allottedSum,
    };
  }, [data, ipos]);

  /**
   * Custom label renderer: positions labels inside large slices and
   * outside small slices with a leader line.
   */
  const renderCustomizedLabel = (props: any) => {
    const { cx, cy, midAngle, innerRadius, outerRadius, percent, fill } = props;
    const pctValue = percent * 100;
    const label = formatPercent(pctValue);

    if (percent >= INSIDE_THRESHOLD) {
      // ---- Inside label (same as original) ----
      const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
      const x = cx + radius * Math.cos(-midAngle * RADIAN);
      const y = cy + radius * Math.sin(-midAngle * RADIAN);

      return (
        <text
          x={x}
          y={y}
          fill="white"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={11}
          fontWeight="bold"
        >
          {label}
        </text>
      );
    }

    // ---- Outside label with leader line ----
    const midRad = -midAngle * RADIAN;

    // Start of leader line: on the outer edge of the slice
    const sx = cx + outerRadius * Math.cos(midRad);
    const sy = cy + outerRadius * Math.sin(midRad);

    // Elbow point: just beyond the outer edge
    const elbowLen = 14;
    const ex = cx + (outerRadius + elbowLen) * Math.cos(midRad);
    const ey = cy + (outerRadius + elbowLen) * Math.sin(midRad);

    // Horizontal tail: extends left or right from the elbow
    const tailLen = 18;
    const isRight = Math.cos(midRad) >= 0;
    const tx = isRight ? ex + tailLen : ex - tailLen;

    return (
      <g>
        {/* Leader line: slice edge → elbow → horizontal tail */}
        <polyline
          points={`${sx},${sy} ${ex},${ey} ${tx},${ey}`}
          fill="none"
          stroke={fill}
          strokeWidth={1.2}
          strokeOpacity={0.7}
        />
        {/* Percentage text at the tail end */}
        <text
          x={tx + (isRight ? 4 : -4)}
          y={ey}
          textAnchor={isRight ? 'start' : 'end'}
          dominantBaseline="central"
          fill={fill}
          fontSize={10}
          fontWeight="600"
        >
          {label}
        </text>
      </g>
    );
  };

  return (
    <div
      className={cn(
        'bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-4 sm:p-6 w-full h-full flex flex-col justify-between relative',
        isOwnerActive ? 'z-30' : 'z-0',
      )}
    >
      <h3 className="text-sm font-semibold text-text mb-2 shrink-0">
        Category Distribution
      </h3>

      {/* Donut Chart Area (~180px+ mobile, scales to fill card on desktop) */}
      {pieData.length === 0 ? (
        <div className="flex-1 min-h-[200px] sm:min-h-[235px] w-full flex items-center justify-center">
          <div className="w-[162px] h-[162px] sm:w-[210px] sm:h-[210px] rounded-full border-[22px] sm:border-[28px] border-surface-2 flex flex-col items-center justify-center">
            <span className="text-[10px] text-text-dim uppercase tracking-wider font-semibold">Total</span>
            <span className="text-base sm:text-lg font-bold text-text mt-0.5 tabular-nums">
              {profitsVisible ? formatINR(totalProfit) : '₹******'}
            </span>
          </div>
        </div>
      ) : (
        <div
          {...triggerProps}
          className={cn(
            'flex-1 min-h-[200px] sm:min-h-[235px] w-full relative',
            triggerProps.className,
          )}
        >
          {/* Center Focal Point */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[10px] text-text-dim uppercase tracking-wider font-semibold">Total</span>
            <span className="text-base sm:text-lg font-bold text-text mt-0.5 tabular-nums">
              {profitsVisible ? formatINR(totalProfit) : '₹******'}
            </span>
          </div>
          <ResponsiveContainer width="100%" height="100%" debounce={100} style={{ outline: 'none' }}>
            <PieChart margin={{ top: 10, right: 30, bottom: 10, left: 30 }} style={{ outline: 'none' }}>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={renderCustomizedLabel}
                innerRadius="58%"
                outerRadius="90%"
                dataKey="value"
                stroke="var(--surface)"
                strokeWidth={2}
                style={{ outline: 'none' }}
              />
              <Tooltip active={rechartsActiveProp} content={<CustomTooltip />} offset={0} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Combined Category Table */}
      <div className="mt-4 pt-4 border-t border-border/60 overflow-x-auto shrink-0">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="text-[11px] text-text-dim border-b border-border/50">
              <th className="py-2 pr-2 text-left font-medium">Category</th>
              <th className="py-2 px-2 text-right font-medium">Allotted</th>
              <th className="py-2 px-2 text-right font-medium">Profit</th>
              <th className="py-2 pl-2 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody>
            {legendItems.map((item) => {
              const displayVal = profitsVisible ? formatINR(item.value) : '₹******';
              const sharePct = totalProfit > 0 ? (item.value / totalProfit) * 100 : 0;
              return (
                <tr key={item.name} className="border-b border-border/30 last:border-b-0">
                  <td className="py-2.5 pr-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.fill }}
                      />
                      <span className="font-medium text-text-dim truncate">
                        {item.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-medium text-text tabular-nums whitespace-nowrap">
                    {item.allotted}
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold text-text tabular-nums whitespace-nowrap">
                    {displayVal}
                  </td>
                  <td className="py-2.5 pl-2 text-right text-text-dim tabular-nums whitespace-nowrap">
                    {formatPercent(sharePct)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-border/60 font-semibold text-text">
              <td className="pt-3 pb-0.5 pr-2 text-left">Total</td>
              <td className="pt-3 pb-0.5 px-2 text-right tabular-nums whitespace-nowrap">
                {totalAllotted}
              </td>
              <td className="pt-3 pb-0.5 px-2 text-right tabular-nums whitespace-nowrap">
                {profitsVisible ? formatINR(totalProfit) : '₹******'}
              </td>
              <td className="pt-3 pb-0.5 pl-2 text-right tabular-nums whitespace-nowrap">
                {totalProfit > 0 ? '100%' : '0%'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
