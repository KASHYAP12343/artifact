import { useState, useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { formatINR, cn } from '../../lib/utils';
import type { HeatmapCell } from '../../types';

interface ProfitHeatmapProps {
  data: HeatmapCell[];
  fyColumns: string[];
  yearType?: 'FY' | 'CY';
}

const FY_MONTHS = [
  'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep',
  'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar',
];

const CY_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Format amounts according to Lakh vs Full format
 */
function formatCellAmount(
  val: number | null | undefined,
  mode: 'lakh' | 'full',
  profitsVisible: boolean
): string {
  if (val === null || val === undefined) return '–';
  if (!profitsVisible) return val < 0 ? '(₹******)' : '₹******';

  const isNeg = val < 0;
  const abs = Math.abs(val);

  if (mode === 'lakh') {
    let str = '';
    if (abs >= 10000000) {
      str = `₹${(abs / 10000000).toFixed(2)}Cr`;
    } else if (abs >= 100000) {
      const lakhs = abs / 100000;
      str = `₹${lakhs >= 10 ? lakhs.toFixed(1) : lakhs.toFixed(2)}L`;
    } else if (abs >= 1000) {
      const thousands = abs / 1000;
      str = `₹${thousands >= 10 ? thousands.toFixed(0) : thousands.toFixed(1)}K`;
    } else {
      str = `₹${abs}`;
    }
    str = str.replace(/\.00?([LKC])/, '$1');
    return isNeg ? `(${str})` : str;
  }

  // Full format
  const formatted = formatINR(abs);
  return isNeg ? `(${formatted})` : formatted;
}

const BEST_TILE_CLASS =
  "ring-[1.5px] ring-inset ring-[#d49a1a] shadow-[0_0_0_3px_rgba(212,154,26,0.18)] after:content-['★'] after:absolute after:top-[4px] after:right-[6px] after:text-[11px] after:leading-none after:text-[#ffd76a] after:pointer-events-none";

export function ProfitHeatmap({ data = [], fyColumns = [], yearType = 'FY' }: ProfitHeatmapProps) {
  const MONTHS_ORDER = yearType === 'CY' ? CY_MONTHS : FY_MONTHS;
  const subtitle = yearType === 'CY' ? 'Monthly profit by calendar year' : 'Monthly profit by financial year';
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  const [formatMode, setFormatMode] = useState<'lakh' | 'full'>('lakh');
  const [hoveredCell, setHoveredCell] = useState<{ month: string; fy: string } | null>(null);

  // ── Lookup Map: "Month-FY" -> profit ──
  const lookup = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of data) {
      if (typeof d.profit === 'number' && Number.isFinite(d.profit)) {
        map.set(`${d.month}-${d.fy}`, d.profit);
      }
    }
    return map;
  }, [data]);

  // ── Yearly Totals ──
  const yearlyTotals = useMemo(() => {
    const map = new Map<string, { total: number; hasData: boolean }>();
    for (const fy of fyColumns) {
      let sum = 0;
      let hasData = false;
      for (const m of MONTHS_ORDER) {
        const key = `${m}-${fy}`;
        if (lookup.has(key)) {
          hasData = true;
          sum += lookup.get(key) ?? 0;
        }
      }
      map.set(fy, { total: sum, hasData });
    }
    return map;
  }, [fyColumns, MONTHS_ORDER, lookup]);

  // ── Maximums & Highlights ──
  const { maxMonthlyProfit, bestMonth, bestYear } = useMemo(() => {
    let maxMonthVal = 0;
    let bMonth: { label: string; value: number; key: string } | null = null;

    for (const d of data) {
      const val = typeof d.profit === 'number' && Number.isFinite(d.profit) ? d.profit : 0;
      if (val > maxMonthVal) {
        maxMonthVal = val;
        bMonth = {
          label: `${d.month} ${d.fy}`,
          value: val,
          key: `${d.month}-${d.fy}`,
        };
      }
    }

    let maxYearVal = 0;
    let bYear: { fy: string; value: number } | null = null;
    for (const fy of fyColumns) {
      const info = yearlyTotals.get(fy);
      if (info && info.hasData && info.total > maxYearVal) {
        maxYearVal = info.total;
        bYear = { fy, value: info.total };
      }
    }

    return {
      maxMonthlyProfit: maxMonthVal,
      bestMonth: bMonth,
      bestYear: bYear,
    };
  }, [data, fyColumns, yearlyTotals]);

  const maxYearlyProfit = useMemo(() => {
    let max = 0;
    for (const info of yearlyTotals.values()) {
      if (info.hasData && info.total > max) {
        max = info.total;
      }
    }
    return max;
  }, [yearlyTotals]);

  // Empty State Guard
  if (data.length === 0 || fyColumns.length === 0) {
    return (
      <div
        style={{ borderRadius: '22px' }}
        className="bg-surface border border-border p-5 sm:p-6 pb-6 w-full h-full flex flex-col justify-between select-none"
      >
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-text tracking-tight">
            Profit heatmap
          </h3>
          <p className="text-xs text-text-dim mt-0.5">
            {subtitle}
          </p>
        </div>
        <div className="flex items-center justify-center h-64 text-text-dim text-sm">
          No data available
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ borderRadius: '22px' }}
      className="bg-surface border border-border p-5 sm:p-6 pb-6 w-full h-full flex flex-col justify-between select-none transition-colors duration-200"
    >
      {/* ── 1. Header with Number Format Toggle ── */}
      <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-text tracking-tight">
            Profit heatmap
          </h3>
          <p className="text-xs text-text-dim mt-0.5">
            {subtitle}
          </p>
        </div>

        {/* Small two-option number format control (only control in header) */}
        <div
          role="group"
          aria-label="Number format"
          className="inline-flex rounded-lg bg-surface-2 p-0.5 border border-border text-xs font-medium"
        >
          <button
            type="button"
            onClick={() => setFormatMode('lakh')}
            aria-pressed={formatMode === 'lakh'}
            className={cn(
              'px-2.5 py-1 rounded-md transition-colors cursor-pointer select-none',
              formatMode === 'lakh'
                ? 'bg-surface text-text font-semibold shadow-xs'
                : 'text-text-dim hover:text-text'
            )}
          >
            Lakh
          </button>
          <button
            type="button"
            onClick={() => setFormatMode('full')}
            aria-pressed={formatMode === 'full'}
            className={cn(
              'px-2.5 py-1 rounded-md transition-colors cursor-pointer select-none',
              formatMode === 'full'
                ? 'bg-surface text-text font-semibold shadow-xs'
                : 'text-text-dim hover:text-text'
            )}
          >
            Full
          </button>
        </div>
      </div>

      {/* ── 2. Heatmap Grid (Scroll wrapper with clipping protection) ── */}
      <div className="overflow-x-auto p-[10px_10px_14px_10px] -m-[10px_10px_14px_10px] custom-scrollbar">
        <div
          className="min-w-[420px] flex flex-col gap-[4px]"
          onMouseLeave={() => setHoveredCell(null)}
        >
          {/* Column Headers Row */}
          <div
            className="grid gap-[4px] items-center mb-0.5 text-xs"
            style={{
              gridTemplateColumns: `44px repeat(${fyColumns.length}, minmax(78px, 1fr))`,
            }}
          >
            <div className="text-[11px] font-medium text-text-dim uppercase tracking-wider text-left pl-1">
              Month
            </div>
            {fyColumns.map((fy) => {
              const isBestYear = bestYear?.fy === fy;
              return (
                <div
                  key={fy}
                  className={cn(
                    'text-center text-xs tracking-wider transition-colors select-none py-1',
                    isBestYear ? 'text-profit font-bold' : 'text-text-dim font-medium'
                  )}
                >
                  {fy}
                </div>
              );
            })}
          </div>

          {/* Monthly Rows (Apr - Mar) */}
          {MONTHS_ORDER.map((month) => (
            <div
              key={month}
              className="grid gap-[4px] items-center"
              style={{
                gridTemplateColumns: `44px repeat(${fyColumns.length}, minmax(78px, 1fr))`,
              }}
            >
              {/* Row Label (Month) */}
              <div className="text-[11px] font-medium text-text-dim pl-1 text-left whitespace-nowrap">
                {month}
              </div>

              {/* Data Cells */}
              {fyColumns.map((fy) => {
                const key = `${month}-${fy}`;
                const hasValue = lookup.has(key);
                const profit = hasValue ? (lookup.get(key) ?? 0) : null;
                const isBest = bestMonth?.key === key;
                const isHovered = hoveredCell?.month === month && hoveredCell?.fy === fy;
                const isCrosshair =
                  hoveredCell === null ||
                  hoveredCell.month === month ||
                  hoveredCell.fy === fy;

                // Color calculation: square-root scale for positive profits
                let bg = 'var(--surface-2)';
                let textColor = 'var(--text-dim)';
                let boxShadow = 'inset 0 0 0 1px var(--border)';

                if (profit !== null) {
                  if (profit > 0) {
                    const maxV = maxMonthlyProfit > 0 ? maxMonthlyProfit : 1;
                    const t = Math.min(1, Math.max(0, Math.sqrt(profit / maxV)));
                    const intensityPct = Math.round(18 + t * 82);
                    bg = `color-mix(in srgb, var(--profit) ${intensityPct}%, var(--surface))`;
                    textColor = t > 0.5 ? '#ffffff' : 'var(--text)';
                    boxShadow = 'inset 0 0 0 1px color-mix(in srgb, var(--profit) 45%, transparent)';
                  } else if (profit < 0) {
                    const lossT = Math.min(1, Math.abs(profit) / 10000);
                    const lossPct = Math.round(15 + lossT * 45);
                    bg = `color-mix(in srgb, var(--loss) ${lossPct}%, var(--surface))`;
                    textColor = 'var(--loss)';
                    boxShadow = 'inset 0 0 0 1px color-mix(in srgb, var(--loss) 60%, transparent)';
                  }
                }

                const labelFormatted = formatCellAmount(profit, formatMode, profitsVisible);
                const accessibleLabel = `${month} ${fy}, ${
                  profit !== null ? formatINR(profit) : 'No activity'
                }`;

                return (
                  <div
                    key={key}
                    tabIndex={profit !== null ? 0 : -1}
                    role="gridcell"
                    aria-label={accessibleLabel}
                    title={isBest ? 'Best month' : undefined}
                    onMouseEnter={() => setHoveredCell({ month, fy })}
                    onFocus={() => setHoveredCell({ month, fy })}
                    onBlur={() => setHoveredCell(null)}
                    style={{
                      height: '28px',
                      borderRadius: '7px',
                      backgroundColor: bg,
                      color: textColor,
                      boxShadow: isBest ? undefined : boxShadow,
                      zIndex: isHovered ? 10 : isBest ? 2 : 1,
                      transform: isHovered && profit !== null ? 'scale(1.06)' : 'scale(1)',
                      opacity: isCrosshair ? 1 : 0.35,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                    className={cn(
                      'relative flex items-center justify-center text-[11px] font-mono font-medium select-none cursor-default',
                      profit === null && 'opacity-60',
                      isBest && BEST_TILE_CLASS,
                      'transition-[transform,opacity] duration-150 ease-out motion-reduce:transition-none'
                    )}
                  >
                    <span className="truncate px-1">{labelFormatted}</span>
                  </div>
                );
              })}
            </div>
          ))}

          {/* ── Separator above Total row ── */}
          <div className="pt-1.5 pb-0.5 border-t border-border mt-0.5" />

          {/* ── Total Row (Height 34px, with clipping prevention) ── */}
          <div
            className="grid gap-[4px] items-center"
            style={{
              minHeight: '34px',
              gridTemplateColumns: `44px repeat(${fyColumns.length}, minmax(78px, 1fr))`,
            }}
          >
            {/* Total Label */}
            <div className="text-xs font-bold text-text pl-1 text-left whitespace-nowrap">
              Total
            </div>

            {/* Total Yearly Cells */}
            {fyColumns.map((fy) => {
              const totalInfo = yearlyTotals.get(fy) ?? { total: 0, hasData: false };
              const hasData = totalInfo.hasData;
              const profit = hasData ? totalInfo.total : null;
              const isBestYear = bestYear?.fy === fy;
              const isHovered = hoveredCell?.month === 'Total' && hoveredCell?.fy === fy;
              const isCrosshair =
                hoveredCell === null ||
                hoveredCell.month === 'Total' ||
                hoveredCell.fy === fy;

              let bg = 'var(--surface-2)';
              let textColor = 'var(--text-dim)';
              let boxShadow = 'inset 0 0 0 1px var(--border)';

              if (profit !== null) {
                if (profit > 0) {
                  const maxV = maxYearlyProfit > 0 ? maxYearlyProfit : 1;
                  const t = Math.min(1, Math.max(0, Math.sqrt(profit / maxV)));
                  const intensityPct = Math.round(20 + t * 80);
                  bg = `color-mix(in srgb, var(--profit) ${intensityPct}%, var(--surface))`;
                  textColor = t > 0.5 ? '#ffffff' : 'var(--text)';
                  boxShadow = 'inset 0 0 0 1px color-mix(in srgb, var(--profit) 45%, transparent)';
                } else if (profit < 0) {
                  const lossT = Math.min(1, Math.abs(profit) / 10000);
                  const lossPct = Math.round(15 + lossT * 45);
                  bg = `color-mix(in srgb, var(--loss) ${lossPct}%, var(--surface))`;
                  textColor = 'var(--loss)';
                  boxShadow = 'inset 0 0 0 1px color-mix(in srgb, var(--loss) 60%, transparent)';
                }
              }

              const labelFormatted = formatCellAmount(profit, formatMode, profitsVisible);
              const accessibleLabel = `Total ${fy}, ${
                profit !== null ? formatINR(profit) : 'No activity'
              }`;

              return (
                <div
                  key={`total-${fy}`}
                  tabIndex={profit !== null ? 0 : -1}
                  role="gridcell"
                  aria-label={accessibleLabel}
                  title={isBestYear ? 'Best year' : undefined}
                  onMouseEnter={() => setHoveredCell({ month: 'Total', fy })}
                  onFocus={() => setHoveredCell({ month: 'Total', fy })}
                  onBlur={() => setHoveredCell(null)}
                  style={{
                    minHeight: '34px',
                    height: '34px',
                    borderRadius: '8px',
                    backgroundColor: bg,
                    color: textColor,
                    boxShadow: isBestYear ? undefined : boxShadow,
                    zIndex: isHovered ? 10 : isBestYear ? 2 : 1,
                    transform: isHovered && profit !== null ? 'scale(1.06)' : 'scale(1)',
                    opacity: isCrosshair ? 1 : 0.35,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                  className={cn(
                    'relative flex items-center justify-center text-xs font-mono font-bold select-none cursor-default',
                    profit === null && 'opacity-60',
                    isBestYear && BEST_TILE_CLASS,
                    'transition-[transform,opacity] duration-150 ease-out motion-reduce:transition-none'
                  )}
                >
                  <span className="truncate px-1">{labelFormatted}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── 3. Legend (below the grid) ── */}
      <div className="flex items-center justify-between flex-wrap gap-3 pt-2.5 mt-1.5 border-t border-border/50 text-[11px] text-text-dim">
        {/* Profit Gradient Scale */}
        <div className="flex items-center gap-2">
          <span>Low</span>
          <div
            className="w-20 h-2.5 rounded-full border border-border/50"
            style={{
              background: `linear-gradient(to right, color-mix(in srgb, var(--profit) 18%, var(--surface)), var(--profit))`,
            }}
          />
          <span>High</span>
        </div>

        {/* Loss Swatch & Best Month Indicator */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-[4px] border"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--loss) 35%, var(--surface))',
                borderColor: 'color-mix(in srgb, var(--loss) 60%, transparent)',
              }}
            />
            <span>Loss</span>
          </div>
          <div className="flex items-center gap-1 text-text font-medium">
            <span className="text-[#e0a82e]">★</span>
            <span>Best month / year</span>
          </div>
        </div>
      </div>
    </div>
  );
}
