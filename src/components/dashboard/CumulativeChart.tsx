import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { useState, useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { formatINR, formatINRShort, cn } from '../../lib/utils';
import type { MonthlyDataPoint, IpoWiseDataPoint, IpoWithTotals } from '../../types';
import {
  DashboardTooltipCard,
  DashboardTooltipTitle,
  DashboardTooltipValue,
  useTooltipOwner,
} from './DashboardTooltip';

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function toXLabel(dateStr: string): string {
  const d = new Date(dateStr);
  return `${MONTH_ABBR[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`;
}

function toDateLabel(dateStr: string): string {
  const d = new Date(dateStr);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTH_ABBR[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// ─────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────

interface CumulativeChartProps {
  data: MonthlyDataPoint[];
  ipos?: IpoWithTotals[];
}

type ViewMode = 'month' | 'ipo';

// ─────────────────────────────────────────────────────────────
// Month-Wise Tooltip
// ─────────────────────────────────────────────────────────────

interface MonthTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  coordinate?: { x?: number; y?: number };
}

const MonthTooltip = ({ active, payload, label, coordinate }: MonthTooltipProps) => {
  const profitsVisible = useAppStore((s) => s.profitsVisible);
  if (!active || !payload?.length) return null;

  const value = Number(payload[0].value) || 0;
  const isProfit = value >= 0;
  const displayVal = profitsVisible ? formatINR(Math.abs(value)) : '₹******';

  return (
    <DashboardTooltipCard
      ownerId="cumulative-profit"
      targetKey={`month-${String(label ?? '')}`}
      coordinate={coordinate}
    >
      <DashboardTooltipTitle>{label}</DashboardTooltipTitle>
      <DashboardTooltipValue
        label="Cumulative"
        valueStr={value < 0 ? `- ${displayVal}` : `+ ${displayVal}`}
        isProfit={isProfit}
      />
    </DashboardTooltipCard>
  );
};

// ─────────────────────────────────────────────────────────────
// IPO-Wise Tooltip
// ─────────────────────────────────────────────────────────────

interface IpoTooltipProps {
  active?: boolean;
  payload?: any[];
  coordinate?: { x?: number; y?: number };
}

const IpoTooltip = ({ active, payload, coordinate }: IpoTooltipProps) => {
  const profitsVisible = useAppStore((s) => s.profitsVisible);
  if (!active || !payload?.length) return null;

  const d: IpoWiseDataPoint = payload[0].payload;
  const isCumProfit = d.cumulative >= 0;

  const mask = '₹******';

  return (
    <DashboardTooltipCard
      ownerId="cumulative-profit"
      targetKey={`ipo-${d.ipoDate}-${d.xLabel}`}
      coordinate={coordinate}
      className="w-[min(260px,calc(100vw-24px))] sm:w-auto sm:min-w-[240px] sm:max-w-[300px]"
    >
      {/* Header */}
      <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-2.5">
        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: '#0F172A' }}>
          {d.xLabel}
        </span>
        <span className="text-xs whitespace-nowrap" style={{ color: '#64748B' }}>
          · {d.ipoDate}
        </span>
        {d.count > 1 && (
          <span
            className="ml-auto text-[10px] font-bold bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-full whitespace-nowrap"
            style={{ color: '#475569' }}
          >
            {d.count} IPOs
          </span>
        )}
      </div>

      {/* Per-IPO breakdown */}
      <div className="flex flex-col gap-1.5 mb-2.5">
        {d.ipos.map((ipo, i) => {
          const isP = ipo.profit >= 0;
          const val = profitsVisible ? formatINR(Math.abs(ipo.profit)) : mask;
          return (
            <div key={i} className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full flex-shrink-0',
                    ipo.ipo_type === 'SME' ? 'bg-indigo-500' : 'bg-amber-500',
                  )}
                />
                <span className="truncate font-medium" style={{ color: '#0F172A' }} title={ipo.name}>
                  {ipo.name}
                </span>
                <span
                  className="text-[9px] flex-shrink-0 bg-slate-100 border border-slate-200/80 px-1 rounded font-medium"
                  style={{ color: '#64748B' }}
                >
                  {ipo.ipo_type}
                </span>
              </div>
              <span className="font-semibold flex-shrink-0 whitespace-nowrap" style={{ color: isP ? '#15803D' : '#DC2626' }}>
                {isP ? '+' : '-'} {val}
              </span>
            </div>
          );
        })}
      </div>

      {/* Day total (only for merged points) */}
      {d.count > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 mb-1.5 text-xs">
          <span className="font-medium" style={{ color: '#64748B' }}>
            Day Total
          </span>
          <span className="font-semibold" style={{ color: d.ipoProfit >= 0 ? '#15803D' : '#DC2626' }}>
            {d.ipoProfit >= 0 ? '+' : '-'} {profitsVisible ? formatINR(Math.abs(d.ipoProfit)) : mask}
          </span>
        </div>
      )}

      {/* Cumulative */}
      <div
        className={cn(
          'flex items-center justify-between pt-1.5 text-xs',
          d.count === 1 ? 'border-t border-slate-100' : '',
        )}
      >
        <span className="font-medium" style={{ color: '#64748B' }}>
          Cumulative
        </span>
        <span className="font-bold text-sm" style={{ color: isCumProfit ? '#15803D' : '#DC2626' }}>
          {isCumProfit ? '+' : '-'} {profitsVisible ? formatINR(Math.abs(d.cumulative)) : mask}
        </span>
      </div>
    </DashboardTooltipCard>
  );
};

