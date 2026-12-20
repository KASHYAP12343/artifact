import { useMemo } from 'react';
import { cn } from '../../lib/utils';
import { SearchInput } from './SearchInput';
import { CustomSelect } from './CustomSelect';
import type { IPOFilters } from '../../types';

interface FilterBarProps {
  filters: IPOFilters;
  onFilterChange: (filters: Partial<IPOFilters>) => void;
  fyOptions: string[];
}

const MONTHS = [
  { name: 'Jan', color: 'bg-cyan-500' },
  { name: 'Feb', color: 'bg-indigo-500' },
  { name: 'Mar', color: 'bg-fuchsia-500' },
  { name: 'Apr', color: 'bg-pink-400' },
  { name: 'May', color: 'bg-red-500' },
  { name: 'Jun', color: 'bg-orange-500' },
  { name: 'Jul', color: 'bg-orange-400' },
  { name: 'Aug', color: 'bg-yellow-400' },
  { name: 'Sep', color: 'bg-lime-500' },
  { name: 'Oct', color: 'bg-green-500' },
  { name: 'Nov', color: 'bg-teal-500' },
  { name: 'Dec', color: 'bg-sky-400' },
];

const CATEGORIES = ['all', 'RETAIL', 'SHNI', 'BHNI', 'SME'] as const;
const PROFIT_FILTERS = [
  { value: 'all' as const, label: 'All' },
  { value: 'profit' as const, label: 'Profit' },
  { value: 'loss' as const, label: 'Loss' },
];

