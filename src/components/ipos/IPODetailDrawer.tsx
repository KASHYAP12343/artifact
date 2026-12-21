import { useState, useEffect, useMemo } from 'react';
import { X, Edit2, Trash2 } from 'lucide-react';
import { formatINR, formatDate, cn } from '../../lib/utils';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { useIPOs } from '../../hooks/useIPOs';
import { useAppStore } from '../../store/useAppStore';
import { ipoQueries } from '../../lib/ipoQueries';
import { fetchBidsWithOwner, type BidWithOwner } from '../../lib/bidQueries';
import type { IpoWithTotals, AllotmentWithPerson } from '../../types';

interface IPODetailDrawerProps {
  ipo: IpoWithTotals | null;
  isOpen: boolean;
  onClose: () => void;
  isEditor: boolean;
  onEdit?: (ipo: IpoWithTotals) => void;
}

export function IPODetailDrawer({ ipo, isOpen, onClose, isEditor, onEdit }: IPODetailDrawerProps) {
  const profitsVisible = useAppStore((state) => state.profitsVisible);
  const activeAccountFilter = useAppStore((state) => state.filters.accountGroup) as 'all' | 'first5' | 'thirdParty';
  const { deleteIPO } = useIPOs();

  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [allotmentRows, setAllotmentRows] = useState<AllotmentWithPerson[]>([]);
  const [bidRows, setBidRows] = useState<BidWithOwner[]>([]);
  const [isLoadingRows, setIsLoadingRows] = useState(false);
  const [accountFilter, setAccountFilter] = useState<'all' | 'first5' | 'thirdParty'>('all');

  // Sync drawer account filter with global filter when drawer opens
  useEffect(() => {
    if (isOpen) {
      setAccountFilter(activeAccountFilter || 'all');
    }
  }, [isOpen, activeAccountFilter]);

  // Load allotment rows and bid-mode account rows when drawer opens
  useEffect(() => {
    if (isOpen && ipo) {
      setIsLoadingRows(true);
      Promise.all([
        ipoQueries.getIpoAllotments(ipo.id),
        fetchBidsWithOwner(ipo.id).catch(() => [] as BidWithOwner[]),
      ])
        .then(([rows, bids]) => {
          setAllotmentRows(rows);
          setBidRows(bids);
        })
        .catch(err => console.error('Failed to load allotments:', err))
        .finally(() => setIsLoadingRows(false));
    } else {
      setAllotmentRows([]);
      setBidRows([]);
    }
  }, [isOpen, ipo]);

  const isBidBased = bidRows.length > 0;
  const activeBidRows = useMemo(
    () => bidRows.filter((b) => b.allotted === true || b.profit !== 0),
    [bidRows],
  );

  const displayedBids = useMemo(() => {
    const filtered =
      accountFilter === 'first5'
        ? activeBidRows.filter((b) => b.is_personal)
        : accountFilter === 'thirdParty'
          ? activeBidRows.filter((b) => !b.is_personal)
          : activeBidRows;
    return [...filtered].sort(
      (a, b) => b.profit - a.profit || a.account_name.localeCompare(b.account_name),
    );
  }, [activeBidRows, accountFilter]);

  const isThirdParty = (person: string) => person.trim().toLowerCase() === '3rd party';

  // Filter allotment rows based on active tab in drawer (for legacy IPOs)
  const displayedRows = useMemo(() => {
    const filtered =
      accountFilter === 'first5'
        ? allotmentRows.filter((r) => !isThirdParty(r.person))
        : accountFilter === 'thirdParty'
          ? allotmentRows.filter((r) => isThirdParty(r.person))
          : allotmentRows;
    return [...filtered].sort((a, b) => (Number(b.profit) || 0) - (Number(a.profit) || 0));
  }, [allotmentRows, accountFilter]);

  // Dynamically compute category summaries from displayedBids (if bid-mode) or displayedRows (legacy)
  const categorySummary = useMemo(() => {
    if (isBidBased) {
      let rAll = 0, rProf = 0, bAll = 0, bProf = 0, sAll = 0, sProf = 0;
      displayedBids.forEach((b) => {
        const cat = ipo?.ipo_type === 'SME' ? 'RETAIL' : b.category;
        const allotted = b.allotted === true ? 1 : 0;
        const profit = Number(b.profit) || 0;

        if (cat === 'RETAIL') {
          rAll += allotted;
          rProf += profit;
        } else if (cat === 'BHNI') {
          bAll += allotted;
          bProf += profit;
        } else if (cat === 'SHNI') {
          sAll += allotted;
          sProf += profit;
        }
      });
      return {
        retailAlloted: rAll,
        retailProfit: rProf,
        bhniAlloted: bAll,
        bhniProfit: bProf,
        shniAlloted: sAll,
        shniProfit: sProf,
        totalProfit: rProf + bProf + sProf,
      };
    }

    if (allotmentRows.length > 0) {
      let rAll = 0, rProf = 0, bAll = 0, bProf = 0, sAll = 0, sProf = 0;
      displayedRows.forEach((r) => {
        const cat = ipo?.ipo_type === 'SME' ? 'RETAIL' : r.category;
        const allotted = Number(r.allotted) || 0;
        const profit = Number(r.profit) || 0;

        if (cat === 'RETAIL') {
          rAll += allotted;
          rProf += profit;
        } else if (cat === 'BHNI') {
          bAll += allotted;
          bProf += profit;
        } else if (cat === 'SHNI') {
          sAll += allotted;
          sProf += profit;
        }
      });
      return {
        retailAlloted: rAll,
        retailProfit: rProf,
        bhniAlloted: bAll,
        bhniProfit: bProf,
        shniAlloted: sAll,
        shniProfit: sProf,
        totalProfit: rProf + bProf + sProf,
      };
    }

    return {
      retailAlloted: ipo?.retail_alloted || 0,
      retailProfit: ipo?.retail_profit || 0,
      bhniAlloted: ipo?.bhni_alloted || 0,
      bhniProfit: ipo?.bhni_profit || 0,
      shniAlloted: ipo?.shni_alloted || 0,
      shniProfit: ipo?.shni_profit || 0,
      totalProfit: ipo?.total_profit || 0,
    };
  }, [isBidBased, displayedBids, allotmentRows, displayedRows, ipo]);

  if (!isOpen || !ipo) return null;

  const handleDelete = async () => {
    setShowDeleteConfirm(false);
    setIsDeleting(true);
    const success = await deleteIPO(ipo.id);
    setIsDeleting(false);
    if (success) {
      onClose();
    }
  };

  const grandTotal = categorySummary.totalProfit;

  const getPersonColor = (name: string) => {
    switch (name) {
      case 'Kashyap': return 'bg-chart-2/10 text-chart-2';
      case 'Vansh': return 'bg-chart-5/10 text-chart-5';
      case 'Ronak': return 'bg-chart-4/10 text-chart-4';
      case 'Samit': return 'bg-chart-3/10 text-chart-3';
      case 'Samit HUF': return 'bg-gold/10 text-gold-dark';
      case '3rd Party': return 'bg-chart-6/10 text-chart-6';
      default: return 'bg-surface-2 text-text border border-border';
    }
  };

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case 'RETAIL': return 'bg-chart-2/10 border-chart-2/30';
      case 'BHNI': return 'bg-chart-4/10 border-chart-4/30';
      case 'SHNI': return 'bg-chart-3/10 border-chart-3/30';
      default: return 'bg-surface-2 border-border';
    }
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-40 bg-[#16231B]/30 dark:bg-[#050B08]/80 modal-overlay-enter"
        onClick={onClose}
      />

      {/* Drawer */}
      <div 
        className="fixed right-0 top-0 bottom-0 z-[200] w-full max-w-lg bg-surface shadow-2xl drawer-enter overflow-hidden flex flex-col"
        style={{ backgroundColor: 'var(--surface)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex-1 min-w-0 pr-4">
            <h2 className="text-lg font-serif font-bold text-text truncate">
              {ipo.name}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="default">{ipo.fy}</Badge>
              <span className="text-xs text-text-dim">
                {formatDate(ipo.listing_date || ipo.ipo_date)}
              </span>
              {ipo.ipo_type === 'SME' && <Badge variant="default" className="bg-profit-bg text-profit border-profit/30">SME</Badge>}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {isEditor && (
              <>
                <Button variant="ghost" size="sm" onClick={() => onEdit?.(ipo)}>
                  <Edit2 size={14} />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(true)} isLoading={isDeleting}>
                  <Trash2 size={14} className="text-loss hover:text-loss/80" />
                </Button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-text-dim hover:text-text hover:bg-base transition-smooth cursor-pointer"
              aria-label="Close drawer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Account Group Filter Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-base rounded-xl border border-border text-xs">
            {(['all', 'first5', 'thirdParty'] as const).map((key) => {
              const label = key === 'all' ? 'All Accounts' : key === 'first5' ? 'Personal' : '3rd Party';
              const isActive = accountFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAccountFilter(key)}
                  className={cn(
                    'flex-1 py-1.5 px-2 rounded-lg font-medium transition text-center cursor-pointer',
                    isActive
                      ? 'bg-surface text-text shadow-xs border border-border font-semibold'
                      : 'text-text-dim hover:text-text hover:bg-surface/50',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Category Summary Cards */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-text-dim uppercase tracking-wider">Category Summary</h3>
            {ipo.ipo_type === 'SME' ? (
              /* SME Category Card */
              <div className="border border-profit/30 bg-profit-bg rounded-xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-sm font-semibold text-text block">SME</span>
                  <span className="text-xs text-text-dim">{categorySummary.retailAlloted} Allotted Applications</span>
                </div>
                <span className={cn("text-base font-bold", categorySummary.retailProfit >= 0 ? "text-profit" : "text-loss")}>
                  {profitsVisible ? (categorySummary.retailProfit < 0 ? `▼ ${formatINR(Math.abs(categorySummary.retailProfit))}` : `▲ ${formatINR(categorySummary.retailProfit)}`) : '₹******'}
                </span>
              </div>
            ) : (
              /* Mainboard Category Cards */
              <>
                {/* Retail */}
                <div className="border border-chart-2/20 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-text block">Retail</span>
                    <span className="text-xs text-text-dim">{categorySummary.retailAlloted} Allotted Applications</span>
                  </div>
                  <span className={cn("text-base font-bold", categorySummary.retailProfit >= 0 ? "text-profit" : "text-loss")}>
                    {profitsVisible ? (categorySummary.retailProfit < 0 ? `▼ ${formatINR(Math.abs(categorySummary.retailProfit))}` : `▲ ${formatINR(categorySummary.retailProfit)}`) : '₹******'}
                  </span>
                </div>
                {/* BHNI */}
                <div className="border border-chart-4/20 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-text block">BHNI</span>
                    <span className="text-xs text-text-dim">{categorySummary.bhniAlloted} Allotted Applications</span>
                  </div>
                  <span className={cn("text-base font-bold", categorySummary.bhniProfit >= 0 ? "text-profit" : "text-loss")}>
                    {profitsVisible ? (categorySummary.bhniProfit < 0 ? `▼ ${formatINR(Math.abs(categorySummary.bhniProfit))}` : `▲ ${formatINR(categorySummary.bhniProfit)}`) : '₹******'}
                  </span>
                </div>
                {/* SHNI */}
                <div className="border border-chart-3/20 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-text block">SHNI</span>
                    <span className="text-xs text-text-dim">{categorySummary.shniAlloted} Allotted Applications</span>
                  </div>
                  <span className={cn("text-base font-bold", categorySummary.shniProfit >= 0 ? "text-profit" : "text-loss")}>
                    {profitsVisible ? (categorySummary.shniProfit < 0 ? `▼ ${formatINR(Math.abs(categorySummary.shniProfit))}` : `▲ ${formatINR(categorySummary.shniProfit)}`) : '₹******'}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Allotment Breakdown by Account (Bid-mode) or Person (Legacy) */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-text-dim uppercase tracking-wider">
              {isBidBased ? 'Account Breakdown' : 'Person Breakdown'}
            </h3>
            {isLoadingRows ? (
              <div className="flex items-center justify-center py-6 text-text-dim text-xs">Loading allotments...</div>
            ) : isBidBased ? (
              displayedBids.length === 0 ? (
                <div className="flex items-center justify-center py-6 text-text-dim text-xs">
                  {activeBidRows.length === 0
                    ? 'No allotments recorded'
                    : `No allotments recorded for ${accountFilter === 'first5' ? 'Personal' : accountFilter === 'thirdParty' ? '3rd Party' : 'this filter'}`}
                </div>
              ) : (
                <div className="space-y-2">
                  {displayedBids.map((bid) => (
                    <div
                      key={bid.id}
                      className={cn('rounded-xl p-3 border flex items-center justify-between gap-2', getCategoryColor(bid.category))}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-semibold text-text truncate">
                          {bid.account_name}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full',
                            bid.is_personal ? getPersonColor(bid.person_name || '') : 'bg-chart-6/10 text-chart-6',
                          )}
                        >
                          {bid.is_personal ? (bid.person_name || 'Personal') : '3rd Party'}
                        </span>
                        <span className="shrink-0 text-[11px] font-medium text-text-dim">
                          {bid.category}
                        </span>
                      </div>
                      <span className={cn('shrink-0 text-sm font-bold tabular-nums', bid.profit >= 0 ? 'text-profit' : 'text-loss')}>
                        {profitsVisible ? (bid.profit < 0 ? `▼ ${formatINR(Math.abs(bid.profit))}` : `▲ ${formatINR(bid.profit)}`) : '₹******'}
                      </span>
                    </div>
                  ))}
                </div>
              )
            ) : displayedRows.length === 0 ? (
              <div className="flex items-center justify-center py-6 text-text-dim text-xs">
                {allotmentRows.length === 0
                  ? 'No allotments recorded'
                  : `No allotments recorded for ${accountFilter === 'first5' ? 'Personal 5' : accountFilter === 'thirdParty' ? '3rd Party' : 'this filter'}`}
              </div>
            ) : (
              <div className="space-y-2">
                {displayedRows.map((row) => (
                  <div
                    key={row.id}
                    className={cn("rounded-xl p-3 border flex items-center justify-between", getCategoryColor(row.category))}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", getPersonColor(row.person))}>
                        {row.person}
                      </span>
                      <span className="text-xs font-medium text-text-dim">{row.category}</span>
                      <span className="text-[10px] text-text-dim">{row.allotted} app</span>
                    </div>
                    <span className={cn("text-sm font-bold", Number(row.profit) >= 0 ? "text-profit" : "text-loss")}>
                      {profitsVisible ? (Number(row.profit) < 0 ? `▼ ${formatINR(Math.abs(Number(row.profit)))}` : `▲ ${formatINR(Number(row.profit))}`) : '₹******'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer — Grand Total */}
        <div className="px-6 py-4 border-t border-border bg-base">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-text-dim">
              Grand Total
            </span>
            <span
              className={cn(
                'text-xl font-bold',
                grandTotal >= 0
                  ? 'text-profit'
                  : 'text-loss',
              )}
            >
              {profitsVisible ? (grandTotal < 0 ? `▼ ${formatINR(Math.abs(grandTotal))}` : `▲ ${formatINR(grandTotal)}`) : '₹******'}
            </span>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-[#16231B]/40 dark:bg-[#050B08]/80 backdrop-blur-sm cursor-pointer"
            onClick={() => setShowDeleteConfirm(false)}
          />
          <div 
            className="relative z-10 w-full max-w-sm bg-surface border border-border dark:border-border/80 rounded-2xl p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200"
            style={{ backgroundColor: 'var(--surface)' }}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-loss/10 dark:bg-loss/20 flex items-center justify-center text-loss shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-text leading-tight">
                  Delete IPO
                </h3>
                <span className="text-xs text-text-dim">Permanent deletion</span>
              </div>
            </div>

            <p className="text-text-dim text-sm leading-relaxed mb-6">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold text-text bg-surface-2 px-1.5 py-0.5 rounded border border-border">
                {ipo.name}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="flex items-center gap-3 w-full">
              <Button 
                variant="secondary" 
                className="flex-1" 
                onClick={() => setShowDeleteConfirm(false)}
              >
                Cancel
              </Button>
              <Button 
                variant="danger"
                className="flex-1 font-semibold shadow-sm focus:ring-loss" 
                onClick={handleDelete}
                isLoading={isDeleting}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