// ─────────────────────────────────────────────────────────────
// Custom dot for IPO-Wise mode
// ─────────────────────────────────────────────────────────────

const CustomDot = (props: any) => {
  const { cx, cy, payload } = props;
  if (!payload || cx == null || cy == null) return null;

  const isMerged = payload.count > 1;
  const dotColor =
    payload.ipo_type === 'Mixed'
      ? 'var(--chart-3)'
      : payload.ipo_type === 'SME'
        ? 'var(--chart-4)'
        : 'var(--chart-gold)';

  const r = isMerged ? 6 : 4;

  return (
    <g>
      {/* Outer ring for merged dots */}
      {isMerged && (
        <circle cx={cx} cy={cy} r={r + 3} fill={dotColor} opacity={0.15} />
      )}
      <circle cx={cx} cy={cy} r={r} fill={dotColor} stroke="var(--surface)" strokeWidth={2} />
      {/* Count badge */}
      {isMerged && (
        <text
          x={cx}
          y={cy - r - 4}
          textAnchor="middle"
          fill={dotColor}
          fontSize={8}
          fontWeight="700"
        >
          ×{payload.count}
        </text>
      )}
    </g>
  );
};

// Active dot (hover state)
const CustomActiveDot = (props: any) => {
  const { cx, cy, strokeColor } = props;
  if (cx == null || cy == null) return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={7}
      fill="var(--surface)"
      stroke={strokeColor ?? 'var(--profit)'}
      strokeWidth={2.5}
    />
  );
};

// (CustomXTick removed — numeric-index XAxis handles dedup cleanly)

// ─────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────

