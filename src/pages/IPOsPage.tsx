import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Download } from 'lucide-react';
import { useIPOs } from '../hooks/useIPOs';
import { useAppStore } from '../store/useAppStore';
import { IPOTable } from '../components/ipos/IPOTable';
import { AddIPOModal } from '../components/ipos/AddIPOModal';
import { IPODetailDrawer } from '../components/ipos/IPODetailDrawer';
import { FilterBar } from '../components/ui/FilterBar';
import { Button } from '../components/ui/Button';
import { getUniqueFYs, getUniqueCYs, calculateCY, formatINR, cn } from '../lib/utils';
import { exportIPOsToPDF } from '../lib/pdfExport';
import type { IpoWithTotals } from '../types';

export function IPOsPage() {
  const { ipos } = useIPOs();
  const { filters, setFilters, profitsVisible, userRole } = useAppStore();
  const isEditor = userRole === 'editor';
  const navigate = useNavigate();

  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedIPO, setSelectedIPO] = useState<IpoWithTotals | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editIpo, setEditIpo] = useState<IpoWithTotals | null>(null);

  const yearType: 'FY' | 'CY' = filters.yearType ?? 'FY';
  const fyOptions = useMemo(() => {
    if (yearType === 'CY') {
      return getUniqueCYs(ipos.map((i: IpoWithTotals) => calculateCY(new Date(i.listing_date || i.ipo_date))));
    }
    return getUniqueFYs(ipos.map((i: IpoWithTotals) => i.fy));
  }, [ipos, yearType]);

  // Apply local filters (accountGroup is handled by RPC in useIPOs)
  const filteredIPOs = useMemo(() => {
    // Exclude IPOs with zero profit and zero allotments (empty placeholder entries)
    let result = ipos.filter(
      (i) =>
        i.total_profit !== 0 ||
        i.retail_alloted > 0 ||
        i.bhni_alloted > 0 ||
        i.shni_alloted > 0,
    );

    if (filters.fy !== 'all') {
      if (yearType === 'CY') {
        result = result.filter(
          (i) => calculateCY(new Date(i.listing_date || i.ipo_date)) === filters.fy,
        );
      } else {
        result = result.filter((i) => i.fy === filters.fy);
      }
    }

    if (filters.month !== 'all') {
      const MONTH_NAMES = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      result = result.filter((i) => {
        const d = new Date(i.listing_date || i.ipo_date);
        const month = MONTH_NAMES[d.getUTCMonth()];
        return month === filters.month;
      });
    }

    if (filters.category !== 'all') {
      result = result.filter((i) => {
        if (filters.category === 'RETAIL') return i.ipo_type !== 'SME' && i.retail_alloted > 0;
        if (filters.category === 'BHNI') return i.ipo_type !== 'SME' && i.bhni_alloted > 0;
        if (filters.category === 'SHNI') return i.ipo_type !== 'SME' && i.shni_alloted > 0;
        if (filters.category === 'SME') return i.ipo_type === 'SME';
        return true;
      });
    }

    if (filters.ipoType !== 'all') {
      result = result.filter((i) => i.ipo_type === filters.ipoType);
    }

    if (filters.profitFilter === 'profit') {
      result = result.filter((i) => i.total_profit > 0);
    } else if (filters.profitFilter === 'loss') {
      result = result.filter((i) => i.total_profit < 0);
    }

    if (filters.search.trim()) {
      const q = filters.search.toLowerCase();
      result = result.filter((i) => i.name.toLowerCase().includes(q));
    }

    return result;
  }, [ipos, filters]);

  // Cumulative totals
  const cumulativeStats = useMemo(() => {
    let retail = 0;
    let retailApps = 0;
    let shni = 0;
    let bhni = 0;
    let sme = 0;
    filteredIPOs.forEach((ipo) => {
      if (ipo.ipo_type === 'SME') {
        sme += ipo.retail_profit || 0;
      } else {
        retail += ipo.retail_profit || 0;
        retailApps += ipo.retail_alloted || 0;
        shni += ipo.shni_profit || 0;
        bhni += ipo.bhni_profit || 0;
      }
    });
    return { retail, retailApps, shni, bhni, sme, total: retail + shni + bhni + sme };
  }, [filteredIPOs]);

  const handleRowClick = (ipo: IpoWithTotals) => {
    if (!profitsVisible) {
      useAppStore.getState().addToast('Please enter your 4-digit PIN to unlock.', 'error');
      return;
    }
    setSelectedIPO(ipo);
    setDrawerOpen(true);
  };

  const handleEditFromDrawer = (ipo: IpoWithTotals) => {
    if ((ipo as any).entry_mode === 'bids') {
      setDrawerOpen(false);
      navigate(`/bids/${ipo.id}`);
      return;
    }
    if (!profitsVisible) {
      useAppStore.getState().addToast('Please enter your 4-digit PIN to unlock editing.', 'error');
      return;
    }
    setDrawerOpen(false);
    setEditIpo(ipo);
    setShowAddModal(true);
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5 w-full">
      {/* 1. Page Header */}
      <div className="flex items-center justify-between gap-3 w-full">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-serif font-bold text-text truncate">
            IPOs
          </h1>
          <p className="text-xs sm:text-sm text-text-dim mt-0.5">
            {filteredIPOs.length} of {ipos.length} IPOs shown
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            onClick={() => exportIPOsToPDF(filteredIPOs, filters.category, profitsVisible)}
            className="h-9 px-3 text-xs sm:text-sm rounded-lg border border-border"
          >
            <Download size={15} className="sm:mr-1.5" />
            <span className="hidden sm:inline">PDF</span>
          </Button>
          {isEditor && (
            <Button
              onClick={() => { 
                if (!profitsVisible) {
                  useAppStore.getState().addToast('Please enter your 4-digit PIN to unlock editing.', 'error');
                  return;
                }
                setEditIpo(null); 
                setShowAddModal(true); 
              }}
              className="h-9 px-3 text-xs sm:text-sm rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
            >
              <Plus size={15} className="mr-1" />
              Add IPO
            </Button>
          )}
        </div>
      </div>

      {/* 2. P&L Stat Tiles (Replaces long inline text & mobile carousel) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 w-full">
        {/* Retail P&L */}
        <div className="rounded-lg bg-surface border border-border px-3 py-2 min-w-0 flex flex-col justify-center">
          <span className="text-xs text-text-dim truncate">Retail P&amp;L</span>
          <span
            className={cn(
              'text-sm font-medium min-w-0 truncate mt-0.5',
              profitsVisible ? (cumulativeStats.retail >= 0 ? 'text-profit' : 'text-loss') : 'text-text'
            )}
          >
            {profitsVisible ? formatINR(cumulativeStats.retail) : '₹******'}
          </span>
        </div>

        {/* SHNI P&L */}
        <div className="rounded-lg bg-surface border border-border px-3 py-2 min-w-0 flex flex-col justify-center">
          <span className="text-xs text-text-dim truncate">SHNI P&amp;L</span>
          <span
            className={cn(
              'text-sm font-medium min-w-0 truncate mt-0.5',
              profitsVisible ? (cumulativeStats.shni >= 0 ? 'text-profit' : 'text-loss') : 'text-text'
            )}
          >
            {profitsVisible ? formatINR(cumulativeStats.shni) : '₹******'}
          </span>
        </div>

        {/* BHNI P&L */}
        <div className="rounded-lg bg-surface border border-border px-3 py-2 min-w-0 flex flex-col justify-center">
          <span className="text-xs text-text-dim truncate">BHNI P&amp;L</span>
          <span
            className={cn(
              'text-sm font-medium min-w-0 truncate mt-0.5',
              profitsVisible ? (cumulativeStats.bhni >= 0 ? 'text-profit' : 'text-loss') : 'text-text'
            )}
          >
            {profitsVisible ? formatINR(cumulativeStats.bhni) : '₹******'}
          </span>
        </div>

        {/* SME P&L */}
        <div className="rounded-lg bg-surface border border-border px-3 py-2 min-w-0 flex flex-col justify-center">
          <span className="text-xs text-text-dim truncate">SME P&amp;L</span>
          <span
            className={cn(
              'text-sm font-medium min-w-0 truncate mt-0.5',
              profitsVisible ? (cumulativeStats.sme >= 0 ? 'text-profit' : 'text-loss') : 'text-text'
            )}
          >
            {profitsVisible ? formatINR(cumulativeStats.sme) : '₹******'}
          </span>
        </div>

        {/* Total P&L (spans both columns on mobile, 1 col on sm+) */}
        <div className="col-span-2 sm:col-span-1 rounded-lg bg-surface border border-border px-3 py-2 min-w-0 flex flex-col justify-center">
          <span className="text-xs text-text-dim truncate">Total P&amp;L</span>
          <span
            className={cn(
              'text-sm font-semibold min-w-0 truncate mt-0.5',
              profitsVisible ? (cumulativeStats.total >= 0 ? 'text-profit' : 'text-loss') : 'text-text'
            )}
          >
            {profitsVisible ? formatINR(cumulativeStats.total) : '₹******'}
          </span>
        </div>
      </div>

      {/* 3. Filter Bar Card */}
      <FilterBar
        filters={filters}
        onFilterChange={setFilters}
        fyOptions={fyOptions}
      />

      {/* Table */}
      <IPOTable
        data={filteredIPOs}
        isEditor={isEditor}
        onRowClick={handleRowClick}
        activeCategory={filters.category}
        yearType={yearType}
      />

      {/* Detail drawer */}
      <IPODetailDrawer
        ipo={selectedIPO}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        isEditor={isEditor}
        onEdit={handleEditFromDrawer}
      />

      {/* Add/Edit IPO modal */}
      <AddIPOModal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditIpo(null);
        }}
        editIpo={editIpo}
      />
    </div>
  );
}
