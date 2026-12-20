/**
 * BidSheetPage — Production Supabase Integration
 * Bid entry table for a single IPO with real-time updates and group picker.
 */

import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Plus, Trash2, Search, X, Check, Loader2,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { formatINR, formatDate } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import {
  fetchIpoById,
  fetchBids,
  addBidsToIpo,
  updateBid,
  deleteBids,
  fetchAppliedFromOptions,
  type AppliedFromOption,
} from '../lib/bidQueries';
import { fetchAccounts } from '../lib/accountQueries';
import { fetchGroups, resolveAccountIds, type GroupWithMembers } from '../lib/groupQueries';
import { PortalSelect, type PortalSelectOption } from '../components/ui/PortalSelect';
import { SortableHeader } from '../components/ui/SortableHeader';
import type { Bid, BidCategory, IpoWithTotals, AccountWithStats, SortDirection } from '../types';

// ─── Tri-state Allotted button ────────────────────────────────────────────────

function AllottedButton({
  value,
  onChange,
}: {
  value: boolean | null;
  onChange: (v: boolean | null) => void;
}) {
  const cycle = () => {
    if (value === true) onChange(false);
    else onChange(true);
  };

  if (value === true)  return <button onClick={cycle} className="px-3 py-1 rounded-lg text-xs font-semibold bg-profit/10 text-profit border border-profit/30 hover:opacity-80 transition">Yes</button>;
  if (value === false) return <button onClick={cycle} className="px-3 py-1 rounded-lg text-xs font-semibold bg-loss/10 text-loss border border-loss/30 hover:opacity-80 transition">No</button>;
  return <button onClick={cycle} className="px-3 py-1 rounded-lg text-xs font-semibold bg-text-dim/10 text-text-dim border border-border hover:opacity-80 transition">–</button>;
}

// ─── Category dropdown (portal-based) ─────────────────────────────────────────

const CATEGORY_OPTIONS: PortalSelectOption[] = [
  { value: 'RETAIL', label: 'RETAIL' },
  { value: 'SHNI', label: 'SHNI' },
  { value: 'BHNI', label: 'BHNI' },
];

