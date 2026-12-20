import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  type SortingState,
  type ColumnDef,
  flexRender,
} from '@tanstack/react-table';
import { formatINR, formatDate, calculateCY, cn } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { Badge } from '../ui/Badge';
import { SortableHeader } from '../ui/SortableHeader';
import type { IpoWithTotals, SortDirection } from '../../types';

interface IPOTableProps {
  data: IpoWithTotals[];
  isEditor: boolean;
  onRowClick: (ipo: IpoWithTotals) => void;
  activeCategory?: string; // 'all' | 'RETAIL' | 'BHNI' | 'SHNI' | 'SME'
  yearType?: 'FY' | 'CY';
}

export function IPOTable({ data, isEditor, onRowClick, activeCategory = 'all', yearType = 'FY' }: IPOTableProps) {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'listing_date', desc: true }]);

  const showRetail = activeCategory === 'all' || activeCategory === 'RETAIL';
  const showSHNI = activeCategory === 'all' || activeCategory === 'SHNI';
  const showBHNI = activeCategory === 'all' || activeCategory === 'BHNI';
  const showSME = activeCategory === 'all' || activeCategory === 'SME';

  const columns = useMemo<ColumnDef<IpoWithTotals>[]>(() => {
    const cols: ColumnDef<IpoWithTotals>[] = [
      {
        accessorKey: 'name',
        header: ({ column }) => (
          <SortableHeader
            label="IPO Name"
            sortDirection={column.getIsSorted() as SortDirection}
            onSort={() => column.toggleSorting(undefined, false)}
          />
        ),
        cell: ({ getValue }) => (
          <span className="text-sm font-medium text-text">
            {getValue<string>()}
          </span>
        ),
      },
      {
        id: 'listing_date',
        accessorFn: (row) => row.listing_date || row.ipo_date,
        sortingFn: 'datetime',
        header: ({ column }) => (
          <SortableHeader
            label="Listing Date"
            sortDirection={column.getIsSorted() as SortDirection}
            onSort={() => column.toggleSorting(undefined, false)}
          />
        ),
        cell: ({ getValue }) => (
          <span className="text-sm text-text-dim">
            {formatDate(getValue<string>())}
          </span>
        ),
      },
      {
        id: 'fy',
        accessorFn: (row) =>
          yearType === 'CY'
            ? calculateCY(new Date(row.listing_date || row.ipo_date))
            : row.fy,
        header: ({ column }) => (
          <SortableHeader
            label={yearType}
            sortDirection={column.getIsSorted() as SortDirection}
            onSort={() => column.toggleSorting(undefined, false)}
          />
        ),
        cell: ({ getValue }) => <Badge variant="default">{getValue<string>()}</Badge>,
      },
    ];

    // Retail columns — order: Retail, SHNI, BHNI, SME
    if (showRetail) {
      cols.push(
        {
          id: 'retail_alloted',
          accessorFn: (row) => row.ipo_type === 'SME' ? null : row.retail_alloted,
          header: ({ column }) => (
            <SortableHeader
              label="Retail #"
              sortDirection={column.getIsSorted() as SortDirection}
              onSort={() => column.toggleSorting(undefined, false)}
            />
          ),
          cell: ({ row }) => {
            if (row.original.ipo_type === 'SME' || row.original.retail_alloted === 0) {
              return <span className="text-text-dim text-text text-center block"></span>;
            }
            return (
              <span className="text-sm text-text-dim text-center block">
                {row.original.retail_alloted}
              </span>
            );
          },
        },
        {
          id: 'retail_profit',
          accessorFn: (row) => row.ipo_type === 'SME' ? null : row.retail_profit,
          header: ({ column }) => (
            <SortableHeader
              label="Retail P&L"
              sortDirection={column.getIsSorted() as SortDirection}
              onSort={() => column.toggleSorting(undefined, false)}
            />
          ),
          cell: ({ row }) => {
            if (row.original.ipo_type === 'SME' || row.original.retail_profit === 0) {
              return <span className="text-text-dim text-right block"></span>;
            }
            const v = row.original.retail_profit;
            return (
              <span
                className={cn(
                  'text-sm font-medium block text-right',
                  v >= 0 ? 'text-profit' : 'text-loss',
                )}
              >
                {profitsVisible ? (v < 0 ? `▼ ${formatINR(Math.abs(v))}` : `▲ ${formatINR(v)}`) : '₹******'}
              </span>
            );
          },
        },
      );
    }

    // SHNI columns
    if (showSHNI) {
      cols.push(
        {
          accessorKey: 'shni_alloted',
          header: ({ column }) => (
            <SortableHeader
              label="SHNI #"
              sortDirection={column.getIsSorted() as SortDirection}
              onSort={() => column.toggleSorting(undefined, false)}
            />
          ),
          cell: ({ row, getValue }) => {
            const val = getValue<number>();
            if (row.original.ipo_type === 'SME' || val === 0) {
              return <span className="text-text-dim text-text text-center block"></span>;
            }
            return (
              <span className="text-sm text-text-dim text-center block">
                {val}
              </span>
            );
          },
        },
        {
          accessorKey: 'shni_profit',
          header: ({ column }) => (
            <SortableHeader
              label="SHNI P&L"
              sortDirection={column.getIsSorted() as SortDirection}
              onSort={() => column.toggleSorting(undefined, false)}
            />
          ),
          cell: ({ row, getValue }) => {
            const v = getValue<number>();
            if (row.original.ipo_type === 'SME' || v === 0) {
              return <span className="text-text-dim text-right block"></span>;
            }
            return (
              <span
                className={cn(
                  'text-sm font-medium block text-right',
                  v >= 0 ? 'text-profit' : 'text-loss',
                )}
              >
                {profitsVisible ? (v < 0 ? `▼ ${formatINR(Math.abs(v))}` : `▲ ${formatINR(v)}`) : '₹******'}
              </span>
            );
          },
        },
      );
    }

    // BHNI columns
    if (showBHNI) {
      cols.push(
        {
          accessorKey: 'bhni_alloted',
          header: ({ column }) => (
            <SortableHeader
              label="BHNI #"
              sortDirection={column.getIsSorted() as SortDirection}
              onSort={() => column.toggleSorting(undefined, false)}
            />
          ),
          cell: ({ row, getValue }) => {
            const val = getValue<number>();
            if (row.original.ipo_type === 'SME' || val === 0) {
              return <span className="text-text-dim text-text text-center block"></span>;
            }
            return (
              <span className="text-sm text-text-dim text-center block">
                {val}
              </span>
            );
          },
        },
        {
          accessorKey: 'bhni_profit',
          header: ({ column }) => (
            <SortableHeader
              label="BHNI P&L"
              sortDirection={column.getIsSorted() as SortDirection}
              onSort={() => column.toggleSorting(undefined, false)}
            />
          ),
          cell: ({ row, getValue }) => {
            const v = getValue<number>();
            if (row.original.ipo_type === 'SME' || v === 0) {
              return <span className="text-text-dim text-right block"></span>;
            }
            return (
              <span
                className={cn(
                  'text-sm font-medium block text-right',
                  v >= 0 ? 'text-profit' : 'text-loss',
                )}
              >
                {profitsVisible ? (v < 0 ? `▼ ${formatINR(Math.abs(v))}` : `▲ ${formatINR(v)}`) : '₹******'}
              </span>
            );
          },
        },
      );
    }

    // SME columns
    if (showSME) {
      cols.push(
        {
          id: 'sme_alloted',
          accessorFn: (row) => row.ipo_type === 'SME' ? row.retail_alloted : null,
          header: ({ column }) => (
            <SortableHeader
              label="SME #"
              sortDirection={column.getIsSorted() as SortDirection}
              onSort={() => column.toggleSorting(undefined, false)}
            />
          ),
          cell: ({ row }) => {
            if (row.original.ipo_type !== 'SME' || row.original.retail_alloted === 0) {
              return <span className="text-text-dim text-text text-center block"></span>;
            }
            return (
              <span className="text-sm text-text-dim text-center block">
                {row.original.retail_alloted}
              </span>
            );
          },
        },
        {
          id: 'sme_profit',
          accessorFn: (row) => row.ipo_type === 'SME' ? row.retail_profit : null,
          header: ({ column }) => (
            <SortableHeader
              label="SME P&L"
              sortDirection={column.getIsSorted() as SortDirection}
              onSort={() => column.toggleSorting(undefined, false)}
            />
          ),
          cell: ({ row }) => {
            if (row.original.ipo_type !== 'SME' || row.original.retail_profit === 0) {
              return <span className="text-text-dim text-right block"></span>;
            }
            const v = row.original.retail_profit;
            return (
              <span
                className={cn(
                  'text-sm font-medium block text-right',
                  v >= 0 ? 'text-profit' : 'text-loss',
                )}
              >
                {profitsVisible ? (v < 0 ? `▼ ${formatINR(Math.abs(v))}` : `▲ ${formatINR(v)}`) : '₹******'}
              </span>
            );
          },
        },
      );
    }

    // Total P&L column — only shown if activeCategory is 'all'
    if (activeCategory === 'all') {
      cols.push({
        accessorKey: 'total_profit',
        header: ({ column }) => (
          <SortableHeader
            label="Total P&L"
            sortDirection={column.getIsSorted() as SortDirection}
            onSort={() => column.toggleSorting(undefined, false)}
          />
        ),
        cell: ({ getValue }) => {
          const v = getValue<number>();
          return (
            <span
              className={cn(
                'text-sm font-bold block text-right',
                v >= 0 ? 'text-profit' : 'text-loss',
              )}
            >
              {profitsVisible ? (v < 0 ? `▼ ${formatINR(Math.abs(v))}` : `▲ ${formatINR(v)}`) : '₹******'}
            </span>
          );
        },
      });
    }

    return cols;
  }, [showRetail, showSHNI, showBHNI, showSME, activeCategory, profitsVisible, yearType]);

  // Suppress the unused variable warning — isEditor is used for conditional rendering context
  void isEditor;

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    enableMultiSort: false,
  });

  if (data.length === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border p-12 text-center">
        <p className="text-text-dim text-sm mb-2">
          No IPOs found
        </p>
        <p className="text-text-dim/80 text-xs">
          Add your first IPO to get started
        </p>
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-xl border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr
                key={headerGroup.id}
                className="bg-base border-b border-border"
              >
                {headerGroup.headers.map((header) => {
                  const isNameCol = header.column.id === 'name';
                  const isNumberCol = header.column.id.includes('_alloted') || header.column.id.includes('_profit');
                  return (
                    <th 
                      key={header.id} 
                      className={cn(
                        "px-4 py-3 text-left transition-all text-text",
                        isNameCol && "sticky left-0 z-20 bg-base/95 backdrop-blur-md border-r border-border shadow-[inset_0_-1px_0_var(--border)]",
                        isNameCol && (activeCategory !== 'all' 
                          ? "min-w-[160px] w-[160px] sm:min-w-[240px] sm:w-[240px] md:min-w-[320px] md:w-[320px]" 
                          : "min-w-[160px] w-[160px] sm:min-w-[200px] sm:w-[200px] md:min-w-[240px] md:w-[240px]"),
                        isNumberCol && "min-w-[110px] w-[110px]"
                      )}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => onRowClick(row.original)}
                className={cn(
                  'group cursor-pointer transition-smooth border-b border-border',
                  row.original.total_profit >= 0
                    ? 'row-profit hover:bg-profit-bg'
                    : 'row-loss hover:bg-loss-bg',
                )}
              >
                {row.getVisibleCells().map((cell) => {
                  const isNameCol = cell.column.id === 'name';
                  const isNumberCol = cell.column.id.includes('_alloted') || cell.column.id.includes('_profit');
                  const isProfit = row.original.total_profit >= 0;
                  return (
                    <td 
                      key={cell.id} 
                      className={cn(
                        "px-4 py-3 transition-all",
                        isNameCol && "sticky left-0 z-10 bg-surface/90 backdrop-blur-md border-r border-border shadow-[inset_0_-1px_0_var(--border)]",
                        isNameCol && (activeCategory !== 'all' 
                          ? "min-w-[160px] w-[160px] sm:min-w-[240px] sm:w-[240px] md:min-w-[320px] md:w-[320px]" 
                          : "min-w-[160px] w-[160px] sm:min-w-[200px] sm:w-[200px] md:min-w-[240px] md:w-[240px]"),
                        isNameCol && (isProfit
                          ? "group-hover:bg-profit-bg"
                          : "group-hover:bg-loss-bg"
                        ),
                        isNumberCol && "min-w-[110px] w-[110px]"
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
