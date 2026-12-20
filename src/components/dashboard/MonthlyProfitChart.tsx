import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { cn, formatINR, formatINRShort } from '../../lib/utils';
import type { CategoryDataPoint } from '../../types';
import {
  DashboardTooltipCard,
  DashboardTooltipTitle,
  DashboardTooltipValue,
  useTooltipOwner,
} from './DashboardTooltip';

interface MonthlyProfitChartProps {
  data: CategoryDataPoint[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  coordinate?: { x?: number; y?: number };
}

const CustomTooltip = ({ active, payload, label, coordinate }: CustomTooltipProps) => {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  if (active && payload && payload.length) {
    let total = 0;
    payload.forEach((entry) => {
      total += Number(entry.value) || 0;
    });

    const isProfit = total >= 0;
    const displayVal = profitsVisible ? formatINR(Math.abs(total)) : '₹******';

    return (
      <DashboardTooltipCard
        ownerId="monthly-profit"
        targetKey={String(label ?? '')}
        coordinate={coordinate}
      >
        <DashboardTooltipTitle>
          {label}
        </DashboardTooltipTitle>
        <DashboardTooltipValue
          label={isProfit ? "Total Profit" : "Total Loss"}
          valueStr={isProfit ? `+ ${displayVal}` : `- ${displayVal}`}
          isProfit={isProfit}
        />
        <div className="flex flex-col gap-1.5 mt-2 pt-2 border-t border-slate-100">
          {payload.map((entry: any, index: number) => {
            const value = Number(entry.value) || 0;
            if (value === 0) return null; // hide empty categories
            const valStr = profitsVisible ? formatINR(Math.abs(value)) : '₹******';
            const isEntryProfit = value >= 0;
            return (
              <div key={`item-${index}`} className="text-xs font-medium flex items-center justify-between gap-4 sm:gap-6">
                <span className="flex items-center gap-1.5" style={{ color: '#475569' }}>
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: entry.fill }} />
                  {entry.name.toUpperCase()}
                </span>
                <span className="font-semibold whitespace-nowrap" style={{ color: isEntryProfit ? '#15803D' : '#DC2626' }}>
                  {isEntryProfit ? '+' : '-'} {valStr}
                </span>
              </div>
            );
          })}
        </div>
      </DashboardTooltipCard>
    );
  }
  return null;
};

const STACK_ORDER = ['retail', 'bhni', 'shni', 'sme'] as const;

/**
 * Checks if the given dataKey is the uppermost segment with a positive value
 * in this stacked bar's month data.
 */
function isTopSegment(payload: any, dataKey?: string): boolean {
  if (!payload || !dataKey) return false;
  for (let i = STACK_ORDER.length - 1; i >= 0; i--) {
    const key = STACK_ORDER[i];
    if (key && Number(payload[key]) > 0) {
      return key === dataKey;
    }
  }
  return false;
}

/**
 * Custom bar shape renderer ensuring:
 * 1. Only the topmost positive segment in a stack receives rounded top corners.
 * 2. Intermediate/bottom stacked segments remain square (flat top and bottom) with no gaps.
 * 3. Consistent border-radius proportions for short and tall bars alike.
 * 4. Flat bottom edges aligned with the axis/previous segment.
 */
const renderRoundedBar = (props: any) => {
  const {
    fill,
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    radius,
    payload,
    dataKey,
    className
  } = props;

  if (!width || !height || height <= 0 || width <= 0) {
    return <path d="" />;
  }

  const isTop = isTopSegment(payload, dataKey);
  const baseRadius = Array.isArray(radius)
    ? (radius[0] || 4)
    : (typeof radius === 'number' && radius > 0 ? radius : 4);

  // If not the topmost segment, render with square flat top and bottom
  if (!isTop) {
    const path = `M ${x},${y} L ${x + width},${y} L ${x + width},${y + height} L ${x},${y + height} Z`;
    return (
      <path
        d={path}
        fill={fill}
        className={cn("transition-colors duration-150", className)}
      />
    );
  }

  // Topmost segment: rounded top-left & top-right, flat bottom.
  // effRadius is clamped to width / 2 and height so small bars still round smoothly without distortion
  const effRadius = Math.max(0, Math.min(baseRadius, width / 2, height));

  if (effRadius === 0) {
    const path = `M ${x},${y} L ${x + width},${y} L ${x + width},${y + height} L ${x},${y + height} Z`;
    return (
      <path
        d={path}
        fill={fill}
        className={cn("transition-colors duration-150", className)}
      />
    );
  }

  // Smooth top-left arc, top line, top-right arc, straight right, flat bottom, straight left
  const path = `M ${x},${y + effRadius} ` +
    `A ${effRadius},${effRadius} 0 0 1 ${x + effRadius},${y} ` +
    `L ${x + width - effRadius},${y} ` +
    `A ${effRadius},${effRadius} 0 0 1 ${x + width},${y + effRadius} ` +
    `L ${x + width},${y + height} ` +
    `L ${x},${y + height} Z`;

  return (
    <path
      d={path}
      fill={fill}
      className={cn("transition-colors duration-150", className)}
    />
  );
};