export function FilterBar({ filters, onFilterChange, fyOptions }: FilterBarProps) {
  const yearType: 'FY' | 'CY' = filters.yearType ?? 'FY';
  const fyColors = ['bg-chart-gold', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'];
  const fySelectOptions = useMemo(() => [
    { value: 'all', label: `All ${yearType}`, buttonLabel: yearType, color: 'bg-chart-6' },
    ...fyOptions.map((fy, idx) => ({ value: fy, label: fy, color: fyColors[idx % fyColors.length] })),
  ], [fyOptions, yearType]);

  const handleYearTypeChange = (nextType: 'FY' | 'CY') => {
    if (nextType === yearType) return;
    let nextYear = filters.fy;
    if (nextYear !== 'all') {
      if (nextType === 'FY') {
        const match = nextYear.match(/CY(\d{2})/);
        nextYear = match && match[1] ? `FY${parseInt(match[1], 10) + 1}` : nextYear.replace('CY', 'FY');
      } else {
        const match = nextYear.match(/FY(\d{2})/);
        nextYear = match && match[1] ? `CY${parseInt(match[1], 10) - 1}` : nextYear.replace('FY', 'CY');
      }
    }
    onFilterChange({ yearType: nextType, fy: nextYear });
  };

  const monthSelectOptions = useMemo(() => [
    { value: 'all', label: 'All Months', buttonLabel: 'Month', color: 'bg-chart-6' },
    ...MONTHS.map((m) => ({ value: m.name, label: m.name, color: m.color })),
  ], []);

  const typeSelectOptions = useMemo(() => [
    { value: 'all', label: 'All Types', buttonLabel: 'IPO Type', color: 'bg-chart-6' },
    { value: 'Mainboard', label: 'Mainboard', color: 'bg-gold' },
    { value: 'SME', label: 'SME', color: 'bg-chart-3' },
  ], []);

  const accountSelectOptions = useMemo(() => [
    { value: 'all', label: 'All Accounts', buttonLabel: 'Account', color: 'bg-chart-6' },
    { value: 'first5', label: 'Personal 5', color: 'bg-chart-4' },
    { value: 'thirdParty', label: '3rd Party', color: 'bg-chart-5' },
  ], []);

  return (
    <div className="w-full bg-surface rounded-xl border border-border p-3 sm:p-4 space-y-3">
      {/* Row 1: Search + FY/CY + 3 Dropdowns in ONE responsive grid */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-[1.35fr_1.45fr_repeat(3,minmax(0,1fr))] w-full">
        {/* Search input: full width on mobile/tablet, 1st col on lg */}
        <div className="col-span-2 lg:col-span-1 min-w-0">
          <SearchInput
            value={filters.search}
            onChange={(v) => onFilterChange({ search: v })}
            placeholder="Search IPO..."
            id="ipo-search"
          />
        </div>

        {/* Dropdown 1: FY / CY Toggle + Year Select */}
        <div className="col-span-2 sm:col-span-1 min-w-0 flex items-center gap-2">
          <div className="flex bg-surface-2 rounded-lg p-1 border border-border shrink-0">
            <button
              type="button"
              onClick={() => handleYearTypeChange('FY')}
              className={cn(
                'px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer',
                yearType === 'FY' ? 'bg-surface text-text shadow-sm' : 'text-text-dim hover:text-text',
              )}
            >
              FY
            </button>
            <button
              type="button"
              onClick={() => handleYearTypeChange('CY')}
              className={cn(
                'px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer',
                yearType === 'CY' ? 'bg-surface text-text shadow-sm' : 'text-text-dim hover:text-text',
              )}
            >
              CY
            </button>
          </div>
          <div className="flex-1 min-w-0">
            <CustomSelect
              id="filter-fy"
              value={filters.fy}
              onChange={(val) => onFilterChange({ fy: val })}
              options={fySelectOptions}
              placeholder={yearType}
            />
          </div>
        </div>

        {/* Dropdown 2: Month */}
        <div className="col-span-1 min-w-0">
          <CustomSelect
            id="filter-month"
            value={filters.month}
            onChange={(val) => onFilterChange({ month: val })}
            options={monthSelectOptions}
            placeholder="Month"
          />
        </div>

        {/* Dropdown 3: IPO Type */}
        <div className="col-span-1 min-w-0">
          <CustomSelect
            id="filter-type"
            value={filters.ipoType}
            onChange={(val) => onFilterChange({ ipoType: val as any })}
            options={typeSelectOptions}
            placeholder="IPO Type"
          />
        </div>

        {/* Dropdown 4: Account */}
        <div className="col-span-1 min-w-0">
          <CustomSelect
            id="filter-account-group"
            value={filters.accountGroup}
            onChange={(val) => onFilterChange({ accountGroup: val as any })}
            options={accountSelectOptions}
            placeholder="Account"
          />
        </div>
      </div>

      {/* Row 2: Two Segmented Toggles */}
      <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between w-full">
        {/* Left group: Category */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0">
          <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-text-dim shrink-0">
            Category
          </span>
          <div className="max-w-full overflow-x-auto scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-0.5">
            <div
              role="group"
              aria-label="Category"
              className="inline-flex rounded-lg bg-surface-2 dark:bg-base p-1 gap-0.5 border border-border/50 shrink-0"
            >
              {CATEGORIES.map((cat) => {
                const isSelected = filters.category === cat;
                const label = cat === 'all' ? 'All' : cat === 'RETAIL' ? 'Retail' : cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onFilterChange({ category: cat })}
                    aria-pressed={isSelected}
                    className={cn(
                      'px-3 py-1.5 text-xs rounded-md whitespace-nowrap font-medium transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
                      isSelected
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white shadow-sm'
                        : 'text-text-dim hover:text-text hover:bg-border/30'
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right group: Result */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0">
          <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-text-dim shrink-0">
            Result
          </span>
          <div className="max-w-full overflow-x-auto scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-0.5">
            <div
              role="group"
              aria-label="Result"
              className="inline-flex rounded-lg bg-surface-2 dark:bg-base p-1 gap-0.5 border border-border/50 shrink-0"
            >
              {PROFIT_FILTERS.map((pf) => {
                const isSelected = filters.profitFilter === pf.value;
                return (
                  <button
                    key={pf.value}
                    type="button"
                    onClick={() => onFilterChange({ profitFilter: pf.value })}
                    aria-pressed={isSelected}
                    className={cn(
                      'px-3 py-1.5 text-xs rounded-md whitespace-nowrap font-medium transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
                      isSelected
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white shadow-sm'
                        : 'text-text-dim hover:text-text hover:bg-border/30'
                    )}
                  >
                    {pf.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
