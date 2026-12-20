import { useMemo, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { MetricCards } from '../components/dashboard/MetricCards';
import { MonthlyProfitChart } from '../components/dashboard/MonthlyProfitChart';
import { CumulativeChart } from '../components/dashboard/CumulativeChart';
import { CategoryPieChart } from '../components/dashboard/CategoryPieChart';
import { ProfitHeatmap } from '../components/dashboard/ProfitHeatmap';
import { DailyProfitCalendar } from '../components/dashboard/DailyProfitCalendar';
import { ProfitLossRanking } from '../components/dashboard/ProfitLossRanking';
import { getUniqueFYs, getUniqueCYs, calcWinRate, calculateCY } from '../lib/utils';
import { CustomSelect } from '../components/ui/CustomSelect';
import type {
  DashboardMetrics,
  MonthlyDataPoint,
  CategoryDataPoint,
  HeatmapCell,
} from '../types';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function buildMonthKey(dateStr: string): string {
  const d = new Date(dateStr);
  return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function buildMonthShort(dateStr: string): string {
  const d = new Date(dateStr);
  return MONTH_NAMES[d.getUTCMonth()] ?? '';
}

function getIpoListingDate(ipo: { listing_date?: string | null; ipo_date: string }): string {
  return ipo.listing_date || ipo.ipo_date;
}

export function DashboardPage() {
  const { ipos, isLoading } = useAppStore();
  const [yearType, setYearType] = useState<'FY' | 'CY'>('FY');
  const [yearFilter, setYearFilter] = useState('all');

  // Only IPOs with real P&L booked (same rule as IPOs section)
  const meaningfulIPOs = useMemo(
    () =>
      ipos.filter(
        (i) =>
          i.total_profit !== 0 ||
          i.retail_alloted > 0 ||
          i.bhni_alloted > 0 ||
          i.shni_alloted > 0,
      ),
    [ipos],
  );

  const yearOptions = useMemo(() => {
    if (yearType === 'FY') {
      return getUniqueFYs(meaningfulIPOs.map((i) => i.fy));
    }
    return getUniqueCYs(meaningfulIPOs.map((i) => calculateCY(new Date(getIpoListingDate(i)))));
  }, [meaningfulIPOs, yearType]);

  const selectOptions = useMemo(() => {
    const list: import('../components/ui/CustomSelect').SelectOption[] = [{ value: 'all', label: 'All', buttonLabel: yearType, color: 'bg-chart-6' }];
    const sorted = [...yearOptions].sort((a, b) => b.localeCompare(a)); // Descending order
    const colors = ['bg-chart-gold', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'];
    sorted.forEach((yearOpt, idx) => {
      list.push({
        value: yearOpt,
        label: yearOpt,
        buttonLabel: yearOpt,
        color: colors[idx % colors.length] ?? 'bg-surface-2'
      });
    });
    return list;
  }, [yearOptions, yearType]);

  const filteredIPOs = useMemo(() => {
    if (yearFilter === 'all') return meaningfulIPOs;
    if (yearType === 'FY') return meaningfulIPOs.filter((i) => i.fy === yearFilter);
    return meaningfulIPOs.filter((i) => calculateCY(new Date(getIpoListingDate(i))) === yearFilter);
  }, [meaningfulIPOs, yearFilter, yearType]);

  // Dashboard metrics
  const metrics = useMemo((): DashboardMetrics => {
    const totalProfit = filteredIPOs.reduce((s, i) => s + i.total_profit, 0);
    const totalIPOs = filteredIPOs.length;
    const profitable = filteredIPOs.filter((i) => i.total_profit > 0).length;
    const overallWinRate = calcWinRate(profitable, totalIPOs);

    // Best month
    const monthMap = new Map<string, number>();
    for (const ipo of filteredIPOs) {
      const key = buildMonthKey(getIpoListingDate(ipo));
      monthMap.set(key, (monthMap.get(key) ?? 0) + ipo.total_profit);
    }
    let bestMonth = '—';
    let bestMonthVal = -Infinity;
    for (const [month, val] of monthMap) {
      if (val > bestMonthVal) {
        bestMonth = month;
        bestMonthVal = val;
      }
    }

    return { total_profit: totalProfit, total_ipos: totalIPOs, overall_win_rate: overallWinRate, best_month: bestMonth };
  }, [filteredIPOs]);

  // Monthly profit data
  const monthlyData = useMemo((): MonthlyDataPoint[] => {
    const map = new Map<string, { profit: number; date: string }>();
    const sorted = [...filteredIPOs].sort(
      (a, b) => new Date(getIpoListingDate(a)).getTime() - new Date(getIpoListingDate(b)).getTime(),
    );
    for (const ipo of sorted) {
      const effectiveDate = getIpoListingDate(ipo);
      const key = buildMonthKey(effectiveDate);
      const existing = map.get(key);
      if (existing) {
        existing.profit += ipo.total_profit;
      } else {
        map.set(key, { profit: ipo.total_profit, date: effectiveDate });
      }
    }
    return Array.from(map.entries()).map(([month, { profit, date }]) => ({
      month,
      monthDate: date,
      profit,
    }));
  }, [filteredIPOs]);

  // Category data
  const categoryData = useMemo((): CategoryDataPoint[] => {
    const map = new Map<string, { retail: number; bhni: number; shni: number; sme: number }>();
    const sorted = [...filteredIPOs].sort(
      (a, b) => new Date(getIpoListingDate(a)).getTime() - new Date(getIpoListingDate(b)).getTime(),
    );
    for (const ipo of sorted) {
      const key = buildMonthKey(getIpoListingDate(ipo));
      const existing = map.get(key) ?? { retail: 0, bhni: 0, shni: 0, sme: 0 };
      if (ipo.ipo_type === 'SME') {
        existing.sme += ipo.retail_profit;
      } else {
        existing.retail += ipo.retail_profit;
        existing.bhni += ipo.bhni_profit;
        existing.shni += ipo.shni_profit;
      }
      map.set(key, existing);
    }
    return Array.from(map.entries()).map(([month, data]) => ({
      month,
      ...data,
    }));
  }, [filteredIPOs]);

  // Heatmap data
  const heatmapData = useMemo((): { cells: HeatmapCell[]; fyColumns: string[] } => {
    const map = new Map<string, number>();
    for (const ipo of meaningfulIPOs) {
      const effectiveDate = getIpoListingDate(ipo);
      const month = buildMonthShort(effectiveDate);
      const yValue = yearType === 'FY' ? ipo.fy : calculateCY(new Date(effectiveDate));
      const key = `${month}-${yValue}`;
      map.set(key, (map.get(key) ?? 0) + ipo.total_profit);
    }

    const cells: HeatmapCell[] = Array.from(map.entries()).map(([key, profit]) => {
      const [month = '', fy = ''] = key.split('-');
      return { month, fy, profit };
    });

    return { cells, fyColumns: [...yearOptions].reverse() };
  }, [meaningfulIPOs, yearOptions, yearType]);

  // Top 5 gains & Bottom 5 losses
  const { topGains, bottomLosses } = useMemo(() => {
    const gains = filteredIPOs
      .filter((i) => i.total_profit > 0)
      .sort((a, b) => b.total_profit - a.total_profit)
      .slice(0, 5)
      .map((i) => ({ name: i.name, amount: i.total_profit }));

    const losses = filteredIPOs
      .filter((i) => i.total_profit < 0)
      .sort((a, b) => a.total_profit - b.total_profit)
      .slice(0, 5)
      .map((i) => ({ name: i.name, amount: Math.abs(i.total_profit) }));

    return { topGains: gains, bottomLosses: losses };
  }, [filteredIPOs]);

  return (
    <div className="flex flex-col gap-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold text-text">
            Dashboard
          </h1>
          <p className="text-sm text-text-dim mt-0.5">
            Overview of IPO profit & loss performance
          </p>
        </div>

        {/* FY/CY toggle & Year Select */}
        <div className="w-full sm:w-auto mt-2 sm:mt-0 flex items-center gap-3">
          <div className="flex bg-surface-2 rounded-lg p-1 border border-border">
            <button
              onClick={() => {
                setYearType('FY');
                setYearFilter(prev => {
                  if (prev === 'all') return 'all';
                  const match = prev.match(/CY(\d{2})/);
                  if (match && match[1]) {
                    const num = parseInt(match[1], 10);
                    return `FY${num + 1}`;
                  }
                  return prev.replace('CY', 'FY');
                });
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${yearType === 'FY' ? 'bg-surface text-text shadow-sm' : 'text-text-dim hover:text-text'}`}
            >
              FY
            </button>
            <button
              onClick={() => {
                setYearType('CY');
                setYearFilter(prev => {
                  if (prev === 'all') return 'all';
                  const match = prev.match(/FY(\d{2})/);
                  if (match && match[1]) {
                    const num = parseInt(match[1], 10);
                    return `CY${num - 1}`;
                  }
                  return prev.replace('FY', 'CY');
                });
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${yearType === 'CY' ? 'bg-surface text-text shadow-sm' : 'text-text-dim hover:text-text'}`}
            >
              CY
            </button>
          </div>
          <CustomSelect
            value={yearFilter}
            onChange={setYearFilter}
            options={selectOptions}
            placeholder="Select Year..."
            className="w-full sm:w-[160px]"
          />
        </div>
      </div>

      {/* Metric cards */}
      <MetricCards metrics={metrics} isLoading={isLoading} />

      {/* Daily Calendar */}
      <DailyProfitCalendar ipos={filteredIPOs} yearType={yearType} yearValue={yearFilter} />

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MonthlyProfitChart data={categoryData} />
        <CumulativeChart data={monthlyData} ipos={filteredIPOs} />
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CategoryPieChart data={categoryData} ipos={filteredIPOs} />
        <ProfitHeatmap data={heatmapData.cells} fyColumns={heatmapData.fyColumns} yearType={yearType} />
      </div>

      {/* Top/Bottom IPOs */}
      <ProfitLossRanking gains={topGains} losses={bottomLosses} />
    </div>
  );
}
