/**
 * AccountsPage — Production Supabase Integration
 * Two tabs: Accounts | Groups
 */

import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users, Layers, Plus, Upload, Trash2, Search, X, Check, Loader2,
  GripVertical, ArrowUp, ArrowDown, ChevronsUp,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { cn, formatINR, formatDate } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../hooks/useAuth';
import { SortableHeader } from '../components/ui/SortableHeader';
import {
  fetchAccounts,
  addAccount,
  bulkImportAccounts,
  deleteAccounts,
  reorderAccounts,
  updateAccountDetails,
  fetchAccountIpoHistory,
  type AccountIpoHistoryItem,
} from '../lib/accountQueries';
import {
  fetchGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  type GroupWithMembers,
} from '../lib/groupQueries';
import { ipoQueries } from '../lib/ipoQueries';
import type { AccountWithStats, Person } from '../types';

type Tab = 'accounts' | 'groups';
type TypeFilter = 'all' | 'own' | 'third';

function isOwnAccount(a: AccountWithStats) {
  return a.person_id !== null;
}

// ---------------- Account Detail & Edit Modal ----------------

function AccountDetailModal({
  account,
  personalOptions,
  isEditor,
  profitsVisible,
  onClose,
  onUpdated,
}: {
  account: AccountWithStats;
  personalOptions: Person[];
  isEditor: boolean;
  profitsVisible: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [name, setName] = useState(account.name);
  const [phone, setPhone] = useState(account.phone ?? '');
  const [brokerPin, setBrokerPin] = useState(account.broker_pin ?? '');
  const [accountType, setAccountType] = useState<'personal' | 'thirdParty'>(
    account.person_id !== null ? 'personal' : 'thirdParty',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [history, setHistory] = useState<AccountIpoHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'allotted'>('all');
  const [historySortBy, setHistorySortBy] = useState<'date' | 'profit'>('date');
  const [historySortOrder, setHistorySortOrder] = useState<'asc' | 'desc'>('desc');

  const handleHistorySort = (field: 'date' | 'profit') => {
    if (historySortBy === field) {
      setHistorySortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setHistorySortBy(field);
      setHistorySortOrder('desc');
    }
  };

  useEffect(() => {
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);
    setHistoryError('');
    fetchAccountIpoHistory(account.id)
      .then((rows) => {
        if (active) setHistory(rows);
      })
      .catch((err: any) => {
        if (active) setHistoryError(err.message || 'Failed to load IPO history');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [account.id]);

  const cleanName = name.trim().replace(/\s+/g, ' ');
  const nextPersonId =
    accountType === 'personal' ? (account.person_id ?? personalOptions[0]?.id ?? null) : null;
  const personChanged = nextPersonId !== account.person_id;
  const hasChanges =
    cleanName !== account.name ||
    phone.trim() !== (account.phone ?? '') ||
    brokerPin.trim() !== (account.broker_pin ?? '') ||
    personChanged;

  const handleSave = async () => {
    if (!cleanName) {
      setError('Account name cannot be empty');
      return;
    }
    if (accountType === 'personal' && !nextPersonId) {
      setError('No personal member found to link');
      return;
    }
    setError('');

    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      setError('Phone number must be exactly 10 digits');
      return;
    }
    if (brokerPin.trim() && !/^\d{4}$/.test(brokerPin.trim())) {
      setError('Broker PIN must be exactly 4 digits');
      return;
    }

    setSaving(true);
    try {
      const res = await updateAccountDetails(account.id, {
        name: cleanName,
        phone: phone.trim(),
        broker_pin: brokerPin.trim(),
        ...(personChanged ? { person_id: nextPersonId } : {}),
      });
      if (res.status === 'exists') {
        setError(`An account named "${cleanName}" already exists.`);
        return;
      }
      useAppStore.getState().addToast(`Updated "${cleanName}"`, 'success');
      onUpdated();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update account');
    } finally {
      setSaving(false);
    }
  };

  const pnlClass = account.total_profit >= 0 ? 'text-profit' : 'text-loss';
  const filteredHistory = useMemo(() => {
    const base =
      historyFilter === 'allotted' ? history.filter((item) => item.allotted === true) : history;
    return [...base].sort((a, b) => {
      let cmp = 0;
      if (historySortBy === 'profit') {
        cmp = a.profit - b.profit;
      } else {
        const timeA = new Date(a.listing_date || a.ipo_date || 0).getTime();
        const timeB = new Date(b.listing_date || b.ipo_date || 0).getTime();
        cmp = timeA - timeB;
      }
      return historySortOrder === 'desc' ? -cmp : cmp;
    });
  }, [history, historyFilter, historySortBy, historySortOrder]);

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm sm:p-4 overflow-hidden"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-surface rounded-t-2xl sm:rounded-2xl shadow-xl border border-border w-full sm:max-w-lg flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-border shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-block px-1.5 py-0.5 rounded bg-base border border-border/60 text-[11px] font-mono text-text-dim shrink-0">
                #{account.priority}
              </span>
              <h2 className="text-base font-semibold text-text truncate">{account.name}</h2>
              <span
                className={cn(
                  'shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold border',
                  accountType === 'personal'
                    ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400'
                    : 'bg-surface-2 text-text-dim border-border',
                )}
              >
                {accountType === 'personal' ? 'Personal' : '3rd Party'}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1.5 text-xs text-text-dim font-mono">
              <span>Bids: <strong className="text-text">{account.total_bids}</strong></span>
              <span>Allotted: <strong className="text-text">{account.allotted_bids}</strong></span>
              <span>
                P&amp;L:{' '}
                <strong className={pnlClass}>
                  {profitsVisible
                    ? `${account.total_profit >= 0 ? '+' : ''}${formatINR(account.total_profit)}`
                    : '₹******'}
                </strong>
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-text-dim hover:text-text p-1 rounded-lg shrink-0">
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 flex flex-col gap-5">
          {/* Edit Account Details */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-text-dim">
                Account Details
              </h3>
            </div>

            {error && (
              <div className="p-2.5 bg-loss-bg border border-loss/30 text-loss text-xs rounded-xl">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-text-dim mb-1">
                Account Name <span className="text-loss">*</span>
              </label>
              <input
                disabled={!isEditor || saving}
                className="w-full px-3.5 py-2 rounded-xl border border-border bg-base text-text text-sm focus:outline-none focus:ring-2 focus:ring-gold/40 disabled:opacity-60"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && isEditor && hasChanges) handleSave(); }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-text-dim mb-1">
                Account Type
              </label>
              <div className="flex bg-surface-2 rounded-xl p-1 border border-border">
                <button
                  type="button"
                  disabled={!isEditor || saving}
                  onClick={() => setAccountType('personal')}
                  className={cn(
                    'flex-1 py-1.5 text-xs font-medium rounded-lg transition cursor-pointer disabled:opacity-60',
                    accountType === 'personal'
                      ? 'bg-surface text-text shadow-sm'
                      : 'text-text-dim hover:text-text',
                  )}
                >
                  Personal
                </button>
                <button
                  type="button"
                  disabled={!isEditor || saving}
                  onClick={() => setAccountType('thirdParty')}
                  className={cn(
                    'flex-1 py-1.5 text-xs font-medium rounded-lg transition cursor-pointer disabled:opacity-60',
                    accountType === 'thirdParty'
                      ? 'bg-surface text-text shadow-sm'
                      : 'text-text-dim hover:text-text',
                  )}
                >
                  3rd Party
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-text-dim mb-1">
                  10-Digit Phone
                </label>
                <input
                  disabled={!isEditor || saving}
                  className="w-full px-3.5 py-2 rounded-xl border border-border bg-base text-text text-sm focus:outline-none focus:ring-2 focus:ring-gold/40 font-mono tracking-wider disabled:opacity-60"
                  placeholder="Optional"
                  value={phone}
                  maxLength={10}
                  inputMode="numeric"
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-dim mb-1">
                  4-Digit Broker PIN
                </label>
                <input
                  disabled={!isEditor || saving}
                  className="w-full px-3.5 py-2 rounded-xl border border-border bg-base text-text text-sm focus:outline-none focus:ring-2 focus:ring-gold/40 font-mono tracking-widest disabled:opacity-60"
                  placeholder="Optional"
                  value={brokerPin}
                  maxLength={4}
                  inputMode="numeric"
                  onChange={(e) => setBrokerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
              </div>
            </div>

            {isEditor && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!cleanName || !hasChanges || saving}
                  onClick={handleSave}
                  className="px-4 py-1.5 rounded-xl text-xs bg-gold text-surface font-semibold disabled:opacity-40 hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
                >
                  {saving && <Loader2 size={12} className="animate-spin" />}
                  Save Changes
                </button>
              </div>
            )}
          </div>

          {/* IPO History List */}
          <div className="border-t border-border pt-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-text-dim">
                IPO History ({filteredHistory.length})
              </h3>
              <div className="flex items-center gap-2">
                <div className="flex bg-surface-2 rounded-lg p-0.5 border border-border shrink-0">
                  <button
                    type="button"
                    onClick={() => handleHistorySort('date')}
                    className={cn(
                      'px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1',
                      historySortBy === 'date' ? 'bg-surface text-text shadow-sm' : 'text-text-dim hover:text-text',
                    )}
                    title="Sort by Date"
                  >
                    Date
                    {historySortBy === 'date' && (
                      <span>{historySortOrder === 'desc' ? '↓' : '↑'}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHistorySort('profit')}
                    className={cn(
                      'px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1',
                      historySortBy === 'profit' ? 'bg-surface text-text shadow-sm' : 'text-text-dim hover:text-text',
                    )}
                    title="Sort by Profit"
                  >
                    Profit
                    {historySortBy === 'profit' && (
                      <span>{historySortOrder === 'desc' ? '↓' : '↑'}</span>
                    )}
                  </button>
                </div>

                <div className="flex bg-surface-2 rounded-lg p-0.5 border border-border shrink-0">
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('all')}
                    className={cn(
                      'px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer',
                      historyFilter === 'all' ? 'bg-surface text-text shadow-sm' : 'text-text-dim hover:text-text',
                    )}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('allotted')}
                    className={cn(
                      'px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer',
                      historyFilter === 'allotted' ? 'bg-surface text-text shadow-sm' : 'text-text-dim hover:text-text',
                    )}
                  >
                    Allotted
                  </button>
                </div>
              </div>
            </div>

            {loadingHistory ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-text-dim">
                <Loader2 size={16} className="animate-spin text-gold" />
                Loading IPO list...
              </div>
            ) : historyError ? (
              <div className="p-3 rounded-xl bg-loss-bg border border-loss/30 text-xs text-loss">
                {historyError}
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="py-8 text-center text-xs text-text-dim border border-dashed border-border rounded-xl">
                {history.length === 0
                  ? 'No bid-mode IPO records found for this account.'
                  : 'No allotted IPOs found for this account.'}
              </div>
            ) : (
              <div className="border border-border rounded-xl divide-y divide-border overflow-hidden bg-base/40">
                {filteredHistory.map((item) => {
                  const itemPnlClass =
                    item.profit > 0 ? 'text-profit' : item.profit < 0 ? 'text-loss' : 'text-text-dim';
                  const listingLabel = item.listing_date
                    ? formatDate(item.listing_date)
                    : 'To be announced';

                  return (
                    <div
                      key={item.bid_id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-surface/60 transition"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-text truncate">
                            {item.ipo_name}
                          </span>
                          <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-surface border border-border text-text-dim font-mono">
                            {item.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-text-dim">
                          <span>Listing: {listingLabel}</span>
                          <span>·</span>
                          <span
                            className={cn(
                              'font-medium',
                              item.allotted === true
                                ? 'text-profit'
                                : item.allotted === false
                                  ? 'text-text-dim'
                                  : 'text-gold-dark',
                            )}
                          >
                            {item.allotted === true
                              ? 'Allotted'
                              : item.allotted === false
                                ? 'Not Allotted'
                                : 'Pending'}
                          </span>
                        </div>
                      </div>

                      <div className={cn('shrink-0 text-sm font-semibold font-mono tabular-nums', itemPnlClass)}>
                        {profitsVisible
                          ? `${item.profit > 0 ? '+' : ''}${formatINR(item.profit)}`
                          : '₹******'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-sm text-text-dim hover:bg-base transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ---------------- Add Account Modal ----------------

function AddAccountModal({
  personalOptions,
  onClose,
  onAdded,
}: {
  personalOptions: Person[];
  onClose: () => void;
  onAdded: () => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [brokerPin, setBrokerPin] = useState('');
  const [accountType, setAccountType] = useState<'personal' | 'thirdParty'>('thirdParty');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, []);

  const handleAdd = async () => {
    if (!name.trim()) return;
    setError('');

    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      setError('Phone number must be exactly 10 digits');
      return;
    }
    if (brokerPin.trim() && !/^\d{4}$/.test(brokerPin.trim())) {
      setError('Broker PIN must be exactly 4 digits');
      return;
    }

    const personId =
      accountType === 'personal' ? (personalOptions[0]?.id || null) : null;

    if (accountType === 'personal' && !personId) {
      setError('No personal member found to link');
      return;
    }

    setSaving(true);
    try {
      const res = await addAccount(name, phone.trim(), brokerPin.trim(), personId);
      if (res.status === 'exists') {
        useAppStore.getState().addToast(`Account "${name.trim()}" already exists`, 'info');
      } else {
        useAppStore.getState().addToast(`Account "${name.trim()}" added`, 'success');
        onAdded();
        onClose();
      }
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to add account', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-hidden"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-surface rounded-2xl shadow-xl border border-border w-full max-w-sm p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-text">Add Account</h2>
          <button onClick={onClose} className="text-text-dim hover:text-text"><X size={18} /></button>
        </div>

        {error && (
          <div className="p-2.5 bg-loss-bg border border-loss/30 text-loss text-xs rounded-xl">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-3">
          <div>
            <label className="block text-xs font-medium text-text-dim mb-1">
              Account Name <span className="text-loss">*</span>
            </label>
            <input
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-base text-text text-sm focus:outline-none focus:ring-2 focus:ring-gold/40"
              placeholder="Account holder name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-dim mb-1">
              Account Type
            </label>
            <div className="flex bg-surface-2 rounded-xl p-1 border border-border">
              <button
                type="button"
                onClick={() => setAccountType('personal')}
                className={cn(
                  'flex-1 py-1.5 text-xs font-medium rounded-lg transition cursor-pointer',
                  accountType === 'personal'
                    ? 'bg-surface text-text shadow-sm'
                    : 'text-text-dim hover:text-text',
                )}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => setAccountType('thirdParty')}
                className={cn(
                  'flex-1 py-1.5 text-xs font-medium rounded-lg transition cursor-pointer',
                  accountType === 'thirdParty'
                    ? 'bg-surface text-text shadow-sm'
                    : 'text-text-dim hover:text-text',
                )}
              >
                3rd Party
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-dim mb-1">
              10-Digit Phone Number
            </label>
            <input
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-base text-text text-sm focus:outline-none focus:ring-2 focus:ring-gold/40 font-mono tracking-wider"
              placeholder="9876543210 (Optional)"
              value={phone}
              maxLength={10}
              inputMode="numeric"
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-dim mb-1">
              4-Digit Broker PIN
            </label>
            <input
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-base text-text text-sm focus:outline-none focus:ring-2 focus:ring-gold/40 font-mono tracking-widest"
              placeholder="1234 (Optional)"
              value={brokerPin}
              maxLength={4}
              inputMode="numeric"
              onChange={(e) => setBrokerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
            />
          </div>
        </div>

        <div className="flex gap-2 justify-end pt-1">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition">Cancel</button>
          <button
            disabled={!name.trim() || saving}
            onClick={handleAdd}
            className="px-5 py-2 rounded-xl text-sm bg-gold text-surface font-semibold disabled:opacity-40 hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
          >
            {saving && <Loader2 size={13} className="animate-spin" />}
            Add
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Bulk Import Modal (SheetJS) ----------------

function BulkImportModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [extractedNames, setExtractedNames] = useState<string[]>([]);
  const [fileName, setFileName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const firstSheetName = wb.SheetNames[0];
        if (!firstSheetName) throw new Error('No sheet found in file');
        const ws = wb.Sheets[firstSheetName];
        if (!ws) throw new Error('Cannot read sheet');

        const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
        if (rows.length === 0) throw new Error('File is empty');

        let nameColIdx = 0;
        const headerRow = rows[0] || [];
        const foundIdx = headerRow.findIndex(
          (cell: any) => typeof cell === 'string' && cell.trim().toLowerCase() === 'name',
        );
        if (foundIdx !== -1) {
          nameColIdx = foundIdx;
        }

        const startRow = foundIdx !== -1 ? 1 : 0;
        const names: string[] = [];

        for (let i = startRow; i < rows.length; i++) {
          const val = rows[i]?.[nameColIdx];
          if (val && typeof val === 'string') {
            const trimmed = val.trim();
            if (trimmed && trimmed.toLowerCase() !== 'name') {
              names.push(trimmed);
            }
          }
        }

        const uniqueNames = Array.from(new Set(names));
        setExtractedNames(uniqueNames);
      } catch (err: any) {
        useAppStore.getState().addToast(err.message || 'Error parsing file', 'error');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleConfirmImport = async () => {
    if (extractedNames.length === 0) return;
    setIsProcessing(true);
    try {
      const res = await bulkImportAccounts(extractedNames);
      useAppStore.getState().addToast(
        `Bulk Import complete: Added ${res.added} account(s) · ${res.skipped} already existed`,
        'success',
      );
      onImported();
      onClose();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to import accounts', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-hidden"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-surface rounded-2xl shadow-xl border border-border w-full max-w-md p-6 flex flex-col gap-4 max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-text">Bulk Import Accounts</h2>
          <button onClick={onClose} className="text-text-dim hover:text-text"><X size={18} /></button>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept=".xlsx,.xls,.csv"
          className="hidden"
        />

        {extractedNames.length === 0 ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="rounded-2xl border-2 border-dashed border-border p-8 text-center text-text-dim text-sm flex flex-col items-center gap-2 hover:border-gold/50 cursor-pointer transition bg-base/40"
          >
            <Upload size={32} className="opacity-40 text-gold" />
            <span className="font-medium text-text">Click to choose an Excel or CSV file</span>
            <span className="text-xs text-text-dim">Supported: .xlsx, .xls, .csv</span>
          </div>
        ) : (
          <div className="flex flex-col gap-3 flex-1 overflow-hidden">
            <div className="flex items-center justify-between text-xs text-text-dim bg-base p-3 rounded-xl border border-border shrink-0">
              <span>File: <strong className="text-text">{fileName}</strong></span>
              <button
                onClick={() => { setExtractedNames([]); setFileName(''); }}
                className="text-loss hover:underline"
              >
                Change
              </button>
            </div>
            <div className="border border-border rounded-xl p-3 bg-base/50 flex-1 overflow-hidden flex flex-col">
              <p className="text-xs font-semibold text-text mb-2 shrink-0">
                Preview ({extractedNames.length} unique accounts found):
              </p>
              <div className="max-h-40 overflow-y-auto space-y-1 pr-1 text-xs text-text overscroll-contain">
                {extractedNames.slice(0, 50).map((n, i) => (
                  <div key={i} className="px-2 py-1 rounded bg-surface border border-border truncate">
                    {n}
                  </div>
                ))}
                {extractedNames.length > 50 && (
                  <p className="text-center text-text-dim text-[11px] pt-1">
                    ...and {extractedNames.length - 50} more
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-2 justify-end pt-2 shrink-0">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition">Cancel</button>
          {extractedNames.length > 0 && (
            <button
              disabled={isProcessing}
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-xl text-sm bg-gold text-surface font-semibold hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
            >
              {isProcessing && <Loader2 size={13} className="animate-spin" />}
              Import {extractedNames.length} Accounts
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------- Delete Modal ----------------

interface DeleteModalProps {
  selected: AccountWithStats[];
  onSuccess: () => void;
  onClose: () => void;
}

function DeleteModal({ selected, onClose, onSuccess }: DeleteModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, []);

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await deleteAccounts(selected.map((a) => a.id));
      useAppStore.getState().addToast(`Deleted ${selected.length} account(s)`, 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to delete accounts', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-hidden"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-surface rounded-2xl shadow-xl border border-border w-full max-w-sm p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-text">Delete Accounts</h2>
          <button onClick={onClose} className="text-text-dim hover:text-text"><X size={18} /></button>
        </div>
        <p className="text-sm text-text-dim">
          Permanently delete <strong className="text-text">{selected.length} account(s)</strong>?
        </p>
        <div className="rounded-xl bg-loss/10 border border-loss/20 p-3 text-xs text-loss max-h-36 overflow-y-auto">
          {selected.map((a) => a.name).join(', ')}
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition">Cancel</button>
          <button
            disabled={isDeleting}
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl text-sm bg-loss text-white font-semibold hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
          >
            {isDeleting && <Loader2 size={13} className="animate-spin" />}
            Delete {selected.length} Account{selected.length !== 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Group Modal ----------------

interface GroupModalProps {
  group?: GroupWithMembers;
  accounts: AccountWithStats[];
  onClose: () => void;
  onSaved: () => void;
}

function GroupModal({ group, accounts, onClose, onSaved }: GroupModalProps) {
  const isEdit = !!group;
  const [name, setName] = useState(group?.name ?? '');
  const [search, setSearch] = useState('');
  // Maintain ordered list of selected IDs: initial members first, newly added appended (first added first)
  const [selectedIds, setSelectedIds] = useState<string[]>(group?.member_ids ?? []);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, []);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  // Initial ordering established once when modal opens:
  // In Edit Group: existing group members first (in order of first added first), followed by unselected accounts.
  // In Create Group: accounts in their natural order.
  // CRITICAL: This ordering does NOT dynamically re-sort on every selection toggle, preventing clicked
  // items from jumping to the top or disappearing from under the user's view while selecting accounts.
  const orderedAccounts = useMemo(() => {
    const initialMemberIds = group?.member_ids ?? [];
    if (initialMemberIds.length === 0) return accounts;

    const initialSet = new Set(initialMemberIds);
    const initialSelected = initialMemberIds
      .map((id) => accountMap.get(id))
      .filter((a): a is AccountWithStats => !!a);
    const remaining = accounts.filter((a) => !initialSet.has(a.id));
    return [...initialSelected, ...remaining];
  }, [group, accounts, accountMap]);

  const filtered = useMemo(() => {
    if (!search.trim()) return orderedAccounts;
    const q = search.toLowerCase();
    return orderedAccounts.filter((a) => a.name.toLowerCase().includes(q));
  }, [orderedAccounts, search]);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      } else {
        return [...prev, id]; // Append to the end of selected: maintains first added first order
      }
    });
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      const memberList = selectedIds;
      if (isEdit && group) {
        await updateGroup(group.id, name, memberList);
        useAppStore.getState().addToast(`Group "${name.trim()}" updated`, 'success');
      } else {
        await createGroup(name, memberList);
        useAppStore.getState().addToast(`Group "${name.trim()}" created with ${memberList.length} accounts`, 'success');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to save group', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div 
        className="bg-surface rounded-2xl shadow-xl border border-border w-full max-w-md p-6 flex flex-col gap-4 max-h-[90vh] my-auto overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-text">{isEdit ? 'Edit Group' : 'Create Group'}</h2>
          <button onClick={onClose} className="text-text-dim hover:text-text"><X size={18} /></button>
        </div>

        <input
          className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-base text-text text-sm focus:outline-none focus:ring-2 focus:ring-gold/40 shrink-0"
          placeholder="Group name (e.g. SME Grp, 30% Grp)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="border border-border rounded-xl overflow-hidden flex flex-col flex-1 min-h-0">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-base shrink-0">
            <Search size={14} className="text-text-dim shrink-0" />
            <input
              className="flex-1 bg-transparent text-sm text-text focus:outline-none placeholder:text-text-dim"
              placeholder="Search accounts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && <button onClick={() => setSearch('')}><X size={12} className="text-text-dim" /></button>}
          </div>
          <div className="overflow-y-auto max-h-64 sm:max-h-80 divide-y divide-border/50 overscroll-contain">
            {filtered.map((acc) => {
              const isChecked = selectedSet.has(acc.id);
              return (
                <div
                  key={acc.id}
                  onClick={() => toggle(acc.id)}
                  role="checkbox"
                  aria-checked={isChecked}
                  className="flex items-center gap-2.5 px-3 py-2 hover:bg-base cursor-pointer select-none"
                >
                  <div className={cn(
                    'w-4 h-4 rounded border flex items-center justify-center shrink-0 transition',
                    isChecked ? 'bg-gold border-gold' : 'border-border',
                  )}>
                    {isChecked && <Check size={10} className="text-surface" />}
                  </div>
                  <span className="text-sm text-text flex-1 truncate">{acc.name}</span>
                  {acc.person_id && <span className="text-[10px] px-1.5 py-0.5 rounded bg-profit/10 text-profit font-medium">Own</span>}
                </div>
              );
            })}
            {filtered.length === 0 && <p className="text-center text-text-dim text-xs py-4">No accounts found</p>}
          </div>
          <div className="border-t border-border px-3 py-2 bg-base text-xs text-text-dim flex justify-between items-center shrink-0">
            <span>{selectedIds.length} accounts selected</span>
            {selectedIds.length > 0 && (
              <button className="text-loss hover:underline" onClick={() => setSelectedIds([])}>Clear all</button>
            )}
          </div>
        </div>

        <div className="flex gap-2 justify-end pt-2 shrink-0">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition">Cancel</button>
          <button
            disabled={!name.trim() || isSaving}
            onClick={handleSave}
            className="px-5 py-2 rounded-xl text-sm bg-gold text-surface font-semibold disabled:opacity-40 hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
          >
            {isSaving && <Loader2 size={13} className="animate-spin" />}
            {isEdit ? 'Save Changes' : 'Create Group'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Accounts Tab Component ----------------

type AccountSortField = 'priority' | 'name' | 'total_bids' | 'allotted_bids' | 'total_profit';
type SortOrder = 'asc' | 'desc';

function AccountsTab({
  accounts,
  personalOptions,
  isLoading,
  onRefresh,
}: {
  accounts: AccountWithStats[];
  personalOptions: Person[];
  isLoading: boolean;
  onRefresh: () => void;
}) {
  const profitsVisible = useAppStore((s) => s.profitsVisible);
  const { userRole } = useAuth();
  const isEditor = userRole === 'editor';

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [search, setSearch] = useState('');
  const [deleteMode, setDeleteMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [detailAccount, setDetailAccount] = useState<AccountWithStats | null>(null);

  // Sorting state (default to custom priority order)
  const [sortField, setSortField] = useState<AccountSortField>('priority');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Optimistic local accounts state
  const [localAccounts, setLocalAccounts] = useState<AccountWithStats[]>(accounts);

  useEffect(() => {
    setLocalAccounts(accounts);
  }, [accounts]);

  // Drag and drop & keyboard reordering state
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'after'>('before');
  const [keyboardPickedId, setKeyboardPickedId] = useState<string | null>(null);
  const [jumpingAccountId, setJumpingAccountId] = useState<string | null>(null);
  const [jumpTarget, setJumpTarget] = useState<string>('');

  const isFiltered = search.trim() !== '' || typeFilter !== 'all';
  const isCustomSorted = sortField !== 'priority' || sortOrder !== 'asc';
  const canReorder = isEditor && !isFiltered && !isCustomSorted && !deleteMode;

  const handleSort = (field: AccountSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'priority' || field === 'name' ? 'asc' : 'desc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const list = localAccounts.filter((a) => {
      if (typeFilter === 'own' && !isOwnAccount(a)) return false;
      if (typeFilter === 'third' && isOwnAccount(a)) return false;
      if (search && !a.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'priority') {
        comparison = (a.priority ?? 0) - (b.priority ?? 0);
        if (comparison === 0) comparison = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      } else if (sortField === 'name') {
        comparison = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      } else if (sortField === 'total_bids') {
        comparison = (a.total_bids ?? 0) - (b.total_bids ?? 0);
      } else if (sortField === 'allotted_bids') {
        comparison = (a.allotted_bids ?? 0) - (b.allotted_bids ?? 0);
      } else if (sortField === 'total_profit') {
        comparison = (a.total_profit ?? 0) - (b.total_profit ?? 0);
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [localAccounts, typeFilter, search, sortField, sortOrder]);

  // ─── Reordering Logic ────────────────────────────────────────────────────────

  const handleReorder = async (fromId: string, toId: string, position: 'before' | 'after') => {
    if (fromId === toId) return;

    const currentList = [...localAccounts];
    const fromIndex = currentList.findIndex((a) => a.id === fromId);
    let toIndex = currentList.findIndex((a) => a.id === toId);

    if (fromIndex === -1 || toIndex === -1) return;

    const [moved] = currentList.splice(fromIndex, 1);
    if (!moved) return;
    toIndex = currentList.findIndex((a) => a.id === toId);
    const insertIndex = position === 'after' ? toIndex + 1 : toIndex;
    currentList.splice(insertIndex, 0, moved);

    // Reassign 1..N gap-free sequential priorities
    const updated = currentList.map((acc, idx) => ({
      ...acc,
      priority: idx + 1,
    }));

    setLocalAccounts(updated);

    try {
      await reorderAccounts(updated.map((a) => a.id));
      useAppStore.getState().addToast(`Priority updated for "${moved.name}"`, 'success');
      onRefresh();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to update priority', 'error');
      setLocalAccounts(accounts);
    }
  };

  const handleMove = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= localAccounts.length) return;
    const fromAcc = localAccounts[fromIndex];
    const toAcc = localAccounts[toIndex];
    if (!fromAcc || !toAcc) return;
    handleReorder(fromAcc.id, toAcc.id, toIndex > fromIndex ? 'after' : 'before');
  };

  const handleMoveToTop = (index: number) => {
    if (index === 0) return;
    const fromAcc = localAccounts[index];
    const toAcc = localAccounts[0];
    if (!fromAcc || !toAcc) return;
    handleReorder(fromAcc.id, toAcc.id, 'before');
  };

  const handleJumpSubmit = (accId: string, targetStr: string) => {
    const targetNum = parseInt(targetStr, 10);
    setJumpingAccountId(null);
    setJumpTarget('');
    if (isNaN(targetNum) || targetNum < 1 || targetNum > localAccounts.length) {
      useAppStore.getState().addToast(`Please enter a position between 1 and ${localAccounts.length}`, 'error');
      return;
    }
    const fromIndex = localAccounts.findIndex((a) => a.id === accId);
    if (fromIndex === -1 || fromIndex === targetNum - 1) return;
    handleMove(fromIndex, targetNum - 1);
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    if (!canReorder) return;
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDragOver = (e: React.DragEvent, id: string) => {
    if (!canReorder || !draggedId || draggedId === id) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const pos = e.clientY < midY ? 'before' : 'after';
    setDragOverId(id);
    setDropPosition(pos);
  };

  const handleDragLeave = (id: string) => {
    if (dragOverId === id) {
      setDragOverId(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!canReorder || !draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    handleReorder(draggedId, targetId, dropPosition);
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleGripKeyDown = (e: React.KeyboardEvent, id: string) => {
    if (!canReorder) return;
    const idx = localAccounts.findIndex((a) => a.id === id);
    if (idx === -1) return;
    const currentAcc = localAccounts[idx];
    if (!currentAcc) return;

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (keyboardPickedId === null) {
        setKeyboardPickedId(id);
        useAppStore.getState().addToast(`Picked up "${currentAcc.name}". Use Arrow Up/Down to move, Space to drop.`, 'info');
      } else {
        setKeyboardPickedId(null);
        useAppStore.getState().addToast(`Dropped "${currentAcc.name}" at position ${idx + 1}.`, 'success');
      }
    } else if (e.key === 'ArrowUp' && keyboardPickedId === id) {
      e.preventDefault();
      if (idx > 0) {
        handleMove(idx, idx - 1);
      }
    } else if (e.key === 'ArrowDown' && keyboardPickedId === id) {
      e.preventDefault();
      if (idx < localAccounts.length - 1) {
        handleMove(idx, idx + 1);
      }
    } else if (e.key === 'Escape' && keyboardPickedId !== null) {
      e.preventDefault();
      setKeyboardPickedId(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const toggleAll = () => {
    if (selected.size === filteredAndSorted.length) setSelected(new Set());
    else setSelected(new Set(filteredAndSorted.map((a) => a.id)));
  };

  const selectedAccounts = accounts.filter((a) => selected.has(a.id));

  return (
    <div className="flex flex-col gap-4">
      {/* Controls Header */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-dim pointer-events-none" />
          <input
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-border bg-base text-sm text-text focus:outline-none focus:ring-2 focus:ring-gold/40"
            placeholder="Search accounts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          onClick={() => setShowBulk(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-sm text-text-dim hover:bg-base hover:text-text transition"
        >
          <Upload size={14} /> Bulk Import
        </button>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold text-surface text-sm font-semibold hover:opacity-90 transition shadow-sm"
        >
          <Plus size={14} /> Add Account
        </button>
        <button
          onClick={() => { setDeleteMode((d) => !d); setSelected(new Set()); }}
          className={cn(
            'flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm transition',
            deleteMode ? 'bg-loss/10 border-loss/40 text-loss' : 'border-border text-text-dim hover:bg-base',
          )}
        >
          <Trash2 size={14} /> Delete
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'own', 'third'] as TypeFilter[]).map((f) => (
          <button
            key={f}
            onClick={() => setTypeFilter(f)}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-semibold border transition',
              typeFilter === f
                ? 'bg-gold text-surface border-gold shadow-sm'
                : 'border-border text-text-dim hover:bg-base hover:text-text',
            )}
          >
            {f === 'third' ? '3rd Party' : f === 'own' ? 'Own Accounts' : 'All Accounts'}
          </button>
        ))}
        <span className="text-xs text-text-dim self-center ml-auto">
          {filteredAndSorted.length} account{filteredAndSorted.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Reorder Status Hints */}
      {isEditor && isFiltered && (
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gold/5 border border-gold/20 text-xs text-text-dim">
          <span>Search or filter is active — clear to enable drag reordering.</span>
          <button
            onClick={() => { setSearch(''); setTypeFilter('all'); }}
            className="text-gold font-medium hover:underline ml-auto"
          >
            Clear Filters
          </button>
        </div>
      )}
      {isEditor && !isFiltered && isCustomSorted && (
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gold/5 border border-gold/20 text-xs text-text-dim">
          <span>Custom column sorting active. Click # to return to priority order for reordering.</span>
          <button
            onClick={() => { setSortField('priority'); setSortOrder('asc'); }}
            className="text-gold font-medium hover:underline ml-auto"
          >
            Reset to Priority
          </button>
        </div>
      )}

      {/* Delete Action Bar */}
      {deleteMode && selected.size > 0 && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-loss/5 border border-loss/20">
          <span className="text-sm text-text flex-1 font-medium">{selected.size} selected</span>
          <button
            onClick={() => setShowDelete(true)}
            className="px-4 py-1.5 rounded-lg bg-loss text-white text-sm font-semibold hover:opacity-90 transition shadow-sm"
          >
            Delete Selected
          </button>
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl border border-border overflow-hidden bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-base border-b border-border">
              <tr>
                {deleteMode && (
                  <th className="pl-4 pr-2 py-3 w-8">
                    <div
                      className={cn(
                        'w-4 h-4 rounded border cursor-pointer flex items-center justify-center',
                        selected.size === filteredAndSorted.length && filteredAndSorted.length > 0 ? 'bg-gold border-gold' : 'border-border',
                      )}
                      onClick={toggleAll}
                    >
                      {selected.size === filteredAndSorted.length && filteredAndSorted.length > 0 && <Check size={10} className="text-surface" />}
                    </div>
                  </th>
                )}
                <th className="pl-4 pr-1 py-3 w-16 text-left font-medium text-text-dim">
                  <SortableHeader
                    label="#"
                    sortDirection={sortField === 'priority' ? sortOrder : false}
                    onSort={() => handleSort('priority')}
                  />
                </th>
                <th className="px-4 py-3 text-left font-medium text-text-dim">
                  <SortableHeader
                    label="Name"
                    sortDirection={sortField === 'name' ? sortOrder : false}
                    onSort={() => handleSort('name')}
                  />
                </th>
                <th className="px-4 py-3 font-medium text-text-dim">
                  <div className="flex justify-end">
                    <SortableHeader
                      label="Total Bids"
                      sortDirection={sortField === 'total_bids' ? sortOrder : false}
                      onSort={() => handleSort('total_bids')}
                    />
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-text-dim">
                  <div className="flex justify-end">
                    <SortableHeader
                      label="Allotted"
                      sortDirection={sortField === 'allotted_bids' ? sortOrder : false}
                      onSort={() => handleSort('allotted_bids')}
                    />
                  </div>
                </th>
                <th className="px-4 py-3 font-medium text-text-dim">
                  <div className="flex justify-end">
                    <SortableHeader
                      label="Lifetime P&L"
                      sortDirection={sortField === 'total_profit' ? sortOrder : false}
                      onSort={() => handleSort('total_profit')}
                    />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredAndSorted.map((acc, rowIdx) => {
                const pnlClass = acc.total_profit >= 0 ? 'text-profit' : 'text-loss';
                const isDragTarget = dragOverId === acc.id;

                return (
                  <tr
                    key={acc.id}
                    onDragOver={(e) => handleDragOver(e, acc.id)}
                    onDragLeave={() => handleDragLeave(acc.id)}
                    onDrop={(e) => handleDrop(e, acc.id)}
                    onClick={() => {
                      if (deleteMode) {
                        toggleSelect(acc.id);
                      } else {
                        setDetailAccount(acc);
                      }
                    }}
                    className={cn(
                      'group hover:bg-base/60 transition relative cursor-pointer touch-manipulation',
                      draggedId === acc.id && 'opacity-40 bg-gold/5',
                      isDragTarget && dropPosition === 'before' && 'border-t-2 border-gold',
                      isDragTarget && dropPosition === 'after' && 'border-b-2 border-gold',
                      keyboardPickedId === acc.id && 'bg-gold/10',
                    )}
                  >
                    {deleteMode && (
                      <td className="pl-4 pr-2 py-3" onClick={(e) => e.stopPropagation()}>
                        <div
                          className={cn(
                            'w-4 h-4 rounded border cursor-pointer flex items-center justify-center',
                            selected.has(acc.id) ? 'bg-gold border-gold' : 'border-border',
                          )}
                          onClick={() => toggleSelect(acc.id)}
                        >
                          {selected.has(acc.id) && <Check size={10} className="text-surface" />}
                        </div>
                      </td>
                    )}
                    <td
                      className="pl-4 pr-1 py-3 font-mono text-xs text-text-dim"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1.5">
                        {canReorder && (
                          <button
                            type="button"
                            draggable
                            onDragStart={(e) => handleDragStart(e, acc.id)}
                            onKeyDown={(e) => handleGripKeyDown(e, acc.id)}
                            className={cn(
                              'cursor-grab active:cursor-grabbing p-1 rounded text-text-dim/60 hover:text-text hover:bg-base transition focus:outline-none focus:ring-1 focus:ring-gold',
                              keyboardPickedId === acc.id && 'text-gold bg-gold/20 ring-1 ring-gold',
                            )}
                            title="Drag to reorder (or Space to pick up)"
                            tabIndex={0}
                          >
                            <GripVertical size={14} />
                          </button>
                        )}
                        {jumpingAccountId === acc.id ? (
                          <input
                            type="number"
                            min={1}
                            max={localAccounts.length}
                            autoFocus
                            value={jumpTarget}
                            onChange={(e) => setJumpTarget(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleJumpSubmit(acc.id, jumpTarget);
                              if (e.key === 'Escape') setJumpingAccountId(null);
                            }}
                            onBlur={() => handleJumpSubmit(acc.id, jumpTarget)}
                            className="w-10 px-1 py-0.5 rounded border border-gold bg-base text-xs font-mono text-text focus:outline-none"
                          />
                        ) : (
                          <span
                            onClick={() => {
                              if (canReorder) {
                                setJumpingAccountId(acc.id);
                                setJumpTarget(String(acc.priority));
                              }
                            }}
                            className={cn(
                              'inline-block px-1.5 py-0.5 rounded bg-base border border-border/60 text-[11px] font-mono text-text-dim',
                              canReorder && 'cursor-pointer hover:border-gold hover:text-gold transition',
                            )}
                            title={canReorder ? 'Click to jump to a specific position' : undefined}
                          >
                            {acc.priority}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-text">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetailAccount(acc);
                          }}
                          className="flex-1 min-w-0 py-1 truncate text-left hover:text-gold hover:underline underline-offset-2 transition cursor-pointer touch-manipulation"
                          title="View IPO history & edit account"
                        >
                          {acc.name}
                        </button>
                        {canReorder && (
                          <div
                            className="hidden sm:flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => handleMove(rowIdx, rowIdx - 1)}
                              disabled={rowIdx === 0}
                              title="Move Up"
                              className="p-1 rounded hover:bg-base disabled:opacity-20 text-text-dim hover:text-text transition"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              onClick={() => handleMove(rowIdx, rowIdx + 1)}
                              disabled={rowIdx === filteredAndSorted.length - 1}
                              title="Move Down"
                              className="p-1 rounded hover:bg-base disabled:opacity-20 text-text-dim hover:text-text transition"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              onClick={() => handleMoveToTop(rowIdx)}
                              disabled={rowIdx === 0}
                              title="Move to Top"
                              className="p-1 rounded hover:bg-base disabled:opacity-20 text-text-dim hover:text-text transition"
                            >
                              <ChevronsUp size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-text-dim font-mono">{acc.total_bids}</td>
                    <td className="px-4 py-3 text-right text-text-dim font-mono">{acc.allotted_bids}</td>
                    <td className={cn('px-4 py-3 text-right font-medium font-mono', pnlClass)}>
                      {profitsVisible ? (acc.total_profit >= 0 ? '+' : '') + formatINR(acc.total_profit) : '₹******'}
                    </td>
                  </tr>
                );
              })}
              {filteredAndSorted.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={deleteMode ? 6 : 5} className="text-center py-12 text-text-dim text-sm">
                    {accounts.length === 0
                      ? 'No accounts yet. Click "Add Account" or "Bulk Import" to start!'
                      : 'No matching accounts found.'}
                  </td>
                </tr>
              )}
              {isLoading && (
                <tr>
                  <td colSpan={deleteMode ? 6 : 5} className="text-center py-12 text-text-dim text-sm">
                    <Loader2 size={24} className="animate-spin mx-auto mb-2 text-gold" />
                    Loading accounts...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <AddAccountModal
          personalOptions={personalOptions}
          onClose={() => setShowAdd(false)}
          onAdded={onRefresh}
        />
      )}
      {detailAccount && (
        <AccountDetailModal
          account={detailAccount}
          personalOptions={personalOptions}
          isEditor={isEditor}
          profitsVisible={profitsVisible}
          onClose={() => setDetailAccount(null)}
          onUpdated={onRefresh}
        />
      )}
      {showBulk && <BulkImportModal onClose={() => setShowBulk(false)} onImported={onRefresh} />}
      {showDelete && (
        <DeleteModal
          selected={selectedAccounts}
          onSuccess={() => {
            setSelected(new Set());
            setDeleteMode(false);
            onRefresh();
          }}
          onClose={() => setShowDelete(false)}
        />
      )}
    </div>
  );
}

// ---------------- Groups Tab Component ----------------

function GroupsTab({
  groups,
  accounts,
  onRefresh,
}: {
  groups: GroupWithMembers[];
  accounts: AccountWithStats[];
  onRefresh: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [editGroup, setEditGroup] = useState<GroupWithMembers | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<GroupWithMembers | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const accountMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of accounts) m.set(a.id, a.name);
    return m;
  }, [accounts]);

  const handleDeleteConfirm = async (g: GroupWithMembers) => {
    setIsDeleting(true);
    try {
      await deleteGroup(g.id);
      useAppStore.getState().addToast(`Group "${g.name}" deleted — bids unaffected`, 'info');
      setDeletingGroup(null);
      onRefresh();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to delete group', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-surface text-sm font-semibold hover:opacity-90 transition shadow-sm"
        >
          <Plus size={14} /> Create Group
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => {
          const memberNames = g.member_ids.map((id) => accountMap.get(id) || id);
          const shown = memberNames.slice(0, 3);
          const extra = memberNames.length - shown.length;

          return (
            <div key={g.id} className="bg-surface border border-border rounded-2xl p-5 flex flex-col gap-3.5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-text">{g.name}</p>
                  <p className="text-xs text-text-dim mt-0.5">{g.member_count} member{g.member_count !== 1 ? 's' : ''}</p>
                </div>
                <div className="flex items-center rounded-lg border border-border bg-base/80 p-0.5 shrink-0 shadow-sm">
                  <button
                    onClick={() => setEditGroup(g)}
                    className="px-2.5 py-1 rounded-md text-xs font-medium text-text-dim hover:text-text hover:bg-surface transition"
                  >
                    Edit
                  </button>
                  <span className="w-px h-3.5 bg-border my-auto" />
                  <button
                    onClick={() => setDeletingGroup(g)}
                    className="px-2.5 py-1 rounded-md text-xs font-medium text-text-dim hover:text-loss hover:bg-loss/10 transition"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {shown.map((name, i) => (
                  <span key={i} className="px-2.5 py-0.5 rounded-full text-xs bg-base border border-border text-text-dim truncate max-w-[140px]">
                    {name}
                  </span>
                ))}
                {extra > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs bg-base border border-border text-text-dim font-medium">
                    +{extra} more
                  </span>
                )}
                {memberNames.length === 0 && (
                  <span className="text-xs text-text-dim italic">No members assigned yet</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {groups.length === 0 && (
        <div className="text-center py-20 text-text-dim text-sm">
          <Layers size={40} className="mx-auto mb-3 opacity-30 text-gold" />
          <p className="font-medium text-text">No groups yet</p>
          <p className="text-xs mt-1">Create groups (e.g. "Mainboard Grp", "SME Grp") to quickly assign accounts when bidding.</p>
        </div>
      )}

      {/* Delete Group Modal */}
      {deletingGroup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-hidden"
          onClick={(e) => { if (e.target === e.currentTarget) setDeletingGroup(null); }}
        >
          <div className="bg-surface rounded-2xl shadow-xl border border-border w-full max-w-sm p-6 flex flex-col gap-4">
            <h2 className="text-base font-semibold text-text">Delete Group</h2>
            <p className="text-sm text-text-dim">
              Delete <strong className="text-text">"{deletingGroup.name}"</strong>? All accounts and existing bids remain intact — only the group itself is removed.
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeletingGroup(null)} className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition">Cancel</button>
              <button
                disabled={isDeleting}
                onClick={() => handleDeleteConfirm(deletingGroup)}
                className="px-5 py-2 rounded-xl text-sm bg-loss text-white font-semibold hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
              >
                {isDeleting && <Loader2 size={13} className="animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <GroupModal
          accounts={accounts}
          onClose={() => setShowCreate(false)}
          onSaved={onRefresh}
        />
      )}
      {editGroup && (
        <GroupModal
          group={editGroup}
          accounts={accounts}
          onClose={() => setEditGroup(null)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
}

// ---------------- Main Page ----------------

export function AccountsPage() {
  const [tab, setTab] = useState<Tab>('accounts');
  const [accounts, setAccounts] = useState<AccountWithStats[]>([]);
  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [persons, setPersons] = useState<Person[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [accData, groupData, personData] = await Promise.all([
        fetchAccounts(),
        fetchGroups(),
        ipoQueries.getPersons(),
      ]);
      setAccounts(accData);
      setGroups(groupData);
      setPersons(personData);
    } catch (err: any) {
      console.error(err);
      useAppStore.getState().addToast(err.message || 'Failed to load accounts data', 'error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const personalOptions = useMemo(() => persons.filter((p) => !p.is_third_party), [persons]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Users size={20} className="text-gold" />
          <h1 className="text-xl font-serif font-bold text-text">Accounts</h1>
        </div>
        <p className="text-sm text-text-dim">Manage demat accounts and groups used for IPO bidding.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-base rounded-xl border border-border w-fit">
        {([
          { id: 'accounts', label: 'Accounts', icon: Users },
          { id: 'groups',   label: 'Groups',   icon: Layers },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition',
              tab === id ? 'bg-surface text-text shadow-sm border border-border' : 'text-text-dim hover:text-text',
            )}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'accounts' ? (
        <AccountsTab
          accounts={accounts}
          personalOptions={personalOptions}
          isLoading={isLoading}
          onRefresh={loadData}
        />
      ) : (
        <GroupsTab
          groups={groups}
          accounts={accounts}
          onRefresh={loadData}
        />
      )}
    </div>
  );
}
