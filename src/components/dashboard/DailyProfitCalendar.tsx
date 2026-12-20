import { useState, useMemo, useRef, useLayoutEffect, useCallback } from 'react';
import { cn, formatINR, formatDate } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import type { IpoWithTotals } from '../../types';
import {
  AnchoredTooltip,
  DashboardTooltipTitle,
  DashboardTooltipValue,
  useTooltipOwner,
} from './DashboardTooltip';

interface DailyProfitCalendarProps {
  ipos: IpoWithTotals[];
  yearType: 'FY' | 'CY';
  yearValue: string;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// Layout constants for All Years scrollable mode
const FIXED_CELL = 15;
const FIXED_GAP = 4;
const FIXED_MONTH_GAP = 16;

/**
 * For a given month, compute the number of week-columns it needs.
 * A month needs as many columns as the number of weeks that contain at least 1 day.
 */
function weekColumnsForMonth(year: number, month: number): number {
  const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
  const days = new Date(year, month + 1, 0).getDate();
  let cols = 0;
  let dayOfWeek = firstDay;
  for (let d = 1; d <= days; d++) {
    if (dayOfWeek === 0 || d === 1) cols++; // new column on Sunday or first day
    dayOfWeek = (dayOfWeek + 1) % 7;
  }
  return cols;
}

export function DailyProfitCalendar({ ipos, yearType, yearValue }: DailyProfitCalendarProps) {
  const profitsVisible = useAppStore(state => state.profitsVisible);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const outerRef = useRef<HTMLDivElement>(null);
  const tooltipOwner = useTooltipOwner('daily-calendar');

  const [hoverTooltip, setHoverTooltip] = useState<{
    el: HTMLElement;
    dateStr: string;
    title: string;
    valueStr: string;
    isProfit: boolean | null;
  } | null>(null);

  const isAllYears = yearValue === 'all';

  // Track container inner width for dynamic sizing
  const [containerWidth, setContainerWidth] = useState(0);

  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };

    updateWidth();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(Math.floor(entry.contentRect.width));
        }
      }
    });

    ro.observe(el);
    window.addEventListener('resize', updateWidth);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, []);

  // Group ipos by date (using listing_date where available)
  const dailyData = useMemo(() => {
    const map = new Map<string, number>();
    for (const ipo of ipos) {
      const dateStr = ipo.listing_date || ipo.ipo_date;
      if (!dateStr) continue;
      const key = dateStr.slice(0, 10);
      map.set(key, (map.get(key) ?? 0) + ipo.total_profit);
    }
    return map;
  }, [ipos]);

  const activeDaysCount = useMemo(() => {
    let count = 0;
    for (const val of Array.from(dailyData.values())) {
      if (val !== 0) count++;
    }
    return count;
  }, [dailyData]);

  // Determine months to display
  const monthsToDisplay = useMemo(() => {
    const list: { year: number; month: number }[] = [];
    if (yearValue === 'all') {
      if (ipos.length === 0) {
        const d = new Date();
        for (let i = 0; i < 12; i++) {
          list.push({ year: d.getFullYear(), month: i });
        }
        return list;
      }

      const dates = ipos.map(i => new Date(i.listing_date || i.ipo_date).getTime()).filter(t => !isNaN(t));
      const minD = new Date(Math.min(...dates));
      const maxD = new Date(Math.max(...dates));

      let curY = minD.getFullYear();
      let curM = minD.getMonth();
      const endY = maxD.getFullYear();
      const endM = maxD.getMonth();

      while (curY < endY || (curY === endY && curM <= endM)) {
        list.push({ year: curY, month: curM });
        curM++;
        if (curM > 11) {
          curM = 0;
          curY++;
        }
      }
    } else {
      if (yearType === 'CY') {
        const y = parseInt(yearValue.replace('CY', '20'), 10);
        for (let i = 0; i < 12; i++) {
          list.push({ year: y, month: i });
        }
      } else {
        // FY ends in the year specified, e.g. FY25 -> Apr 2024 to Mar 2025
        const endY = parseInt(yearValue.replace('FY', '20'), 10);
        const startY = endY - 1;
        for (let i = 3; i < 12; i++) list.push({ year: startY, month: i }); // Apr-Dec
        for (let i = 0; i < 3; i++) list.push({ year: endY, month: i }); // Jan-Mar
      }
    }
    return list;
  }, [yearValue, yearType, ipos]);

  // ---- Dynamic sizing for individual year ("fit" mode) ----
  const fitLayout = useMemo(() => {
    if (isAllYears || containerWidth <= 0) return null;

    // Total week-columns across all months
    const totalWeekCols = monthsToDisplay.reduce(
      (sum, { year, month }) => sum + weekColumnsForMonth(year, month),
      0,
    );
    const monthCount = monthsToDisplay.length;
    if (monthCount === 0) return null;

    const totalInternalGaps = totalWeekCols - monthCount;
    const interMonthGapsCount = Math.max(1, monthCount - 1);

    // Candidate cell sizes from 17 down to 10
    // Try to find the largest cell size that fits with comfortable month gaps
    for (let cell = 17; cell >= 10; cell--) {
      const gap = cell >= 14 ? 4 : cell >= 12 ? 3 : 2;
      // Proportional minimum gap between months so month groups are clearly separated
      const minMonthGap = Math.max(cell <= 11 ? 6 : 8, Math.round(cell * 0.7));

      const monthsGridWidth = totalWeekCols * cell + totalInternalGaps * gap;
      const neededWidth = monthsGridWidth + interMonthGapsCount * minMonthGap;

      if (neededWidth <= containerWidth) {
        const actualMonthGap = Math.floor((containerWidth - monthsGridWidth) / interMonthGapsCount);
        return {
          cellSize: cell,
          cellGap: gap,
          monthGap: actualMonthGap,
          isMobileScroll: false,
        };
      }
    }

    // On narrow screens (mobile < ~680px), do not make cells microscopic.
    // Use comfortable readable cells (13px) with smooth horizontal scrolling.
    return {
      cellSize: 13,
      cellGap: 3,
      monthGap: 12,
      isMobileScroll: true,
    };
  }, [isAllYears, containerWidth, monthsToDisplay]);

  // Auto-scroll to rightmost position for "All Years" only
  useLayoutEffect(() => {
    if (!isAllYears) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    const scrollToEnd = () => {
      el.scrollLeft = el.scrollWidth - el.clientWidth;
    };

    scrollToEnd();
    const raf = requestAnimationFrame(scrollToEnd);
    return () => cancelAnimationFrame(raf);
  }, [monthsToDisplay, isAllYears]);

  // Rank-based intensity
  const nonZeroAbs = useMemo(() => {
    return Array.from(dailyData.values())
      .map((profit) => Math.abs(profit))
      .filter((v) => v > 0)
      .sort((a, b) => a - b);
  }, [dailyData]);

  const rankIntensity = (value: number): number => {
    if (nonZeroAbs.length <= 1) return 1;
    const idx = nonZeroAbs.findIndex((v) => v >= value);
    return idx / (nonZeroAbs.length - 1);
  };

  const selectedDayProfit = selectedDate ? (dailyData.get(selectedDate) ?? 0) : null;

  // Resolve cell dimensions and gaps
  const isMobileScroll = !isAllYears && (fitLayout?.isMobileScroll ?? false);
  const cellSize = isAllYears ? FIXED_CELL : (fitLayout?.cellSize ?? FIXED_CELL);
  const cellGap = isAllYears ? FIXED_GAP : (fitLayout?.cellGap ?? FIXED_GAP);
  const monthGap = isAllYears ? FIXED_MONTH_GAP : (fitLayout?.monthGap ?? FIXED_MONTH_GAP);

  // Build month grid JSX (shared between modes)
  const renderMonthGrid = useCallback(
    ({ year, month }: { year: number; month: number }) => {
      const firstDayOfMonth = new Date(year, month, 1);
      const startDayOfWeek = firstDayOfMonth.getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const weeks: (string | null)[][] = [];
      let currentWeek: (string | null)[] = Array(7).fill(null);

      for (let day = 1; day <= daysInMonth; day++) {
        const dayOfWeek = (startDayOfWeek + day - 1) % 7;
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        currentWeek[dayOfWeek] = dateStr;

        if (dayOfWeek === 6 || day === daysInMonth) {
          weeks.push(currentWeek);
          currentWeek = Array(7).fill(null);
        }
      }

      return (
        <div key={`${year}-${month}`} className="flex flex-col items-center flex-shrink-0">
          <div className="flex" style={{ gap: `${cellGap}px` }}>
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col" style={{ gap: `${cellGap}px` }}>
                {week.map((dateStr, dIdx) => {
                  if (!dateStr) {
                    return (
                      <div
                        key={`empty-${dIdx}`}
                        style={{ width: cellSize, height: cellSize }}
                      />
                    );
                  }

                  const profit = dailyData.get(dateStr) ?? 0;
                  const isEmpty = profit === 0;
                  const intensity = rankIntensity(Math.abs(profit));
                  const visualIntensity = 15 + (intensity * 85);
                  const isSelected = selectedDate === dateStr;

                  const cellStyle: React.CSSProperties = {
                    width: cellSize,
                    height: cellSize,
                    ...(!isEmpty
                      ? {
                          backgroundColor:
                            profit > 0
                              ? `color-mix(in srgb, var(--profit) ${visualIntensity.toFixed(1)}%, var(--profit-bg))`
                              : `color-mix(in srgb, var(--loss) ${visualIntensity.toFixed(1)}%, var(--loss-bg))`,
                        }
                      : {}),
                  };

                  const buildTooltipData = (el: HTMLElement) => ({
                    el,
                    dateStr,
                    title: formatDate(dateStr),
                    valueStr:
                      profit === 0
                        ? 'No Activity'
                        : profitsVisible
                          ? `${profit > 0 ? '+' : '-'} ${formatINR(Math.abs(profit))}`
                          : '₹******',
                    isProfit: profit === 0 ? null : profit > 0,
                  });

                  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
                    if (e.pointerType === 'mouse') {
                      setHoverTooltip(buildTooltipData(e.currentTarget));
                      tooltipOwner.openTooltip(dateStr, 'mouse', e.nativeEvent);
                    }
                  };

                  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
                    if (e.pointerType === 'mouse') {
                      tooltipOwner.closeTooltip();
                    }
                  };

                  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
                    if (e.pointerType !== 'mouse') {
                      const isSameOpen =
                        tooltipOwner.isOwnerActive && tooltipOwner.activeTargetKey === dateStr;
                      if (isSameOpen) {
                        tooltipOwner.closeTooltip();
                        setSelectedDate(null);
                      } else {
                        setHoverTooltip(buildTooltipData(e.currentTarget));
                        tooltipOwner.openTooltip(dateStr, e.pointerType || 'touch', e.nativeEvent);
                        setSelectedDate(dateStr);
                      }
                    }
                  };

                  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
                    const pType = (e.nativeEvent as PointerEvent).pointerType;
                    if (!pType || pType === 'mouse') {
                      setSelectedDate(dateStr === selectedDate ? null : dateStr);
                    }
                  };

                  const handleFocus = (e: React.FocusEvent<HTMLDivElement>) => {
                    setHoverTooltip(buildTooltipData(e.currentTarget));
                    tooltipOwner.openTooltip(dateStr, 'keyboard', e.nativeEvent);
                  };

                  return (
                    <div
                      key={dateStr}
                      data-tooltip-trigger={dateStr}
                      tabIndex={0}
                      onClick={handleClick}
                      onPointerEnter={handlePointerEnter}
                      onPointerLeave={handlePointerLeave}
                      onPointerDown={handlePointerDown}
                      onFocus={handleFocus}
                      onBlur={() => tooltipOwner.closeTooltip()}
                      className={cn(
                        'rounded-[3px] cursor-pointer transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold',
                        isEmpty
                          ? 'bg-[#ebedf0] dark:bg-surface-2 dark:border dark:border-border/40 dark:hover:border-border'
                          : 'dark:border dark:border-transparent',
                        isSelected &&
                          'ring-2 ring-text ring-offset-2 ring-offset-surface scale-110 z-10 relative',
                      )}
                      style={cellStyle}
                    />
                  );
                })}
              </div>
            ))}
          </div>
          <span
            className="font-medium text-text-dim mt-2 mb-1 block w-full text-center whitespace-nowrap"
            style={{ fontSize: Math.max(9, Math.min(12, cellSize * 0.8)) }}
          >
            {MONTH_NAMES[month]}{cellSize >= 12 ? ` ${year}` : ''}
          </span>
        </div>
      );
    },
    [cellSize, cellGap, dailyData, profitsVisible, selectedDate, tooltipOwner],
  );

  return (
    <div
      ref={(node) => {
        outerRef.current = node;
        tooltipOwner.triggerProps.ref(node);
      }}
      data-tooltip-owner="daily-calendar"
      className={cn(
        'bg-surface rounded-xl border border-border shadow-sm p-4 sm:p-6 w-full flex flex-col relative',
        tooltipOwner.isOwnerActive ? 'z-30' : 'z-0',
      )}
    >
      <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
        <h3 className="text-sm font-semibold text-text flex items-center gap-2">
          Daily Profit Calendar
          <span className="bg-surface-2 text-text-dim text-xs py-0.5 px-2 rounded-full border border-border">
            {activeDaysCount} Active {activeDaysCount === 1 ? 'Day' : 'Days'}
          </span>
        </h3>
        {/* Legend */}
        <div className="flex items-center gap-2 text-xs text-text-dim">
          <span>Loss</span>
          <span className="w-3.5 h-3.5 rounded-[3px]" style={{ backgroundColor: `color-mix(in srgb, var(--loss) 100%, var(--loss-bg))` }} title="High Loss" />
          <span className="w-3.5 h-3.5 rounded-[3px]" style={{ backgroundColor: `color-mix(in srgb, var(--loss) 60%, var(--loss-bg))` }} title="Medium Loss" />
          <span className="w-3.5 h-3.5 rounded-[3px]" style={{ backgroundColor: `color-mix(in srgb, var(--loss) 20%, var(--loss-bg))` }} title="Low Loss" />
          <span className="w-3.5 h-3.5 rounded-[3px] bg-[#ebedf0] dark:bg-surface-2 dark:border dark:border-border/40" title="No Activity" />
          <span className="w-3.5 h-3.5 rounded-[3px]" style={{ backgroundColor: `color-mix(in srgb, var(--profit) 20%, var(--profit-bg))` }} title="Low Profit" />
          <span className="w-3.5 h-3.5 rounded-[3px]" style={{ backgroundColor: `color-mix(in srgb, var(--profit) 60%, var(--profit-bg))` }} title="Medium Profit" />
          <span className="w-3.5 h-3.5 rounded-[3px]" style={{ backgroundColor: `color-mix(in srgb, var(--profit) 100%, var(--profit-bg))` }} title="High Profit" />
          <span>Profit</span>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className={cn(
          'pt-2 pb-4',
          isAllYears || isMobileScroll ? 'overflow-x-auto' : 'overflow-x-hidden'
        )}
      >
        <div
          className={cn(
            'flex items-start flex-nowrap',
            isAllYears || isMobileScroll
              ? 'min-w-max'
              : 'w-full justify-between'
          )}
          style={
            isAllYears || isMobileScroll
              ? { gap: `${monthGap}px` }
              : undefined
          }
        >
          {monthsToDisplay.map(({ year, month }) => renderMonthGrid({ year, month }))}
        </div>
      </div>

      {/* Selected day details below grid */}
      <div className={cn(
        "mt-4 p-3 rounded-lg border border-border bg-surface-2 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 transition-all duration-300",
        selectedDate ? "opacity-100 h-auto" : "opacity-0 pointer-events-none h-0 p-0 m-0 overflow-hidden border-none"
      )}>
        {selectedDate && (
          <>
            <div className="text-sm">
              <span className="text-text-dim mr-2">Selected Date:</span>
              <span className="font-medium text-text">{formatDate(selectedDate)}</span>
            </div>
            <div className="text-sm">
              <span className="text-text-dim mr-2">
                {selectedDayProfit === 0 ? 'Activity:' : (selectedDayProfit! > 0 ? 'Profit:' : 'Loss:')}
              </span>
              <span className={cn(
                "font-semibold",
                selectedDayProfit === 0 ? "text-text" : (selectedDayProfit! > 0 ? "text-profit" : "text-loss")
              )}>
                {selectedDayProfit === 0 ? 'No Activity' : (profitsVisible ? formatINR(selectedDayProfit!) : '******')}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Element-Anchored Tooltip */}
      <AnchoredTooltip
        ownerId="daily-calendar"
        targetEl={hoverTooltip?.el ?? null}
        targetKey={hoverTooltip?.dateStr ?? null}
        scrollContainerEl={scrollContainerRef.current}
      >
        {hoverTooltip && (
          <>
            <DashboardTooltipTitle>
              {hoverTooltip.title}
            </DashboardTooltipTitle>
            <DashboardTooltipValue
              label={hoverTooltip.isProfit === null ? '' : hoverTooltip.isProfit ? 'Profit' : 'Loss'}
              valueStr={hoverTooltip.valueStr}
              isProfit={hoverTooltip.isProfit}
            />
          </>
        )}
      </AnchoredTooltip>
    </div>
  );
}
