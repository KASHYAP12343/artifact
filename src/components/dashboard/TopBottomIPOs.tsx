import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { formatINR, formatINRShort, cn } from '../../lib/utils';
import type { IpoWithTotals } from '../../types';
import {
  DashboardTooltipCard,
  DashboardTooltipTitle,
  DashboardTooltipValue,
  useTooltipOwner,
} from './DashboardTooltip';

interface TopBottomIPOsProps {
  ipos: IpoWithTotals[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  coordinate?: { x?: number; y?: number };
  ownerId: string;
}

/**
 * Truncates a company name to at most 3 words.
 * Handles multiple spaces and leading/trailing whitespace.
 * Does NOT add ellipses or cut characters mid-word.
 */
function truncateToThreeWords(name: string): string {
  if (!name) return '';
  const words = name.trim().split(/\s+/);
  if (words.length <= 3) {
    return words.join(' ');
  }
  return words.slice(0, 3).join(' ');
}

const CustomTooltip = ({ active, payload, coordinate, ownerId }: CustomTooltipProps) => {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  if (active && payload && payload.length) {
    const row = payload[0].payload;
    const value = row.displayProfit !== undefined ? row.displayProfit : (Number(payload[0].value) || 0);
    const isProfit = value >= 0;
    const displayVal = profitsVisible ? formatINR(Math.abs(value)) : '₹******';
    const companyName = row.fullName || row.name || '';

    return (
      <DashboardTooltipCard
        ownerId={ownerId}
        targetKey={companyName}
        coordinate={coordinate}
        className="max-w-[min(260px,calc(100vw-24px))] sm:max-w-[300px]"
      >
        <DashboardTooltipTitle>
          {companyName}
        </DashboardTooltipTitle>
        <DashboardTooltipValue
          label={isProfit ? 'Profit' : 'Loss'}
          valueStr={isProfit ? `+ ${displayVal}` : `- ${displayVal}`}
          isProfit={isProfit}
        />
      </DashboardTooltipCard>
    );
  }
  return null;
};

// ---------- Helpers for dynamic Y-axis sizing ----------

const TICK_FONT_SIZE = 10;
const TICK_FONT = `500 ${TICK_FONT_SIZE}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;

let canvasContext: CanvasRenderingContext2D | null = null;

/** Measure text width with a shared canvas context. */
function measureTextWidth(text: string): number {
  if (!text) return 0;
  if (typeof document === 'undefined') return text.length * 6.5; // SSR fallback
  if (!canvasContext) {
    const canvas = document.createElement('canvas');
    canvasContext = canvas.getContext('2d');
  }
  if (!canvasContext) return text.length * 6.5;
  canvasContext.font = TICK_FONT;
  return canvasContext.measureText(text).width;
}

/**
 * Wraps long company names into at most 2 balanced lines without cutting off
 * leading or trailing characters. Short names remain on a single line.
 */
function wrapCompanyName(name: string, maxAllowedWidth: number): string[] {
  if (!name) return [''];
  const fullWidth = measureTextWidth(name);
  if (fullWidth <= maxAllowedWidth) {
    return [name];
  }

  const words = name.trim().split(/\s+/);
  if (words.length <= 1) {
    return [name];
  }

  // Find the split point that minimizes maximum line width while balancing lines
  let bestSplit = 1;
  let minScore = Infinity;

  for (let i = 1; i < words.length; i++) {
    const line1 = words.slice(0, i).join(' ');
    const line2 = words.slice(i).join(' ');
    const w1 = measureTextWidth(line1);
    const w2 = measureTextWidth(line2);
    const maxLine = Math.max(w1, w2);
    const score = maxLine + Math.abs(w1 - w2) * 0.25;

    if (score < minScore) {
      minScore = score;
      bestSplit = i;
    }
  }

  return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
}

export function TopBottomIPOs({ ipos }: TopBottomIPOsProps) {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  const [isMobile, setIsMobile] = useState(false);
  const top5Tooltip = useTooltipOwner('top-5-ipos');
  const bottom5Tooltip = useTooltipOwner('bottom-5-ipos');

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (ipos.length === 0) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-3 sm:p-6">
          <h3 className="text-sm font-semibold text-profit mb-4 uppercase tracking-wider">
            🏆 Top 5 Profit
          </h3>
          <div className="flex items-center justify-center h-48 text-text-dim text-sm">
            No data available
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-3 sm:p-6">
          <h3 className="text-sm font-semibold text-loss mb-4 uppercase tracking-wider">
            📉 Bottom 5 (Losses Only)
          </h3>
          <div className="flex items-center justify-center h-48 text-text-dim text-sm">
            No data available
          </div>
        </div>
      </div>
    );
  }

  const sorted = [...ipos].sort((a, b) => b.total_profit - a.total_profit);

  const top5 = sorted.slice(0, 5).map((ipo) => ({
    name: truncateToThreeWords(ipo.name),
    fullName: ipo.name,
    profit: ipo.total_profit,
    displayProfit: ipo.total_profit,
  }));
  const bottom5 = sorted
    .filter((ipo) => ipo.total_profit < 0)
    .slice(-5)
    .reverse()
    .map((ipo) => ({
      name: truncateToThreeWords(ipo.name),
      fullName: ipo.name,
      profit: Math.abs(ipo.total_profit),
      displayProfit: ipo.total_profit,
    }));

  // Target max width for wrapped lines
  const targetLineWidth = isMobile ? 100 : 145;

  const computeYAxisWidth = (items: { name: string }[]): number => {
    if (items.length === 0) return 80;
    let maxLineW = 0;
    for (const item of items) {
      const lines = wrapCompanyName(item.name, targetLineWidth);
      for (const line of lines) {
        const w = measureTextWidth(line);
        if (w > maxLineW) maxLineW = w;
      }
    }
    // Generous buffer ensuring text never touches the SVG left boundary
    return Math.max(80, Math.ceil(maxLineW) + 24);
  };

  const top5YAxisWidth = useMemo(() => computeYAxisWidth(top5), [top5, isMobile]);
  const bottom5YAxisWidth = useMemo(() => computeYAxisWidth(bottom5), [bottom5, isMobile]);

  // Per-bar height (px) for the chart – ensures comfortable vertical room for 2-line labels
  const barSlotHeight = 44;

  /** Custom tick renderer that wraps long names into balanced lines, right-aligned before zero-axis. */
  const renderYAxisTick = useCallback((props: any) => {
    const { x, y, payload } = props;
    const lines = wrapCompanyName(payload.value, targetLineWidth);
    const lineHeight = TICK_FONT_SIZE + 3;
    const totalHeight = lines.length * lineHeight;
    const startY = y - totalHeight / 2 + lineHeight / 2 + 1;

    return (
      <g>
        {lines.map((line, i) => (
          <text
            key={i}
            x={x - 8}
            y={startY + i * lineHeight}
            fill="var(--text-dim)"
            fontSize={TICK_FONT_SIZE}
            fontWeight={500}
            textAnchor="end"
            dominantBaseline="central"
          >
            {line}
          </text>
        ))}
      </g>
    );
  }, [targetLineWidth]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Top 5 Profit Card */}
      <div
        className={cn(
          'bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-3 sm:p-6 w-full relative',
          top5Tooltip.isOwnerActive ? 'z-30' : 'z-0',
        )}
      >
        <h3 className="text-sm font-semibold text-profit mb-4 uppercase tracking-wider">
          🏆 Top 5 Profit
        </h3>
        <div {...top5Tooltip.triggerProps}>
          <ResponsiveContainer width="100%" height={Math.max(200, top5.length * barSlotHeight)} debounce={100}>
            <BarChart
              data={top5}
              layout="vertical"
              onClick={top5Tooltip.handleRechartsClick}
              margin={{ left: 12, right: 16, top: 5, bottom: 5 }}
            >
              <XAxis
                type="number"
                tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                tickFormatter={(v: number) => profitsVisible ? formatINRShort(v) : ""}
                tickLine={profitsVisible}
                axisLine={{ stroke: 'var(--text-dim)' }}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={renderYAxisTick}
                width={top5YAxisWidth}
                tickLine={false}
                axisLine={{ stroke: 'var(--text-dim)' }}
                interval={0}
              />
              <Tooltip
                active={top5Tooltip.rechartsActiveProp}
                content={<CustomTooltip ownerId="top-5-ipos" />}
                cursor={false}
                offset={0}
              />
              <Bar dataKey="profit" fill="var(--profit)" radius={[0, 4, 4, 0]} maxBarSize={30} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom 5 Losses Card */}
      <div
        className={cn(
          'bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-3 sm:p-6 w-full relative',
          bottom5Tooltip.isOwnerActive ? 'z-30' : 'z-0',
        )}
      >
        <h3 className="text-sm font-semibold text-loss mb-4 uppercase tracking-wider">
          📉 Bottom 5 (Losses Only)
        </h3>
        {bottom5.length === 0 ? (
          <div className="flex items-center justify-center h-48 border border-dashed border-border rounded-lg text-text-dim text-sm">
            No loss-making IPOs recorded
          </div>
        ) : (
          <div {...bottom5Tooltip.triggerProps}>
            <ResponsiveContainer width="100%" height={Math.max(200, bottom5.length * barSlotHeight)} debounce={100}>
              <BarChart
                data={bottom5}
                layout="vertical"
                onClick={bottom5Tooltip.handleRechartsClick}
                margin={{ left: 12, right: 16, top: 5, bottom: 5 }}
              >
                <XAxis
                  type="number"
                  domain={[0, 'auto']}
                  tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                  tickFormatter={(v: number) => profitsVisible ? formatINRShort(-v) : ""}
                  tickLine={profitsVisible}
                  axisLine={{ stroke: 'var(--text-dim)' }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={renderYAxisTick}
                  width={bottom5YAxisWidth}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--text-dim)' }}
                  interval={0}
                />
                <Tooltip
                  active={bottom5Tooltip.rechartsActiveProp}
                  content={<CustomTooltip ownerId="bottom-5-ipos" />}
                  cursor={false}
                  offset={0}
                />
                <Bar dataKey="profit" layout="vertical" fill="var(--loss)" radius={[0, 4, 4, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