export function CumulativeChart({ data, ipos = [] }: CumulativeChartProps) {
  const profitsVisible = useAppStore((s) => s.profitsVisible);
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const {
    triggerProps,
    isOwnerActive,
    rechartsActiveProp,
    handleRechartsClick,
    closeTooltip,
  } = useTooltipOwner('cumulative-profit');

  // ── Month-wise cumulative ─────────────────────────────────
  let cumAcc = 0;
  const cumulativeData = data.map((point) => {
    cumAcc += point.profit;
    return { ...point, cumulative: cumAcc };
  });

  // ── IPO-wise data (Strategy A: same-day merge) ────────────
  const ipoWiseData = useMemo((): IpoWiseDataPoint[] => {
    if (!ipos.length) return [];

    // Sort by date ascending (using listing_date where available)
    const sorted = [...ipos].sort(
      (a, b) => new Date(a.listing_date || a.ipo_date).getTime() - new Date(b.listing_date || b.ipo_date).getTime(),
    );

    // Group by exact date (YYYY-MM-DD)
    const dateMap = new Map<string, IpoWithTotals[]>();
    for (const ipo of sorted) {
      const effectiveDate = ipo.listing_date || ipo.ipo_date;
      const key = effectiveDate.slice(0, 10);
      const grp = dateMap.get(key) ?? [];
      grp.push(ipo);
      dateMap.set(key, grp);
    }

    let running = 0;
    const result: IpoWiseDataPoint[] = [];

    for (const [dateKey, group] of dateMap) {
      const totalProfit = group.reduce((s, i) => s + i.total_profit, 0);
      running += totalProfit;

      const hasMain = group.some((i) => i.ipo_type === 'Mainboard');
      const hasSME = group.some((i) => i.ipo_type === 'SME');
      const ipoType: 'Mainboard' | 'SME' | 'Mixed' =
        hasMain && hasSME ? 'Mixed' : hasMain ? 'Mainboard' : 'SME';

      result.push({
        xLabel: toXLabel(dateKey),
        ipoDate: toDateLabel(dateKey),
        ipoProfit: totalProfit,
        cumulative: running,
        ipo_type: ipoType,
        ipos: group.map((i) => ({
          name: i.name,
          profit: i.total_profit,
          ipo_type: i.ipo_type,
        })),
        count: group.length,
      });
    }

    return result;
  }, [ipos]);

  // ── Numeric-index data for IPO mode (fixes X-axis crowding) ──
  // Each point gets a sequential _idx so the XAxis is a continuous
  // numeric scale. Month labels are shown only at the FIRST point
  // of each unique month — no overlap regardless of IPO count.
  const ipoWiseIndexed = useMemo(
    () => ipoWiseData.map((d, i) => ({ ...d, _idx: i })),
    [ipoWiseData],
  );

  const monthTickIndices = useMemo(() => {
    // Find the index of the first IPO for each unique month
    const seen = new Set<string>();
    const allMonthTicks = ipoWiseData
      .map((d, i) => ({ label: d.xLabel, i }))
      .filter(({ label }) => {
        if (seen.has(label)) return false;
        seen.add(label);
        return true;
      })
      .map(({ i }) => i);

    // Cap to max 12 evenly-spaced labels so they never crowd each other.
    // Months with few IPOs between them squash together on an index-based
    // axis, so we subsample the full set of unique-month ticks instead.
    const MAX_LABELS = 12;
    if (allMonthTicks.length <= MAX_LABELS) return allMonthTicks;

    const step = (allMonthTicks.length - 1) / (MAX_LABELS - 1);
    const picked = Array.from({ length: MAX_LABELS }, (_, k) =>
      allMonthTicks[Math.round(k * step)],
    );
    // Deduplicate (rounding can produce the same index twice)
    return [...new Set(picked)];
  }, [ipoWiseData]);

  // ── Derived values ────────────────────────────────────────
  const activeData = viewMode === 'month' ? cumulativeData : ipoWiseIndexed;
  const isEmpty = activeData.length === 0;
  const lastCumulative =
    (activeData[activeData.length - 1] as any)?.cumulative ?? 0;
  const strokeColor = lastCumulative >= 0 ? 'var(--profit)' : 'var(--loss)';

  // ── Legend items for IPO mode ─────────────────────────────
  const hasMainboard = ipos.some((i) => i.ipo_type === 'Mainboard');
  const hasSME = ipos.some((i) => i.ipo_type === 'SME');

  return (
    <div
      className={cn(
        'bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-3 sm:p-6 w-full relative',
        isOwnerActive ? 'z-30' : 'z-0',
      )}
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
        <h3 className="text-sm font-semibold text-text">Cumulative Profit</h3>

        {/* View mode toggle */}
        <div className="flex bg-surface-2 rounded-lg p-0.5 border border-border">
          <button
            onClick={() => {
              closeTooltip();
              setViewMode('month');
            }}
            className={cn(
              'px-3 py-1 text-xs font-medium rounded-md transition-colors',
              viewMode === 'month'
                ? 'bg-surface text-text shadow-sm'
                : 'text-text-dim hover:text-text',
            )}
          >
            Monthly
          </button>
          <button
            onClick={() => {
              closeTooltip();
              setViewMode('ipo');
            }}
            className={cn(
              'px-3 py-1 text-xs font-medium rounded-md transition-colors',
              viewMode === 'ipo'
                ? 'bg-surface text-text shadow-sm'
                : 'text-text-dim hover:text-text',
            )}
          >
            IPO-Wise
          </button>
        </div>
      </div>

      {/* ── Empty state ── */}
      {isEmpty ? (
        <div className="flex items-center justify-center h-64 text-text-dim text-sm">
          No data available
        </div>
      ) : (
        <>
          {/* ── Chart ── */}
          <div {...triggerProps}>
            <ResponsiveContainer width="100%" height={280} debounce={100}>
              {viewMode === 'month' ? (
                /* ─ Monthly mode ─ */
                <AreaChart
                  data={cumulativeData}
                  onClick={handleRechartsClick}
                  margin={{ top: 10, right: 5, left: profitsVisible ? 0 : -50, bottom: 5 }}
                >
                  <defs>
                    <linearGradient id="cumGradMonth" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={strokeColor} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                    tickLine={false}
                    tickMargin={2}
                    axisLine={{ stroke: 'var(--border)' }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickFormatter={(v: number) => (profitsVisible ? formatINRShort(v) : '')}
                    width={profitsVisible ? 50 : 0}
                    tickLine={false}
                  />
                  <ReferenceLine
                    y={0}
                    stroke="var(--border)"
                    strokeDasharray="4 2"
                  />
                  <Tooltip active={rechartsActiveProp} content={<MonthTooltip />} cursor={false} offset={0} />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    stroke={strokeColor}
                    strokeWidth={2}
                    fill="url(#cumGradMonth)"
                    dot={false}
                    activeDot={{ r: 5, fill: strokeColor, stroke: 'var(--surface)', strokeWidth: 2 }}
                    isAnimationActive={true}
                  />
                </AreaChart>
              ) : (
                /* ─ IPO-Wise mode ─ */
                <AreaChart
                  data={ipoWiseIndexed}
                  onClick={handleRechartsClick}
                  margin={{ top: 16, right: 20, left: profitsVisible ? 0 : -50, bottom: 5 }}
                >
                  <defs>
                    <linearGradient id="cumGradIPO" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={strokeColor} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
                  {/* Numeric index axis — one label per unique month at its first IPO position */}
                  <XAxis
                    dataKey="_idx"
                    type="number"
                    domain={[0, Math.max(ipoWiseIndexed.length - 1, 0)]}
                    ticks={monthTickIndices.filter((v): v is number => v !== undefined)}
                    tickFormatter={(v: number) => ipoWiseIndexed[v]?.xLabel ?? ''}
                    tick={(props: any) => {
                      const { x, y, payload } = props;
                      const label = ipoWiseIndexed[payload?.value]?.xLabel ?? '';
                      return (
                        <g transform={`translate(${x},${y})`}>
                          <text
                            x={0} y={0} dy={4}
                            transform="rotate(-40)"
                            textAnchor="end"
                            fill="var(--text-dim)"
                            fontSize={10}
                          >
                            {label}
                          </text>
                        </g>
                      );
                    }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--border)' }}
                    height={44}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickFormatter={(v: number) => (profitsVisible ? formatINRShort(v) : '')}
                    width={profitsVisible ? 50 : 0}
                    tickLine={false}
                  />
                  <ReferenceLine
                    y={0}
                    stroke="var(--border)"
                    strokeDasharray="4 2"
                  />
                  <Tooltip active={rechartsActiveProp} content={<IpoTooltip />} cursor={false} offset={0} />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    stroke={strokeColor}
                    strokeWidth={2}
                    fill="url(#cumGradIPO)"
                    dot={<CustomDot />}
                    activeDot={(props: any) => (
                      <CustomActiveDot {...props} strokeColor={strokeColor} />
                    )}
                    isAnimationActive={true}
                    animationDuration={300}
                    animationEasing="ease-out"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* ── IPO-Wise legend ── */}
          {viewMode === 'ipo' && (
            <div className="flex items-center gap-4 mt-3 justify-center flex-wrap">
              {hasMainboard && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-chart-gold block" />
                  <span className="text-[11px] text-text-dim">Mainboard</span>
                </div>
              )}
              {hasSME && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-chart-4 block" />
                  <span className="text-[11px] text-text-dim">SME</span>
                </div>
              )}
              {hasMainboard && hasSME && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-chart-3 block" />
                  <span className="text-[11px] text-text-dim">Mixed (same day)</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-text-dim font-bold">×2</span>
                <span className="text-[11px] text-text-dim">= same-day merge</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