export function MonthlyProfitChart({ data }: MonthlyProfitChartProps) {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  const { triggerProps, isOwnerActive, rechartsActiveProp, handleRechartsClick } =
    useTooltipOwner('monthly-profit');

  const cleanData = useMemo(() => {
    return data.map(item => ({
      ...item,
      retail: Math.max(item.retail, 0),
      bhni: Math.max(item.bhni, 0),
      shni: Math.max(item.shni, 0),
      sme: Math.max(item.sme || 0, 0),
    }));
  }, [data]);

  const maxProfit = useMemo(() => {
    return Math.max(...cleanData.map(d => d.retail + d.bhni + d.shni + d.sme), 0);
  }, [cleanData]);

  const ticks = useMemo(() => {
    const t = [0];
    if (maxProfit <= 100000) {
      t.push(25000, 50000, 75000, 100000);
    } else if (maxProfit <= 300000) {
      t.push(100000, 200000, 300000);
    } else if (maxProfit <= 600000) {
      t.push(200000, 400000, 600000);
    } else {
      t.push(300000, 600000, 900000);
    }
    return t;
  }, [maxProfit]);

  if (data.length === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-6">
        <h3 className="text-sm font-semibold text-text mb-4">
          Monthly Profit & Breakdown
        </h3>
        <div className="flex items-center justify-center h-64 text-text-dim">
          No data available
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'bg-surface rounded-xl border border-border shadow-sm dark:shadow-[inset_0_1px_0_rgba(243,236,217,0.03)] p-3 sm:p-6 w-full relative',
        isOwnerActive ? 'z-30' : 'z-0',
      )}
    >
      <h3 className="text-sm font-semibold text-text mb-4">
        Monthly Profit & Breakdown
      </h3>
      <div {...triggerProps}>
        <ResponsiveContainer width="100%" height={300} debounce={100} style={{ outline: 'none' }}>
          <BarChart
            data={cleanData}
            onClick={handleRechartsClick}
            margin={{ top: 5, right: 5, left: profitsVisible ? 0 : -35, bottom: 0 }}
            style={{ outline: 'none' }}
          >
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
              tickFormatter={(v: number) => profitsVisible ? formatINRShort(v) : ""}
              domain={[0, 'auto']}
              ticks={ticks}
              allowDataOverflow={true}
              width={profitsVisible ? 35 : 0}
              tickLine={false}
            />
            <Tooltip
              active={rechartsActiveProp}
              cursor={{ fill: 'var(--border)', opacity: 0.1 }}
              content={<CustomTooltip />}
              offset={0}
            />
            <Legend
              wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
              formatter={(value: string) => value.toUpperCase()}
            />
            <Bar
              dataKey="retail"
              stackId="a"
              fill="var(--chart-gold)"
              radius={[4, 4, 0, 0]}
              shape={renderRoundedBar}
              activeBar={renderRoundedBar}
            />
            <Bar
              dataKey="bhni"
              stackId="a"
              fill="var(--chart-2)"
              radius={[4, 4, 0, 0]}
              shape={renderRoundedBar}
              activeBar={renderRoundedBar}
            />
            <Bar
              dataKey="shni"
              stackId="a"
              fill="var(--chart-3)"
              radius={[4, 4, 0, 0]}
              shape={renderRoundedBar}
              activeBar={renderRoundedBar}
            />
            <Bar
              dataKey="sme"
              stackId="a"
              fill="var(--chart-4)"
              radius={[4, 4, 0, 0]}
              shape={renderRoundedBar}
              activeBar={renderRoundedBar}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