function CategorySelect({
  value,
  onChange,
  isSME,
  isOpen,
  onOpenChange,
}: {
  value: BidCategory;
  onChange: (v: BidCategory) => void;
  isSME: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (isSME) return <span className="text-xs text-text-dim px-2 py-1 rounded bg-base border border-border">RETAIL</span>;

  return (
    <PortalSelect
      value={value}
      displayLabel={value}
      options={CATEGORY_OPTIONS}
      onChange={(v) => { if (v) onChange(v as BidCategory); }}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      triggerClassName="gap-1 px-2.5 py-1 font-medium"
      menuMinWidth={95}
    />
  );
}

// ─── Profit / Loss Text Input ─────────────────────────────────────────────────

function ProfitInput({
  value,
  onLocalChange,
  onCommit,
  className,
}: {
  value: number;
  onLocalChange: (val: number) => void;
  onCommit: (val: number) => void;
  className?: string;
}) {
  const [text, setText] = useState<string>(value === 0 ? '' : String(value));
  const [isFocused, setIsFocused] = useState(false);
  const lastSavedRef = useRef<number>(value);

  useEffect(() => {
    if (!isFocused) {
      setText(value === 0 ? '' : String(value));
      lastSavedRef.current = value;
    }
  }, [value, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Allow empty, minus sign, digits, and single decimal
    if (raw === '' || raw === '-' || /^-?\d*\.?\d*$/.test(raw)) {
      setText(raw);
      const parsed = parseFloat(raw);
      if (!isNaN(parsed)) {
        onLocalChange(parsed);
      } else if (raw === '' || raw === '-') {
        onLocalChange(0);
      }
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseFloat(text);
    const finalVal = isNaN(parsed) ? 0 : parsed;
    setText(finalVal === 0 ? '' : String(finalVal));
    if (finalVal !== lastSavedRef.current) {
      lastSavedRef.current = finalVal;
      onCommit(finalVal);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      (e.target as HTMLInputElement).blur();
    }
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      placeholder="0"
      value={text}
      onFocus={() => setIsFocused(true)}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={className}
    />
  );
}

// ─── Applied From dropdown (portal-based) ─────────────────────────────────────

function AppliedFromSelect({
  bid,
  bankOptions,
  onChange,
  locked,
  isOpen,
  onOpenChange,
}: {
  bid: Bid;
  bankOptions: AppliedFromOption[];
  onChange: (bankId: string | null, snapshot: any | null) => void;
  locked: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // Sort bank options alphabetically by label
  const sortedOptions = useMemo(
    () => [...bankOptions].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
    [bankOptions],
  );

  // Build PortalSelectOption list + a lookup map for snapshots
  const portalOptions: PortalSelectOption[] = useMemo(
    () => sortedOptions.map((o) => ({ value: o.bankId, label: o.label })),
    [sortedOptions],
  );

  const snapshotMap = useMemo(() => {
    const m = new Map<string, any>();
    for (const o of sortedOptions) m.set(o.bankId, o.snapshot);
    return m;
  }, [sortedOptions]);

  // If bid already has a snapshot, display that snapshot's info (survives any UPI edit/delete)
  const displayLabel = bid.applied_from_snapshot
    ? `${bid.applied_from_snapshot.person_name} – ${bid.applied_from_snapshot.bank_name}`
    : bankOptions.find((o) => o.bankId === bid.applied_from_bank_id)?.label ?? '— Select —';

  return (
    <PortalSelect
      value={bid.applied_from_bank_id}
      displayLabel={displayLabel}
      options={portalOptions}
      onChange={(val) => {
        if (val === null) {
          onChange(null, null);
        } else {
          onChange(val, snapshotMap.get(val) ?? null);
        }
      }}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      locked={locked}
      lockedLabel={displayLabel}
      triggerClassName="max-w-[140px]"
      menuMinWidth={170}
      showNone
    />
  );
}

// ─── Add Bids Modal (Groups + Individual Accounts) ────────────────────────────

function AddBidsModal({
  ipo,
  existingBidAccountIds,
  onClose,
  onAdded,
}: {
  ipo: IpoWithTotals;
  existingBidAccountIds: Set<string>;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [accounts, setAccounts] = useState<AccountWithStats[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<Set<string>>(new Set());
  const [selectedAccountIds, setSelectedAccountIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<BidCategory>('RETAIL');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, []);

  useEffect(() => {
    async function loadData() {
      try {
        const [gData, aData] = await Promise.all([fetchGroups(), fetchAccounts()]);
        setGroups(gData);
        setAccounts(aData);
      } catch (err: any) {
        useAppStore.getState().addToast(err.message || 'Failed to load accounts/groups', 'error');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const groupMembersFlat = useMemo(() => {
    return groups.flatMap((g) => (g.member_ids || []).map((accId) => ({ group_id: g.id, account_id: accId })));
  }, [groups]);

  // Resolve unique accounts
  const resolvedAccountIds = useMemo(() => {
    return resolveAccountIds(
      Array.from(selectedGroupIds),
      Array.from(selectedAccountIds),
      groupMembersFlat,
    );
  }, [selectedGroupIds, selectedAccountIds, groupMembersFlat]);

  // How many are new vs already on IPO
  const newCount = useMemo(() => {
    return resolvedAccountIds.filter((id) => !existingBidAccountIds?.has(id)).length;
  }, [resolvedAccountIds, existingBidAccountIds]);

  const alreadyPresentCount = resolvedAccountIds.length - newCount;

  const toggleGroup = (id: string) => {
    setSelectedGroupIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const toggleAccount = (id: string) => {
    setSelectedAccountIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const filteredAccounts = accounts.filter(
    (a) => !existingBidAccountIds?.has(a.id) && (a.name || '').toLowerCase().includes(search.toLowerCase()),
  );

  const handleConfirmAdd = async () => {
    if (newCount === 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await addBidsToIpo(ipo.id, resolvedAccountIds, ipo.ipo_type === 'SME' ? 'RETAIL' : category);
      useAppStore.getState().addToast(
        `Added ${res.added} bid(s) • ${res.skipped} already present`,
        'success',
      );
      onClose();
      onAdded();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to add bids', 'error');
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-4 bg-black/40 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-surface w-full sm:max-w-lg flex flex-col rounded-t-2xl sm:rounded-2xl shadow-2xl border border-border max-h-[90dvh]"
        style={{ backgroundColor: 'var(--surface)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-base font-semibold text-text">Add Bids — {ipo.name}</h2>
            <p className="text-xs text-text-dim">Select groups and individual accounts to bid on this IPO.</p>
          </div>
          <button onClick={onClose} className="text-text-dim hover:text-text"><X size={18} /></button>
        </div>

        {/* Body — scrollable */}
        {isLoading ? (
          <div className="py-12 text-center text-text-dim flex-1">
            <Loader2 size={24} className="animate-spin mx-auto mb-2 text-gold" />
            Loading accounts &amp; groups...
          </div>
        ) : (
          <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4">
            {/* Category for Mainboard */}
            {ipo.ipo_type !== 'SME' && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-base border border-border">
                <span className="text-xs font-semibold text-text">Initial Category for new bids</span>
                <div className="flex gap-1.5">
                  {(['RETAIL', 'SHNI', 'BHNI'] as BidCategory[]).map((c) => (
                    <button
                      key={c}
                      onClick={() => setCategory(c)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-semibold border transition',
                        category === c
                          ? 'bg-gold text-surface border-gold'
                          : 'border-border text-text-dim hover:bg-base hover:text-text',
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Groups Section */}
            {groups.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-text">Select Groups</span>
                <div className="grid grid-cols-2 gap-2">
                  {groups.map((g) => {
                    const isChecked = selectedGroupIds.has(g.id);
                    return (
                      <div
                        key={g.id}
                        onClick={() => toggleGroup(g.id)}
                        className={cn(
                          'p-3 rounded-xl border cursor-pointer select-none transition flex items-center justify-between',
                          isChecked ? 'bg-gold/10 border-gold/40' : 'bg-base border-border hover:border-gold/30',
                        )}
                      >
                        <div>
                          <p className="text-xs font-semibold text-text">{g.name}</p>
                          <p className="text-[10px] text-text-dim">{g.member_count} accounts</p>
                        </div>
                        <div className={cn(
                          'w-4 h-4 rounded border flex items-center justify-center shrink-0',
                          isChecked ? 'bg-gold border-gold' : 'border-border',
                        )}>
                          {isChecked && <Check size={10} className="text-surface" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Individual Accounts Section */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-text">Add Individual Accounts</span>
              <div className="border border-border rounded-xl overflow-hidden flex flex-col bg-surface" style={{ backgroundColor: 'var(--surface)' }}>
                <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-base">
                  <Search size={14} className="text-text-dim shrink-0" />
                  <input
                    className="flex-1 bg-transparent text-xs text-text focus:outline-none placeholder:text-text-dim"
                    placeholder="Search accounts…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && <button onClick={() => setSearch('')}><X size={12} className="text-text-dim" /></button>}
                </div>
                <div className="overflow-y-auto max-h-48 divide-y divide-border/40">
                  {filteredAccounts.map((acc) => {
                    const isChecked = selectedAccountIds.has(acc.id);
                    return (
                      <div
                        key={acc.id}
                        onClick={() => toggleAccount(acc.id)}
                        className="flex items-center gap-2.5 px-3 py-2 hover:bg-base cursor-pointer select-none transition-colors"
                      >
                        <div className={cn(
                          'w-4 h-4 rounded border flex items-center justify-center shrink-0 transition',
                          isChecked ? 'bg-gold border-gold' : 'border-border',
                        )}>
                          {isChecked && <Check size={10} className="text-surface" />}
                        </div>
                        <span className="text-xs text-text flex-1 truncate">{acc.name || 'Unnamed Account'}</span>
                      </div>
                    );
                  })}
                  {filteredAccounts.length === 0 && (
                    <div className="p-4 text-center text-xs text-text-dim">
                      {search ? 'No matching accounts found' : 'All accounts are already added to this IPO'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Live Summary Bar */}
            <div className="p-3 rounded-xl bg-gold/5 border border-gold/20 text-xs text-text flex items-center justify-between">
              <span>
                <strong>{newCount}</strong> new account(s) will be added
                {alreadyPresentCount > 0 && <span className="text-text-dim"> ({alreadyPresentCount} already present ignored)</span>}
              </span>
            </div>
          </div>
        )}

        {/* Footer — always visible, safe-area aware */}
        <div
          className="flex gap-2 justify-end px-6 pt-4 border-t border-border shrink-0"
          style={{
            backgroundColor: 'var(--surface)',
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
          }}
        >
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition">Cancel</button>
          <button
            disabled={newCount === 0 || isSubmitting}
            onClick={handleConfirmAdd}
            className="px-5 py-2 rounded-xl text-sm bg-gold text-surface font-semibold disabled:opacity-40 hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
          >
            {isSubmitting && <Loader2 size={13} className="animate-spin" />}
            Add {newCount} Bid{newCount !== 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ─── Main BidSheetPage ────────────────────────────────────────────────────────

export function BidSheetPage() {
  const { ipoId } = useParams<{ ipoId: string }>();
  const navigate  = useNavigate();
  const profitsVisible = useAppStore((s) => s.profitsVisible);

  const [ipo, setIpo]                       = useState<IpoWithTotals | null>(null);
  const [bids, setBids]                     = useState<Bid[]>([]);
  const [bankOptions, setBankOptions]       = useState<AppliedFromOption[]>([]);
  const [isLoading, setIsLoading]           = useState(true);

  // Filters & selection
  const [search, setSearch]                 = useState('');
  const [showAllotted, setShowAllotted]     = useState(false);
  const [deleteMode, setDeleteMode]         = useState(false);
  const [selected, setSelected]             = useState<Set<string>>(new Set());
  const [showAddBids, setShowAddBids]       = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting]         = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Column sorting
  type BidSortField = 'account' | 'category' | 'applied_from' | 'allotted' | 'profit';
  const [sortField, setSortField]           = useState<BidSortField | null>(null);
  const [sortDir, setSortDir]               = useState<SortDirection>(false);

  const handleSort = (field: BidSortField) => {
    // For Allotted and Profit, first click should naturally sort descending (Allotted = Yes first, Highest Profit first)
    const initialDir: SortDirection = (field === 'allotted' || field === 'profit') ? 'desc' : 'asc';
    const toggledDir: SortDirection = initialDir === 'desc' ? 'asc' : 'desc';

    if (sortField !== field) {
      setSortField(field);
      setSortDir(initialDir);
    } else if (sortDir === initialDir) {
      setSortDir(toggledDir);
    } else if (sortDir === toggledDir) {
      setSortField(null);
      setSortDir(false);
    } else {
      setSortDir(initialDir);
    }
  };

  const loadData = useCallback(async (isInitial = false) => {
    if (!ipoId) return;
    if (isInitial) setIsLoading(true);
    try {
      const [ipoData, bidsData, banksData] = await Promise.all([
        fetchIpoById(ipoId),
        fetchBids(ipoId),
        fetchAppliedFromOptions(),
      ]);
      setIpo(ipoData);
      setBids(bidsData);
      setBankOptions(banksData);
    } catch (err: any) {
      console.error(err);
      useAppStore.getState().addToast(err.message || 'Failed to load bid sheet', 'error');
    } finally {
      if (isInitial) setIsLoading(false);
    }
  }, [ipoId]);

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  const existingAccountIds = useMemo(() => new Set(bids.map((b) => b.account_id)), [bids]);

  // ── Filtered & sorted bids (must be useMemo BEFORE any early returns) ──
  const filtered = useMemo(() => bids.filter((b) => {
    if (showAllotted && b.allotted !== true) return false;
    if (search && !b.account_name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [bids, showAllotted, search]);

  const sortedBids = useMemo(() => {
    if (!sortField || !sortDir) return filtered;

    const modifier = sortDir === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortField === 'account') {
        const nameA = (a.account_name || '').toLowerCase();
        const nameB = (b.account_name || '').toLowerCase();
        return nameA.localeCompare(nameB) * modifier;
      }

      if (sortField === 'category') {
        const catA = a.category || '';
        const catB = b.category || '';
        return catA.localeCompare(catB) * modifier;
      }

      if (sortField === 'applied_from') {
        const labelA = a.applied_from_snapshot
          ? `${a.applied_from_snapshot.person_name} – ${a.applied_from_snapshot.bank_name}`
          : bankOptions.find((o) => o.bankId === a.applied_from_bank_id)?.label ?? '';
        const labelB = b.applied_from_snapshot
          ? `${b.applied_from_snapshot.person_name} – ${b.applied_from_snapshot.bank_name}`
          : bankOptions.find((o) => o.bankId === b.applied_from_bank_id)?.label ?? '';
        return labelA.localeCompare(labelB, undefined, { sensitivity: 'base' }) * modifier;
      }

      if (sortField === 'allotted') {
        const rank = (v: boolean | null) => (v === true ? 2 : v === null ? 1 : 0);
        return (rank(a.allotted) - rank(b.allotted)) * modifier;
      }

      if (sortField === 'profit') {
        return (a.profit - b.profit) * modifier;
      }

      return 0;
    });
  }, [filtered, sortField, sortDir, bankOptions]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-text-dim">
        <Loader2 size={32} className="animate-spin text-gold" />
        <p className="text-sm">Loading bid sheet...</p>
      </div>
    );
  }

  if (!ipo) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-text-dim">
        <p className="text-sm">IPO not found.</p>
        <button onClick={() => navigate('/bids')} className="text-gold text-sm underline">Back to Bids</button>
      </div>
    );
  }

  const isSME    = ipo.ipo_type === 'SME';
  const isListed = !!ipo.listing_date && new Date(ipo.listing_date) <= new Date();

  // ── Totals ──
  const totalBids     = bids.length;
  const totalAllotted = bids.filter((b) => b.allotted === true).length;
  const retailPnl     = bids.filter((b) => b.category === 'RETAIL' && b.allotted === true).reduce((s, b) => s + b.profit, 0);
  const bhniPnl       = bids.filter((b) => b.category === 'BHNI'   && b.allotted === true).reduce((s, b) => s + b.profit, 0);
  const shniPnl       = bids.filter((b) => b.category === 'SHNI'   && b.allotted === true).reduce((s, b) => s + b.profit, 0);
  const grandTotal    = retailPnl + bhniPnl + shniPnl;

  // ── Database Updates (Optimistic with live Supabase calls) ──
  const handleAllottedChange = async (bidId: string, v: boolean | null) => {
    const prevBid = bids.find((b) => b.id === bidId);
    if (!prevBid) return;

    const newProfit = v === true ? prevBid.profit : 0;

    // Optimistic UI
    setBids((prev) =>
      prev.map((b) => (b.id === bidId ? { ...b, allotted: v, profit: newProfit } : b)),
    );

    try {
      await updateBid(bidId, { allotted: v, profit: newProfit });
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to update allotment', 'error');
      loadData();
    }
  };

  const handleLocalProfitChange = (bidId: string, val: number) => {
    setBids((prev) =>
      prev.map((b) => (b.id === bidId ? { ...b, profit: val } : b)),
    );
  };

  const handleCommitProfit = async (bidId: string, val: number) => {
    setBids((prev) =>
      prev.map((b) => (b.id === bidId ? { ...b, profit: val } : b)),
    );

    try {
      await updateBid(bidId, { profit: val });
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to update profit', 'error');
    }
  };

  const handleCategoryChange = async (bidId: string, cat: BidCategory) => {
    setBids((prev) =>
      prev.map((b) => (b.id === bidId ? { ...b, category: cat } : b)),
    );
    try {
      await updateBid(bidId, { category: cat });
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to update category', 'error');
      loadData();
    }
  };

  const handleAppliedFrom = async (bidId: string, bankId: string | null, snapshot: any | null) => {
    setBids((prev) =>
      prev.map((b) =>
        b.id === bidId
          ? { ...b, applied_from_bank_id: bankId, applied_from_snapshot: snapshot }
          : b,
      ),
    );
    try {
      await updateBid(bidId, {
        applied_from_bank_id: bankId,
        applied_from_snapshot: snapshot,
      });
    } catch (err: any) {
      console.error('Failed to update Applied From:', err);
      // Fallback: If foreign key, type mismatch, or trigger issue on bank_id, try saving snapshot
      if (err.message?.includes('applied_from_bank_id') || err.message?.includes('foreign key') || err.message?.includes('uuid')) {
        try {
          await updateBid(bidId, { applied_from_snapshot: snapshot });
          return;
        } catch (innerErr) {
          console.error('Snapshot fallback update failed:', innerErr);
        }
      }
      useAppStore.getState().addToast(err.message || 'Failed to update Applied From', 'error');
      loadData();
    }
  };

  // ── Multi-select Delete ──
  const toggleSelect = (id: string) => {
    setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };

  const isAllSelected = sortedBids.length > 0 && sortedBids.every((b) => selected.has(b.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelected((prev) => {
        const next = new Set(prev);
        sortedBids.forEach((b) => next.delete(b.id));
        return next;
      });
    } else {
      setSelected((prev) => {
        const next = new Set(prev);
        sortedBids.forEach((b) => next.add(b.id));
        return next;
      });
    }
  };

  const handleDeleteConfirm = async () => {
    setIsDeleting(true);
    try {
      await deleteBids(Array.from(selected));
      useAppStore.getState().addToast(`Deleted ${selected.size} bid(s)`, 'success');
      setSelected(new Set());
      setDeleteMode(false);
      setShowDeleteConfirm(false);
      loadData();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to delete bids', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-5xl mx-auto w-full pb-8 md:pb-4">
      {/* Header */}
      <div>
        <button
          onClick={() => navigate('/bids')}
          className="flex items-center gap-1.5 text-sm text-text-dim hover:text-text transition mb-3"
        >
          <ArrowLeft size={15} /> Back to Bids
        </button>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-serif font-bold text-text">{ipo.name}</h1>
              <span className={cn(
                'text-[10px] px-2 py-0.5 rounded-full font-semibold border',
                isSME ? 'bg-gold/10 text-gold-dark border-gold/20' : 'bg-blue-500/10 text-blue-600 border-blue-500/20 dark:text-blue-400',
              )}>{ipo.ipo_type}</span>
              {isListed ? (
                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-profit/10 text-profit border border-profit/20">Listed</span>
              ) : (
                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-text-dim/10 text-text-dim border border-border">Awaiting listing</span>
              )}
            </div>
            <p className="text-xs text-text-dim mt-1">
              Bidding: {formatDate(ipo.ipo_date)}{ipo.closing_date ? ` to ${formatDate(ipo.closing_date)}` : ''}
              {ipo.listing_date && ` · Listing: ${formatDate(ipo.listing_date)}`}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => { setDeleteMode((d) => !d); setSelected(new Set()); }}
              className={cn('flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm transition',
                deleteMode ? 'bg-loss/10 border-loss/40 text-loss' : 'border-border text-text-dim hover:bg-base')}
            >
              <Trash2 size={14} /> {deleteMode ? 'Cancel Selection' : 'Delete Bids'}
            </button>
            <button
              onClick={() => setShowAddBids(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-surface text-sm font-semibold hover:opacity-90 transition shadow-sm"
            >
              <Plus size={14} /> Add Bids
            </button>
          </div>
        </div>
      </div>

      {/* Totals Bar */}
      <div className="flex flex-wrap gap-3 p-4 bg-surface border border-border rounded-2xl shadow-sm">
        <div className="flex flex-col items-center px-3 py-1.5 rounded-xl bg-base border border-border min-w-[75px]">
          <span className="text-[10px] text-text-dim">Total Bids</span>
          <span className="font-bold text-text text-sm font-mono">{totalBids}</span>
        </div>
        <div className="flex flex-col items-center px-3 py-1.5 rounded-xl bg-base border border-border min-w-[75px]">
          <span className="text-[10px] text-text-dim">Allotted</span>
          <span className="font-bold text-profit text-sm font-mono">{totalAllotted}</span>
        </div>
        {[
          { label: 'Retail P&L', val: retailPnl },
          ...(!isSME ? [
            { label: 'BHNI P&L',  val: bhniPnl  },
            { label: 'SHNI P&L',  val: shniPnl  },
          ] : []),
        ].map(({ label, val }) => (
          <div key={label} className="flex flex-col items-center px-3 py-1.5 rounded-xl bg-base border border-border min-w-[80px]">
            <span className="text-[10px] text-text-dim" dangerouslySetInnerHTML={{ __html: label }} />
            <span className={cn('font-bold text-sm font-mono', val >= 0 ? 'text-profit' : 'text-loss')}>
              {profitsVisible ? (val >= 0 ? '+' : '') + formatINR(val) : '₹******'}
            </span>
          </div>
        ))}
        <div className="flex flex-col items-center px-3 py-1.5 rounded-xl bg-gold/5 border border-gold/20 min-w-[90px]">
          <span className="text-[10px] text-gold-dark font-semibold">Grand Total</span>
          <span className={cn('font-bold text-sm font-mono', grandTotal >= 0 ? 'text-profit' : 'text-loss')}>
            {profitsVisible ? (grandTotal >= 0 ? '+' : '') + formatINR(grandTotal) : '₹******'}
          </span>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-dim pointer-events-none" />
          <input
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-border bg-base text-sm text-text focus:outline-none focus:ring-2 focus:ring-gold/40"
            placeholder="Search account name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-text-dim cursor-pointer select-none px-2 py-1">
          <div
            className={cn('w-4 h-4 rounded border flex items-center justify-center cursor-pointer transition',
              showAllotted ? 'bg-gold border-gold' : 'border-border')}
            onClick={() => setShowAllotted((s) => !s)}
          >
            {showAllotted && <Check size={10} className="text-surface" />}
          </div>
          Show allotted only
        </label>
      </div>

      {/* Delete action bar */}
      {deleteMode && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-loss/5 border border-loss/20 flex-wrap">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-border bg-surface text-text hover:bg-base transition flex items-center gap-1.5 shadow-sm"
            >
              <div
                className={cn(
                  'w-3.5 h-3.5 rounded border flex items-center justify-center transition',
                  isAllSelected ? 'bg-gold border-gold' : 'border-border',
                )}
              >
                {isAllSelected && <Check size={8} className="text-surface" />}
              </div>
              {isAllSelected ? 'Deselect All' : `Select All (${sortedBids.length})`}
            </button>
            <span className="text-xs text-text-dim">
              <strong className="text-text font-semibold">{selected.size}</strong> of {sortedBids.length} bid{sortedBids.length !== 1 ? 's' : ''} selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setDeleteMode(false); setSelected(new Set()); }}
              className="px-3 py-1.5 rounded-lg text-xs text-text-dim hover:bg-base transition"
            >
              Cancel
            </button>
            <button
              disabled={selected.size === 0}
              onClick={() => setShowDeleteConfirm(true)}
              className="px-4 py-1.5 rounded-lg bg-loss text-white text-xs font-semibold disabled:opacity-40 hover:opacity-90 transition shadow-sm flex items-center gap-1.5"
            >
              <Trash2 size={13} /> Delete Selected {selected.size > 0 ? `(${selected.size})` : ''}
            </button>
          </div>
        </div>
      )}

      {/* Bid Sheet Table */}
      <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-base border-b border-border">
              <tr>
                {deleteMode && <th className="pl-4 pr-2 py-3 w-8" />}
                <th className="px-4 py-3 text-left">
                  <SortableHeader label="Account" sortDirection={sortField === 'account' ? sortDir : false} onSort={() => handleSort('account')} />
                </th>
                {!isSME && (
                  <th className="px-4 py-3 text-left">
                    <SortableHeader label="Category" sortDirection={sortField === 'category' ? sortDir : false} onSort={() => handleSort('category')} />
                  </th>
                )}
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  <SortableHeader label="Applied From" sortDirection={sortField === 'applied_from' ? sortDir : false} onSort={() => handleSort('applied_from')} />
                </th>
                <th className="px-4 py-3 text-center">
                  <SortableHeader label="Allotted" sortDirection={sortField === 'allotted' ? sortDir : false} onSort={() => handleSort('allotted')} className="justify-center" />
                </th>
                <th className="px-4 py-3 text-right">
                  <SortableHeader label="Profit / Loss" sortDirection={sortField === 'profit' ? sortDir : false} onSort={() => handleSort('profit')} className="justify-end" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sortedBids.map((bid) => {
                const isSelected = selected.has(bid.id);
                const pnlColor   = bid.profit > 0 ? 'text-profit' : bid.profit < 0 ? 'text-loss' : 'text-text-dim';

                return (
                  <tr key={bid.id} className={cn('hover:bg-base/60 transition', isSelected && 'bg-loss/5')}>
                    {deleteMode && (
                      <td className="pl-4 pr-2 py-3">
                        <div
                          className={cn('w-4 h-4 rounded border cursor-pointer flex items-center justify-center',
                            isSelected ? 'bg-gold border-gold' : 'border-border')}
                          onClick={() => toggleSelect(bid.id)}
                        >
                          {isSelected && <Check size={10} className="text-surface" />}
                        </div>
                      </td>
                    )}
                    <td className="px-4 py-3 font-medium text-text">{bid.account_name}</td>
                    {!isSME && (
                      <td className="px-4 py-3">
                        <CategorySelect
                          value={bid.category}
                          onChange={(v) => handleCategoryChange(bid.id, v)}
                          isSME={isSME}
                          isOpen={openDropdownId === `cat-${bid.id}`}
                          onOpenChange={(open) => setOpenDropdownId(open ? `cat-${bid.id}` : null)}
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <AppliedFromSelect
                        bid={bid}
                        bankOptions={bankOptions}
                        onChange={(bankId, snap) => handleAppliedFrom(bid.id, bankId, snap)}
                        locked={false}
                        isOpen={openDropdownId === `bank-${bid.id}`}
                        onOpenChange={(open) => setOpenDropdownId(open ? `bank-${bid.id}` : null)}
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <AllottedButton
                        value={bid.allotted}
                        onChange={(v) => handleAllottedChange(bid.id, v)}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {bid.allotted === true ? (
                        profitsVisible ? (
                          <ProfitInput
                            value={bid.profit}
                            onLocalChange={(v) => handleLocalProfitChange(bid.id, v)}
                            onCommit={(v) => handleCommitProfit(bid.id, v)}
                            className={cn(
                              'w-24 text-right px-2.5 py-1 rounded-lg border border-border bg-base text-sm focus:outline-none focus:ring-2 focus:ring-gold/40 font-mono font-medium placeholder:text-text-dim/40',
                              pnlColor,
                            )}
                          />
                        ) : (
                          <span className={cn('font-medium text-sm font-mono', pnlColor)}>₹******</span>
                        )
                      ) : (
                        <span className="text-text-dim text-sm">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {sortedBids.length === 0 && (
                <tr>
                  <td colSpan={(deleteMode ? 1 : 0) + (isSME ? 4 : 5)} className="text-center py-12 text-text-dim text-sm">
                    {showAllotted ? 'No allotted bids.' : 'No bids yet. Click "+ Add Bids" to start adding accounts.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAddBids && (
        <AddBidsModal
          ipo={ipo}
          existingBidAccountIds={existingAccountIds}
          onClose={() => setShowAddBids(false)}
          onAdded={loadData}
        />
      )}

      {showDeleteConfirm && createPortal(
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-hidden"
          onClick={(e) => { if (e.target === e.currentTarget) setShowDeleteConfirm(false); }}
        >
          <div
            className="bg-surface rounded-2xl shadow-2xl border border-border w-full max-w-sm p-6 flex flex-col gap-4"
            style={{ backgroundColor: 'var(--surface)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-text">Delete Bids?</h2>
            <p className="text-sm text-text-dim">
              Permanently delete <strong className="text-loss">{selected.size} bid{selected.size !== 1 ? 's' : ''}</strong>?
              Profit/loss of these bids will be removed from this IPO's totals.
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowDeleteConfirm(false)} className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition">Cancel</button>
              <button
                disabled={isDeleting}
                onClick={handleDeleteConfirm}
                className="px-5 py-2 rounded-xl text-sm bg-loss text-white font-semibold hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
              >
                {isDeleting && <Loader2 size={13} className="animate-spin" />}
                Delete {selected.size} Bid{selected.size !== 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}


    </div>
  );
}
